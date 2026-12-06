using FinanceFlow.Application.Common;
using FinanceFlow.Application.Common.Exceptions;
using FinanceFlow.Application.Common.Interfaces;
using FinanceFlow.Application.DTOs;
using FinanceFlow.Domain.Interfaces;
using MediatR;

namespace FinanceFlow.Application.UseCases.Auth.TwoFactor.EnableTwoFactor;

public class EnableTwoFactorCommandHandler(
    IUserRepository userRepository,
    ITwoFactorCodeVerifier codeVerifier,
    ITwoFactorCrypto crypto,
    ITwoFactorRecoveryCodeRepository recoveryCodes,
    ITwoFactorPolicy policy,
    IAuthSessionService sessionService)
    : IRequestHandler<EnableTwoFactorCommand, EnableTwoFactorResultDto>
{
    public const int RecoveryCodeCount = 8;

    public async Task<EnableTwoFactorResultDto> Handle(
        EnableTwoFactorCommand request,
        CancellationToken cancellationToken)
    {
        if (!policy.IsConfigured)
            throw TwoFactorErrors.Unavailable();

        var user = await userRepository.GetByIdAsync(request.UserId, cancellationToken)
            ?? throw new NotFoundException("Utilizador", request.UserId);

        if (user.TwoFactorEnabled)
            throw TwoFactorErrors.AlreadyEnabled();

        if (string.IsNullOrEmpty(user.TwoFactorSecretEncrypted))
            throw TwoFactorErrors.SetupRequired();

        // Na ativação só vale o código do app (ainda não existem códigos de recuperação)
        var result = await codeVerifier.VerifyAsync(user, request.Code, allowRecoveryCode: false, cancellationToken);

        if (result == TwoFactorVerification.LockedOut)
            throw TwoFactorErrors.Locked();

        if (result == TwoFactorVerification.Invalid)
            throw TwoFactorErrors.InvalidCode();

        user.TwoFactorEnabled = true;
        user.TwoFactorEnabledAt = DateTime.UtcNow;
        await userRepository.UpdateAsync(user, cancellationToken);

        var codes = crypto.GenerateRecoveryCodes(RecoveryCodeCount);
        await recoveryCodes.ReplaceAllAsync(user.Id, codes.Select(crypto.HashRecoveryCode), cancellationToken);

        // Novos tokens: o access token agora carrega a claim mfa
        var auth = await sessionService.IssueAsync(user, cancellationToken);

        return new EnableTwoFactorResultDto(codes, auth);
    }
}
