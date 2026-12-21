using FinanceFlow.Application.DTOs.Imports;
using FinanceFlow.Application.UseCases.Imports.Queries.GetImportPreview;
using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Enums;
using FinanceFlow.Domain.Interfaces;
using FluentAssertions;
using Moq;

namespace FinanceFlow.UnitTests.Imports;

/// <summary>
/// O preview informa quantos lançamentos a importação já criou: é assim que a revisão sabe que a importação
/// foi confirmada e deixa de oferecer a confirmação de novo.
/// </summary>
public class GetImportPreviewImportedTests
{
    private readonly Mock<IBankImportRepository> _bankImportRepository = new();
    private readonly Mock<ITransferRepository> _transferRepository = new();
    private readonly Mock<IUserRepository> _userRepository = new();
    private readonly Guid _userId = Guid.NewGuid();
    private readonly Guid _importId = Guid.NewGuid();

    private async Task<BankImportPreviewDto> PreviewAsync(int imported)
    {
        _userRepository
            .Setup(r => r.GetByIdAsync(_userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new User { Id = _userId, Name = "Maria Souza" });

        _bankImportRepository
            .Setup(r => r.GetByIdAsync(_importId, _userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new BankImport
            {
                Id = _importId,
                UserId = _userId,
                Status = BankImportStatus.Completed,
                Imported = imported,
                Transactions =
                [
                    new BankImportTransaction
                    {
                        Id = Guid.NewGuid(),
                        Description = "MERCADO",
                        Amount = 50m,
                        Type = TransactionType.Expense,
                        Date = new DateTime(2026, 12, 1),
                    },
                ],
            });

        _bankImportRepository
            .Setup(r => r.GetTransactionsByIdsAsync(
                _userId, It.IsAny<IReadOnlyCollection<Guid>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([]);

        var handler = new GetImportPreviewQueryHandler(
            _bankImportRepository.Object, _transferRepository.Object, _userRepository.Object);

        return await handler.Handle(new GetImportPreviewQuery(_importId, _userId), default);
    }

    [Fact]
    public async Task Handle_DeveInformarZero_QuandoAImportacaoAindaNaoFoiConfirmada()
    {
        (await PreviewAsync(imported: 0)).Imported.Should().Be(0);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(106)]
    public async Task Handle_DeveInformarOsLancamentosCriados_QuandoAImportacaoJaFoiConfirmada(int imported)
    {
        (await PreviewAsync(imported)).Imported.Should().Be(imported);
    }
}
