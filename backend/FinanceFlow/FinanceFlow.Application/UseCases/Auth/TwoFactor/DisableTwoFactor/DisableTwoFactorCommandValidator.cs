using FluentValidation;

namespace FinanceFlow.Application.UseCases.Auth.TwoFactor.DisableTwoFactor;

public class DisableTwoFactorCommandValidator : AbstractValidator<DisableTwoFactorCommand>
{
    public DisableTwoFactorCommandValidator()
    {
        RuleFor(x => x.Password)
            .NotEmpty().WithMessage("A senha é obrigatória.");

        RuleFor(x => x.Code)
            .NotEmpty().WithMessage("O código é obrigatório.")
            .MaximumLength(32).WithMessage("O código é inválido.");
    }
}
