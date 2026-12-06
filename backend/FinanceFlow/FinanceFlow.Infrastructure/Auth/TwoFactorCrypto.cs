using System.Security.Cryptography;
using System.Text;
using FinanceFlow.Domain.Interfaces;
using Microsoft.Extensions.Configuration;

namespace FinanceFlow.Infrastructure.Auth;

public class TwoFactorCrypto(IConfiguration configuration) : ITwoFactorCrypto
{
    private const string Prefix = "v1:";
    private const int NonceSize = 12;
    private const int TagSize = 16;

    // Sem caracteres ambíguos (0/O, 1/I/L)
    private const string RecoveryAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private byte[] MasterKey =>
        TwoFactorKey.TryGet(configuration)
        ?? throw new InvalidOperationException(
            "TwoFactor:EncryptionKey ausente ou inválida (esperado: base64 de 32 bytes).");

    public string Protect(string plainSecret)
    {
        var plain = Encoding.UTF8.GetBytes(plainSecret);
        var nonce = RandomNumberGenerator.GetBytes(NonceSize);
        var cipher = new byte[plain.Length];
        var tag = new byte[TagSize];

        using var aes = new AesGcm(MasterKey, TagSize);
        aes.Encrypt(nonce, plain, cipher, tag);

        var payload = new byte[NonceSize + TagSize + cipher.Length];
        nonce.CopyTo(payload, 0);
        tag.CopyTo(payload, NonceSize);
        cipher.CopyTo(payload, NonceSize + TagSize);

        return Prefix + Convert.ToBase64String(payload);
    }

    public string Unprotect(string protectedSecret)
    {
        if (!protectedSecret.StartsWith(Prefix, StringComparison.Ordinal))
            throw new CryptographicException("Formato de segredo desconhecido.");

        byte[] payload;
        try
        {
            payload = Convert.FromBase64String(protectedSecret[Prefix.Length..]);
        }
        catch (FormatException ex)
        {
            throw new CryptographicException("Segredo corrompido.", ex);
        }

        if (payload.Length < NonceSize + TagSize)
            throw new CryptographicException("Segredo corrompido.");

        var nonce = payload.AsSpan(0, NonceSize);
        var tag = payload.AsSpan(NonceSize, TagSize);
        var cipher = payload.AsSpan(NonceSize + TagSize);
        var plain = new byte[cipher.Length];

        using var aes = new AesGcm(MasterKey, TagSize);
        aes.Decrypt(nonce, cipher, tag, plain);

        return Encoding.UTF8.GetString(plain);
    }

    public string HashRecoveryCode(string code)
    {
        var normalized = new string(code.Where(c => !char.IsWhiteSpace(c) && c != '-').ToArray())
            .ToUpperInvariant();

        // Subchave própria: o hash dos códigos não usa a mesma chave da criptografia dos segredos
        var subKey = HMACSHA256.HashData(MasterKey, Encoding.UTF8.GetBytes("financeflow-2fa-recovery-v1"));
        var hash = HMACSHA256.HashData(subKey, Encoding.UTF8.GetBytes(normalized));

        return Convert.ToHexString(hash).ToLowerInvariant();
    }

    public IReadOnlyList<string> GenerateRecoveryCodes(int count)
    {
        var codes = new List<string>(count);
        while (codes.Count < count)
        {
            var chars = new char[11];
            for (var i = 0; i < 10; i++)
                chars[i < 5 ? i : i + 1] = RecoveryAlphabet[RandomNumberGenerator.GetInt32(RecoveryAlphabet.Length)];
            chars[5] = '-';

            var code = new string(chars);
            if (!codes.Contains(code))
                codes.Add(code);
        }

        return codes;
    }
}
