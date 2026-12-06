using FinanceFlow.Application.DTOs;
using FinanceFlow.Application.UseCases.Auth.Commands.ForgotPassword;
using FinanceFlow.Application.UseCases.Auth.Commands.LoginUser;
using FinanceFlow.Application.UseCases.Auth.Commands.Logout;
using FinanceFlow.Application.UseCases.Auth.Commands.RefreshToken;
using FinanceFlow.Application.UseCases.Auth.Commands.RegisterUser;
using FinanceFlow.Application.UseCases.Auth.Commands.ResetPassword;
using FinanceFlow.Application.UseCases.Auth.TwoFactor.DisableTwoFactor;
using FinanceFlow.Application.UseCases.Auth.TwoFactor.EnableTwoFactor;
using FinanceFlow.Application.UseCases.Auth.TwoFactor.GetTwoFactorStatus;
using FinanceFlow.Application.UseCases.Auth.TwoFactor.RegenerateRecoveryCodes;
using FinanceFlow.Application.UseCases.Auth.TwoFactor.SetupTwoFactor;
using FinanceFlow.Application.UseCases.Auth.TwoFactor.VerifyTwoFactorLogin;
using FinanceFlow.Domain.Entities;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FinanceFlow.API.Controllers;

public class AuthController(IMediator mediator) : BaseController(mediator)
{
    /// <summary>Regista um novo utilizador.</summary>
    [HttpPost("register")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(UserProfileDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> Register(
        [FromBody] RegisterRequestDto request,
        CancellationToken cancellationToken)
    {
        // Converte string para enum Gender
        if (!Enum.TryParse<Gender>(request.Gender, ignoreCase: true, out var gender))
            return UnprocessableEntity(new { message = "O gênero informado não é válido." });

        var command = new RegisterUserCommand(
            request.Name,
            request.Email,
            request.Password,
            request.Cpf,     
            gender,
            request.Currency,
            request.Timezone);

        var result = await Mediator.Send(command, cancellationToken);

        return CreatedAtAction(
            nameof(UsersController.GetProfile),
            "Users",
            new { },
            result);
    }

    /// <summary>
    /// Autentica um utilizador. Retorna os tokens ou, se o usuário tem 2FA ativo,
    /// <c>{ twoFactorRequired: true, challengeToken }</c> para concluir em <c>2fa/verify</c>.
    /// </summary>
    [HttpPost("login")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(AuthResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> Login(
        [FromBody] LoginRequestDto request,
        CancellationToken cancellationToken)
    {
        var command = new LoginUserCommand(request.Email, request.Password);
        var result = await Mediator.Send(command, cancellationToken);

        if (result.Auth is null)
            return Ok(new { twoFactorRequired = true, challengeToken = result.ChallengeToken });

        SetRefreshTokenCookie(result.Auth.RefreshToken);
        return Ok(result.Auth);
    }

    /// <summary>2º passo do login: valida o código do app autenticador (ou de recuperação) e emite os tokens.</summary>
    [HttpPost("2fa/verify")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(AuthResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> VerifyTwoFactor(
        [FromBody] VerifyTwoFactorRequestDto request,
        CancellationToken cancellationToken)
    {
        var result = await Mediator.Send(
            new VerifyTwoFactorLoginCommand(request.ChallengeToken, request.Code),
            cancellationToken);

        SetRefreshTokenCookie(result.RefreshToken);
        return Ok(result);
    }

    /// <summary>Situação do 2FA do usuário autenticado.</summary>
    [HttpGet("2fa/status")]
    [Authorize]
    [ProducesResponseType(typeof(TwoFactorStatusDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetTwoFactorStatus(CancellationToken cancellationToken) =>
        Ok(await Mediator.Send(new GetTwoFactorStatusQuery(CurrentUserId), cancellationToken));

    /// <summary>Inicia a configuração do 2FA: gera o segredo e a URI do QR code.</summary>
    [HttpPost("2fa/setup")]
    [Authorize]
    [ProducesResponseType(typeof(TwoFactorSetupDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> SetupTwoFactor(CancellationToken cancellationToken) =>
        Ok(await Mediator.Send(new SetupTwoFactorCommand(CurrentUserId), cancellationToken));

    /// <summary>Confirma o 1º código, ativa o 2FA e devolve os códigos de recuperação (exibidos uma única vez).</summary>
    [HttpPost("2fa/enable")]
    [Authorize]
    [ProducesResponseType(typeof(EnableTwoFactorResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> EnableTwoFactor(
        [FromBody] EnableTwoFactorRequestDto request,
        CancellationToken cancellationToken)
    {
        var result = await Mediator.Send(
            new EnableTwoFactorCommand(CurrentUserId, request.Code),
            cancellationToken);

        // Tokens novos (o access token agora carrega a claim mfa); o refresh antigo foi substituído
        SetRefreshTokenCookie(result.Auth.RefreshToken);
        return Ok(result);
    }

    /// <summary>Desativa o 2FA (exige senha e código). Não permitido para Admin.</summary>
    [HttpPost("2fa/disable")]
    [Authorize]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> DisableTwoFactor(
        [FromBody] TwoFactorConfirmRequestDto request,
        CancellationToken cancellationToken)
    {
        await Mediator.Send(
            new DisableTwoFactorCommand(CurrentUserId, request.Password, request.Code),
            cancellationToken);
        return NoContent();
    }

    /// <summary>Gera 8 novos códigos de recuperação, invalidando os anteriores (exige senha e código).</summary>
    [HttpPost("2fa/recovery-codes")]
    [Authorize]
    [ProducesResponseType(typeof(RecoveryCodesDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> RegenerateRecoveryCodes(
        [FromBody] TwoFactorConfirmRequestDto request,
        CancellationToken cancellationToken) =>
        Ok(await Mediator.Send(
            new RegenerateRecoveryCodesCommand(CurrentUserId, request.Password, request.Code),
            cancellationToken));

    /// <summary>Renova o Access Token usando o Refresh Token.</summary>
    [HttpPost("refresh")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(AuthResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Refresh(
        [FromBody] string accessToken,
        CancellationToken cancellationToken)
    {
        var refreshToken = Request.Cookies["refreshToken"];

        if (string.IsNullOrWhiteSpace(refreshToken))
            return Unauthorized("Refresh Token não encontrado.");

        var command = new RefreshTokenCommand(accessToken, refreshToken);
        var result = await Mediator.Send(command, cancellationToken);
        SetRefreshTokenCookie(result.RefreshToken);
        return Ok(result);
    }

    /// <summary>Termina a sessão do utilizador autenticado.</summary>
    [HttpPost("logout")]
    [Authorize]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Logout(CancellationToken cancellationToken)
    {
        var command = new LogoutCommand(CurrentUserId);
        await Mediator.Send(command, cancellationToken);
        Response.Cookies.Delete("refreshToken");
        return NoContent();
    }

    /// <summary>Envia email de redefinição de senha.</summary>
    [HttpPost("forgot-password")]
    [AllowAnonymous]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> ForgotPassword(
        [FromBody] ForgotPasswordRequestDto request,
        CancellationToken cancellationToken)
    {
        var command = new ForgotPasswordCommand(request.Email);
        await Mediator.Send(command, cancellationToken);
        return NoContent();
    }

    /// <summary>Redefine a senha usando o token recebido por email.</summary>
    [HttpPost("reset-password")]
    [AllowAnonymous]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> ResetPassword(
        [FromBody] ResetPasswordRequestDto request,
        CancellationToken cancellationToken)
    {
        var command = new ResetPasswordCommand(
            request.Token,
            request.NewPassword,
            request.ConfirmPassword);
        await Mediator.Send(command, cancellationToken);
        return NoContent();
    }

    // Helpers
    private void SetRefreshTokenCookie(string refreshToken)
    {
        Response.Cookies.Append("refreshToken", refreshToken, new CookieOptions
        {
            HttpOnly = true,
            Secure = true,
            SameSite = SameSiteMode.Strict,
            Expires = DateTimeOffset.UtcNow.AddDays(7)
        });
    }
}
