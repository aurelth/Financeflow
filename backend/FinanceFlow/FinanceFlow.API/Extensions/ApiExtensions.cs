using FinanceFlow.API.Hubs;
using FinanceFlow.API.Services;
using FinanceFlow.Application.Common.Interfaces;
using FinanceFlow.Infrastructure.Auth;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using System.Text;

namespace FinanceFlow.API.Extensions;

public static class ApiExtensions
{
    public static IServiceCollection AddApiServices(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.AddControllers()
            .AddJsonOptions(options =>
            {
                options.JsonSerializerOptions.Converters.Add(
                    new System.Text.Json.Serialization.JsonStringEnumConverter());
            });
        services.AddEndpointsApiExplorer();
        services.AddHttpContextAccessor();
        services.AddSignalR();

        // Registro do serviço de hub de notificações
        services.AddScoped<INotificationHubService, NotificationHubService>();

        // CORS
        services.AddCors(options =>
        {
            options.AddPolicy("AllowFrontend", policy =>
            {
                policy
                    .WithOrigins(
                        "http://localhost:3000",
                        "https://localhost:3000")
                    .AllowAnyHeader()
                    .AllowAnyMethod()
                    .AllowCredentials();
            });
        });
        
        services
            .AddAuthentication(options =>
            {
                options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
                options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
            })
            .AddJwtBearer(options =>
            {                              
                var secret = configuration["Jwt:Secret"]
                    ?? throw new InvalidOperationException("Jwt:Secret não configurado.");
                var issuer = configuration["Jwt:Issuer"]
                    ?? throw new InvalidOperationException("Jwt:Issuer não configurado.");
                var audience = configuration["Jwt:Audience"]
                    ?? throw new InvalidOperationException("Jwt:Audience não configurado.");

                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(
                        Encoding.UTF8.GetBytes(secret)),
                    ValidateIssuer = true,
                    ValidIssuer = issuer,
                    ValidateAudience = true,
                    ValidAudience = audience,
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.Zero,                    
                    RoleClaimType = "role",
                };
            });

        // Policy de Admin
        services.AddAuthorization(options =>
        {
            // Admin + (quando a regra está ligada e o recurso configurado) sessão iniciada com 2FA (claim "mfa").
            // Um Admin sem 2FA ainda faz login, mas recebe 403 aqui até configurar o 2FA.
            options.AddPolicy("RequireAdmin", policy =>
                policy.RequireAssertion(context =>
                    context.User.HasClaim("role", "Admin")
                    && (!TwoFactorPolicy.IsEnforcedForAdmins(configuration)
                        || context.User.HasClaim("mfa", "true"))));

            // Endpoints internos do Worker: só o JWT de serviço (role "service"), nunca um usuário comum
            options.AddPolicy("RequireService", policy =>
                policy.RequireClaim("role", "service"));
        });

        return services;
    }

    public static WebApplication MapHubs(this WebApplication app)
    {
        app.MapHub<ReportHub>("/hubs/reports");
        app.MapHub<NotificationHub>("/hubs/notifications");
        return app;
    }
}
