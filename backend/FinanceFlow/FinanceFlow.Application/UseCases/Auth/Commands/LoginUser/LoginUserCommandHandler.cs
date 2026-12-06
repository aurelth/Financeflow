using FinanceFlow.Application.Common;
using FinanceFlow.Application.Common.Exceptions;
using FinanceFlow.Application.DTOs;
using FinanceFlow.Domain.Interfaces;
using MediatR;
using FinanceFlow.Application.Common.Mappings;

namespace FinanceFlow.Application.UseCases.Auth.Commands.LoginUser;

public class LoginUserCommandHandler(
    IUserRepository userRepository,
    IPasswordService passwordService,
    ITokenService tokenService,
    IRefreshTokenService refreshTokenService,
    ITwoFactorChallengeService challengeService,
    ITwoFactorPolicy twoFactorPolicy)
    : IRequestHandler<LoginUserCommand, LoginResultDto>
{
    public async Task<LoginResultDto> Handle(
        LoginUserCommand request,
        CancellationToken cancellationToken)
    {
        // Busca utilizador activo pelo email (respeita soft-delete)
        var user = await userRepository.GetActiveByEmailAsync(
            request.Email.Trim().ToLowerInvariant(), cancellationToken);

        if (user is null)
        {
            // Verifica se existe conta excluída com este email
            var deletedUser = await userRepository.GetByEmailAsync(
                request.Email.Trim().ToLowerInvariant(), cancellationToken);

            if (deletedUser is not null)
                throw new UnauthorizedException("Esta conta foi excluída e não pode ser acessada.");

            // Mensagem genérica — não revela se o email existe ou não
            throw new UnauthorizedException("Email ou senha incorreto.");
        }

        if (!passwordService.Verify(request.Password, user.PasswordHash))
            throw new UnauthorizedException("Email ou senha incorreto.");

        // 2FA ativo: a senha só abre o 1º passo; os tokens saem após o código
        if (user.TwoFactorEnabled)
        {
            if (!twoFactorPolicy.IsConfigured)
                throw TwoFactorErrors.Unavailable();

            var challengeToken = await challengeService.CreateAsync(user.Id, cancellationToken);
            return new LoginResultDto(Auth: null, ChallengeToken: challengeToken);
        }

        // Gera tokens
        var accessToken = tokenService.GenerateAccessToken(user);
        var refreshToken = tokenService.GenerateRefreshToken();

        // Salva Refresh Token no Redis
        await refreshTokenService.SaveAsync(user.Id, refreshToken, cancellationToken);

        var auth = new AuthResponseDto(
            AccessToken: accessToken,
            RefreshToken: refreshToken,
            TokenType: "Bearer",
            ExpiresIn: 15 * 60,
            User: user.ToProfileDto(twoFactorPolicy.IsSetupRequired(user))
        );

        return new LoginResultDto(Auth: auth, ChallengeToken: null);
    }
}
