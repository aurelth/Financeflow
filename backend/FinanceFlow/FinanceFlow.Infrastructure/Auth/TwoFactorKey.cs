using Microsoft.Extensions.Configuration;

namespace FinanceFlow.Infrastructure.Auth;

internal static class TwoFactorKey
{
    public const string ConfigKey = "TwoFactor:EncryptionKey";

    /// <summary>Chave mestra de 32 bytes (base64) ou null se ausente/inválida.</summary>
    public static byte[]? TryGet(IConfiguration configuration)
    {
        var raw = configuration[ConfigKey];
        if (string.IsNullOrWhiteSpace(raw))
            return null;

        try
        {
            var bytes = Convert.FromBase64String(raw.Trim());
            return bytes.Length == 32 ? bytes : null;
        }
        catch (FormatException)
        {
            return null;
        }
    }
}
