using FinanceFlow.Application.DTOs.Imports;
using FinanceFlow.Application.Services;
using FinanceFlow.Domain.Interfaces;
using MediatR;

namespace FinanceFlow.Application.UseCases.Imports.Commands.UploadOFX;

public class UploadOFXCommandHandler(
    IOFXParserService ofxParserService,
    IStatementImportService statementImportService)
    : IRequestHandler<UploadOFXCommand, BankImportDto>
{
    public async Task<BankImportDto> Handle(
        UploadOFXCommand request,
        CancellationToken cancellationToken)
    {
        var parseResult = ofxParserService.Parse(request.FileStream);

        // Texto colado costuma ser gerado por IA, com códigos de conta inventados e repetidos entre bancos.
        // Sem a identificação, vale só a conta que o usuário escolheu (ou a principal): nada é reconhecido
        // nem vinculado a uma conta por um código que ninguém garante.
        if (request.Pasted)
            parseResult = parseResult with { AccountId = string.Empty, BankId = string.Empty };

        return await statementImportService.CreateAsync(
            request.UserId, request.FileName, request.AccountId, parseResult, cancellationToken);
    }
}
