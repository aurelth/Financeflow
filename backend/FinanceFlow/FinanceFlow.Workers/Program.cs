using Confluent.Kafka;
using Confluent.Kafka.Admin;
using FinanceFlow.Workers;
using FinanceFlow.Workers.Jobs;
using FinanceFlow.Workers.Services;
using FinanceFlow.Infrastructure.Observability;
using Quartz;
using Sentry;
using Sentry.Serilog;
using Serilog;
using Serilog.Events;
using StackExchange.Redis;

var builder = Host.CreateApplicationBuilder(args);

// Sentry: relata os erros (nível Error). Sem DSN ("Sentry:Dsn") fica desligado.
// O SDK precisa iniciar antes do Serilog. Ao encerrar, o "using" descarrega o que ainda estiver na fila.
// A versão (release) vem da variável SENTRY_RELEASE, definida na imagem Docker com o commit do deploy.
var sentryDsn = builder.Configuration["Sentry:Dsn"];
using var sentry = string.IsNullOrWhiteSpace(sentryDsn)
    ? null
    : SentrySdk.Init(options =>
    {
        options.Dsn = sentryDsn;
        options.Environment = builder.Environment.EnvironmentName;
        SentrySetup.ApplyDefaults(options);
        options.UseSerilog();
    });

// Serilog
builder.Services.AddSerilog(config =>
{
    config.ReadFrom.Configuration(builder.Configuration);

    if (sentry is not null)
    {
        config.WriteTo.Sentry(o =>
        {
            o.MinimumEventLevel = LogEventLevel.Error;
            // Pistas só de Warning para cima: logs de Information podem trazer dados da pessoa
            o.MinimumBreadcrumbLevel = LogEventLevel.Warning;
        });
    }
});

// HttpClient para a API
builder.Services.AddHttpClient("FinanceFlowApi", client =>
{
    client.BaseAddress = new Uri(builder.Configuration["Api:BaseUrl"]!);
    client.Timeout = TimeSpan.FromSeconds(30);
});

// Redis
builder.Services.AddSingleton<IConnectionMultiplexer>(_ =>
    ConnectionMultiplexer.Connect(builder.Configuration["Redis:ConnectionString"]!));

// Serviços do Worker
builder.Services.AddSingleton<ApiAuthService>();
builder.Services.AddSingleton<BudgetAlertService>();
builder.Services.AddSingleton<ReportGeneratorService>();
builder.Services.AddSingleton<NotificationDispatchService>();
builder.Services.AddSingleton<NotificationDeduplicationService>();
builder.Services.AddSingleton<BankImportProcessingService>();

// Quartz
builder.Services.AddQuartz(q =>
{
    // BudgetAlertConsumerJob
    var jobKey = new JobKey("BudgetAlertConsumerJob");
    q.AddJob<BudgetAlertConsumerJob>(opts => opts.WithIdentity(jobKey));
    q.AddTrigger(opts => opts
        .ForJob(jobKey)
        .WithIdentity("BudgetAlertConsumerJob-trigger")
        .WithSimpleSchedule(s => s
            .WithIntervalInSeconds(30)
            .RepeatForever()));

    // ReportConsumerJob
    var reportJobKey = new JobKey("ReportConsumerJob");
    q.AddJob<ReportConsumerJob>(opts => opts.WithIdentity(reportJobKey));
    q.AddTrigger(opts => opts
        .ForJob(reportJobKey)
        .WithIdentity("ReportConsumerJob-trigger")
        .WithSimpleSchedule(s => s
            .WithIntervalInSeconds(5)
            .RepeatForever()));

    // MonthlyReportJob
    var monthlyReportJobKey = new JobKey("MonthlyReportJob");
    q.AddJob<MonthlyReportJob>(opts => opts.WithIdentity(monthlyReportJobKey));
    q.AddTrigger(opts => opts
        .ForJob(monthlyReportJobKey)
        .WithIdentity("MonthlyReportJob-trigger")
        .WithCronSchedule("0 0 1 * * ?",
            x => x.InTimeZone(TimeZoneInfo.Utc)));

    // NotificationConsumerJob
    var notificationJobKey = new JobKey("NotificationConsumerJob");
    q.AddJob<NotificationConsumerJob>(opts => opts.WithIdentity(notificationJobKey));
    q.AddTrigger(opts => opts
        .ForJob(notificationJobKey)
        .WithIdentity("NotificationConsumerJob-trigger")
        .WithSimpleSchedule(s => s
            .WithIntervalInSeconds(10)
            .RepeatForever()));

    // TransactionDueAlertJob — roda a cada hora
    var dueAlertJobKey = new JobKey("TransactionDueAlertJob");
    q.AddJob<TransactionDueAlertJob>(opts => opts.WithIdentity(dueAlertJobKey));
    q.AddTrigger(opts => opts
        .ForJob(dueAlertJobKey)
        .WithIdentity("TransactionDueAlertJob-trigger")
        .WithSimpleSchedule(s => s
            .WithIntervalInHours(1)
            .RepeatForever()));

    // WeeklySummaryJob — roda a cada hora; a API indica quem está na janela de segunda-feira no fuso de cada um
    var weeklySummaryJobKey = new JobKey("WeeklySummaryJob");
    q.AddJob<WeeklySummaryJob>(opts => opts.WithIdentity(weeklySummaryJobKey));
    q.AddTrigger(opts => opts
        .ForJob(weeklySummaryJobKey)
        .WithIdentity("WeeklySummaryJob-trigger")
        .WithSimpleSchedule(s => s
            .WithIntervalInHours(1)
            .RepeatForever()));

    // BankImportConsumerJob
    var bankImportJobKey = new JobKey("BankImportConsumerJob");
    q.AddJob<BankImportConsumerJob>(opts => opts.WithIdentity(bankImportJobKey));
    q.AddTrigger(opts => opts
        .ForJob(bankImportJobKey)
        .WithIdentity("BankImportConsumerJob-trigger")
        .WithSimpleSchedule(s => s
            .WithIntervalInSeconds(10)
            .RepeatForever()));

    // HeartbeatJob — sinal de vida lido pelo HEALTHCHECK do container (Dockerfile.Workers)
    var heartbeatJobKey = new JobKey("HeartbeatJob");
    q.AddJob<HeartbeatJob>(opts => opts.WithIdentity(heartbeatJobKey));
    q.AddTrigger(opts => opts
        .ForJob(heartbeatJobKey)
        .WithIdentity("HeartbeatJob-trigger")
        .WithSimpleSchedule(s => s
            .WithIntervalInSeconds(15)
            .RepeatForever()));
});

builder.Services.AddQuartzHostedService(q => q.WaitForJobsToComplete = true);
builder.Services.AddHostedService<Worker>();

var host = builder.Build();

// Aparece no log de inicialização (docker logs) e confirma se o DSN foi lido
host.Services.GetRequiredService<ILoggerFactory>().CreateLogger("Sentry")
    .LogInformation("Sentry {Status}", sentry is null ? "desligado" : "ligado");

// Garante que os tópicos Kafka existem antes de iniciar
var bootstrapServers = builder.Configuration["Kafka:BootstrapServers"]!;
var topics = new[]
{
    builder.Configuration["Kafka:Topics:TransactionCreated"]  ?? "finance.transactions.created",
    builder.Configuration["Kafka:Topics:BudgetAlerts"]        ?? "finance.budget.alerts",
    builder.Configuration["Kafka:Topics:NotificationsCreated"] ?? "finance.notifications.created",
    builder.Configuration["Kafka:Topics:ReportsRequested"]    ?? "finance.reports.requested",
};

using var adminClient = new AdminClientBuilder(
    new AdminClientConfig { BootstrapServers = bootstrapServers }).Build();

foreach (var topic in topics)
{
    try
    {
        await adminClient.CreateTopicsAsync(new[]
        {
            new TopicSpecification
            {
                Name              = topic,
                NumPartitions     = 1,
                ReplicationFactor = 1,
            }
        });
    }
    catch (CreateTopicsException ex)
        when (ex.Results[0].Error.Code == ErrorCode.TopicAlreadyExists)
    {
        // Tópico já existe — ignorar 
    } 
}

host.Run();
