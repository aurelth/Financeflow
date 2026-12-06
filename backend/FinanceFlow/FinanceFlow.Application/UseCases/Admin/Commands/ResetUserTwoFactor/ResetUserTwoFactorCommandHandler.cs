using FinanceFlow.Application.Common;
using FinanceFlow.Application.Common.Exceptions;
using FinanceFlow.Domain.Interfaces;
using MediatR;
using Microsoft.Extensions.Logging;

namespace FinanceFlow.Application.UseCases.Admin.Commands.ResetUserTwoFactor;

public class ResetUserTwoFactorCommandHandler(
    IUserRepository userRepository,
    ITwoFactorRecoveryCodeRepository recoveryCodes,
    ITwoFactorChallengeService challengeService,
    IRefreshTokenService refreshTokenService,
    ILogger<ResetUserTwoFactorCommandHandler> logger
) : IRequestHandler<ResetUserTwoFactorCommand>
{
    public async Task Handle(ResetUserTwoFactorCommand request, CancellationToken cancellationToken)
    {
        // Não permite se redefinir sozinho: evita uma sessão sequestrada remover o 2FA do próprio Admin
        if (request.TargetUserId == request.AdminUserId)
            throw TwoFactorErrors.SelfReset();

        var user = await userRepository.GetByIdAsync(request.TargetUserId, cancellationToken)
            ?? throw new NotFoundException("Usuário não encontrado.");

        if (!user.TwoFactorEnabled && string.IsNullOrEmpty(user.TwoFactorSecretEncrypted))
            throw TwoFactorErrors.NotEnabled();

        user.TwoFactorEnabled = false;
        user.TwoFactorSecretEncrypted = null;
        user.TwoFactorEnabledAt = null;
        user.TwoFactorLastUsedStep = null;
        await userRepository.UpdateAsync(user, cancellationToken);

        await recoveryCodes.DeleteAllAsync(user.Id, cancellationToken);
        await challengeService.ResetFailuresAsync(user.Id, cancellationToken);

        // Derruba a sessão do usuário: o próximo login já segue a regra nova
        await refreshTokenService.RevokeAsync(user.Id, cancellationToken);

        logger.LogWarning(
            "2FA do usuário {TargetUserId} redefinido pelo administrador {AdminUserId}",
            request.TargetUserId, request.AdminUserId);
    }
}
