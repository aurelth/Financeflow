using FinanceFlow.Application.DTOs.Imports;

namespace FinanceFlow.Application.Services;

/// <summary>
/// Deduz o saldo que a conta tinha antes do primeiro lançamento de um extrato.
/// O OFX traz só o saldo final (LEDGERBAL), mas ele e os lançamentos do arquivo bastam: saldo inicial =
/// saldo final menos a soma dos lançamentos.
/// </summary>
public static class OpeningBalanceSuggester
{
    /// <param name="statementBalance">Saldo final do banco (LEDGERBAL).</param>
    /// <param name="statementDate">Data desse saldo; lançamentos depois dela não entram na conta.</param>
    /// <param name="movements">Lançamentos do arquivo com sinal: entradas positivas, saídas negativas.</param>
    /// <returns>Nulo quando não há lançamento até a data do saldo ou quando o saldo inicial deduzido é zero.</returns>
    public static OpeningBalanceSuggestionDto? Suggest(
        decimal statementBalance,
        DateTime statementDate,
        IEnumerable<(DateTime Date, decimal Amount)> movements)
    {
        var counted = movements
            .Where(m => m.Date.Date <= statementDate.Date)
            .ToList();

        if (counted.Count == 0)
            return null;

        var total = counted.Sum(m => m.Amount);
        var amount = Math.Round(statementBalance - total, 2, MidpointRounding.AwayFromZero);

        if (amount == 0)
            return null;

        // O saldo vale no fim do dia anterior ao primeiro lançamento; o do próprio dia já conta na conta
        var date = counted.Min(m => m.Date).Date.AddDays(-1);

        return new OpeningBalanceSuggestionDto(
            Amount: amount,
            Date: date,
            StatementBalance: statementBalance,
            StatementDate: statementDate.Date,
            TransactionsTotal: total,
            CurrentInitialBalanceDate: null);
    }
}
