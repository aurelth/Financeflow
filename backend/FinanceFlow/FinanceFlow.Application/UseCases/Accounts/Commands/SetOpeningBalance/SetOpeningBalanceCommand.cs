using FinanceFlow.Application.DTOs.Accounts;
using MediatR;

namespace FinanceFlow.Application.UseCases.Accounts.Commands.SetOpeningBalance;

public record SetOpeningBalanceCommand(
    Guid Id,
    Guid UserId,
    decimal InitialBalance,
    DateTime? InitialBalanceDate
) : IRequest<AccountDto>;
