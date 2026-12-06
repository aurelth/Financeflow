using FinanceFlow.Application.DTOs;
using MediatR;

namespace FinanceFlow.Application.UseCases.Auth.TwoFactor.VerifyTwoFactorLogin;

public record VerifyTwoFactorLoginCommand(string ChallengeToken, string Code) : IRequest<AuthResponseDto>;
