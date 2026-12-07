using Quartz;

namespace FinanceFlow.Workers.Jobs;

// Sinal de vida dos Workers: atualiza o arquivo que o HEALTHCHECK do container (Dockerfile.Workers) lê.
// Se o agendador do Quartz parar de disparar jobs (ou ficar sem threads livres), o arquivo envelhece
// e o container passa a "unhealthy".
[DisallowConcurrentExecution]
public class HeartbeatJob(ILogger<HeartbeatJob> logger) : IJob
{
    // Mesmo caminho do HEALTHCHECK (/tmp no container Linux)
    public static readonly string HeartbeatFile =
        Path.Combine(Path.GetTempPath(), "financeflow-workers-alive");

    public Task Execute(IJobExecutionContext context)
    {
        try
        {
            File.WriteAllText(HeartbeatFile, DateTimeOffset.UtcNow.ToString("O"));
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex,
                "Não foi possível atualizar o arquivo de sinal de vida em {Path}", HeartbeatFile);
        }

        return Task.CompletedTask;
    }
}
