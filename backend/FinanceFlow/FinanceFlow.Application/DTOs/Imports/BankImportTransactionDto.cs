using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Enums;

namespace FinanceFlow.Application.DTOs.Imports;

/// <param name="MerchantKey">
/// Identidade do estabelecimento ou da pessoa na descrição ("PIX ENVIADO - PRIME AXIS" → "prime axis").
/// Linhas com a mesma chave são "iguais" para a tela de revisão, que replica a categoria escolhida em todas.
/// Nulo quando a descrição não identifica ninguém (ex.: só "PIX ENVIADO").
/// </param>
/// <param name="IsSelfTransfer">
/// Pix ou transferência cuja descrição traz o nome do próprio usuário: a tela de revisão já a marca como transferência.
/// Nunca é verdadeiro para linhas duplicadas, com par de transferência ou compra estornada.
/// </param>
/// <param name="SuggestedSubcategoryId">
/// Subcategoria que acompanha a categoria sugerida. Só vem de uma regra aprendida (as palavras-chave apontam para
/// categorias padrão, que não têm subcategorias) e só quando ela ainda existe, está ativa e pertence à categoria.
/// </param>
public record BankImportTransactionDto(
    Guid Id,
    string ExternalId,
    DateTime Date,
    decimal Amount,
    string Description,
    TransactionType Type,
    bool IsDuplicate,
    bool IsSelected,
    Guid? SuggestedCategoryId,
    string? SuggestedCategoryName,
    DuplicateReason? DuplicateReason = null,
    DuplicateMatchDto? Match = null,
    TransferMatchDto? TransferMatch = null,
    CategorySuggestionSource? SuggestionSource = null,
    ReversalMatchDto? Reversal = null,
    string? MerchantKey = null,
    bool IsSelfTransfer = false,
    Guid? SuggestedSubcategoryId = null
);

/// <summary>Lançamento já existente com o qual a linha do extrato foi confundida.</summary>
public record DuplicateMatchDto(
    Guid TransactionId,
    DateTime Date,
    decimal Amount,
    string Description
);

/// <summary>Lançamento de outra conta que parece ser a outra ponta da transferência.</summary>
/// <param name="Status">"Auto" (vinculado sozinho) ou "Suggested" (o usuário decide).</param>
/// <param name="WillConvert">Verdadeiro quando o lançamento hoje é receita/despesa e vira transferência ao vincular.</param>
public record TransferMatchDto(
    Guid TransactionId,
    Guid? AccountId,
    string? AccountName,
    DateTime Date,
    decimal Amount,
    string Description,
    int Score,
    string Status,
    bool WillConvert
);

/// <summary>
/// A outra ponta de uma compra estornada dentro do mesmo extrato.
/// </summary>
/// <param name="Role">"Original" quando esta linha é a compra estornada; "Reversal" quando é o estorno.</param>
/// <param name="OtherId">Id da linha do extrato que está na outra ponta (compra ou estorno).</param>
public record ReversalMatchDto(
    string Role,
    Guid OtherId,
    DateTime Date,
    decimal Amount,
    string Description
);
