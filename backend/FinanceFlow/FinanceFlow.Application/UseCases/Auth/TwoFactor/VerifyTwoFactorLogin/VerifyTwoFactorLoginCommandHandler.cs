using FinanceFlow.Application.Common;
using FinanceFlow.Application.Common.Interfaces;
using FinanceFlow.Application.DTOs;
using FinanceFlow.Domain.Interfaces;
using MediatR;

namespace FinanceFlow.Application.UseCases.Auth.TwoFactor.VerifyTwoFactorLogin;

public class VerifyTwoFactorLoginCommandHandler(
    IUserRepository userRepository,
    ITwoFactorChallengeService challengeService,
    ITwoFactorCodeVerifier codeVerifier,
    IAuthSessionService sessionService)
    : IRequestHandler<VerifyTwoFactorLoginCommand, AuthResponseDto>
{
    public async Task<AuthResponseDto> Handle(
        VerifyTwoFactorLoginCommand request,
        CancellationToken cancellationToken)
    {
        var userId = await challengeService.ResolveAsync(request.ChallengeToken, cancellationToken)
            ?? throw TwoFactorErrors.ChallengeExpired();

        var user = await userRepository.GetByIdAsync(userId, cancellationToken);

        // Usuário excluído/inativo, ou 2FA desativado no meio do caminho: trata como desafio expirado
        if (user is null || user.DeletedAt is not null || !user.TwoFactorEnabled)
        {
            await challengeService.CompleteAsync(request.ChallengeToken, cancellationToken);
            throw TwoFactorErrors.ChallengeExpired();
        }

        var result = await codeVerifier.VerifyAsync(user, request.Code, allowRecoveryCode: true, cancellationToken);

        if (result == TwoFactorVerification.LockedOut)
            throw TwoFactorErrors.Locked();

        if (result == TwoFactorVerification.Invalid)
            throw TwoFactorErrors.InvalidCode();

        // Desafio de uso único
        await challengeService.CompleteAsync(request.ChallengeToken, cancellationToken);

        return await sessionService.IssueAsync(user, cancellationToken);
    }
}
