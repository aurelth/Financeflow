using FinanceFlow.Application.DTOs;
using MediatR;

namespace FinanceFlow.Application.UseCases.Auth.TwoFactor.EnableTwoFactor;

public record EnableTwoFactorCommand(Guid UserId, string Code) : IRequest<EnableTwoFactorResultDto>;
