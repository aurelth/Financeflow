using System.Collections.Concurrent;
using System.Text.RegularExpressions;
using Sentry;

namespace FinanceFlow.Infrastructure.Observability;

/// <summary>
/// Regras do Sentry compartilhadas pela API e pelos Workers.
/// O Sentry só é ligado quando existe um DSN (configuração "Sentry:Dsn"); sem DSN nada é enviado.
/// Privacidade: nenhum dado pessoal padrão do SDK é enviado, e e-mails que apareçam dentro de mensagens
/// de erro (ex.: violação de chave única do SQL Server) são mascarados antes do envio.
/// </summary>
public static class SentrySetup
{
    // Mesmo erro, mesmo lugar: manda no máximo 1 vez a cada 10 min.
    // Protege a cota do plano gratuito quando algo falha em laço (ex.: Kafka fora do ar, com o consumidor tentando a cada 10 s).
    private static readonly TimeSpan RepeatWindow = TimeSpan.FromMinutes(10);
    private const int MaxTrackedErrors = 500;
    private const string RequestLoggingSource = "Serilog.AspNetCore.RequestLoggingMiddleware";
    private static readonly ConcurrentDictionary<string, DateTime> LastSent = new();

    private static readonly HashSet<string> IpHeaders = new(StringComparer.OrdinalIgnoreCase)
    {
        "X-Forwarded-For", "X-Real-IP", "Forwarded", "True-Client-IP", "CF-Connecting-IP", "X-Client-IP", "X-Cluster-Client-IP",
    };

    private static readonly Regex EmailPattern = new(
        @"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}",
        RegexOptions.Compiled,
        TimeSpan.FromMilliseconds(100));

    /// <summary>Aplica as regras comuns. Quem chama define o DSN e o ambiente.</summary>
    public static void ApplyDefaults(SentryOptions options)
    {
        // Sem IP, cookies, cabeçalhos de autenticação nem dados da pessoa
        options.SendDefaultPii = false;

        // Só vale o que o código registra como Error. Respostas 5xx de chamadas externas já são logadas pelo próprio código
        options.CaptureFailedRequests = false;

        options.SetBeforeSend((sentryEvent, _) => Filter(sentryEvent));
        options.SetBeforeBreadcrumb((breadcrumb, _) => MaskBreadcrumb(breadcrumb));
    }

    /// <summary>Devolve o evento (já higienizado) ou null quando ele não deve ser enviado.</summary>
    public static SentryEvent? Filter(SentryEvent sentryEvent)
    {
        // Cliente que fechou a conexão no meio da requisição: não é falha do sistema
        if (sentryEvent.Exception is OperationCanceledException)
            return null;

        // O registro automático de requisições loga todo 5xx como Error ("HTTP POST /x responded 500"), mas o erro real
        // já foi enviado com o stack trace pelo log da exceção. Sem este filtro cada 500 gastaria 2 eventos da cota.
        if (sentryEvent.Logger == RequestLoggingSource)
            return null;

        ScrubRequest(sentryEvent);
        MaskEmails(sentryEvent);

        return ShouldSend(sentryEvent) ? sentryEvent : null;
    }

    // Os filtros das telas (busca, valores, datas) viajam na query string; o caminho da requisição basta para achar o erro.
    // O IP da pessoa viaja nos cabeçalhos que o Nginx (proxy) acrescenta; o SDK não os remove sozinho.
    private static void ScrubRequest(SentryEvent sentryEvent)
    {
        if (sentryEvent.Request is not { } request) return;

        request.QueryString = null;

        foreach (var name in new List<string>(request.Headers.Keys))
        {
            if (IpHeaders.Contains(name))
                request.Headers.Remove(name);
        }

        if (request.Url is { } url)
        {
            var queryStart = url.IndexOf('?');
            if (queryStart >= 0)
                request.Url = url[..queryStart];
        }
    }

    private static bool ShouldSend(SentryEvent sentryEvent)
    {
        var exception = sentryEvent.Exception;
        var site = exception?.TargetSite;
        var key = string.Join('|',
            exception?.GetType().FullName,
            site?.DeclaringType?.FullName,
            site?.Name,
            sentryEvent.Logger,
            sentryEvent.Message?.Message);

        var now = DateTime.UtcNow;
        if (LastSent.Count > MaxTrackedErrors)
            LastSent.Clear();

        var allowed = false;
        LastSent.AddOrUpdate(
            key,
            _ => { allowed = true; return now; },
            (_, last) =>
            {
                if (now - last < RepeatWindow) return last;
                allowed = true;
                return now;
            });

        return allowed;
    }

    private static void MaskEmails(SentryEvent sentryEvent)
    {
        if (sentryEvent.Message is { } message)
        {
            message.Message = Mask(message.Message);
            message.Formatted = Mask(message.Formatted);
        }

        if (sentryEvent.SentryExceptions is { } exceptions)
        {
            foreach (var exception in exceptions)
                exception.Value = Mask(exception.Value);
        }

        foreach (var (name, value) in sentryEvent.Extra.ToArray())
        {
            if (value is string text)
                sentryEvent.SetExtra(name, Mask(text));
        }

        foreach (var (name, value) in sentryEvent.Tags.ToArray())
        {
            if (value is not null)
                sentryEvent.SetTag(name, Mask(value)!);
        }
    }

    // As pistas (breadcrumbs) são as mensagens de log anteriores ao erro; também podem citar e-mails
    private static Breadcrumb MaskBreadcrumb(Breadcrumb breadcrumb)
    {
        var data = breadcrumb.Data?.ToDictionary(item => item.Key, item => Mask(item.Value) ?? string.Empty);

        return new Breadcrumb(
            Mask(breadcrumb.Message) ?? string.Empty,
            breadcrumb.Type ?? "default",
            data,
            breadcrumb.Category,
            breadcrumb.Level);
    }

    private static string? Mask(string? value)
    {
        if (string.IsNullOrEmpty(value)) return value;

        try
        {
            return EmailPattern.Replace(value, "[email]");
        }
        catch (RegexMatchTimeoutException)
        {
            return "[texto removido]";
        }
    }
}
