using MediatR;

namespace FinanceFlow.Application.UseCases.Admin.Commands.ResetUserTwoFactor;

public record ResetUserTwoFactorCommand(Guid TargetUserId, Guid AdminUserId) : IRequest;
