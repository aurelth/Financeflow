using FinanceFlow.Application.Common;
using FinanceFlow.Application.Common.Exceptions;
using FinanceFlow.Application.Common.Interfaces;
using FinanceFlow.Application.DTOs;
using FinanceFlow.Application.UseCases.Auth.TwoFactor.EnableTwoFactor;
using FinanceFlow.Domain.Interfaces;
using MediatR;

namespace FinanceFlow.Application.UseCases.Auth.TwoFactor.RegenerateRecoveryCodes;

public class RegenerateRecoveryCodesCommandHandler(
    IUserRepository userRepository,
    IPasswordService passwordService,
    ITwoFactorCodeVerifier codeVerifier,
    ITwoFactorCrypto crypto,
    ITwoFactorRecoveryCodeRepository recoveryCodes)
    : IRequestHandler<RegenerateRecoveryCodesCommand, RecoveryCodesDto>
{
    public async Task<RecoveryCodesDto> Handle(
        RegenerateRecoveryCodesCommand request,
        CancellationToken cancellationToken)
    {
        var user = await userRepository.GetByIdAsync(request.UserId, cancellationToken)
            ?? throw new NotFoundException("Utilizador", request.UserId);

        if (!user.TwoFactorEnabled)
            throw TwoFactorErrors.NotEnabled();

        if (!passwordService.Verify(request.Password, user.PasswordHash))
            throw TwoFactorErrors.InvalidPassword();

        var result = await codeVerifier.VerifyAsync(user, request.Code, allowRecoveryCode: true, cancellationToken);

        if (result == TwoFactorVerification.LockedOut)
            throw TwoFactorErrors.Locked();

        if (result == TwoFactorVerification.Invalid)
            throw TwoFactorErrors.InvalidCode();

        var codes = crypto.GenerateRecoveryCodes(EnableTwoFactorCommandHandler.RecoveryCodeCount);
        await recoveryCodes.ReplaceAllAsync(user.Id, codes.Select(crypto.HashRecoveryCode), cancellationToken);

        return new RecoveryCodesDto(codes);
    }
}
