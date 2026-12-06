using MediatR;

namespace FinanceFlow.Application.UseCases.Auth.TwoFactor.DisableTwoFactor;

public record DisableTwoFactorCommand(Guid UserId, string Password, string Code) : IRequest;
