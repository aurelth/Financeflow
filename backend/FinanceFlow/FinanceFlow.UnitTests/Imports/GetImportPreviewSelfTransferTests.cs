using FinanceFlow.Application.DTOs.Imports;
using FinanceFlow.Application.UseCases.Imports.Queries.GetImportPreview;
using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Enums;
using FinanceFlow.Domain.Interfaces;
using FluentAssertions;
using Moq;

namespace FinanceFlow.UnitTests.Imports;

/// <summary>Pix e transferências com o nome do próprio usuário chegam na revisão já marcados como transferência.</summary>
public class GetImportPreviewSelfTransferTests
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
        TransactionType type = TransactionType.Expense,
        decimal amount = 100m,
        int day = 1,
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

    private async Task<BankImportPreviewDto> PreviewAsync(string? userName, params BankImportTransaction[] rows)
    {
        _userRepository
            .Setup(r => r.GetByIdAsync(_userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(userName is null ? null : new User { Id = _userId, Name = userName });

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

    [Fact]
    public async Task Handle_DeveMarcarComoTransferencia_PixComONomeDoUsuario()
    {
        var sent = Row("PIX ENVIADO AUREL THOMAZ HESS", TransactionType.Expense);
        var received = Row("PIX RECEBIDO - Aurel Hess", TransactionType.Income, day: 2);
        var other = Row("PIX ENVIADO - PRIME AXIS", day: 3);

        var result = await PreviewAsync("Aurel Thomaz Hess", sent, received, other);

        result.Transactions.Single(t => t.Id == sent.Id).IsSelfTransfer.Should().BeTrue();
        result.Transactions.Single(t => t.Id == received.Id).IsSelfTransfer.Should().BeTrue();
        result.Transactions.Single(t => t.Id == other.Id).IsSelfTransfer.Should().BeFalse();
    }

    [Fact]
    public async Task Handle_NaoDeveMarcar_QuandoOUsuarioNaoTemNomeComposto()
    {
        var row = Row("PIX ENVIADO AUREL HESS");

        (await PreviewAsync("Aurel", row)).Transactions.Single().IsSelfTransfer.Should().BeFalse();
    }

    [Fact]
    public async Task Handle_NaoDeveMarcar_QuandoOUsuarioNaoExiste()
    {
        var row = Row("PIX ENVIADO AUREL HESS");

        (await PreviewAsync(null, row)).Transactions.Single().IsSelfTransfer.Should().BeFalse();
    }

    [Fact]
    public async Task Handle_NaoDeveMarcar_LinhaDuplicada()
    {
        var duplicate = Row("PIX ENVIADO AUREL HESS", duplicate: true);

        (await PreviewAsync("Aurel Thomaz Hess", duplicate)).Transactions.Single().IsSelfTransfer.Should().BeFalse();
    }

    [Fact]
    public async Task Handle_NaoDeveMarcar_LinhaComParDeTransferencia()
    {
        // O par de outra conta já resolve a história: a decisão de vincular continua sendo do usuário
        var candidateId = Guid.NewGuid();
        var row = Row("PIX ENVIADO AUREL HESS", amount: 40m);
        row.TransferMatchTransactionId = candidateId;
        row.TransferMatchStatus = TransferMatchStatus.Suggested;

        // Consulta sem duplicatas para buscar: devolve lista vazia (a específica abaixo vale para o candidato)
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
                Description = "PIX RECEBIDO AUREL HESS",
            }]);

        _userRepository
            .Setup(r => r.GetByIdAsync(_userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new User { Id = _userId, Name = "Aurel Thomaz Hess" });

        _bankImportRepository
            .Setup(r => r.GetByIdAsync(_importId, _userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new BankImport
            {
                Id = _importId,
                UserId = _userId,
                Status = BankImportStatus.Completed,
                Transactions = [row],
            });

        var result = await CreateHandler().Handle(new GetImportPreviewQuery(_importId, _userId), default);

        var dto = result.Transactions.Single();
        dto.TransferMatch.Should().NotBeNull();
        dto.IsSelfTransfer.Should().BeFalse();
    }

    [Fact]
    public async Task Handle_NaoDeveMarcar_LinhaDeCompraEstornada()
    {
        // Estorno de um pix do próprio usuário: compra e estorno se anulam e ficam na seção de estornadas
        var purchase = Row("PIX ENVIADO AUREL HESS", TransactionType.Expense, 80m, day: 1);
        var refund = Row("ESTORNO PIX AUREL HESS", TransactionType.Income, 80m, day: 2);

        var result = await PreviewAsync("Aurel Thomaz Hess", purchase, refund);

        result.Transactions.Single(t => t.Id == purchase.Id).Reversal.Should().NotBeNull();
        result.Transactions.Should().OnlyContain(t => !t.IsSelfTransfer);
    }

    [Fact]
    public async Task Handle_NaoDeveMarcar_CompraComONomeDoUsuarioSemPalavraDeTransferencia()
    {
        var row = Row("COMPRA NO DEBITO AUREL HESS");

        (await PreviewAsync("Aurel Thomaz Hess", row)).Transactions.Single().IsSelfTransfer.Should().BeFalse();
    }
}
