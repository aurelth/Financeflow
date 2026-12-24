using FinanceFlow.Application.Common.Interfaces;
using FinanceFlow.Domain.Interfaces;
using FinanceFlow.Infrastructure.AI;
using FinanceFlow.Infrastructure.Auth;
using FinanceFlow.Infrastructure.Caching;
using FinanceFlow.Infrastructure.Email;
using FinanceFlow.Infrastructure.Localization;
using FinanceFlow.Infrastructure.Messaging;
using FinanceFlow.Infrastructure.Parsing;
using FinanceFlow.Infrastructure.Persistence.Context;
using FinanceFlow.Infrastructure.Persistence.Repositories;
using FinanceFlow.Infrastructure.Storage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using StackExchange.Redis;

namespace FinanceFlow.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        // EF Core + PostgreSQL
        services.AddDbContext<FinanceFlowDbContext>(options =>
            options.UseNpgsql(
                configuration.GetConnectionString("DefaultConnection"),
                npgsql => npgsql.MigrationsAssembly(
                    typeof(FinanceFlowDbContext).Assembly.FullName)));

        // Redis
        services.AddSingleton<IConnectionMultiplexer>(_ =>
            ConnectionMultiplexer.Connect(
                configuration["Redis:ConnectionString"]!));

        // Repositórios
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<ITwoFactorRecoveryCodeRepository, TwoFactorRecoveryCodeRepository>();
        services.AddScoped<ICategoryRepository, CategoryRepository>();
        services.AddScoped<ISubcategoryRepository, SubcategoryRepository>();
        services.AddScoped<ITransactionRepository, TransactionRepository>();
        services.AddScoped<IBudgetRepository, BudgetRepository>();
        services.AddScoped<IReportRepository, ReportRepository>();
        services.AddScoped<INotificationRepository, NotificationRepository>();
        services.AddScoped<IPasswordResetTokenRepository, PasswordResetTokenRepository>();
        services.AddScoped<INotificationPreferencesRepository, NotificationPreferencesRepository>();
        services.AddScoped<IBankImportRepository, BankImportRepository>();
        services.AddScoped<IGoalRepository, GoalRepository>();
        services.AddScoped<IAccountRepository, AccountRepository>();
        services.AddScoped<ITransferRepository, TransferRepository>();
        services.AddScoped<ICategoryRuleRepository, CategoryRuleRepository>();
        services.AddScoped<IAiUsageRepository, AiUsageRepository>();
        services.AddScoped<IDismissedRecurrenceRepository, DismissedRecurrenceRepository>();
        services.AddScoped<IOnboardingRepository, OnboardingRepository>();
        services.AddSingleton<IAccountKeyHasher, AccountKeyHasher>();

        // Caching
        services.AddScoped<ICacheService, RedisCacheService>();

        // Serviços de Auth
        services.AddScoped<ITokenService, JwtTokenService>();
        services.AddScoped<IPasswordService, PasswordService>();
        services.AddScoped<IRefreshTokenService, RefreshTokenService>();

        // 2FA (TOTP)
        services.AddSingleton<ITotpService, TotpService>();
        services.AddSingleton<ITwoFactorCrypto, TwoFactorCrypto>();
        services.AddScoped<ITwoFactorChallengeService, TwoFactorChallengeService>();
        services.AddScoped<ITwoFactorPolicy, TwoFactorPolicy>();

        // Serviços de Storage
        services.AddScoped<IAttachmentService, LocalAttachmentService>();

        // Email (Brevo, pela API HTTP)
        services.AddHttpClient<IEmailService, BrevoEmailService>(client =>
        {
            client.BaseAddress = new Uri(BrevoEmailService.BaseAddress);
            client.Timeout = TimeSpan.FromSeconds(30);
            client.DefaultRequestHeaders.Accept.ParseAdd("application/json");
        });

        // Messaging
        services.AddSingleton<IEventPublisher, KafkaEventPublisher>();

        // Parser OFX
        services.AddScoped<IOFXParserService, OFXParserService>();

        // Language
        services.AddScoped<ILanguageService, LanguageService>();

        // IA - Assistente Financeiro
        services.Configure<FinanceFlow.Application.Services.Ai.AiOptions>(
            configuration.GetSection(FinanceFlow.Application.Services.Ai.AiOptions.SectionName));
        services.AddScoped<IAnthropicService, AnthropicService>();        

        return services;
    }
}
