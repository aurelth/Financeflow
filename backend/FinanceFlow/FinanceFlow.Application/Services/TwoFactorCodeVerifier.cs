using System.Security.Cryptography;
using System.Text;
using FinanceFlow.Application.Common.Interfaces;
using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Interfaces;

namespace FinanceFlow.Application.Services;

public class TwoFactorCodeVerifier(
    IUserRepository userRepository,
    ITotpService totpService,
    ITwoFactorCrypto crypto,
    ITwoFactorChallengeService challengeService,
    ITwoFactorRecoveryCodeRepository recoveryCodes) : ITwoFactorCodeVerifier
{
    public async Task<TwoFactorVerification> VerifyAsync(
        User user, string code, bool allowRecoveryCode, CancellationToken cancellationToken = default)
    {
        if (await challengeService.IsLockedAsync(user.Id, cancellationToken))
            return TwoFactorVerification.LockedOut;

        var normalized = new string((code ?? string.Empty).Where(c => !char.IsWhiteSpace(c) && c != '-').ToArray());

        var valid = IsTotpFormat(normalized)
            ? await VerifyTotpAsync(user, normalized, cancellationToken)
            : allowRecoveryCode && await VerifyRecoveryCodeAsync(user, normalized, cancellationToken);

        if (valid)
        {
            await challengeService.ResetFailuresAsync(user.Id, cancellationToken);
            return TwoFactorVerification.Valid;
        }

        await challengeService.RegisterFailureAsync(user.Id, cancellationToken);
        return TwoFactorVerification.Invalid;
    }

    private static bool IsTotpFormat(string code) =>
        code.Length == 6 && code.All(char.IsAsciiDigit);

    private async Task<bool> VerifyTotpAsync(User user, string code, CancellationToken cancellationToken)
    {
        if (string.IsNullOrEmpty(user.TwoFactorSecretEncrypted))
            return false;

        string secret;
        try
        {
            secret = crypto.Unprotect(user.TwoFactorSecretEncrypted);
        }
        catch (CryptographicException)
        {
            return false;
        }

        if (!totpService.TryVerify(secret, code, out var step))
            return false;

        // Anti-reuso: o mesmo código (mesmo passo de 30 s) não vale duas vezes
        if (user.TwoFactorLastUsedStep is { } last && step <= last)
            return false;

        user.TwoFactorLastUsedStep = step;
        await userRepository.UpdateAsync(user, cancellationToken);
        return true;
    }

    private async Task<bool> VerifyRecoveryCodeAsync(User user, string code, CancellationToken cancellationToken)
    {
        var candidate = crypto.HashRecoveryCode(code);
        var candidateBytes = Encoding.ASCII.GetBytes(candidate);

        var unused = await recoveryCodes.GetUnusedAsync(user.Id, cancellationToken);

        // Percorre todos (sem sair no primeiro acerto) e compara em tempo constante
        TwoFactorRecoveryCode? match = null;
        foreach (var stored in unused)
        {
            var storedBytes = Encoding.ASCII.GetBytes(stored.CodeHash);
            if (CryptographicOperations.FixedTimeEquals(storedBytes, candidateBytes))
                match = stored;
        }

        if (match is null)
            return false;

        // Atômico: se outra requisição consumiu o mesmo código antes, falha
        return await recoveryCodes.MarkUsedAsync(match, cancellationToken);
    }
}
