using FinanceFlow.Application.Common.Exceptions;
using FinanceFlow.Application.DTOs.Accounts;
using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Interfaces;
using MediatR;

namespace FinanceFlow.Application.UseCases.Accounts.Commands.SetOpeningBalance;

public class SetOpeningBalanceCommandHandler(IAccountRepository accountRepository)
    : IRequestHandler<SetOpeningBalanceCommand, AccountDto>
{
    public async Task<AccountDto> Handle(
        SetOpeningBalanceCommand request,
        CancellationToken cancellationToken)
    {
        var account = await accountRepository.GetByIdAsync(
            request.Id, request.UserId, cancellationToken)
            ?? throw new NotFoundException(nameof(Account), request.Id);

        account.InitialBalance = request.InitialBalance;
        account.InitialBalanceDate = request.InitialBalanceDate?.Date;

        await accountRepository.UpdateAsync(account, cancellationToken);

        var movements = await accountRepository.GetMovementTotalsAsync(request.UserId, cancellationToken);
        return AccountDto.From(account, movements.GetValueOrDefault(account.Id));
    }
}
