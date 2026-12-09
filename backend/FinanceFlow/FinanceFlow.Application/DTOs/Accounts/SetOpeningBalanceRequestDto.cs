namespace FinanceFlow.Application.DTOs.Accounts;

/// <summary>
/// Define só o saldo inicial da conta e a data em que ele vale (o saldo é o do fim desse dia).
/// Usado pelo ajuste a partir do aviso de conciliação e pela sugestão calculada na importação.
/// </summary>
public record SetOpeningBalanceRequestDto(
    decimal InitialBalance,
    DateTime? InitialBalanceDate);
