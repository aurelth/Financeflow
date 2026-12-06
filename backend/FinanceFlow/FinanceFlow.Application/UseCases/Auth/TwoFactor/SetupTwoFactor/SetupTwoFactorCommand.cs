using FinanceFlow.Application.DTOs;
using MediatR;

namespace FinanceFlow.Application.UseCases.Auth.TwoFactor.SetupTwoFactor;

public record SetupTwoFactorCommand(Guid UserId) : IRequest<TwoFactorSetupDto>;
