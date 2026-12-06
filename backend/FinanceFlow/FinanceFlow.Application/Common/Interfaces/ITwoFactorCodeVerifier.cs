using FinanceFlow.Domain.Entities;

namespace FinanceFlow.Application.Common.Interfaces;

public enum TwoFactorVerification
{
    Valid,
    Invalid,
    LockedOut
}

public interface ITwoFactorCodeVerifier
{
    /// <summary>
    /// Valida um código TOTP (6 dígitos) ou, se permitido, um código de recuperação.
    /// Controla bloqueio por tentativas, anti-reuso do código TOTP e consumo do código de recuperação.
    /// </summary>
    Task<TwoFactorVerification> VerifyAsync(
        User user, string code, bool allowRecoveryCode, CancellationToken cancellationToken = default);
}
