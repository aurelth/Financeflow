using FinanceFlow.Application.Common.Interfaces;
using FinanceFlow.Infrastructure.Persistence.Context;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using StackExchange.Redis;
using System.Text;
using Testcontainers.PostgreSql;
using Testcontainers.Redis;

namespace FinanceFlow.IntegrationTests;

public class FinanceFlowWebApplicationFactory
    : WebApplicationFactory<Program>, IAsyncLifetime
{
    private const string TestJwtSecret = "integration-test-secret-key-min32chars!!";

    private readonly RedisContainer _redisContainer = new RedisBuilder("redis:7.2-alpine")
        .Build();

    // Mesma versão da produção: a busca sem diferenciar maiúsculas depende do PostgreSQL 18
    private readonly PostgreSqlContainer _dbContainer = new PostgreSqlBuilder("postgres:18")
        .Build();

    public async Task InitializeAsync()
    {
        await Task.WhenAll(
            _dbContainer.StartAsync(),
            _redisContainer.StartAsync());
    }

    public new async Task DisposeAsync()
    {
        await Task.WhenAll(
            _dbContainer.StopAsync(),
            _redisContainer.StopAsync());
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.ConfigureAppConfiguration((_, config) =>
        {
            config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Secret"] = TestJwtSecret,
                ["Jwt:Issuer"] = "FinanceFlow",
                ["Jwt:Audience"] = "FinanceFlowUsers",
                ["Jwt:ExpirationMinutes"] = "15",
                ["Redis:ConnectionString"] = "localhost:6379",
                ["Kafka:BootstrapServers"] = "localhost:9092",
                ["Kafka:GroupId"] = "financeflow-test-group",
                ["Storage:BasePath"] = "storage",
                ["ConnectionStrings:DefaultConnection"] = _dbContainer.GetConnectionString(),
                ["Frontend:BaseUrl"] = "http://localhost:3000",
                ["Brevo:ApiKey"] = "test-key-noop",
                ["Brevo:FromEmail"] = "test@financeflow.com",
                ["Brevo:FromName"] = "FinanceFlow Test",
                ["IpRateLimiting:EnableEndpointRateLimiting"] = "false",
                ["IpRateLimiting:StackBlockedRequests"] = "false",
                ["IpRateLimiting:GeneralRules:0:Period"] = "1h",
                ["IpRateLimiting:GeneralRules:0:Limit"] = "10000",
                ["IpRateLimiting:GeneralRules:1:Period"] = "1h",
                ["IpRateLimiting:GeneralRules:1:Limit"] = "10000",
                ["IpRateLimiting:GeneralRules:2:Period"] = "1h",
                ["IpRateLimiting:GeneralRules:2:Limit"] = "10000",
                ["IpRateLimiting:GeneralRules:3:Period"] = "1h",
                ["IpRateLimiting:GeneralRules:3:Limit"] = "10000",
                // reset-password (índice 4) e a regra geral "*" de 20 req/s (índice 5): os testes rodam em
                // paralelo e partem todos do mesmo IP, então sem isto o CI devolve 429 de forma intermitente
                ["IpRateLimiting:GeneralRules:4:Period"] = "1h",
                ["IpRateLimiting:GeneralRules:4:Limit"] = "10000",
                ["IpRateLimiting:GeneralRules:5:Period"] = "1h",
                ["IpRateLimiting:GeneralRules:5:Limit"] = "1000000",
                // Credenciais do Admin de teste
                ["AdminSeed:Name"] = "Admin Teste",
                ["AdminSeed:Email"] = "admin@financeflow.com",
                ["AdminSeed:Password"] = "Admin@123456",
                ["Anthropic:ApiKey"] = "test-key-noop",
                ["Anthropic:Model"] = "claude-sonnet-4-20250514",
                ["Anthropic:MaxTokens"] = "1024",
                // Cota pequena para os testes esgotarem o limite sem dezenas de chamadas
                ["Ai:DailyLimit"] = "3",
            });
        });

        builder.ConfigureServices(services =>
        {
            // Remove e reregistra o DbContext com TestContainers
            var dbDescriptor = services.SingleOrDefault(d =>
                d.ServiceType == typeof(DbContextOptions<FinanceFlowDbContext>));
            if (dbDescriptor != null)
                services.Remove(dbDescriptor);

            services.AddDbContext<FinanceFlowDbContext>(options =>
                options.UseNpgsql(_dbContainer.GetConnectionString()));

            // Substitui o Redis pelo container de teste
            var redisDescriptor = services.SingleOrDefault(d =>
                d.ServiceType == typeof(IConnectionMultiplexer));
            if (redisDescriptor != null)
                services.Remove(redisDescriptor);

            services.AddSingleton<IConnectionMultiplexer>(_ =>
                ConnectionMultiplexer.Connect(_redisContainer.GetConnectionString()));

            // Substitui o Kafka publisher por NoOp
            var kafkaDescriptor = services.SingleOrDefault(d =>
                d.ServiceType == typeof(IEventPublisher));
            if (kafkaDescriptor != null)
                services.Remove(kafkaDescriptor);

            services.AddSingleton<IEventPublisher, NoOpEventPublisher>();

            // Substitui o EmailService por NoOp
            var emailDescriptor = services.SingleOrDefault(d =>
                d.ServiceType == typeof(IEmailService));
            if (emailDescriptor != null)
                services.Remove(emailDescriptor);

            services.AddScoped<IEmailService, NoOpEmailService>();

            // Substitui o AnthropicService por NoOp nos testes
            var anthropicDescriptor = services.SingleOrDefault(d =>
                d.ServiceType == typeof(IAnthropicService));
            if (anthropicDescriptor != null)
                services.Remove(anthropicDescriptor);

            services.AddSingleton<AiReplyStub>();
            services.AddScoped<IAnthropicService, NoOpAnthropicService>();

            // Sobrescreve parâmetros de validação do JWT
            services.PostConfigure<JwtBearerOptions>(
                JwtBearerDefaults.AuthenticationScheme, options =>
                {
                    options.TokenValidationParameters = new TokenValidationParameters
                    {
                        ValidateIssuerSigningKey = true,
                        IssuerSigningKey = new SymmetricSecurityKey(
                            Encoding.UTF8.GetBytes(TestJwtSecret)),
                        ValidateIssuer = true,
                        ValidIssuer = "FinanceFlow",
                        ValidateAudience = true,
                        ValidAudience = "FinanceFlowUsers",
                        ValidateLifetime = true,
                        ClockSkew = TimeSpan.Zero
                    };
                });

            // Aplica migrations — SEMPRE por último
            var sp = services.BuildServiceProvider();
            using var scope = sp.CreateScope();
            var db = scope.ServiceProvider
                .GetRequiredService<FinanceFlowDbContext>();
            db.Database.Migrate();
        });

        builder.UseEnvironment("Testing");
    }    
}
