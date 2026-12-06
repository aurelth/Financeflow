using FinanceFlow.Application.Common;
using FinanceFlow.Application.Common.Exceptions;
using FinanceFlow.Application.Common.Interfaces;
using FinanceFlow.Domain.Interfaces;
using MediatR;

namespace FinanceFlow.Application.UseCases.Auth.TwoFactor.DisableTwoFactor;

public class DisableTwoFactorCommandHandler(
    IUserRepository userRepository,
    IPasswordService passwordService,
    ITwoFactorCodeVerifier codeVerifier,
    ITwoFactorRecoveryCodeRepository recoveryCodes,
    ITwoFactorPolicy policy)
    : IRequestHandler<DisableTwoFactorCommand>
{
    public async Task Handle(DisableTwoFactorCommand request, CancellationToken cancellationToken)
    {
        var user = await userRepository.GetByIdAsync(request.UserId, cancellationToken)
            ?? throw new NotFoundException("Utilizador", request.UserId);

        if (!user.TwoFactorEnabled)
            throw TwoFactorErrors.NotEnabled();

        // Admin não pode desativar enquanto a regra estiver ligada
        if (policy.IsRequiredFor(user))
            throw TwoFactorErrors.RequiredForAdmin();

        // Senha primeiro: não gasta tentativas de código com quem não sabe a senha
        if (!passwordService.Verify(request.Password, user.PasswordHash))
            throw TwoFactorErrors.InvalidPassword();

        var result = await codeVerifier.VerifyAsync(user, request.Code, allowRecoveryCode: true, cancellationToken);

        if (result == TwoFactorVerification.LockedOut)
            throw TwoFactorErrors.Locked();

        if (result == TwoFactorVerification.Invalid)
            throw TwoFactorErrors.InvalidCode();

        user.TwoFactorEnabled = false;
        user.TwoFactorSecretEncrypted = null;
        user.TwoFactorEnabledAt = null;
        user.TwoFactorLastUsedStep = null;
        await userRepository.UpdateAsync(user, cancellationToken);

        await recoveryCodes.DeleteAllAsync(user.Id, cancellationToken);
    }
}
