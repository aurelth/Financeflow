using FinanceFlow.Domain.Enums;

namespace FinanceFlow.Domain.Entities;

public class BankImport : BaseEntity
{
    /// <summary>Tamanho máximo do nome que o usuário dá à importação.</summary>
    public const int MaxCustomNameLength = 120;

    public Guid UserId { get; set; }
    public User User { get; set; } = null!;
    public Guid AccountId { get; set; }
    public Account Account { get; set; } = null!;
    public string FileName { get; set; } = string.Empty;

    /// <summary>Banco que o arquivo informa (ORG ou código do OFX). Nulo quando o arquivo não identifica o banco.</summary>
    public string? BankName { get; set; }

    /// <summary>
    /// Nome dado pelo usuário no histórico. Nulo = nome padrão, montado na tela com o banco e o período do extrato.
    /// </summary>
    public string? CustomName { get; set; }

    public BankImportStatus Status { get; set; } = BankImportStatus.Pending;
    public int TotalRecords { get; set; } = 0;
    public int Imported { get; set; } = 0;
    public int Duplicates { get; set; } = 0;
    public int Errors { get; set; } = 0;
    public string? ErrorMessage { get; set; }

    // Identificação da conta bancária lida do arquivo (BANKID/ACCTID já em hash).
    // Permite aprender o vínculo ao trocar a conta da importação no preview.
    public string? BankId { get; set; }
    public string? AccountKeyHash { get; set; }
    public string? AccountLast4 { get; set; }

    // Saldo informado pelo banco no extrato (LEDGERBAL) e período coberto; base da conciliação
    public decimal? LedgerBalance { get; set; }
    public DateTime? LedgerBalanceDate { get; set; }
    public DateTime? StatementStart { get; set; }
    public DateTime? StatementEnd { get; set; }

    /// <summary>
    /// Quando o usuário confirmou a importação. Só extratos confirmados entram na conciliação,
    /// pois antes disso os lançamentos ainda não existem na conta.
    /// </summary>
    public DateTime? ConfirmedAt { get; set; }

    // Navegação
    public ICollection<BankImportTransaction> Transactions { get; set; } = [];
}
