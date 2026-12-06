using FluentValidation;

namespace FinanceFlow.Application.UseCases.Auth.TwoFactor.EnableTwoFactor;

public class EnableTwoFactorCommandValidator : AbstractValidator<EnableTwoFactorCommand>
{
    public EnableTwoFactorCommandValidator()
    {
        RuleFor(x => x.Code)
            .NotEmpty().WithMessage("O código é obrigatório.")
            .MaximumLength(32).WithMessage("O código é inválido.");
    }
}
