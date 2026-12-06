using FinanceFlow.Application.Common.Exceptions;
using FinanceFlow.Application.DTOs;
using FinanceFlow.Domain.Interfaces;
using MediatR;

namespace FinanceFlow.Application.UseCases.Auth.TwoFactor.GetTwoFactorStatus;

public class GetTwoFactorStatusQueryHandler(
    IUserRepository userRepository,
    ITwoFactorRecoveryCodeRepository recoveryCodes,
    ITwoFactorPolicy policy)
    : IRequestHandler<GetTwoFactorStatusQuery, TwoFactorStatusDto>
{
    public async Task<TwoFactorStatusDto> Handle(
        GetTwoFactorStatusQuery request,
        CancellationToken cancellationToken)
    {
        var user = await userRepository.GetByIdAsync(request.UserId, cancellationToken)
            ?? throw new NotFoundException("Utilizador", request.UserId);

        var remaining = user.TwoFactorEnabled
            ? await recoveryCodes.CountUnusedAsync(user.Id, cancellationToken)
            : 0;

        return new TwoFactorStatusDto(
            Enabled: user.TwoFactorEnabled,
            RecoveryCodesRemaining: remaining,
            Required: policy.IsRequiredFor(user),
            Available: policy.IsConfigured);
    }
}
