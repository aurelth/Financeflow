using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Enums;

namespace FinanceFlow.Application.DTOs.Imports;

/// <summary>Como a conta da importação foi definida.</summary>
public static class AccountResolutions
{
    /// <summary>O usuário escolheu a conta.</summary>
    public const string Provided = "Provided";
    /// <summary>A conta foi reconhecida pelo ACCTID/BANKID do arquivo.</summary>
    public const string Recognized = "Recognized";
    /// <summary>O usuário escolheu a conta e o arquivo passou a identificá-la nas próximas importações.</summary>
    public const string Learned = "Learned";
    /// <summary>Nada identificou a conta: foi usada a "Conta principal".</summary>
    public const string Defaulted = "Defaulted";
}

public record BankImportDto(
    Guid Id,
    string FileName,
    BankImportStatus Status,
    int TotalRecords,
    int Imported,
    int Duplicates,
    int Errors,
    string? ErrorMessage,
    DateTime CreatedAt,
    Guid? AccountId = null,
    string? AccountName = null,
    string? AccountResolution = null,
    // Só no upload de CSV: linhas do arquivo que não viraram transação (data ou valor inválidos)
    int? SkippedRows = null,
    // Nome no histórico: o do usuário (CustomName) ou, sem ele, o padrão montado na tela
    // com o banco e o período do extrato
    string? BankName = null,
    string? CustomName = null,
    DateTime? StatementStart = null,
    DateTime? StatementEnd = null
);

public static class BankImportDtoMapping
{
    /// <summary>Converte a importação (com a conta carregada) no DTO do histórico.</summary>
    public static BankImportDto ToDto(this BankImport bankImport, string? accountResolution = null) => new(
        Id: bankImport.Id,
        FileName: bankImport.FileName,
        Status: bankImport.Status,
        TotalRecords: bankImport.TotalRecords,
        Imported: bankImport.Imported,
        Duplicates: bankImport.Duplicates,
        Errors: bankImport.Errors,
        ErrorMessage: bankImport.ErrorMessage,
        CreatedAt: bankImport.CreatedAt,
        AccountId: bankImport.AccountId,
        AccountName: bankImport.Account?.Name,
        AccountResolution: accountResolution,
        BankName: bankImport.BankName,
        CustomName: bankImport.CustomName,
        StatementStart: bankImport.StatementStart,
        StatementEnd: bankImport.StatementEnd);
}
