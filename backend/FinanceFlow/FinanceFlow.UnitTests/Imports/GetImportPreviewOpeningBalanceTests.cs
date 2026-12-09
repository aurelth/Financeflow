using FinanceFlow.Application.DTOs.Imports;
using FinanceFlow.Application.UseCases.Imports.Queries.GetImportPreview;
using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Enums;
using FinanceFlow.Domain.Interfaces;
using FluentAssertions;
using Moq;

namespace FinanceFlow.UnitTests.Imports;

/// <summary>
/// A revisão sugere o saldo inicial deduzido do extrato, mas só quando isso não passa por cima de um saldo
/// ou de lançamentos que a conta já tem.
/// </summary>
public class GetImportPreviewOpeningBalanceTests
{
    private readonly Mock<IBankImportRepository> _bankImportRepository = new();
    private readonly Mock<ITransferRepository> _transferRepository = new();
    private readonly Mock<IUserRepository> _userRepository = new();
    private readonly Guid _userId = Guid.NewGuid();
    private readonly Guid _importId = Guid.NewGuid();
    private readonly Guid _accountId = Guid.NewGuid();

    private BankImport NewImport(
        decimal initialBalance = 0m,
        DateTime? initialDate = null,
        decimal? ledgerBalance = 2882.59m,
        DateTime? ledgerDate = null,
        DateTime? confirmedAt = null)
    {
        return new BankImport
        {
            Id = _importId,
            UserId = _userId,
            AccountId = _accountId,
            Account = new Account
            {
                Id = _accountId,
                UserId = _userId,
                Name = "Itaú",
                InitialBalance = initialBalance,
                InitialBalanceDate = initialDate,
            },
            Status = BankImportStatus.Pending,
            LedgerBalance = ledgerBalance,
            LedgerBalanceDate = ledgerBalance is null ? null : ledgerDate ?? new DateTime(2026, 10, 30),
            ConfirmedAt = confirmedAt,
            Transactions =
            [
                Row(new DateTime(2026, 10, 1), 80m, TransactionType.Expense),
                Row(new DateTime(2026, 10, 2), 54.90m, TransactionType.Expense),
                Row(new DateTime(2026, 10, 5), 120m, TransactionType.Income),
                Row(new DateTime(2026, 10, 20), 799.90m, TransactionType.Expense),
            ],
        };
    }

    private static BankImportTransaction Row(DateTime date, decimal amount, TransactionType type) => new()
    {
        Id = Guid.NewGuid(),
        Description = "LANÇAMENTO",
        Amount = amount,
        Type = type,
        Date = date,
    };

    private async Task<BankImportPreviewDto> PreviewAsync(BankImport bankImport, bool hasTransactionsUntil = false)
    {
        _bankImportRepository
            .Setup(r => r.GetByIdAsync(_importId, _userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(bankImport);
        _bankImportRepository
            .Setup(r => r.GetTransactionsByIdsAsync(
                _userId, It.IsAny<IReadOnlyCollection<Guid>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([]);
        _bankImportRepository
            .Setup(r => r.HasAccountTransactionsUntilAsync(
                _userId, _accountId, It.IsAny<DateTime>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(hasTransactionsUntil);

        var handler = new GetImportPreviewQueryHandler(
            _bankImportRepository.Object, _transferRepository.Object, _userRepository.Object);

        return await handler.Handle(new GetImportPreviewQuery(_importId, _userId), default);
    }

    [Fact]
    public async Task Handle_DeveSugerirOSaldoInicial_QuandoAContaNaoTemSaldoNemLancamentosAnteriores()
    {
        var result = await PreviewAsync(NewImport());

        result.OpeningBalance.Should().NotBeNull();
        result.OpeningBalance!.Amount.Should().Be(3697.39m);
        result.OpeningBalance.Date.Should().Be(new DateTime(2026, 9, 30));
        result.OpeningBalance.StatementBalance.Should().Be(2882.59m);
        result.OpeningBalance.TransactionsTotal.Should().Be(-814.80m);
        result.OpeningBalance.CurrentInitialBalanceDate.Should().BeNull();
    }

    [Fact]
    public async Task Handle_DeveLevarADataDoSaldoInicialAtual_ParaODesfazerRestaurar()
    {
        var result = await PreviewAsync(NewImport(initialDate: new DateTime(2026, 10, 1)));

        result.OpeningBalance!.CurrentInitialBalanceDate.Should().Be(new DateTime(2026, 10, 1));
    }

    [Fact]
    public async Task Handle_DeveConsultarOsLancamentosAteODiaSugerido()
    {
        await PreviewAsync(NewImport());

        _bankImportRepository.Verify(r => r.HasAccountTransactionsUntilAsync(
            _userId, _accountId, new DateTime(2026, 9, 30), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_NaoDeveSugerir_QuandoAContaJaTemSaldoInicial()
    {
        var result = await PreviewAsync(NewImport(initialBalance: 1500m));

        result.OpeningBalance.Should().BeNull();
    }

    [Fact]
    public async Task Handle_NaoDeveSugerir_QuandoAContaJaTemLancamentosAteODiaSugerido()
    {
        var result = await PreviewAsync(NewImport(), hasTransactionsUntil: true);

        result.OpeningBalance.Should().BeNull();
    }

    [Fact]
    public async Task Handle_NaoDeveSugerir_QuandoOExtratoNaoTrouxeSaldo()
    {
        var result = await PreviewAsync(NewImport(ledgerBalance: null));

        result.OpeningBalance.Should().BeNull();
    }

    [Fact]
    public async Task Handle_NaoDeveSugerir_QuandoAImportacaoJaFoiConfirmada()
    {
        var result = await PreviewAsync(NewImport(confirmedAt: new DateTime(2026, 11, 2)));

        result.OpeningBalance.Should().BeNull();
    }

    [Fact]
    public async Task Handle_NaoDeveSugerir_QuandoOSaldoDeduzidoEhZero()
    {
        // Saldo final = só o movimento do arquivo: a conta começou do zero
        var result = await PreviewAsync(NewImport(ledgerBalance: -814.80m));

        result.OpeningBalance.Should().BeNull();
    }
}
