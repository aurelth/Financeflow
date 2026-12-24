using System.Diagnostics;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using FinanceFlow.Infrastructure.Persistence.Context;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using NpgsqlTypes;

namespace FinanceFlow.DataMigrator;

/// <summary>
/// Copia todas as tabelas do SQL Server para um PostgreSQL vazio e confere o resultado.
/// O SQL Server só é lido. No PostgreSQL, cópia e conferência usam uma transação só: qualquer diferença desfaz tudo.
/// </summary>
public sealed class DataCopier(string sourceConnection, string targetConnection, TextWriter output)
{
    // Última migration do SQL Server: um banco em outra versão teria colunas a mais ou a menos
    public const string ExpectedSourceMigration = "20261209184656_AddImportBankNameAndCustomName";

    private const string BalanceSql = """
        SELECT a.{0}Id{1},
               a.{0}InitialBalance{1} + COALESCE(SUM(CASE
                   WHEN t.{0}Type{1} = 1 THEN t.{0}Amount{1}
                   WHEN t.{0}Type{1} = 2 THEN -t.{0}Amount{1}
                   WHEN t.{0}Type{1} = 3 AND t.{0}TransferDirection{1} = 2 THEN t.{0}Amount{1}
                   WHEN t.{0}Type{1} = 3 AND t.{0}TransferDirection{1} = 1 THEN -t.{0}Amount{1}
                   ELSE 0 END), 0)
        FROM {0}Accounts{1} a
        LEFT JOIN {0}Transactions{1} t
               ON t.{0}AccountId{1} = a.{0}Id{1} AND t.{0}DeletedAt{1} IS NULL AND t.{0}Status{1} <> 3
              AND (a.{0}InitialBalanceDate{1} IS NULL OR t.{0}Date{1} > a.{0}InitialBalanceDate{1})
        GROUP BY a.{0}Id{1}, a.{0}InitialBalance{1}
        """;

    public async Task RunAsync(CancellationToken cancellationToken = default)
    {
        var watch = Stopwatch.StartNew();

        await using var context = new FinanceFlowDbContext(
            new DbContextOptionsBuilder<FinanceFlowDbContext>().UseNpgsql(targetConnection).Options);
        var tables = TableMap.FromModel(context);

        await using var source = new SqlConnection(sourceConnection);
        await source.OpenAsync(cancellationToken);
        await output.WriteLineAsync($"Origem:  SQL Server, banco {source.Database}");
        await CheckSourceAsync(source, tables, cancellationToken);

        await output.WriteLineAsync("Destino: criando as tabelas no PostgreSQL...");
        await context.Database.MigrateAsync(cancellationToken);

        await using var target = new NpgsqlConnection(targetConnection);
        await target.OpenAsync(cancellationToken);
        await output.WriteLineAsync($"Destino: PostgreSQL {target.PostgreSqlVersion}, banco {target.Database}");
        await CheckTargetIsEmptyAsync(target, tables, cancellationToken);

        await using var transaction = await target.BeginTransactionAsync(cancellationToken);

        await output.WriteLineAsync();
        await output.WriteLineAsync($"{"Tabela",-28}{"SQL Server",12}{"PostgreSQL",12}  Conteúdo");
        var failures = new List<string>();

        foreach (var table in tables)
        {
            await CopyAsync(source, target, table, cancellationToken);

            var expected = await HashRowsAsync(source, table, '[', ']', cancellationToken);
            var actual = await HashRowsAsync(target, table, '"', '"', cancellationToken);
            var different = expected.Count(row => !actual.TryGetValue(row.Key, out var hash) || hash != row.Value);
            var ok = expected.Count == actual.Count && different == 0;

            await output.WriteLineAsync(
                $"{table.Name,-28}{expected.Count,12}{actual.Count,12}  {(ok ? "igual" : $"DIFERENTE ({different} linhas)")}");

            if (!ok) failures.Add(table.Name);
        }

        var sourceBalances = await BalancesAsync(source, '[', ']', cancellationToken);
        var targetBalances = await BalancesAsync(target, '"', '"', cancellationToken);
        var wrongBalances = sourceBalances.Count(b => !targetBalances.TryGetValue(b.Key, out var v) || v != b.Value);

        await output.WriteLineAsync();
        await output.WriteLineAsync($"Saldos: {sourceBalances.Count} contas conferidas, {wrongBalances} com diferença");
        if (wrongBalances > 0 || sourceBalances.Count != targetBalances.Count) failures.Add("saldos das contas");

        if (failures.Count > 0)
        {
            await transaction.RollbackAsync(cancellationToken);
            throw new MigrationException(
                $"A conferência encontrou diferenças em: {string.Join(", ", failures)}. Nada foi gravado no PostgreSQL.");
        }

        await transaction.CommitAsync(cancellationToken);

        // Estatísticas para o planejador de consultas: o banco acabou de receber todos os dados de uma vez
        await using var analyze = new NpgsqlCommand("ANALYZE", target);
        await analyze.ExecuteNonQueryAsync(cancellationToken);

        await output.WriteLineAsync($"CÓPIA CONCLUÍDA E CONFERIDA em {watch.Elapsed.TotalSeconds.ToString("F1", CultureInfo.InvariantCulture)} s");
    }

    private static async Task CheckSourceAsync(
        SqlConnection source, IReadOnlyList<TableMap> tables, CancellationToken cancellationToken)
    {
        await using (var command = new SqlCommand(
            "SELECT TOP 1 MigrationId FROM __EFMigrationsHistory ORDER BY MigrationId DESC", source))
        {
            var last = (string?)await command.ExecuteScalarAsync(cancellationToken);
            if (last != ExpectedSourceMigration)
                throw new MigrationException(
                    $"O SQL Server está na migration '{last}', mas a cópia foi feita para '{ExpectedSourceMigration}'.");
        }

        var existing = new HashSet<string>(StringComparer.Ordinal);
        await using (var command = new SqlCommand(
            """
            SELECT c.TABLE_NAME, c.COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS c
            JOIN INFORMATION_SCHEMA.TABLES t ON t.TABLE_NAME = c.TABLE_NAME AND t.TABLE_SCHEMA = c.TABLE_SCHEMA
            WHERE t.TABLE_TYPE = 'BASE TABLE' AND c.TABLE_NAME <> '__EFMigrationsHistory'
            """, source))
        await using (var reader = await command.ExecuteReaderAsync(cancellationToken))
        {
            while (await reader.ReadAsync(cancellationToken))
                existing.Add($"{reader.GetString(0)}.{reader.GetString(1)}");
        }

        var expected = tables.SelectMany(t => t.Columns.Select(c => $"{t.Name}.{c.Name}")).ToHashSet(StringComparer.Ordinal);
        var missing = expected.Except(existing).Order().ToList();
        var extra = existing.Except(expected).Order().ToList();

        // Uma coluna fora do modelo significaria dado deixado para trás sem ninguém perceber
        if (missing.Count > 0 || extra.Count > 0)
            throw new MigrationException(
                $"As colunas não batem com o modelo. Faltam no SQL Server: [{string.Join(", ", missing)}]. " +
                $"Só existem no SQL Server: [{string.Join(", ", extra)}].");
    }

    private static async Task CheckTargetIsEmptyAsync(
        NpgsqlConnection target, IReadOnlyList<TableMap> tables, CancellationToken cancellationToken)
    {
        foreach (var table in tables)
        {
            await using var command = new NpgsqlCommand($"SELECT EXISTS (SELECT 1 FROM \"{table.Name}\")", target);
            if ((bool)(await command.ExecuteScalarAsync(cancellationToken))!)
                throw new MigrationException(
                    $"O PostgreSQL de destino já tem dados (tabela {table.Name}). A cópia só roda num banco vazio.");
        }
    }

    private static async Task CopyAsync(
        SqlConnection source, NpgsqlConnection target, TableMap table, CancellationToken cancellationToken)
    {
        await using var select = new SqlCommand(SelectSql(table, '[', ']'), source) { CommandTimeout = 0 };
        await using var reader = await select.ExecuteReaderAsync(cancellationToken);

        var columns = string.Join(", ", table.Columns.Select(c => $"\"{c.Name}\""));
        await using var writer = await target.BeginBinaryImportAsync(
            $"COPY \"{table.Name}\" ({columns}) FROM STDIN (FORMAT BINARY)", cancellationToken);

        while (await reader.ReadAsync(cancellationToken))
        {
            await writer.StartRowAsync(cancellationToken);

            for (var i = 0; i < table.Columns.Count; i++)
            {
                var value = Normalize(reader.GetValue(i), table.Columns[i]);

                if (value is null)
                    await writer.WriteNullAsync(cancellationToken);
                else
                    await writer.WriteAsync(value, DbType(table.Columns[i]), cancellationToken);
            }
        }

        await writer.CompleteAsync(cancellationToken);
    }

    private static string SelectSql(TableMap table, char open, char close) =>
        $"SELECT {string.Join(", ", table.Columns.Select(c => $"{open}{c.Name}{close}"))} FROM {open}{table.Name}{close}";

    /// <summary>Resumo (SHA-256) do conteúdo de cada linha, pela chave primária.</summary>
    private static async Task<Dictionary<Guid, string>> HashRowsAsync(
        System.Data.Common.DbConnection connection, TableMap table, char open, char close, CancellationToken cancellationToken)
    {
        await using var command = connection.CreateCommand();
        command.CommandText = SelectSql(table, open, close);
        command.CommandTimeout = 0;
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);

        var keyIndex = table.Columns.ToList().FindIndex(c => c.Name == table.KeyColumn);
        var rows = new Dictionary<Guid, string>();
        var text = new StringBuilder();

        while (await reader.ReadAsync(cancellationToken))
        {
            text.Clear();
            for (var i = 0; i < table.Columns.Count; i++)
            {
                var cell = Describe(Normalize(reader.GetValue(i), table.Columns[i]));
                // O tamanho antes do texto impede que duas linhas diferentes virem a mesma sequência
                text.Append(cell.Length).Append(':').Append(cell).Append('|');
            }

            rows.Add(reader.GetGuid(keyIndex), Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(text.ToString()))));
        }

        return rows;
    }

    private static async Task<Dictionary<Guid, decimal>> BalancesAsync(
        System.Data.Common.DbConnection connection, char open, char close, CancellationToken cancellationToken)
    {
        await using var command = connection.CreateCommand();
        command.CommandText = string.Format(CultureInfo.InvariantCulture, BalanceSql, open, close);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);

        var balances = new Dictionary<Guid, decimal>();
        while (await reader.ReadAsync(cancellationToken))
            balances.Add(reader.GetGuid(0), reader.GetDecimal(1));

        return balances;
    }

    /// <summary>Leva o valor lido (de qualquer um dos bancos) para a forma que o PostgreSQL guarda.</summary>
    private static object? Normalize(object value, ColumnMap column) => value switch
    {
        DBNull => null,
        // datetime2 guarda até 100 ns; o PostgreSQL, até 1 µs
        DateTime d when column.StoreType == "date" => DateOnly.FromDateTime(d),
        DateTime d => new DateTime(d.Ticks - d.Ticks % TimeSpan.TicksPerMicrosecond, DateTimeKind.Unspecified),
        string s when s.Contains('\0') => throw new MigrationException(
            $"A coluna {column.Name} tem um caractere nulo no texto, que o PostgreSQL não aceita."),
        _ => value,
    };

    private static string Describe(object? value) => value switch
    {
        null => "<nulo>",
        DateTime d => d.Ticks.ToString(CultureInfo.InvariantCulture),
        DateOnly d => d.ToString("O", CultureInfo.InvariantCulture),
        decimal d => d.ToString("F2", CultureInfo.InvariantCulture),
        string s => "\"" + s,
        IFormattable f => f.ToString(null, CultureInfo.InvariantCulture),
        _ => value.ToString() ?? string.Empty,
    };

    private static NpgsqlDbType DbType(ColumnMap column) => column.StoreType switch
    {
        "uuid" => NpgsqlDbType.Uuid,
        "boolean" => NpgsqlDbType.Boolean,
        "integer" => NpgsqlDbType.Integer,
        "bigint" => NpgsqlDbType.Bigint,
        "date" => NpgsqlDbType.Date,
        "timestamp without time zone" => NpgsqlDbType.Timestamp,
        "text" => NpgsqlDbType.Text,
        var t when t.StartsWith("character varying", StringComparison.Ordinal) => NpgsqlDbType.Varchar,
        var t when t.StartsWith("numeric", StringComparison.Ordinal) => NpgsqlDbType.Numeric,
        var t => throw new MigrationException($"Tipo sem conversão definida: {t} (coluna {column.Name})."),
    };
}
