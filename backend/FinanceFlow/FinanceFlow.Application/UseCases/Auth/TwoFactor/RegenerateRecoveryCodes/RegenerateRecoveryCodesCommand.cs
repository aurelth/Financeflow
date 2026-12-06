using FinanceFlow.Application.DTOs;
using MediatR;

namespace FinanceFlow.Application.UseCases.Auth.TwoFactor.RegenerateRecoveryCodes;

public record RegenerateRecoveryCodesCommand(Guid UserId, string Password, string Code) : IRequest<RecoveryCodesDto>;
