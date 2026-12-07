using AspNetCoreRateLimit;
using FinanceFlow.API.Extensions;
using FinanceFlow.API.Middlewares;
using FinanceFlow.Application;
using FinanceFlow.Infrastructure;
using FinanceFlow.Infrastructure.Persistence;
using FinanceFlow.Infrastructure.Observability;
using FinanceFlow.Infrastructure.Persistence.Context;
using Sentry;
using Sentry.Serilog;
using Serilog;
using Serilog.Events;
using System.IdentityModel.Tokens.Jwt;

var builder = WebApplication.CreateBuilder(args);

// Sentry: relata os erros inesperados (nível Error). Sem DSN ("Sentry:Dsn") fica desligado, como em desenvolvimento e nos testes.
// A versão (release) vem da variável SENTRY_RELEASE, definida na imagem Docker com o commit do deploy.
builder.WebHost.UseSentry(options =>
{
    // Sem DSN a string vazia desliga o SDK. Nulo faria a API nem subir (desenvolvimento, CI e testes não têm DSN)
    options.Dsn ??= string.Empty;
    SentrySetup.ApplyDefaults(options);
    options.Environment = builder.Environment.EnvironmentName;
    options.UseSerilog();
});

// Serilog
builder.Host.UseSerilog((ctx, lc) => lc
    .ReadFrom.Configuration(ctx.Configuration)
    .WriteTo.Sentry(o =>
    {
        o.MinimumEventLevel = LogEventLevel.Error;
        // Pistas só de Warning para cima: logs de Information podem trazer dados da pessoa
        o.MinimumBreadcrumbLevel = LogEventLevel.Warning;
    }));

// Desativa o mapeamento automático de claims do JWT
JwtSecurityTokenHandler.DefaultInboundClaimTypeMap.Clear();
JwtSecurityTokenHandler.DefaultMapInboundClaims = false;

builder.Services.Configure<RouteOptions>(options =>
    options.LowercaseUrls = true);

// Extensions
builder.Services
    .AddApplication()
    .AddInfrastructure(builder.Configuration)
    .AddApiServices(builder.Configuration)
    .AddSwaggerServices()
    .AddHealthCheckServices(builder.Configuration)
    .AddRateLimitServices(builder.Configuration);

var app = builder.Build();

// Aparece no log de inicialização (docker logs) e confirma se o DSN foi lido
app.Logger.LogInformation("Sentry {Status}", SentrySdk.IsEnabled ? "ligado" : "desligado");

// Middlewares
app.UseIpRateLimiting();
app.UseSerilogRequestLogging();
app.UseMiddleware<ExceptionHandlingMiddleware>();
app.UseCors("AllowFrontend");

app.UseSwagger();
app.UseSwaggerUI(c =>
{
    c.SwaggerEndpoint("/swagger/v1/swagger.json", "FinanceFlow API v1");
    c.RoutePrefix = string.Empty; // Swagger to root: http://localhost:5000
});

app.UseHttpsRedirection();
app.UseAuthentication();

// Nos erros do Sentry a pessoa aparece só pelo id (sem e-mail nem nome)
app.Use(async (context, next) =>
{
    var userId = context.User.FindFirst("sub")?.Value;
    if (userId is not null)
        SentrySdk.ConfigureScope(scope => scope.User = new SentryUser { Id = userId });

    await next();
});

app.UseAuthorization();
app.MapControllers();
app.MapHealthChecks("/health");
app.MapHubs();

// Seed
using (var scope = app.Services.CreateScope())
{
    var context = scope.ServiceProvider
        .GetRequiredService<FinanceFlowDbContext>();
    var logger = scope.ServiceProvider
        .GetRequiredService<ILogger<Program>>();
    await DbSeeder.SeedAsync(context, logger, app.Configuration);
}

// Serve avatares estáticos
var avatarStoragePath = builder.Configuration["Avatar:StoragePath"] ?? "storage/avatars";
var avatarFullPath = Path.Combine(Directory.GetCurrentDirectory(), avatarStoragePath);
Directory.CreateDirectory(avatarFullPath);

app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new Microsoft.Extensions.FileProviders.PhysicalFileProvider(avatarFullPath),
    RequestPath = "/uploads/avatars"
});

app.Run();

public partial class Program { }
