using FinanceFlow.Application.DTOs;
using MediatR;

namespace FinanceFlow.Application.UseCases.Auth.TwoFactor.GetTwoFactorStatus;

public record GetTwoFactorStatusQuery(Guid UserId) : IRequest<TwoFactorStatusDto>;
