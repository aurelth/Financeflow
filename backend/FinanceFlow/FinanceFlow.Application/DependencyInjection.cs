
using FinanceFlow.Application.Common.Behaviors;
using FinanceFlow.Application.Common.Interfaces;
using FinanceFlow.Application.Services;
using FinanceFlow.Application.Services.Ai;
using FluentValidation;
using MediatR;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System.Reflection;

namespace FinanceFlow.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(
        this IServiceCollection services)
    {
        var assembly = Assembly.GetExecutingAssembly();

        // MediatR
        services.AddMediatR(cfg =>
        {
            cfg.RegisterServicesFromAssembly(assembly);

            // Pipeline behaviors
            cfg.AddBehavior(typeof(IPipelineBehavior<,>), typeof(LoggingBehavior<,>));
            cfg.AddBehavior(typeof(IPipelineBehavior<,>), typeof(ValidationBehavior<,>));
        });

        // FluentValidation
        services.AddValidatorsFromAssembly(assembly);

        // Serviços de análise financeira
        services.AddScoped<IFinancialContextService, FinancialContextService>();
        services.AddScoped<IHealthScoreService, HealthScoreService>();
        services.AddScoped<IAvatarService, AvatarService>();

        // Autenticação em dois fatores
        services.AddScoped<ITwoFactorCodeVerifier, TwoFactorCodeVerifier>();
        services.AddScoped<IAuthSessionService, AuthSessionService>();

        // Importação de extratos
        services.AddScoped<IStatementImportService, StatementImportService>();
        services.AddScoped<IImportDeduplicationService, ImportDeduplicationService>();
        services.AddScoped<ITransferMatchingService, TransferMatchingService>();
        services.AddScoped<IDashboardCacheInvalidator, DashboardCacheInvalidator>();
        services.AddScoped<IAccountReconciliationService, AccountReconciliationService>();

        // IA: cota diária por usuário (o relógio é injetado para os testes controlarem a virada do dia)
        services.TryAddSingleton(TimeProvider.System);
        services.AddScoped<IAiQuotaService, AiQuotaService>();

        //Goals
        services.AddScoped<IGoalProgressService, GoalProgressService>();

        return services;
    }
}
