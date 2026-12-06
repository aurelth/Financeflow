using FinanceFlow.Application.Common;
using FinanceFlow.Application.Common.Exceptions;
using FinanceFlow.Application.DTOs;
using FinanceFlow.Domain.Interfaces;
using MediatR;

namespace FinanceFlow.Application.UseCases.Auth.TwoFactor.SetupTwoFactor;

public class SetupTwoFactorCommandHandler(
    IUserRepository userRepository,
    ITotpService totpService,
    ITwoFactorCrypto crypto,
    ITwoFactorPolicy policy)
    : IRequestHandler<SetupTwoFactorCommand, TwoFactorSetupDto>
{
    public async Task<TwoFactorSetupDto> Handle(
        SetupTwoFactorCommand request,
        CancellationToken cancellationToken)
    {
        if (!policy.IsConfigured)
            throw TwoFactorErrors.Unavailable();

        var user = await userRepository.GetByIdAsync(request.UserId, cancellationToken)
            ?? throw new NotFoundException("Utilizador", request.UserId);

        if (user.TwoFactorEnabled)
            throw TwoFactorErrors.AlreadyEnabled();

        // Segredo "pendente": só vale depois de confirmado com um código (Enable)
        var secret = totpService.GenerateSecret();
        user.TwoFactorSecretEncrypted = crypto.Protect(secret);
        user.TwoFactorLastUsedStep = null;
        await userRepository.UpdateAsync(user, cancellationToken);

        return new TwoFactorSetupDto(secret, totpService.BuildOtpAuthUri(user.Email, secret));
    }
}
