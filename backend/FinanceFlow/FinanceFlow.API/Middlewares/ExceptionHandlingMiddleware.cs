using System.Net;
using System.Text.Json;
using FinanceFlow.Application.Common.Exceptions;
using FinanceFlow.Infrastructure.Localization;

namespace FinanceFlow.API.Middlewares;

public class ExceptionHandlingMiddleware(
    RequestDelegate next,
    ILogger<ExceptionHandlingMiddleware> logger)
{
    private static readonly HashSet<string> Supported = ["pt-BR", "en-US", "es-ES", "fr-FR"];

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (Exception ex)
        {
            LogException(context, ex);
            await HandleExceptionAsync(context, ex);
        }
    }

    // Respostas normais da API (validação, não encontrado, sem permissão, cota) ficam como Warning.
    // Só o que é falha de verdade sai como Error, e é isso que o Sentry recebe.
    private void LogException(HttpContext context, Exception ex)
    {
        switch (ex)
        {
            case ValidationException or NotFoundException or UnauthorizedException or QuotaExceededException:
                logger.LogWarning(ex, "Handled exception ({ExceptionType}): {Message}", ex.GetType().Name, ex.Message);
                break;

            case OperationCanceledException when context.RequestAborted.IsCancellationRequested:
                logger.LogInformation("Request cancelled by the client: {Method} {Path}",
                    context.Request.Method, context.Request.Path);
                break;

            default:
                logger.LogError(ex, "Unhandled exception: {Message}", ex.Message);
                break;
        }
    }

    private static Task HandleExceptionAsync(HttpContext context, Exception ex)
    {
        context.Response.ContentType = "application/json";

        // Detecta idioma do header
        var language = DetectLanguage(context);

        if (ex is ValidationException validationEx)
        {
            context.Response.StatusCode = (int)HttpStatusCode.UnprocessableEntity;
            var validationResponse = JsonSerializer.Serialize(new
            {
                status = (int)HttpStatusCode.UnprocessableEntity,
                message = validationEx.Errors.Count == 0
                    ? validationEx.Message
                    : Messages.Get(Messages.ValidationError, language),
                errors = validationEx.Errors,
                traceId = context.TraceIdentifier,
            });
            return context.Response.WriteAsync(validationResponse);
        }

        if (ex is QuotaExceededException quotaEx)
        {
            context.Response.StatusCode = (int)HttpStatusCode.TooManyRequests;
            context.Response.Headers.RetryAfter = Math.Max(
                1, (int)(quotaEx.ResetsAtUtc - DateTime.UtcNow).TotalSeconds).ToString();
            return context.Response.WriteAsync(JsonSerializer.Serialize(new
            {
                status = (int)HttpStatusCode.TooManyRequests,
                message = quotaEx.Message,
                limit = quotaEx.Limit,
                resetsAtUtc = quotaEx.ResetsAtUtc,
                traceId = context.TraceIdentifier,
            }));
        }

        var (statusCode, message) = ex switch
        {
            NotFoundException => (HttpStatusCode.NotFound, ex.Message),
            UnauthorizedException => (HttpStatusCode.Unauthorized, Messages.Get(Messages.Unauthorized, language)),
            _ => (HttpStatusCode.InternalServerError, Messages.Get(Messages.InternalError, language)),
        };

        context.Response.StatusCode = (int)statusCode;
        var response = JsonSerializer.Serialize(new
        {
            status = (int)statusCode,
            message,
            traceId = context.TraceIdentifier,
        });
        return context.Response.WriteAsync(response);
    }

    // Detecta idioma do header Accept-Language
    private static string DetectLanguage(HttpContext context)
    {
        var header = context.Request.Headers["Accept-Language"].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(header)) return "en-US";
        var primary = header.Split(',')[0].Split(';')[0].Trim();
        return Supported.Contains(primary) ? primary : "en-US";
    }
}
