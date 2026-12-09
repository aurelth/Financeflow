using FinanceFlow.Application.Common.Exceptions;
using FinanceFlow.Application.DTOs.Imports;
using FinanceFlow.Domain.Interfaces;
using MediatR;

namespace FinanceFlow.Application.UseCases.Imports.Commands.RenameImport;

/// <summary>
/// Renomeia a importação no histórico. Vale em qualquer situação (pendente, concluída ou já confirmada),
/// pois o nome é só um rótulo: não muda lançamentos, conta nem conciliação.
/// </summary>
public class RenameImportCommandHandler(IBankImportRepository bankImportRepository)
    : IRequestHandler<RenameImportCommand, BankImportDto>
{
    public async Task<BankImportDto> Handle(
        RenameImportCommand request,
        CancellationToken cancellationToken)
    {
        var customName = string.IsNullOrWhiteSpace(request.Name) ? null : request.Name.Trim();

        var bankImport = await bankImportRepository.SetCustomNameAsync(
            request.ImportId, request.UserId, customName, cancellationToken)
            ?? throw new NotFoundException("BankImport", request.ImportId);

        return bankImport.ToDto();
    }
}
