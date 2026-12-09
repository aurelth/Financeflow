using FluentValidation;

namespace FinanceFlow.Application.UseCases.Accounts.Commands.SetOpeningBalance;

public class SetOpeningBalanceCommandValidator : AbstractValidator<SetOpeningBalanceCommand>
{
    private const decimal MaxAmount = 9_999_999_999_999.99m;

    public SetOpeningBalanceCommandValidator()
    {
        RuleFor(x => x.InitialBalance)
            .InclusiveBetween(-MaxAmount, MaxAmount)
            .WithMessage("O saldo inicial está fora do limite permitido.")
            .PrecisionScale(18, 2, true)
            .WithMessage("O saldo inicial aceita no máximo 2 casas decimais.");
    }
}
