using FinanceFlow.Application.DTOs.Imports;
using FinanceFlow.Application.UseCases.Imports.Queries.GetImportPreview;
using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Enums;
using FinanceFlow.Domain.Interfaces;
using FluentAssertions;
using Moq;

namespace FinanceFlow.UnitTests.Imports;

/// <summary>A revisão devolve a subcategoria aprendida junto com a categoria sugerida.</summary>
public class GetImportPreviewSubcategoryTests
{
    private readonly Mock<IBankImportRepository> _bankImportRepository = new();
    private readonly Mock<ITransferRepository> _transferRepository = new();
    private readonly Mock<IUserRepository> _userRepository = new();
    private readonly Guid _userId = Guid.NewGuid();
    private readonly Guid _importId = Guid.NewGuid();

    private async Task<BankImportTransactionDto> PreviewAsync(BankImportTransaction row)
    {
        _bankImportRepository
            .Setup(r => r.GetByIdAsync(_importId, _userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new BankImport
            {
                Id = _importId,
                UserId = _userId,
                Status = BankImportStatus.Completed,
                Transactions = [row],
            });
        _bankImportRepository
            .Setup(r => r.GetTransactionsByIdsAsync(
                _userId, It.IsAny<IReadOnlyCollection<Guid>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([]);

        var handler = new GetImportPreviewQueryHandler(
            _bankImportRepository.Object, _transferRepository.Object, _userRepository.Object);

        var result = await handler.Handle(new GetImportPreviewQuery(_importId, _userId), default);
        return result.Transactions.Single();
    }

    private static BankImportTransaction Row(Guid? categoryId, Guid? subcategoryId) =>
        new()
        {
            Id = Guid.NewGuid(),
            Description = "PIX ENVIADO - IMOBILIARIA SOL",
            Amount = 900m,
            Type = TransactionType.Expense,
            Date = new DateTime(2026, 12, 1),
            SuggestedCategoryId = categoryId,
            SuggestedSubcategoryId = subcategoryId,
            SuggestionSource = categoryId.HasValue ? CategorySuggestionSource.Rule : null,
        };

    [Fact]
    public async Task Handle_DeveDevolverASubcategoriaSugerida_JuntoComACategoria()
    {
        var categoryId = Guid.NewGuid();
        var subcategoryId = Guid.NewGuid();

        var dto = await PreviewAsync(Row(categoryId, subcategoryId));

        dto.SuggestedCategoryId.Should().Be(categoryId);
        dto.SuggestedSubcategoryId.Should().Be(subcategoryId);
    }

    [Fact]
    public async Task Handle_NaoDeveDevolverSubcategoria_QuandoSoACategoriaFoiSugerida()
    {
        var dto = await PreviewAsync(Row(Guid.NewGuid(), null));

        dto.SuggestedSubcategoryId.Should().BeNull();
    }

    [Fact]
    public async Task Handle_NaoDeveDevolverSubcategoria_QuandoNaoHaCategoriaSugerida()
    {
        // Subcategoria sem categoria não faz sentido: a revisão a ignora
        var dto = await PreviewAsync(Row(null, Guid.NewGuid()));

        dto.SuggestedCategoryId.Should().BeNull();
        dto.SuggestedSubcategoryId.Should().BeNull();
    }
}
