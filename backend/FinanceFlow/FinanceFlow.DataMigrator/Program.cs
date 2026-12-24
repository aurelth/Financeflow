using FinanceFlow.DataMigrator;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using Npgsql;

// Origem: SOURCE_CONNECTION ou, sem ela, a DefaultConnection do appsettings.Production.json montado em /config
//         (assim a senha do SQL Server não precisa ser digitada em lugar nenhum).
// Destino: TARGET_CONNECTION.
try
{
    var settingsPath = Environment.GetEnvironmentVariable("SOURCE_SETTINGS") ?? "/config/appsettings.Production.json";
    var configuration = new ConfigurationBuilder().AddJsonFile(settingsPath, optional: true).Build();

    var source = Environment.GetEnvironmentVariable("SOURCE_CONNECTION");
    if (string.IsNullOrWhiteSpace(source))
        source = configuration.GetConnectionString("DefaultConnection");

    var target = Environment.GetEnvironmentVariable("TARGET_CONNECTION");

    if (string.IsNullOrWhiteSpace(source) || string.IsNullOrWhiteSpace(target))
        throw new MigrationException(
            $"Defina TARGET_CONNECTION e a origem (SOURCE_CONNECTION ou ConnectionStrings:DefaultConnection em {settingsPath}).");

    await new DataCopier(source, target, Console.Out).RunAsync();
    return 0;
}
catch (MigrationException ex)
{
    Console.Error.WriteLine($"\nCÓPIA NÃO REALIZADA: {ex.Message}");
    return 1;
}
catch (Exception ex) when (ex is SqlException or NpgsqlException or ArgumentException)
{
    // Só a mensagem: a exceção completa poderia trazer dados das linhas ou da conexão
    Console.Error.WriteLine($"\nCÓPIA NÃO REALIZADA ({ex.GetType().Name}): {ex.Message}");
    return 2;
}
