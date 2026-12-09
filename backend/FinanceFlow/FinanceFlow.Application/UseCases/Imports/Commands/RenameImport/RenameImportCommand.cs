using FinanceFlow.Application.DTOs.Imports;
using MediatR;

namespace FinanceFlow.Application.UseCases.Imports.Commands.RenameImport;

/// <param name="Name">Novo nome. Nulo ou em branco volta ao nome padrão (banco + período do extrato).</param>
public record RenameImportCommand(
    Guid ImportId,
    Guid UserId,
    string? Name
) : IRequest<BankImportDto>;
