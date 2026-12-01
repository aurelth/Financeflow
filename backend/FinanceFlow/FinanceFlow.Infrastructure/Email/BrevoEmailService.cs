using System.Net.Http.Json;
using FinanceFlow.Application.Common.Interfaces;
using FinanceFlow.Application.DTOs.WeeklySummary;
using FinanceFlow.Application.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace FinanceFlow.Infrastructure.Email;

/// <summary>
/// Envio de e-mails transacionais pela API HTTP do Brevo (POST /v3/smtp/email).
/// Configuração: Brevo:ApiKey, Brevo:FromEmail (remetente verificado, em domínio autenticado) e Brevo:FromName.
/// </summary>
public class BrevoEmailService(
    HttpClient httpClient,
    IConfiguration configuration,
    ILogger<BrevoEmailService> logger
) : IEmailService
{
    /// <summary>Endereço base da API v3 (usado no registro do HttpClient).</summary>
    public const string BaseAddress = "https://api.brevo.com/v3/";

    private const string SendPath = "smtp/email";

    // O corpo de erro do Brevo é um JSON curto ({ "code": "...", "message": "..." }); só o começo vai para o log
    private const int MaxLoggedBodyLength = 300;

    public async Task SendPasswordResetEmailAsync(
        string toEmail,
        string toName,
        string resetLink,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var result = await SendAsync(
                toEmail,
                toName,
                EmailTemplates.PasswordResetSubject,
                EmailTemplates.PasswordResetHtml(toName, resetLink),
                EmailTemplates.PasswordResetPlain(toName, resetLink),
                cancellationToken);

            if (result.Succeeded)
            {
                logger.LogInformation("Email de redefinição enviado para {Email}", toEmail);
                return;
            }

            logger.LogError(
                "Erro ao enviar email de redefinição para {Email}: {StatusCode} {Detail}",
                toEmail, (int)result.StatusCode, result.Detail);
        }
        catch (Exception ex) when (!cancellationToken.IsCancellationRequested)
        {
            // A resposta do "esqueci a senha" não pode mudar conforme o envio dê certo ou errado
            // (revelaria se o e-mail existe): a falha vai só para o log
            logger.LogError(ex, "Falha ao enviar email de redefinição para {Email}", toEmail);
        }
    }

    public async Task SendWeeklySummaryEmailAsync(
        string toEmail,
        string toName,
        WeeklySummaryDto summary,
        string dashboardUrl,
        string settingsUrl,
        CancellationToken cancellationToken = default)
    {
        var result = await SendAsync(
            toEmail,
            toName,
            WeeklySummaryText.Subject(summary),
            EmailTemplates.WeeklySummaryHtml(toName, summary, dashboardUrl, settingsUrl),
            EmailTemplates.WeeklySummaryPlain(toName, summary, dashboardUrl, settingsUrl),
            cancellationToken);

        if (!result.Succeeded)
        {
            logger.LogError(
                "Erro ao enviar resumo semanal para {Email}: {StatusCode} {Detail}",
                toEmail, (int)result.StatusCode, result.Detail);

            // Ao contrário do e-mail de senha, aqui a falha sobe: o Worker só marca o resumo como enviado se der certo
            throw new InvalidOperationException(
                $"O Brevo recusou o envio do resumo semanal ({(int)result.StatusCode}).");
        }

        logger.LogInformation("Resumo semanal enviado para {Email}", toEmail);
    }

    private async Task<SendResult> SendAsync(
        string toEmail,
        string toName,
        string subject,
        string htmlContent,
        string textContent,
        CancellationToken cancellationToken)
    {
        var apiKey = Required("Brevo:ApiKey");
        var fromEmail = Required("Brevo:FromEmail");
        var fromName = configuration["Brevo:FromName"];

        var recipient = new Dictionary<string, string> { ["email"] = toEmail };
        if (!string.IsNullOrWhiteSpace(toName))
            recipient["name"] = toName;

        var body = new
        {
            sender = new
            {
                name = string.IsNullOrWhiteSpace(fromName) ? "FinanceFlow" : fromName,
                email = fromEmail,
            },
            to = new[] { recipient },
            subject,
            htmlContent,
            textContent,
        };

        using var request = new HttpRequestMessage(HttpMethod.Post, SendPath)
        {
            Content = JsonContent.Create(body),
        };
        request.Headers.Add("api-key", apiKey);

        using var response = await httpClient.SendAsync(request, cancellationToken);

        if (response.IsSuccessStatusCode)
            return new SendResult(true, response.StatusCode, null);

        var detail = await response.Content.ReadAsStringAsync(cancellationToken);
        if (detail.Length > MaxLoggedBodyLength)
            detail = detail[..MaxLoggedBodyLength];

        return new SendResult(false, response.StatusCode, detail);
    }

    private string Required(string key)
    {
        var value = configuration[key];
        return string.IsNullOrWhiteSpace(value)
            ? throw new InvalidOperationException($"{key} não configurado.")
            : value;
    }

    private sealed record SendResult(bool Succeeded, System.Net.HttpStatusCode StatusCode, string? Detail);
}
