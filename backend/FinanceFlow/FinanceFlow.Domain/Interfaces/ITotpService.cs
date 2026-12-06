namespace FinanceFlow.Domain.Interfaces;

public interface ITotpService
{
    /// <summary>Gera um segredo aleatório de 160 bits, em base32.</summary>
    string GenerateSecret();

    /// <summary>URI otpauth:// usada para montar o QR code do app autenticador.</summary>
    string BuildOtpAuthUri(string accountEmail, string secret);

    /// <summary>
    /// Valida um código TOTP de 6 dígitos (tolera 1 passo de 30 s para trás e para frente).
    /// <paramref name="matchedStep"/> é o passo de tempo que casou, usado contra reutilização.
    /// </summary>
    bool TryVerify(string secret, string code, out long matchedStep);
}
