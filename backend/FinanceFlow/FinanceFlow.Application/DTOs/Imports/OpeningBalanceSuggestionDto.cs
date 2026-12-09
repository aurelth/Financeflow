namespace FinanceFlow.Application.DTOs.Imports;

/// <summary>
/// Saldo inicial que o extrato permite deduzir: saldo final do banco menos a soma dos lançamentos do arquivo
/// é o saldo que a conta tinha antes do primeiro lançamento. Só é oferecido quando a conta ainda não tem saldo
/// inicial nem lançamentos até a data sugerida.
/// </summary>
public record OpeningBalanceSuggestionDto(
    /// <summary>Saldo antes do primeiro lançamento do arquivo (saldo final − soma dos lançamentos).</summary>
    decimal Amount,
    /// <summary>Dia anterior ao primeiro lançamento: o saldo vale no fim desse dia.</summary>
    DateTime Date,
    /// <summary>Saldo final informado pelo banco no extrato (LEDGERBAL).</summary>
    decimal StatementBalance,
    DateTime StatementDate,
    /// <summary>Soma dos lançamentos do arquivo até a data do saldo: entradas positivas, saídas negativas.</summary>
    decimal TransactionsTotal,
    /// <summary>Data do saldo inicial hoje na conta, para o "desfazer" voltar ao que estava.</summary>
    DateTime? CurrentInitialBalanceDate);
