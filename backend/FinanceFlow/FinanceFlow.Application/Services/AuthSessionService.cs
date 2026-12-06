using FinanceFlow.Application.Common.Interfaces;
using FinanceFlow.Application.Common.Mappings;
using FinanceFlow.Application.DTOs;
using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Interfaces;

namespace FinanceFlow.Application.Services;

public class AuthSessionService(
    ITokenService tokenService,
    IRefreshTokenService refreshTokenService,
    ITwoFactorPolicy twoFactorPolicy) : IAuthSessionService
{
    public async Task<AuthResponseDto> IssueAsync(User user, CancellationToken cancellationToken = default)
    {
        var accessToken = tokenService.GenerateAccessToken(user);
        var refreshToken = tokenService.GenerateRefreshToken();

        await refreshTokenService.SaveAsync(user.Id, refreshToken, cancellationToken);

        return new AuthResponseDto(
            AccessToken: accessToken,
            RefreshToken: refreshToken,
            TokenType: "Bearer",
            ExpiresIn: 15 * 60,
            User: user.ToProfileDto(twoFactorPolicy.IsSetupRequired(user)));
    }
}
