using FluentValidation;

namespace FinanceFlow.Application.UseCases.Auth.TwoFactor.VerifyTwoFactorLogin;

public class VerifyTwoFactorLoginCommandValidator : AbstractValidator<VerifyTwoFactorLoginCommand>
{
    public VerifyTwoFactorLoginCommandValidator()
    {
        RuleFor(x => x.ChallengeToken)
            .NotEmpty().WithMessage("O desafio de verificação é obrigatório.")
            .MaximumLength(200).WithMessage("O desafio de verificação é inválido.");

        RuleFor(x => x.Code)
            .NotEmpty().WithMessage("O código é obrigatório.")
            .MaximumLength(32).WithMessage("O código é inválido.");
    }
}
