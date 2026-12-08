using System.Text.RegularExpressions;
using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Enums;

namespace FinanceFlow.Application.Services;

/// <summary>
/// Encontra, dentro do mesmo extrato, a compra e o estorno que a desfez.
/// "COMPRA DÉBITO - IFD*DVINO EMPORIO" (−80,89) e "ESTORNO DE COMPRA DÉBITO - IFD D" (+80,89) se anulam:
/// importar os dois geraria uma despesa e uma receita que nunca existiram de verdade.
/// O pareamento só olha o próprio arquivo e não grava nada; quem decide é o usuário na tela de revisão.
/// </summary>
public static partial class ReversalMatcher
{
    /// <summary>Estornos chegam em poucos dias; passado esse prazo a coincidência de valor deixa de ser confiável.</summary>
    private const int MaxDaysBetween = 45;

    /// <summary>Sem nenhuma palavra em comum, só vale uma compra única e bem recente.</summary>
    private const int MaxDaysWithoutCommonWords = 7;

    // Palavras que dizem "foi estornado", não onde foi a compra: não contam como semelhança
    private static readonly HashSet<string> ReversalWords = new(StringComparer.Ordinal)
    {
        "estorno", "estornado", "estornada", "est", "devolucao", "reembolso", "chargeback", "cancelamento",
    };

    [GeneratedRegex(@"\b(estorno|estornado|estornada|devolucao|reembolso|chargeback)\b", RegexOptions.CultureInvariant)]
    private static partial Regex ReversalPattern();

    public readonly record struct Row(Guid Id, DateTime Date, decimal Amount, string Description, TransactionType Type);

    /// <summary>A compra (Original) e o estorno (Reversal) que a anulou.</summary>
    public readonly record struct Pair(Guid OriginalId, Guid ReversalId);

    /// <summary>Crédito cuja descrição diz que devolve dinheiro (estorno, devolução, reembolso).</summary>
    public static bool LooksLikeReversal(string? description, TransactionType type)
    {
        if (type != TransactionType.Income || string.IsNullOrWhiteSpace(description))
            return false;

        return ReversalPattern().IsMatch(Normalize(description));
    }

    public static IReadOnlyList<Pair> FindPairs(IReadOnlyCollection<Row> rows)
    {
        var reversals = rows
            .Where(r => LooksLikeReversal(r.Description, r.Type))
            .OrderBy(r => r.Date)
            .ThenBy(r => r.Id)
            .ToList();

        if (reversals.Count == 0)
            return [];

        var purchases = rows
            .Where(r => r.Type == TransactionType.Expense)
            .ToList();

        var used = new HashSet<Guid>();
        var pairs = new List<Pair>();

        foreach (var reversal in reversals)
        {
            var reversalWords = Words(reversal.Description);

            var candidates = purchases
                .Where(p =>
                    !used.Contains(p.Id) &&
                    p.Amount == reversal.Amount &&
                    DaysBetween(p.Date, reversal.Date) is >= 0 and <= MaxDaysBetween)
                .Select(p => new
                {
                    Purchase = p,
                    Days = DaysBetween(p.Date, reversal.Date),
                    Common = Words(p.Description).Count(w => reversalWords.Contains(w)),
                })
                .ToList();

            // Com palavras em comum ("ifd", "itauset"): o melhor encaixe, e o mais próximo no tempo desempata
            var best = candidates
                .Where(c => c.Common > 0)
                .OrderByDescending(c => c.Common)
                .ThenBy(c => c.Days)
                .FirstOrDefault();

            // Sem nada em comum: só se houver uma única compra recente com exatamente esse valor
            if (best is null)
            {
                var recent = candidates.Where(c => c.Days <= MaxDaysWithoutCommonWords).ToList();
                if (recent.Count == 1)
                    best = recent[0];
            }

            if (best is null)
                continue;

            used.Add(best.Purchase.Id);
            pairs.Add(new Pair(best.Purchase.Id, reversal.Id));
        }

        return pairs;
    }

    private static int DaysBetween(DateTime from, DateTime to) => (int)(to.Date - from.Date).TotalDays;

    // Mesmas palavras que identificam o estabelecimento na chave aprendida (sem "compra", "débito", "pix"...)
    private static HashSet<string> Words(string description) =>
        DescriptionNormalizer.ToKey(description)
            .Split(' ', StringSplitOptions.RemoveEmptyEntries)
            .Where(w => !ReversalWords.Contains(w))
            .ToHashSet(StringComparer.Ordinal);

    private static string Normalize(string text) =>
        System.Text.RegularExpressions.Regex.Replace(
                text.Normalize(System.Text.NormalizationForm.FormD), @"\p{M}", string.Empty)
            .ToLowerInvariant();
}
