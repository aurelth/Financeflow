using FinanceFlow.Domain.Interfaces;
using Microsoft.Extensions.Configuration;
using OtpNet;

namespace FinanceFlow.Infrastructure.Auth;

public class TotpService(IConfiguration configuration) : ITotpService
{
    private const int StepSeconds = 30;
    private const int Digits = 6;

    public string GenerateSecret() =>
        Base32Encoding.ToString(KeyGeneration.GenerateRandomKey(20));

    public string BuildOtpAuthUri(string accountEmail, string secret)
    {
        var issuer = configuration["TwoFactor:Issuer"];
        if (string.IsNullOrWhiteSpace(issuer))
            issuer = "FinanceFlow";

        var label = Uri.EscapeDataString($"{issuer}:{accountEmail}");

        return $"otpauth://totp/{label}?secret={secret}&issuer={Uri.EscapeDataString(issuer)}" +
               $"&algorithm=SHA1&digits={Digits}&period={StepSeconds}";
    }

    public bool TryVerify(string secret, string code, out long matchedStep)
    {
        matchedStep = 0;

        byte[] key;
        try
        {
            key = Base32Encoding.ToBytes(secret);
        }
        catch (ArgumentException)
        {
            return false;
        }

        var totp = new Totp(key, step: StepSeconds, mode: OtpHashMode.Sha1, totpSize: Digits);

        // Tolera 1 passo de diferença de relógio (±30 s)
        return totp.VerifyTotp(code, out matchedStep, new VerificationWindow(previous: 1, future: 1));
    }
}
