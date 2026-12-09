using FinanceFlow.Domain.Entities;
using FluentValidation;

namespace FinanceFlow.Application.UseCases.Imports.Commands.RenameImport;

public class RenameImportCommandValidator : AbstractValidator<RenameImportCommand>
{
    public RenameImportCommandValidator()
    {
        // Mede o texto já sem os espaços das pontas, que é o que será gravado
        RuleFor(x => x.Name)
            .Must(name => name is null || name.Trim().Length <= BankImport.MaxCustomNameLength)
            .WithMessage($"O nome pode ter no máximo {BankImport.MaxCustomNameLength} caracteres.");
    }
}
