namespace FinanceFlow.Application.DTOs.Imports;

public record BankImportPreviewDto(
    Guid ImportId,
    string FileName,
    int TotalRecords,
    int Duplicates,
    IEnumerable<BankImportTransactionDto> Transactions,
    Guid? AccountId = null,
    string? AccountName = null,
    string? Status = null,
    int AutoTransfers = 0,
    int SuggestedTransfers = 0,
    OpeningBalanceSuggestionDto? OpeningBalance = null,
    // Lançamentos que a importação já criou: maior que zero = importação já confirmada (a revisão deixa de ser editável)
    int Imported = 0
);
