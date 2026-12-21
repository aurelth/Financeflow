using FinanceFlow.Application.Common.Exceptions;
using FinanceFlow.Application.DTOs.Imports;
using FinanceFlow.Application.Services;
using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Enums;
using FinanceFlow.Domain.Interfaces;
using MediatR;

namespace FinanceFlow.Application.UseCases.Imports.Queries.GetImportPreview;

public class GetImportPreviewQueryHandler(
    IBankImportRepository bankImportRepository,
    ITransferRepository transferRepository,
    IUserRepository userRepository)
    : IRequestHandler<GetImportPreviewQuery, BankImportPreviewDto>
{
    public async Task<BankImportPreviewDto> Handle(
        GetImportPreviewQuery request,
        CancellationToken cancellationToken)
    {
        var bankImport = await bankImportRepository.GetByIdAsync(
            request.ImportId, request.UserId, cancellationToken)
            ?? throw new NotFoundException("BankImport", request.ImportId);

        // Lançamentos existentes que originaram as suspeitas de duplicata, para o usuário comparar
        var matchedIds = bankImport.Transactions
            .Where(t => t.MatchedTransactionId.HasValue)
            .Select(t => t.MatchedTransactionId!.Value)
            .Distinct()
            .ToList();

        var matched = (await bankImportRepository.GetTransactionsByIdsAsync(
                request.UserId, matchedIds, cancellationToken))
            .ToDictionary(t => t.Id);

        // Pares de transferência: só aparecem enquanto a outra ponta continua existindo e sem vínculo
        var transferMatches = await LoadTransferMatchesAsync(bankImport, request.UserId, cancellationToken);

        // Compras estornadas no próprio arquivo: a compra e o estorno se anulam
        var reversals = FindReversals(bankImport, transferMatches);

        // Pix e transferências com o nome do próprio usuário são dinheiro passando entre contas dele
        var user = await userRepository.GetByIdAsync(request.UserId, cancellationToken);
        var ownName = OwnNameMatcher.For(user?.Name);

        var transactions = bankImport.Transactions
            .OrderBy(t => t.Date.Date)
            .ThenBy(t => t.Date)
            .Select(t => new BankImportTransactionDto(
                Id: t.Id,
                ExternalId: t.ExternalId,
                Date: t.Date,
                Amount: t.Amount,
                Description: t.Description,
                Type: t.Type,
                IsDuplicate: t.IsDuplicate,
                IsSelected: t.IsSelected,
                SuggestedCategoryId: t.SuggestedCategoryId,
                SuggestedCategoryName: t.SuggestedCategory?.Name,
                DuplicateReason: t.DuplicateReason,
                Match: t.MatchedTransactionId is { } id && matched.TryGetValue(id, out var m)
                    ? new DuplicateMatchDto(m.Id, m.Date, m.Amount, m.Description)
                    : null,
                TransferMatch: transferMatches.GetValueOrDefault(t.Id),
                SuggestionSource: t.SuggestedCategoryId.HasValue ? t.SuggestionSource : null,
                Reversal: reversals.GetValueOrDefault(t.Id),
                MerchantKey: MerchantKeyOf(t.Description),
                IsSelfTransfer: !t.IsDuplicate
                    && !transferMatches.ContainsKey(t.Id)
                    && !reversals.ContainsKey(t.Id)
                    && ownName.IsSelfTransfer(t.Description),
                SuggestedSubcategoryId: t.SuggestedCategoryId.HasValue ? t.SuggestedSubcategoryId : null))
            .ToList();

        return new BankImportPreviewDto(
            ImportId: bankImport.Id,
            FileName: bankImport.FileName,
            TotalRecords: bankImport.TotalRecords,
            Duplicates: bankImport.Duplicates,
            Transactions: transactions,
            AccountId: bankImport.AccountId,
            AccountName: bankImport.Account?.Name,
            Status: bankImport.Status.ToString(),
            AutoTransfers: transferMatches.Values.Count(m => m.Status == nameof(TransferMatchStatus.Auto)),
            SuggestedTransfers: transferMatches.Values.Count(m => m.Status == nameof(TransferMatchStatus.Suggested)),
            OpeningBalance: await SuggestOpeningBalanceAsync(bankImport, request.UserId, cancellationToken),
            Imported: bankImport.Imported);
    }

    /// <summary>
    /// Saldo inicial deduzido do extrato (saldo final menos a soma dos lançamentos do arquivo). Só aparece enquanto
    /// a importação não foi confirmada, a conta tem saldo inicial zerado e nenhum lançamento até a data sugerida:
    /// assim a sugestão nunca passa por cima de um saldo ou de lançamentos que a pessoa já tem.
    /// </summary>
    private async Task<OpeningBalanceSuggestionDto?> SuggestOpeningBalanceAsync(
        BankImport bankImport,
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (bankImport.ConfirmedAt is not null)
            return null;

        if (bankImport.Account is not { InitialBalance: 0 } account)
            return null;

        if (bankImport.LedgerBalance is not { } statementBalance ||
            bankImport.LedgerBalanceDate is not { } statementDate)
            return null;

        var suggestion = OpeningBalanceSuggester.Suggest(
            statementBalance,
            statementDate,
            bankImport.Transactions.Select(t =>
                (t.Date, t.Type == TransactionType.Income ? t.Amount : -t.Amount)));

        if (suggestion is null)
            return null;

        if (await bankImportRepository.HasAccountTransactionsUntilAsync(
                userId, account.Id, suggestion.Date, cancellationToken))
            return null;

        return suggestion with { CurrentInitialBalanceDate = account.InitialBalanceDate };
    }

    /// <summary>
    /// Identidade do estabelecimento (a mesma chave das regras aprendidas). Vazia → nulo: sem ninguém identificado,
    /// duas linhas "PIX ENVIADO" não são necessariamente do mesmo destinatário.
    /// </summary>
    private static string? MerchantKeyOf(string description)
    {
        var key = DescriptionNormalizer.ToKey(description);
        return key.Length == 0 ? null : key;
    }

    /// <summary>
    /// Pareia cada estorno com a compra que ele desfez. Linhas duplicadas (já existem na conta) e linhas que são
    /// ponta de transferência ficam de fora: nesses casos o lançamento existente ou o vínculo já resolve a história.
    /// </summary>
    private static Dictionary<Guid, ReversalMatchDto> FindReversals(
        BankImport bankImport,
        Dictionary<Guid, TransferMatchDto> transferMatches)
    {
        var rows = bankImport.Transactions
            .Where(t => !t.IsDuplicate && !transferMatches.ContainsKey(t.Id))
            .ToDictionary(t => t.Id);

        var pairs = ReversalMatcher.FindPairs(rows.Values
            .Select(t => new ReversalMatcher.Row(t.Id, t.Date, t.Amount, t.Description, t.Type))
            .ToList());

        var result = new Dictionary<Guid, ReversalMatchDto>();

        foreach (var pair in pairs)
        {
            var original = rows[pair.OriginalId];
            var reversal = rows[pair.ReversalId];

            result[original.Id] = new ReversalMatchDto(
                "Original", reversal.Id, reversal.Date, reversal.Amount, reversal.Description);
            result[reversal.Id] = new ReversalMatchDto(
                "Reversal", original.Id, original.Date, original.Amount, original.Description);
        }

        return result;
    }

    private async Task<Dictionary<Guid, TransferMatchDto>> LoadTransferMatchesAsync(
        BankImport bankImport,
        Guid userId,
        CancellationToken cancellationToken)
    {
        var rows = bankImport.Transactions
            .Where(t => t.TransferMatchTransactionId.HasValue && t.TransferMatchStatus.HasValue)
            .ToList();

        if (rows.Count == 0)
            return [];

        var ids = rows.Select(r => r.TransferMatchTransactionId!.Value).Distinct().ToList();
        var candidates = (await bankImportRepository.GetTransactionsByIdsAsync(userId, ids, cancellationToken))
            .ToDictionary(c => c.Id);

        var result = new Dictionary<Guid, TransferMatchDto>();

        foreach (var row in rows)
        {
            if (!candidates.TryGetValue(row.TransferMatchTransactionId!.Value, out var candidate))
                continue;

            if (candidate.DeletedAt is not null)
                continue;

            if (await transferRepository.IsLinkedAsync(candidate.Id, cancellationToken))
                continue;

            result[row.Id] = new TransferMatchDto(
                TransactionId: candidate.Id,
                AccountId: candidate.AccountId,
                AccountName: candidate.Account?.Name,
                Date: candidate.Date,
                Amount: candidate.Amount,
                Description: candidate.Description,
                Score: row.TransferMatchScore ?? 0,
                Status: row.TransferMatchStatus!.Value.ToString(),
                WillConvert: candidate.Type != TransactionType.Transfer);
        }

        return result;
    }
}
