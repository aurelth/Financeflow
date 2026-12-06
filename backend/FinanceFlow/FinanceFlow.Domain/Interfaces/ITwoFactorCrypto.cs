namespace FinanceFlow.Domain.Interfaces;

public interface ITwoFactorCrypto
{
    /// <summary>Criptografa (AES-GCM) o segredo TOTP para guardar no banco.</summary>
    string Protect(string plainSecret);

    /// <summary>Descriptografa um segredo gerado por <see cref="Protect"/>.</summary>
    string Unprotect(string protectedSecret);

    /// <summary>HMAC-SHA256 (com a chave do servidor) do código de recuperação normalizado.</summary>
    string HashRecoveryCode(string code);

    /// <summary>Gera códigos de recuperação no formato XXXXX-XXXXX (sem caracteres ambíguos).</summary>
    IReadOnlyList<string> GenerateRecoveryCodes(int count);
}
