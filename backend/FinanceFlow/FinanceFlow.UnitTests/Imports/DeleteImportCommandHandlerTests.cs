using FinanceFlow.Application.Common.Exceptions;
using FinanceFlow.Application.Services;
using FinanceFlow.Application.UseCases.Imports.Commands.DeleteImport;
using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Enums;
using FinanceFlow.Domain.Interfaces;
using FluentAssertions;
using Moq;

namespace FinanceFlow.UnitTests.Imports;

public class DeleteImportCommandHandlerTests
{
    private readonly Mock<IBankImportRepository> _bankImportRepository = new();
    private readonly Mock<ITransactionRepository> _transactionRepository = new();
    private readonly Mock<ITransferRepository> _transferRepository = new();
    private readonly Mock<IDashboardCacheInvalidator> _cacheInvalidator = new();

    private static readonly Guid UserId = Guid.NewGuid();

    private DeleteImportCommandHandler CreateHandler() =>
        new(_bankImportRepository.Object,
            _transactionRepository.Object,
            _transferRepository.Object,
            _cacheInvalidator.Object);

    private static BankImport CreateImport(BankImportStatus status, params Guid?[] createdTransactionIds)
    {
        var bankImport = new BankImport
        {
            Id = Guid.NewGuid(),
            UserId = UserId,
            FileName = "extrato.ofx",
            Status = status,
        };

        foreach (var transactionId in createdTransactionIds)
        {
            bankImport.Transactions.Add(new BankImportTransaction
            {
                BankImportId = bankImport.Id,
                Description = "COMPRA",
                TransactionId = transactionId,
            });
        }

        return bankImport;
    }

    private void SetupImport(BankImport bankImport) =>
        _bankImportRepository
            .Setup(r => r.GetByIdAsync(bankImport.Id, UserId, default))
            .ReturnsAsync(bankImport);

    private void SetupTransactions(params Transaction[] transactions) =>
        _transactionRepository
            .Setup(r => r.GetByIdsAsync(UserId, It.IsAny<IReadOnlyCollection<Guid>>(), default))
            .ReturnsAsync(transactions.ToList());

    private static Transaction CreateTransaction(DateTime date, TransferLink? asOut = null, TransferLink? asIn = null) =>
        new()
        {
            Id = Guid.NewGuid(),
            UserId = UserId,
            Date = date,
            Tags = "[]",
            LinkAsOut = asOut,
            LinkAsIn = asIn,
        };

    [Fact]
    public async Task Handle_DeveDeletarImportacao_QuandoExisteESemLancamentosCriados()
    {
        // Arrange: importação ainda em revisão, nada virou lançamento
        var bankImport = CreateImport(BankImportStatus.Completed, null, null);
        SetupImport(bankImport);

        // Act
        await CreateHandler().Handle(new DeleteImportCommand(bankImport.Id, UserId), default);

        // Assert
        _bankImportRepository.Verify(r => r.DeleteAsync(bankImport.Id, UserId, default), Times.Once);

        _transactionRepository.Verify(r =>
            r.GetByIdsAsync(It.IsAny<Guid>(), It.IsAny<IReadOnlyCollection<Guid>>(), It.IsAny<CancellationToken>()),
            Times.Never);
        _transactionRepository.Verify(r =>
            r.UpdateRangeAsync(It.IsAny<IEnumerable<Transaction>>(), It.IsAny<CancellationToken>()),
            Times.Never);
        _cacheInvalidator.Verify(c =>
            c.InvalidateAsync(It.IsAny<Guid>(), It.IsAny<IEnumerable<DateTime>>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task Handle_DeveExcluirOsLancamentosCriados_QuandoImportacaoConcluida()
    {
        // Arrange
        var first = CreateTransaction(new DateTime(2026, 12, 1));
        var second = CreateTransaction(new DateTime(2026, 12, 5));
        var bankImport = CreateImport(BankImportStatus.Completed, first.Id, second.Id, null);
        SetupImport(bankImport);
        SetupTransactions(first, second);

        List<Transaction>? updated = null;
        _transactionRepository
            .Setup(r => r.UpdateRangeAsync(It.IsAny<IEnumerable<Transaction>>(), default))
            .Callback<IEnumerable<Transaction>, CancellationToken>((items, _) => updated = items.ToList())
            .Returns(Task.CompletedTask);

        // Act
        await CreateHandler().Handle(new DeleteImportCommand(bankImport.Id, UserId), default);

        // Assert: só os dois que viraram lançamento, em soft delete, e depois a importação
        _transactionRepository.Verify(r => r.GetByIdsAsync(
            UserId,
            It.Is<IReadOnlyCollection<Guid>>(ids => ids.Count == 2 && ids.Contains(first.Id) && ids.Contains(second.Id)),
            default), Times.Once);

        updated.Should().NotBeNull();
        updated!.Should().HaveCount(2);
        updated.Should().OnlyContain(t => t.DeletedAt != null);

        _bankImportRepository.Verify(r => r.DeleteAsync(bankImport.Id, UserId, default), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveDesfazerOVinculo_QuandoLancamentoCriadoEraPontaDeTransferencia()
    {
        // Arrange: o lançamento criado é a saída de uma transferência; a outra ponta é de outra conta
        var link = new TransferLink
        {
            Id = Guid.NewGuid(),
            UserId = UserId,
            OutTransactionId = Guid.NewGuid(),
            InTransactionId = Guid.NewGuid(),
        };
        var created = CreateTransaction(new DateTime(2026, 12, 3), asOut: link);
        var bankImport = CreateImport(BankImportStatus.Completed, created.Id);
        SetupImport(bankImport);
        SetupTransactions(created);

        // Act
        await CreateHandler().Handle(new DeleteImportCommand(bankImport.Id, UserId), default);

        // Assert
        _transferRepository.Verify(r =>
            r.RemoveLink(It.Is<TransferLink>(l =>
                l.Id == link.Id &&
                l.OutTransactionId == link.OutTransactionId &&
                l.InTransactionId == link.InTransactionId)),
            Times.Once);
    }

    [Fact]
    public async Task Handle_DeveRemoverOVinculoUmaUnicaVez_QuandoAsDuasPontasForemDestaImportacao()
    {
        // Arrange: as duas pontas da mesma transferência vieram deste extrato (mesmo vínculo nas duas)
        var link = new TransferLink
        {
            Id = Guid.NewGuid(),
            UserId = UserId,
            OutTransactionId = Guid.NewGuid(),
            InTransactionId = Guid.NewGuid(),
        };
        var outLeg = CreateTransaction(new DateTime(2026, 12, 3), asOut: link);
        var inLeg = CreateTransaction(new DateTime(2026, 12, 3), asIn: link);
        var bankImport = CreateImport(BankImportStatus.Completed, outLeg.Id, inLeg.Id);
        SetupImport(bankImport);
        SetupTransactions(outLeg, inLeg);

        // Act
        await CreateHandler().Handle(new DeleteImportCommand(bankImport.Id, UserId), default);

        // Assert
        _transferRepository.Verify(r => r.RemoveLink(It.IsAny<TransferLink>()), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveInvalidarOCacheDoDashboard_DosMesesDosLancamentosExcluidos()
    {
        // Arrange
        var december = CreateTransaction(new DateTime(2026, 12, 20));
        var november = CreateTransaction(new DateTime(2026, 11, 28));
        var bankImport = CreateImport(BankImportStatus.Completed, december.Id, november.Id);
        SetupImport(bankImport);
        SetupTransactions(december, november);

        IReadOnlyCollection<DateTime>? invalidated = null;
        _cacheInvalidator
            .Setup(c => c.InvalidateAsync(UserId, It.IsAny<IEnumerable<DateTime>>(), default))
            .Callback<Guid, IEnumerable<DateTime>, CancellationToken>((_, dates, _) => invalidated = dates.ToList())
            .Returns(Task.CompletedTask);

        // Act
        await CreateHandler().Handle(new DeleteImportCommand(bankImport.Id, UserId), default);

        // Assert
        invalidated.Should().BeEquivalentTo([december.Date, november.Date]);
    }

    [Fact]
    public async Task Handle_DeveExcluirSoAImportacao_QuandoOsLancamentosCriadosJaForamExcluidosAMao()
    {
        // Arrange: a linha aponta para um lançamento, mas ele já não existe (soft delete anterior)
        var bankImport = CreateImport(BankImportStatus.Completed, Guid.NewGuid());
        SetupImport(bankImport);
        SetupTransactions();

        // Act
        await CreateHandler().Handle(new DeleteImportCommand(bankImport.Id, UserId), default);

        // Assert
        _transactionRepository.Verify(r =>
            r.UpdateRangeAsync(It.IsAny<IEnumerable<Transaction>>(), It.IsAny<CancellationToken>()),
            Times.Never);
        _cacheInvalidator.Verify(c =>
            c.InvalidateAsync(It.IsAny<Guid>(), It.IsAny<IEnumerable<DateTime>>(), It.IsAny<CancellationToken>()),
            Times.Never);
        _bankImportRepository.Verify(r => r.DeleteAsync(bankImport.Id, UserId, default), Times.Once);
    }

    [Fact]
    public async Task Handle_NaoDeveExcluirAImportacao_QuandoFalharAoExcluirOsLancamentos()
    {
        // Arrange: se os lançamentos não puderem ser excluídos, a importação fica para uma nova tentativa
        var created = CreateTransaction(new DateTime(2026, 12, 1));
        var bankImport = CreateImport(BankImportStatus.Completed, created.Id);
        SetupImport(bankImport);
        SetupTransactions(created);

        _transactionRepository
            .Setup(r => r.UpdateRangeAsync(It.IsAny<IEnumerable<Transaction>>(), default))
            .ThrowsAsync(new InvalidOperationException("falha"));

        // Act
        var act = () => CreateHandler().Handle(new DeleteImportCommand(bankImport.Id, UserId), default);

        // Assert
        await act.Should().ThrowAsync<InvalidOperationException>();
        _bankImportRepository.Verify(r =>
            r.DeleteAsync(It.IsAny<Guid>(), It.IsAny<Guid>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task Handle_DeveLancarNotFoundException_QuandoNaoExiste()
    {
        // Arrange
        var importId = Guid.NewGuid();

        _bankImportRepository
            .Setup(r => r.GetByIdAsync(importId, UserId, default))
            .ReturnsAsync((BankImport?)null);

        // Act
        var act = () => CreateHandler().Handle(new DeleteImportCommand(importId, UserId), default);

        // Assert
        await act.Should().ThrowAsync<NotFoundException>();

        _bankImportRepository.Verify(r =>
            r.DeleteAsync(It.IsAny<Guid>(), It.IsAny<Guid>(), default),
            Times.Never);
        _transactionRepository.Verify(r =>
            r.UpdateRangeAsync(It.IsAny<IEnumerable<Transaction>>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }
}
