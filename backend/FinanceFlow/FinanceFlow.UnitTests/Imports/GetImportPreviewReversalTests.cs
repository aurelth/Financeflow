using FinanceFlow.Application.UseCases.Imports.Queries.GetImportPreview;
using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Enums;
using FinanceFlow.Domain.Interfaces;
using FluentAssertions;
using Moq;

namespace FinanceFlow.UnitTests.Imports;

public class GetImportPreviewReversalTests
{
    private readonly Mock<IBankImportRepository> _bankImportRepository = new();
    private readonly Mock<ITransferRepository> _transferRepository = new();
    private readonly Mock<IUserRepository> _userRepository = new();
    private readonly Guid _userId = Guid.NewGuid();
    private readonly Guid _importId = Guid.NewGuid();

    private GetImportPreviewQueryHandler CreateHandler() =>
        new(_bankImportRepository.Object, _transferRepository.Object, _userRepository.Object);

    private static BankImportTransaction Row(
        string description,
        decimal amount,
        TransactionType type,
        int day,
        bool duplicate = false) =>
        new()
        {
            Id = Guid.NewGuid(),
            Description = description,
            Amount = amount,
            Type = type,
            Date = new DateTime(2026, 12, day),
            IsDuplicate = duplicate,
        };

    private async Task<Application.DTOs.Imports.BankImportPreviewDto> PreviewAsync(params BankImportTransaction[] rows)
    {
        _bankImportRepository
            .Setup(r => r.GetByIdAsync(_importId, _userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new BankImport
            {
                Id = _importId,
                UserId = _userId,
                Status = BankImportStatus.Completed,
                Transactions = rows,
            });

        _bankImportRepository
            .Setup(r => r.GetTransactionsByIdsAsync(
                _userId, It.IsAny<IReadOnlyCollection<Guid>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([]);

        return await CreateHandler().Handle(new GetImportPreviewQuery(_importId, _userId), default);
    }

    // ── Estornos ──────────────────────────────────────────────────────────────

    [Fact]
    public async Task Handle_DeveMarcarCompraEEstornoDoMesmoArquivo()
    {
        var purchase = Row("COMPRA DÉBITO - IFD*DVINO EMPORIO", 80.89m, TransactionType.Expense, 1);
        var refund = Row("ESTORNO DE COMPRA DÉBITO - IFD DVINO", 80.89m, TransactionType.Income, 3);

        var result = await PreviewAsync(purchase, refund);

        var purchaseDto = result.Transactions.Single(t => t.Id == purchase.Id);
        purchaseDto.Reversal.Should().NotBeNull();
        purchaseDto.Reversal!.Role.Should().Be("Original");
        purchaseDto.Reversal.OtherId.Should().Be(refund.Id);
        purchaseDto.Reversal.Description.Should().Be(refund.Description);
        purchaseDto.Reversal.Date.Should().Be(refund.Date);

        var refundDto = result.Transactions.Single(t => t.Id == refund.Id);
        refundDto.Reversal.Should().NotBeNull();
        refundDto.Reversal!.Role.Should().Be("Reversal");
        refundDto.Reversal.OtherId.Should().Be(purchase.Id);
        refundDto.Reversal.Amount.Should().Be(80.89m);
    }

    [Fact]
    public async Task Handle_NaoDeveMarcarEstorno_QuandoNaoHaCompraCorrespondente()
    {
        var purchase = Row("COMPRA - MERCADO EXTRA", 50m, TransactionType.Expense, 1);
        var refund = Row("ESTORNO DE COMPRA - IFD D", 80.89m, TransactionType.Income, 3);

        var result = await PreviewAsync(purchase, refund);

        result.Transactions.Should().OnlyContain(t => t.Reversal == null);
    }

    [Fact]
    public async Task Handle_NaoDeveParearLinhaDuplicada()
    {
        // A compra já existe na conta (duplicata): o estorno não se anula com ela dentro deste arquivo
        var purchase = Row("COMPRA - IFD*LOJA X", 40m, TransactionType.Expense, 1, duplicate: true);
        var refund = Row("ESTORNO - IFD LOJA", 40m, TransactionType.Income, 2);

        var result = await PreviewAsync(purchase, refund);

        result.Transactions.Should().OnlyContain(t => t.Reversal == null);
    }

    [Fact]
    public async Task Handle_NaoDeveParearLinhaQueEPontaDeTransferencia()
    {
        var candidateId = Guid.NewGuid();
        var purchase = Row("COMPRA - IFD*LOJA X", 40m, TransactionType.Expense, 1);
        purchase.TransferMatchTransactionId = candidateId;
        purchase.TransferMatchStatus = TransferMatchStatus.Suggested;
        var refund = Row("ESTORNO - IFD LOJA", 40m, TransactionType.Income, 2);

        // Sem lançamentos duplicados para buscar: a primeira consulta (vazia) devolve lista vazia
        _bankImportRepository
            .Setup(r => r.GetTransactionsByIdsAsync(
                _userId, It.IsAny<IReadOnlyCollection<Guid>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([]);

        _bankImportRepository
            .Setup(r => r.GetTransactionsByIdsAsync(
                _userId, It.Is<IReadOnlyCollection<Guid>>(ids => ids.Contains(candidateId)), It.IsAny<CancellationToken>()))
            .ReturnsAsync([new Transaction
            {
                Id = candidateId,
                UserId = _userId,
                AccountId = Guid.NewGuid(),
                Amount = 40m,
                Type = TransactionType.Income,
                Date = new DateTime(2026, 12, 1),
                Description = "PIX RECEBIDO",
            }]);

        _bankImportRepository
            .Setup(r => r.GetByIdAsync(_importId, _userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new BankImport
            {
                Id = _importId,
                UserId = _userId,
                Status = BankImportStatus.Completed,
                Transactions = [purchase, refund],
            });

        var result = await CreateHandler().Handle(new GetImportPreviewQuery(_importId, _userId), default);

        result.Transactions.Single(t => t.Id == purchase.Id).TransferMatch.Should().NotBeNull();
        result.Transactions.Should().OnlyContain(t => t.Reversal == null);
    }

    // ── Chave do estabelecimento (propagação da categoria na tela) ───────────

    [Fact]
    public async Task Handle_DeveDarAMesmaChave_ALinhasDoMesmoEstabelecimento()
    {
        var first = Row("PIX ENVIADO - PRIME AXIS", 100m, TransactionType.Expense, 1);
        var second = Row("PIX ENVIADO - PRIME AXIS", 250m, TransactionType.Expense, 9);
        var other = Row("PIX ENVIADO - OUTRA PESSOA", 100m, TransactionType.Expense, 2);

        var result = await PreviewAsync(first, second, other);

        var keys = result.Transactions.ToDictionary(t => t.Id, t => t.MerchantKey);
        keys[first.Id].Should().Be("prime axis");
        keys[second.Id].Should().Be("prime axis");
        keys[other.Id].Should().Be("outra pessoa");
    }

    [Fact]
    public async Task Handle_DeveDeixarAChaveNula_QuandoADescricaoNaoIdentificaNinguem()
    {
        var result = await PreviewAsync(Row("PIX ENVIADO", 10m, TransactionType.Expense, 1));

        result.Transactions.Single().MerchantKey.Should().BeNull();
    }
}
