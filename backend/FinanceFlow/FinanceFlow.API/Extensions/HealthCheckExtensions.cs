using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace FinanceFlow.API.Extensions;

public static class HealthCheckExtensions
{
    public static IServiceCollection AddHealthCheckServices(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services
            .AddHealthChecks()
            .AddNpgSql(
                connectionStringFactory: sp => sp.GetRequiredService<IConfiguration>()
                    .GetConnectionString("DefaultConnection")!,
                name: "postgres",
                failureStatus: HealthStatus.Unhealthy,
                tags: ["db", "sql"])
            .AddRedis(
                redisConnectionString: configuration["Redis:ConnectionString"]!,
                name: "redis",
                failureStatus: HealthStatus.Degraded,
                tags: ["cache", "redis"]);

        return services;
    }
}
