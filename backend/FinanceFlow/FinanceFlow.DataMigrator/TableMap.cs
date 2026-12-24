using FinanceFlow.Infrastructure.Persistence.Context;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;

namespace FinanceFlow.DataMigrator;

/// <summary>Coluna do modelo: o nome é o mesmo nos dois bancos; o tipo é o do PostgreSQL.</summary>
public sealed record ColumnMap(string Name, string StoreType, bool IsNullable);

/// <summary>Tabela do modelo do EF, com a chave primária e as colunas na ordem usada pela cópia.</summary>
public sealed record TableMap(string Name, string KeyColumn, IReadOnlyList<ColumnMap> Columns)
{
    /// <summary>Todas as tabelas, das que não dependem de ninguém para as que dependem (ordem das chaves estrangeiras).</summary>
    public static IReadOnlyList<TableMap> FromModel(FinanceFlowDbContext context)
    {
        var tables = context.GetService<IDesignTimeModel>()
            .Model.GetRelationalModel().Tables.ToList();

        var ordered = new List<ITable>();
        while (ordered.Count < tables.Count)
        {
            var ready = tables
                .Where(t => !ordered.Contains(t) && t.ForeignKeyConstraints.All(
                    fk => fk.PrincipalTable == t || ordered.Contains(fk.PrincipalTable)))
                .OrderBy(t => t.Name, StringComparer.Ordinal)
                .ToList();

            if (ready.Count == 0)
                throw new MigrationException("As tabelas têm dependência circular; a ordem da cópia não pode ser definida.");

            ordered.AddRange(ready);
        }

        return ordered.Select(t => new TableMap(
            t.Name,
            t.PrimaryKey!.Columns.Single().Name,
            t.Columns.Select(c => new ColumnMap(c.Name, c.StoreType, c.IsNullable)).ToList())).ToList();
    }
}

public sealed class MigrationException(string message) : Exception(message);
