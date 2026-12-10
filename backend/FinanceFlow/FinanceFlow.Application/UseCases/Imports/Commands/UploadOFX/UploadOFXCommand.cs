using FinanceFlow.Application.DTOs.Imports;
using MediatR;

namespace FinanceFlow.Application.UseCases.Imports.Commands.UploadOFX;

/// <param name="Pasted">
/// O OFX veio de texto colado na tela (não de um arquivo do banco): a identificação de conta/banco que ele
/// traz não é confiável, então não é usada para reconhecer nem para vincular a conta.
/// </param>
public record UploadOFXCommand(
    Guid UserId,
    Stream FileStream,
    string FileName,
    Guid? AccountId = null,
    bool Pasted = false
) : IRequest<BankImportDto>;
