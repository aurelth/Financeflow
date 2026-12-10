using FinanceFlow.Application.Common.Exceptions;
using FinanceFlow.Application.DTOs.Imports;
using FinanceFlow.Application.Services;
using FinanceFlow.Application.UseCases.Imports.Commands.ConfirmImport;
using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Enums;
using FinanceFlow.Domain.Interfaces;
using FluentAssertions;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace FinanceFlow.UnitTests.Imports;

public class ConfirmImportCommandHandlerTests
{
    private readonly Mock<IBankImportRepository> _bankImportRepository = new();
    private readonly Mock<ITransactionRepository> _transactionRepository = new();
    private readonly Mock<ICategoryRepository> _categoryRepository = new();
    private readonly Mock<ITransferRepository> _transferRepository = new();
    private readonly Mock<ICategoryRuleRepository> _categoryRuleRepository = new();
    private readonly Mock<IDashboardCacheInvalidator> _dashboardCacheInvalidator = new();

    private ConfirmImportCommandHandler CreateHandler() =>
        new(_bankImportRepository.Object,
            _transactionRepository.Object,
            _categoryRepository.Object,
            _transferRepository.Object,
            _categoryRuleRepository.Object,
            _dashboardCacheInvalidator.Object,
            NullLogger<ConfirmImportCommandHandler>.Instance);

    [Fact]
    public async Task Handle_DeveCriarTransacoes_QuandoSelecionadas()
    {
        // Arrange
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var categoryId = Guid.NewGuid();

        var importTransaction = new BankImportTransaction
        {
            Id = Guid.NewGuid(),
            Hash = "hash123",
            Amount = 150.00m,
            Description = "IFOOD",
            Type = TransactionType.Expense,
            Date = DateTime.UtcNow,
            IsDuplicate = false,
            IsSelected = true,
        };

        var bankImport = new BankImport
        {
            Id = importId,
            UserId = userId,
            Status = BankImportStatus.Completed,
            Transactions = [importTransaction],
        };

        var category = new Category
        {
            Id = categoryId,
            Name = "Alimentação",
            Type = TransactionType.Expense,
            IsDefault = true,
        };

        _bankImportRepository
            .Setup(r => r.GetByIdAsync(importId, userId, default))
            .ReturnsAsync(bankImport);

        _categoryRepository
            .Setup(r => r.GetByIdAsync(categoryId, userId, default))
            .ReturnsAsync(category);

        var request = new ConfirmImportRequestDto([
            new ConfirmImportItemDto(importTransaction.Id, true, categoryId, "Expense")
        ]);

        var command = new ConfirmImportCommand(importId, userId, request);

        // Act
        var result = await CreateHandler().Handle(command, default);

        // Assert
        result.Imported.Should().Be(1);
        result.Errors.Should().Be(0);

        _transactionRepository.Verify(r =>
            r.AddAsync(It.Is<Transaction>(t =>
                t.UserId == userId &&
                t.Amount == 150.00m &&
                t.ImportHash == "hash123" &&
                t.CategoryId == categoryId),
            default), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveMarcarImportacaoComoConfirmada_AposImportarLancamentos()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var categoryId = Guid.NewGuid();
        var row = new BankImportTransaction
        {
            Id = Guid.NewGuid(), Hash = "h", Amount = 10m, Description = "IFOOD",
            Type = TransactionType.Expense, Date = DateTime.UtcNow, IsSelected = true,
        };
        var bankImport = new BankImport
        {
            Id = importId, UserId = userId, Status = BankImportStatus.Completed, Transactions = [row],
        };
        _bankImportRepository.Setup(r => r.GetByIdAsync(importId, userId, default)).ReturnsAsync(bankImport);
        _categoryRepository
            .Setup(r => r.GetByIdAsync(categoryId, userId, default))
            .ReturnsAsync(new Category { Id = categoryId, Name = "Alimentação", Type = TransactionType.Expense, IsDefault = true });

        await CreateHandler().Handle(new ConfirmImportCommand(importId, userId,
            new ConfirmImportRequestDto([new ConfirmImportItemDto(row.Id, true, categoryId, "Expense")])), default);

        bankImport.ConfirmedAt.Should().NotBeNull();
    }

    [Fact]
    public async Task Handle_NaoDeveMarcarComoConfirmada_QuandoTudoFalhaAoGravar()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var categoryId = Guid.NewGuid();
        var row = new BankImportTransaction
        {
            Id = Guid.NewGuid(), Hash = "h", Amount = 10m, Description = "IFOOD",
            Type = TransactionType.Expense, Date = DateTime.UtcNow, IsSelected = true,
        };
        var bankImport = new BankImport
        {
            Id = importId, UserId = userId, Status = BankImportStatus.Completed, Transactions = [row],
        };
        _bankImportRepository.Setup(r => r.GetByIdAsync(importId, userId, default)).ReturnsAsync(bankImport);
        _categoryRepository
            .Setup(r => r.GetByIdAsync(categoryId, userId, default))
            .ReturnsAsync(new Category { Id = categoryId, Name = "Alimentação", Type = TransactionType.Expense, IsDefault = true });
        _transactionRepository
            .Setup(r => r.AddAsync(It.IsAny<Transaction>(), default))
            .ThrowsAsync(new InvalidOperationException("falha ao gravar"));

        await CreateHandler().Handle(new ConfirmImportCommand(importId, userId,
            new ConfirmImportRequestDto([new ConfirmImportItemDto(row.Id, true, categoryId, "Expense")])), default);

        bankImport.Imported.Should().Be(0);
        bankImport.Errors.Should().Be(1);
        bankImport.ConfirmedAt.Should().BeNull();
    }

    [Fact]
    public async Task Handle_DeveIgnorarDuplicatas()
    {
        // Arrange
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();

        var importTransaction = new BankImportTransaction
        {
            Id = Guid.NewGuid(),
            Hash = "dupHash",
            Amount = 100.00m,
            Type = TransactionType.Expense,
            Date = DateTime.UtcNow,
            IsDuplicate = true,
            IsSelected = false,
        };

        var bankImport = new BankImport
        {
            Id = importId,
            UserId = userId,
            Status = BankImportStatus.Completed,
            Transactions = [importTransaction],
        };

        _bankImportRepository
            .Setup(r => r.GetByIdAsync(importId, userId, default))
            .ReturnsAsync(bankImport);

        var request = new ConfirmImportRequestDto([
            new ConfirmImportItemDto(importTransaction.Id, true, Guid.NewGuid(), "Expense")
        ]);

        var command = new ConfirmImportCommand(importId, userId, request);

        // Act
        var result = await CreateHandler().Handle(command, default);

        // Assert
        result.Imported.Should().Be(0);
        _transactionRepository.Verify(r =>
            r.AddAsync(It.IsAny<Transaction>(), default), Times.Never);
    }

    // Linha selecionada sem categoria bloqueia a confirmação (nunca some em silêncio)
    [Fact]
    public async Task Handle_DeveBloquearConfirmacao_QuandoCategoryIdEhGuidEmpty()
    {
        // Arrange
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();

        var importTransaction = new BankImportTransaction
        {
            Id = Guid.NewGuid(),
            Hash = "hash456",
            Amount = 50.00m,
            Type = TransactionType.Expense,
            Date = DateTime.UtcNow,
            IsDuplicate = false,
            IsSelected = true,
        };

        var bankImport = new BankImport
        {
            Id = importId,
            UserId = userId,
            Status = BankImportStatus.Completed,
            Transactions = [importTransaction],
        };

        _bankImportRepository
            .Setup(r => r.GetByIdAsync(importId, userId, default))
            .ReturnsAsync(bankImport);

        var request = new ConfirmImportRequestDto([
            new ConfirmImportItemDto(importTransaction.Id, true, Guid.Empty, "Expense") // Sem categoria
        ]);

        var command = new ConfirmImportCommand(importId, userId, request);

        // Act
        var act = () => CreateHandler().Handle(command, default);

        // Assert
        var ex = await act.Should().ThrowAsync<ValidationException>();
        ex.Which.Errors.Should().ContainKey(importTransaction.Id.ToString());
        ex.Which.Errors[importTransaction.Id.ToString()].Should().Contain(ImportRowErrors.MissingCategory);
        _transactionRepository.Verify(r =>
            r.AddAsync(It.IsAny<Transaction>(), default), Times.Never);
        _bankImportRepository.Verify(r =>
            r.UpdateAsync(It.IsAny<BankImport>(), default), Times.Never);
    }

    // Categoria inexistente bloqueia a confirmação
    [Fact]
    public async Task Handle_DeveBloquearConfirmacao_QuandoCategoriaInexistente()
    {
        // Arrange
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var categoryId = Guid.NewGuid();

        var importTransaction = new BankImportTransaction
        {
            Id = Guid.NewGuid(),
            Hash = "hash789",
            Amount = 75.00m,
            Type = TransactionType.Expense,
            Date = DateTime.UtcNow,
            IsDuplicate = false,
            IsSelected = true,
        };

        var bankImport = new BankImport
        {
            Id = importId,
            UserId = userId,
            Status = BankImportStatus.Completed,
            Transactions = [importTransaction],
        };

        _bankImportRepository
            .Setup(r => r.GetByIdAsync(importId, userId, default))
            .ReturnsAsync(bankImport);

        _categoryRepository
            .Setup(r => r.GetByIdAsync(categoryId, userId, default))
            .ReturnsAsync((Category?)null); // Categoria não encontrada

        var request = new ConfirmImportRequestDto([
            new ConfirmImportItemDto(importTransaction.Id, true, categoryId, "Expense")
        ]);

        var command = new ConfirmImportCommand(importId, userId, request);

        // Act
        var act = () => CreateHandler().Handle(command, default);

        // Assert
        var ex = await act.Should().ThrowAsync<ValidationException>();
        ex.Which.Errors[importTransaction.Id.ToString()].Should().Contain(ImportRowErrors.InvalidCategory);
        _transactionRepository.Verify(r =>
            r.AddAsync(It.IsAny<Transaction>(), default), Times.Never);
    }

    // Persiste SuggestedCategoryId após confirmação
    [Fact]
    public async Task Handle_DevePersistirSuggestedCategoryId_AposConfirmacao()
    {
        // Arrange
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var categoryId = Guid.NewGuid();

        var importTransaction = new BankImportTransaction
        {
            Id = Guid.NewGuid(),
            Hash = "hash999",
            Amount = 200.00m,
            Type = TransactionType.Expense,
            Date = DateTime.UtcNow,
            IsDuplicate = false,
            IsSelected = true,
        };

        var bankImport = new BankImport
        {
            Id = importId,
            UserId = userId,
            Status = BankImportStatus.Completed,
            Transactions = [importTransaction],
        };

        var category = new Category
        {
            Id = categoryId,
            Name = "Transporte",
            Type = TransactionType.Expense,
        };

        _bankImportRepository
            .Setup(r => r.GetByIdAsync(importId, userId, default))
            .ReturnsAsync(bankImport);

        _categoryRepository
            .Setup(r => r.GetByIdAsync(categoryId, userId, default))
            .ReturnsAsync(category);

        var request = new ConfirmImportRequestDto([
            new ConfirmImportItemDto(importTransaction.Id, true, categoryId, "Expense")
        ]);

        var command = new ConfirmImportCommand(importId, userId, request);

        // Act
        await CreateHandler().Handle(command, default);

        // Assert: SuggestedCategoryId deve ser persistido na transação de importação
        importTransaction.SuggestedCategoryId.Should().Be(categoryId);
    }

    // Tipo Transfer enviado pelo frontend deve ser persistido
    [Fact]
    public async Task Handle_DeveUsarTipoTransfer_QuandoEnviadoPeloFrontend()
    {
        // Arrange
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var categoryId = Guid.NewGuid();

        var importTransaction = new BankImportTransaction
        {
            Id = Guid.NewGuid(),
            Hash = "hash-transfer",
            Amount = 3000.00m,
            Type = TransactionType.Income, // Original era Income
            Date = DateTime.UtcNow,
            IsDuplicate = false,
            IsSelected = true,
        };

        var bankImport = new BankImport
        {
            Id = importId,
            UserId = userId,
            Status = BankImportStatus.Completed,
            Transactions = [importTransaction],
        };

        var category = new Category
        {
            Id = categoryId,
            Name = "Transferência",
            Type = TransactionType.Transfer,
        };

        _bankImportRepository
            .Setup(r => r.GetByIdAsync(importId, userId, default))
            .ReturnsAsync(bankImport);

        _categoryRepository
            .Setup(r => r.GetByIdAsync(categoryId, userId, default))
            .ReturnsAsync(category);

        var request = new ConfirmImportRequestDto([
            new ConfirmImportItemDto(importTransaction.Id, true, categoryId, "Transfer") // Frontend marcou como Transfer
        ]);

        var command = new ConfirmImportCommand(importId, userId, request);

        // Act
        var result = await CreateHandler().Handle(command, default);

        // Assert
        result.Imported.Should().Be(1);
        _transactionRepository.Verify(r =>
            r.AddAsync(It.Is<Transaction>(t =>
                t.Type == TransactionType.Transfer), // Deve ser Transfer
            default), Times.Once);
    }

    private static BankImportTransaction NewRow(string hash, bool duplicate = false, string externalId = "") => new()
    {
        Id = Guid.NewGuid(),
        Hash = hash,
        ExternalId = externalId,
        Amount = 10m,
        Description = "ITEM",
        Type = TransactionType.Expense,
        Date = DateTime.UtcNow,
        IsDuplicate = duplicate,
        IsSelected = !duplicate,
    };

    private (Guid UserId, Guid ImportId, Guid CategoryId) SetupImport(
        BankImportStatus status, int imported, params BankImportTransaction[] rows)
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var categoryId = Guid.NewGuid();

        var bankImport = new BankImport
        {
            Id = importId,
            UserId = userId,
            AccountId = Guid.NewGuid(),
            Status = status,
            Imported = imported,
            Transactions = rows,
        };

        _bankImportRepository
            .Setup(r => r.GetByIdAsync(importId, userId, default))
            .ReturnsAsync(bankImport);

        _categoryRepository
            .Setup(r => r.GetByIdAsync(categoryId, userId, default))
            .ReturnsAsync(new Category { Id = categoryId, Name = "Geral", Type = TransactionType.Expense });

        return (userId, importId, categoryId);
    }

    // Validação vem antes da gravação: uma linha inválida impede que as válidas sejam criadas
    [Fact]
    public async Task Handle_NaoDeveCriarNenhumaTransacao_QuandoAlgumaLinhaEstaSemCategoria()
    {
        var ok = NewRow("ok");
        var semCategoria = NewRow("sem");
        var (userId, importId, categoryId) = SetupImport(BankImportStatus.Completed, 0, ok, semCategoria);

        var request = new ConfirmImportRequestDto([
            new ConfirmImportItemDto(ok.Id, true, categoryId, "Expense"),
            new ConfirmImportItemDto(semCategoria.Id, true, Guid.Empty, "Expense"),
        ]);

        var act = () => CreateHandler().Handle(new ConfirmImportCommand(importId, userId, request), default);

        var ex = await act.Should().ThrowAsync<ValidationException>();
        ex.Which.Errors.Should().ContainSingle().Which.Key.Should().Be(semCategoria.Id.ToString());
        _transactionRepository.Verify(r => r.AddAsync(It.IsAny<Transaction>(), default), Times.Never);
    }

    // Linha desmarcada sem categoria não bloqueia: o usuário decidiu não importá-la
    [Fact]
    public async Task Handle_NaoDeveBloquear_QuandoLinhaSemCategoriaEstaDesmarcada()
    {
        var ok = NewRow("ok");
        var desmarcada = NewRow("desmarcada");
        var (userId, importId, categoryId) = SetupImport(BankImportStatus.Completed, 0, ok, desmarcada);

        var request = new ConfirmImportRequestDto([
            new ConfirmImportItemDto(ok.Id, true, categoryId, "Expense"),
            new ConfirmImportItemDto(desmarcada.Id, false, Guid.Empty, "Expense"),
        ]);

        var result = await CreateHandler().Handle(new ConfirmImportCommand(importId, userId, request), default);

        result.Imported.Should().Be(1);
    }

    // Transferência não exige categoria
    [Fact]
    public async Task Handle_DeveUsarCategoriaPadraoDeTransferencia_QuandoTransferSemCategoria()
    {
        var row = NewRow("transf");
        var (userId, importId, _) = SetupImport(BankImportStatus.Completed, 0, row);

        var request = new ConfirmImportRequestDto([
            new ConfirmImportItemDto(row.Id, true, Guid.Empty, "Transfer"),
        ]);

        var result = await CreateHandler().Handle(new ConfirmImportCommand(importId, userId, request), default);

        result.Imported.Should().Be(1);
        _transactionRepository.Verify(r => r.AddAsync(It.Is<Transaction>(t =>
            t.Type == TransactionType.Transfer &&
            t.CategoryId == FinanceFlow.Domain.Constants.WellKnownIds.TransferCategoryId), default), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveImportarDuplicata_QuandoImportarMesmoAssim()
    {
        var dup = NewRow("dup", duplicate: true, externalId: "FIT-1");
        var (userId, importId, categoryId) = SetupImport(BankImportStatus.Completed, 0, dup);

        var request = new ConfirmImportRequestDto([
            new ConfirmImportItemDto(dup.Id, true, categoryId, "Expense", ImportAnyway: true),
        ]);

        var result = await CreateHandler().Handle(new ConfirmImportCommand(importId, userId, request), default);

        result.Imported.Should().Be(1);
        _transactionRepository.Verify(r => r.AddAsync(It.Is<Transaction>(t =>
            t.ImportHash == "dup" && t.ExternalId == "FIT-1"), default), Times.Once);
    }

    [Fact]
    public async Task Handle_NaoDeveImportarDuplicata_QuandoSelecionadaSemImportarMesmoAssim()
    {
        var dup = NewRow("dup", duplicate: true);
        var (userId, importId, categoryId) = SetupImport(BankImportStatus.Completed, 0, dup);

        var request = new ConfirmImportRequestDto([
            new ConfirmImportItemDto(dup.Id, true, categoryId, "Expense"),
        ]);

        var result = await CreateHandler().Handle(new ConfirmImportCommand(importId, userId, request), default);

        result.Imported.Should().Be(0);
        _transactionRepository.Verify(r => r.AddAsync(It.IsAny<Transaction>(), default), Times.Never);
    }

    [Fact]
    public async Task Handle_DeveGravarExternalIdNulo_QuandoLinhaNaoTemFitId()
    {
        var row = NewRow("sem-fitid", externalId: "");
        var (userId, importId, categoryId) = SetupImport(BankImportStatus.Completed, 0, row);

        var request = new ConfirmImportRequestDto([
            new ConfirmImportItemDto(row.Id, true, categoryId, "Expense"),
        ]);

        await CreateHandler().Handle(new ConfirmImportCommand(importId, userId, request), default);

        _transactionRepository.Verify(r => r.AddAsync(It.Is<Transaction>(t => t.ExternalId == null), default), Times.Once);
    }

    [Theory]
    [InlineData(BankImportStatus.Pending)]
    [InlineData(BankImportStatus.Processing)]
    public async Task Handle_DeveRecusar_QuandoImportacaoAindaNaoFoiProcessada(BankImportStatus status)
    {
        var row = NewRow("x");
        var (userId, importId, categoryId) = SetupImport(status, 0, row);

        var request = new ConfirmImportRequestDto([
            new ConfirmImportItemDto(row.Id, true, categoryId, "Expense"),
        ]);

        var act = () => CreateHandler().Handle(new ConfirmImportCommand(importId, userId, request), default);

        await act.Should().ThrowAsync<ValidationException>();
        _transactionRepository.Verify(r => r.AddAsync(It.IsAny<Transaction>(), default), Times.Never);
    }

    [Fact]
    public async Task Handle_DeveRecusar_QuandoImportacaoJaFoiConfirmada()
    {
        var row = NewRow("x");
        var (userId, importId, categoryId) = SetupImport(BankImportStatus.Completed, 3, row);

        var request = new ConfirmImportRequestDto([
            new ConfirmImportItemDto(row.Id, true, categoryId, "Expense"),
        ]);

        var act = () => CreateHandler().Handle(new ConfirmImportCommand(importId, userId, request), default);

        await act.Should().ThrowAsync<ValidationException>();
        _transactionRepository.Verify(r => r.AddAsync(It.IsAny<Transaction>(), default), Times.Never);
    }

    // ── Aprendizado de regras de categorização ───────────────────────────────

    private (BankImport Import, BankImportTransaction Row, Category Category) LearningScenario(
        Guid userId,
        Guid importId,
        string description,
        TransactionType type = TransactionType.Expense)
    {
        var category = new Category { Id = Guid.NewGuid(), Name = "Alimentação", Type = type, IsDefault = true };
        var row = new BankImportTransaction
        {
            Id = Guid.NewGuid(), Hash = "h" + Guid.NewGuid(), Amount = 80m, Description = description,
            Type = type, Date = DateTime.UtcNow, IsSelected = true,
        };
        var bankImport = new BankImport
        {
            Id = importId, UserId = userId, Status = BankImportStatus.Completed, Transactions = [row],
        };
        _bankImportRepository.Setup(r => r.GetByIdAsync(importId, userId, default)).ReturnsAsync(bankImport);
        _categoryRepository.Setup(r => r.GetByIdAsync(category.Id, userId, default)).ReturnsAsync(category);
        _categoryRuleRepository
            .Setup(r => r.GetTrackedByKeysAsync(userId, It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([]);
        return (bankImport, row, category);
    }

    private Task<BankImportDto> ConfirmAsync(Guid userId, Guid importId, BankImportTransaction row, Guid categoryId, string type = "Expense") =>
        CreateHandler().Handle(new ConfirmImportCommand(importId, userId,
            new ConfirmImportRequestDto([new ConfirmImportItemDto(row.Id, true, categoryId, type)])), default);

    [Fact]
    public async Task Handle_DeveAprenderRegra_AoConfirmarComCategoria()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var (_, row, category) = LearningScenario(userId, importId, "COMPRA NO DEBITO 12/11 MERCADO EXTRA 1234");

        await ConfirmAsync(userId, importId, row, category.Id);

        _categoryRuleRepository.Verify(r => r.Add(It.Is<CategoryRule>(c =>
            c.UserId == userId &&
            c.Key == "mercado extra" &&
            c.Type == TransactionType.Expense &&
            c.CategoryId == category.Id &&
            c.HitCount == 1)), Times.Once);
        _categoryRuleRepository.Verify(r => r.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveReforcarRegraExistente_QuandoACategoriaECoincide()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var (_, row, category) = LearningScenario(userId, importId, "MERCADO EXTRA");
        var existing = CategoryRule.Create(userId, TransactionType.Expense, "mercado extra", category.Id);
        existing.HitCount = 4;
        _categoryRuleRepository
            .Setup(r => r.GetTrackedByKeysAsync(userId, It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([existing]);

        await ConfirmAsync(userId, importId, row, category.Id);

        existing.HitCount.Should().Be(5);
        _categoryRuleRepository.Verify(r => r.Add(It.IsAny<CategoryRule>()), Times.Never);
    }

    [Fact]
    public async Task Handle_DeveSubstituirARegra_QuandoOUsuarioEscolheOutraCategoria()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var (_, row, category) = LearningScenario(userId, importId, "MERCADO EXTRA");
        var existing = CategoryRule.Create(userId, TransactionType.Expense, "mercado extra", Guid.NewGuid());
        existing.HitCount = 9;
        _categoryRuleRepository
            .Setup(r => r.GetTrackedByKeysAsync(userId, It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([existing]);

        await ConfirmAsync(userId, importId, row, category.Id);

        existing.CategoryId.Should().Be(category.Id);
        existing.HitCount.Should().Be(1);
    }

    [Fact]
    public async Task Handle_NaoDeveAprender_QuandoADescricaoNaoIdentificaNinguem()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var (_, row, category) = LearningScenario(userId, importId, "PIX ENVIADO");

        var result = await ConfirmAsync(userId, importId, row, category.Id);

        result.Imported.Should().Be(1);
        _categoryRuleRepository.Verify(r => r.Add(It.IsAny<CategoryRule>()), Times.Never);
        _categoryRuleRepository.Verify(r => r.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_NaoDeveAprender_QuandoALinhaNaoFoiImportada()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var (_, row, category) = LearningScenario(userId, importId, "MERCADO EXTRA");
        _transactionRepository
            .Setup(r => r.AddAsync(It.IsAny<Transaction>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException("falha ao gravar"));

        var result = await ConfirmAsync(userId, importId, row, category.Id);

        result.Errors.Should().Be(1);
        _categoryRuleRepository.Verify(r => r.Add(It.IsAny<CategoryRule>()), Times.Never);
    }

    [Fact]
    public async Task Handle_DeveManterAImportacao_QuandoAGravacaoDaRegraFalha()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var (bankImport, row, category) = LearningScenario(userId, importId, "MERCADO EXTRA");
        _categoryRuleRepository
            .Setup(r => r.SaveChangesAsync(It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException("índice único violado"));

        var result = await ConfirmAsync(userId, importId, row, category.Id);

        result.Imported.Should().Be(1);
        result.Errors.Should().Be(0);
        bankImport.ConfirmedAt.Should().NotBeNull();
    }

    [Fact]
    public async Task Handle_DeveContarVezesPorRegra_QuandoADescricaoSeRepeteNoLote()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var (bankImport, first, category) = LearningScenario(userId, importId, "UBER *TRIP 111");
        var second = new BankImportTransaction
        {
            Id = Guid.NewGuid(), Hash = "h2", Amount = 20m, Description = "UBER *TRIP 222",
            Type = TransactionType.Expense, Date = DateTime.UtcNow, IsSelected = true,
        };
        bankImport.Transactions = [first, second];

        await CreateHandler().Handle(new ConfirmImportCommand(importId, userId,
            new ConfirmImportRequestDto([
                new ConfirmImportItemDto(first.Id, true, category.Id, "Expense"),
                new ConfirmImportItemDto(second.Id, true, category.Id, "Expense"),
            ])), default);

        // As duas linhas geram a mesma chave: uma única regra, com a contagem refletindo as duas confirmações
        _categoryRuleRepository.Verify(r => r.Add(It.Is<CategoryRule>(c => c.Key == "uber trip" && c.HitCount == 2)), Times.Once);
        _categoryRuleRepository.Verify(r => r.Add(It.IsAny<CategoryRule>()), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveManterAOrigemDaSugestao_QuandoOUsuarioAceitaACategoria()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var (_, row, category) = LearningScenario(userId, importId, "MERCADO EXTRA");
        row.SuggestedCategoryId = category.Id;
        row.SuggestionSource = CategorySuggestionSource.Rule;

        await ConfirmAsync(userId, importId, row, category.Id);

        row.SuggestionSource.Should().Be(CategorySuggestionSource.Rule);
    }

    [Fact]
    public async Task Handle_DeveLimparAOrigemDaSugestao_QuandoOUsuarioTrocaACategoria()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var (_, row, category) = LearningScenario(userId, importId, "MERCADO EXTRA");
        row.SuggestedCategoryId = Guid.NewGuid();
        row.SuggestionSource = CategorySuggestionSource.Rule;

        await ConfirmAsync(userId, importId, row, category.Id);

        row.SuggestionSource.Should().BeNull();
        row.SuggestedCategoryId.Should().Be(category.Id);
    }

    // ── Subcategoria na importação ───────────────────────────────────────────

    private (BankImport Import, BankImportTransaction Row, Category Category) SubcategoryScenario(
        Guid userId,
        Guid importId,
        string description,
        params Subcategory[] subcategories)
    {
        var scenario = LearningScenario(userId, importId, description);
        scenario.Category.UserId = userId;
        scenario.Category.IsDefault = false;
        foreach (var sub in subcategories)
        {
            sub.CategoryId = scenario.Category.Id;
            scenario.Category.Subcategories.Add(sub);
        }
        return scenario;
    }

    private Task<BankImportDto> ConfirmWithSubcategoryAsync(
        Guid userId, Guid importId, BankImportTransaction row, Guid categoryId, Guid? subcategoryId, string type = "Expense") =>
        CreateHandler().Handle(new ConfirmImportCommand(importId, userId,
            new ConfirmImportRequestDto([new ConfirmImportItemDto(
                row.Id, true, categoryId, type, SubcategoryId: subcategoryId)])), default);

    [Fact]
    public async Task Handle_DeveGravarASubcategoria_QuandoPertenceACategoria()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var condominio = new Subcategory { Id = Guid.NewGuid(), Name = "Condomínio" };
        var (_, row, category) = SubcategoryScenario(userId, importId, "IMOBILIARIA SOL", condominio);

        var result = await ConfirmWithSubcategoryAsync(userId, importId, row, category.Id, condominio.Id);

        result.Imported.Should().Be(1);
        _transactionRepository.Verify(r => r.AddAsync(
            It.Is<Transaction>(t => t.CategoryId == category.Id && t.SubcategoryId == condominio.Id),
            It.IsAny<CancellationToken>()), Times.Once);
        row.SuggestedSubcategoryId.Should().Be(condominio.Id);
    }

    [Fact]
    public async Task Handle_NaoDeveGravarSubcategoria_QuandoSoACategoriaFoiEscolhida()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var (_, row, category) = SubcategoryScenario(
            userId, importId, "IMOBILIARIA SOL", new Subcategory { Id = Guid.NewGuid(), Name = "Condomínio" });

        await ConfirmWithSubcategoryAsync(userId, importId, row, category.Id, null);

        _transactionRepository.Verify(r => r.AddAsync(
            It.Is<Transaction>(t => t.CategoryId == category.Id && t.SubcategoryId == null),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveTratarSubcategoriaVaziaComoNenhuma()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var (_, row, category) = SubcategoryScenario(userId, importId, "IMOBILIARIA SOL");

        var result = await ConfirmWithSubcategoryAsync(userId, importId, row, category.Id, Guid.Empty);

        result.Imported.Should().Be(1);
        _transactionRepository.Verify(r => r.AddAsync(
            It.Is<Transaction>(t => t.SubcategoryId == null), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveRecusarALinha_QuandoASubcategoriaEDeOutraCategoria()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var (_, row, category) = SubcategoryScenario(userId, importId, "IMOBILIARIA SOL");

        var act = () => ConfirmWithSubcategoryAsync(userId, importId, row, category.Id, Guid.NewGuid());

        var ex = await act.Should().ThrowAsync<ValidationException>();
        ex.Which.Errors[row.Id.ToString()].Should().Contain(ImportRowErrors.InvalidSubcategory);
        _transactionRepository.Verify(r => r.AddAsync(It.IsAny<Transaction>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_DeveRecusarALinha_QuandoASubcategoriaEstaInativa()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var inativa = new Subcategory { Id = Guid.NewGuid(), Name = "Condomínio", IsActive = false };
        var (_, row, category) = SubcategoryScenario(userId, importId, "IMOBILIARIA SOL", inativa);

        var act = () => ConfirmWithSubcategoryAsync(userId, importId, row, category.Id, inativa.Id);

        var ex = await act.Should().ThrowAsync<ValidationException>();
        ex.Which.Errors[row.Id.ToString()].Should().Contain(ImportRowErrors.InvalidSubcategory);
    }

    [Fact]
    public async Task Handle_DeveRecusarALinha_QuandoASubcategoriaFoiApagada()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var apagada = new Subcategory { Id = Guid.NewGuid(), Name = "Condomínio", DeletedAt = DateTime.UtcNow };
        var (_, row, category) = SubcategoryScenario(userId, importId, "IMOBILIARIA SOL", apagada);

        var act = () => ConfirmWithSubcategoryAsync(userId, importId, row, category.Id, apagada.Id);

        var ex = await act.Should().ThrowAsync<ValidationException>();
        ex.Which.Errors[row.Id.ToString()].Should().Contain(ImportRowErrors.InvalidSubcategory);
    }

    [Fact]
    public async Task Handle_NaoDeveGravarNada_QuandoUmaLinhaTemSubcategoriaInvalida()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var (bankImport, first, category) = SubcategoryScenario(userId, importId, "IMOBILIARIA SOL");
        var second = new BankImportTransaction
        {
            Id = Guid.NewGuid(), Hash = "h2", Amount = 20m, Description = "PADARIA CENTRAL",
            Type = TransactionType.Expense, Date = DateTime.UtcNow, IsSelected = true,
        };
        bankImport.Transactions = [first, second];

        var act = () => CreateHandler().Handle(new ConfirmImportCommand(importId, userId,
            new ConfirmImportRequestDto([
                new ConfirmImportItemDto(first.Id, true, category.Id, "Expense"),
                new ConfirmImportItemDto(second.Id, true, category.Id, "Expense", SubcategoryId: Guid.NewGuid()),
            ])), default);

        var ex = await act.Should().ThrowAsync<ValidationException>();
        ex.Which.Errors.Keys.Should().ContainSingle().Which.Should().Be(second.Id.ToString());
        _transactionRepository.Verify(r => r.AddAsync(It.IsAny<Transaction>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_DeveIgnorarSubcategoria_EmTransferencia()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var (_, row, _) = SubcategoryScenario(userId, importId, "PIX ENVIADO");

        var result = await ConfirmWithSubcategoryAsync(
            userId, importId, row, Guid.Empty, Guid.NewGuid(), type: "Transfer");

        result.Imported.Should().Be(1);
        _transactionRepository.Verify(r => r.AddAsync(
            It.Is<Transaction>(t => t.Type == TransactionType.Transfer && t.SubcategoryId == null),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveAprenderASubcategoria_AoConfirmar()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var condominio = new Subcategory { Id = Guid.NewGuid(), Name = "Condomínio" };
        var (_, row, category) = SubcategoryScenario(userId, importId, "IMOBILIARIA SOL", condominio);

        await ConfirmWithSubcategoryAsync(userId, importId, row, category.Id, condominio.Id);

        _categoryRuleRepository.Verify(r => r.Add(It.Is<CategoryRule>(c =>
            c.Key == "imobiliaria sol" &&
            c.CategoryId == category.Id &&
            c.SubcategoryId == condominio.Id &&
            c.HitCount == 1)), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveAprenderSoACategoria_QuandoNaoHaSubcategoria()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var (_, row, category) = SubcategoryScenario(
            userId, importId, "IMOBILIARIA SOL", new Subcategory { Id = Guid.NewGuid(), Name = "Condomínio" });

        await ConfirmWithSubcategoryAsync(userId, importId, row, category.Id, null);

        _categoryRuleRepository.Verify(r => r.Add(It.Is<CategoryRule>(c =>
            c.CategoryId == category.Id && c.SubcategoryId == null)), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveReforcarARegra_QuandoCategoriaESubcategoriaCoincidem()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var condominio = new Subcategory { Id = Guid.NewGuid(), Name = "Condomínio" };
        var (_, row, category) = SubcategoryScenario(userId, importId, "IMOBILIARIA SOL", condominio);
        var existing = CategoryRule.Create(
            userId, TransactionType.Expense, "imobiliaria sol", category.Id, subcategoryId: condominio.Id);
        existing.HitCount = 4;
        _categoryRuleRepository
            .Setup(r => r.GetTrackedByKeysAsync(userId, It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([existing]);

        await ConfirmWithSubcategoryAsync(userId, importId, row, category.Id, condominio.Id);

        existing.HitCount.Should().Be(5);
        existing.SubcategoryId.Should().Be(condominio.Id);
        _categoryRuleRepository.Verify(r => r.Add(It.IsAny<CategoryRule>()), Times.Never);
    }

    [Fact]
    public async Task Handle_DeveRecomecarARegra_QuandoSoASubcategoriaMuda()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var aluguel = new Subcategory { Id = Guid.NewGuid(), Name = "Aluguel" };
        var condominio = new Subcategory { Id = Guid.NewGuid(), Name = "Condomínio" };
        var (_, row, category) = SubcategoryScenario(userId, importId, "IMOBILIARIA SOL", aluguel, condominio);
        var existing = CategoryRule.Create(
            userId, TransactionType.Expense, "imobiliaria sol", category.Id, subcategoryId: aluguel.Id);
        existing.HitCount = 9;
        _categoryRuleRepository
            .Setup(r => r.GetTrackedByKeysAsync(userId, It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([existing]);

        await ConfirmWithSubcategoryAsync(userId, importId, row, category.Id, condominio.Id);

        existing.CategoryId.Should().Be(category.Id);
        existing.SubcategoryId.Should().Be(condominio.Id);
        existing.HitCount.Should().Be(1);
    }

    [Fact]
    public async Task Handle_DeveEsquecerASubcategoriaDaRegra_QuandoOUsuarioEscolheSoACategoria()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var aluguel = new Subcategory { Id = Guid.NewGuid(), Name = "Aluguel" };
        var (_, row, category) = SubcategoryScenario(userId, importId, "IMOBILIARIA SOL", aluguel);
        var existing = CategoryRule.Create(
            userId, TransactionType.Expense, "imobiliaria sol", category.Id, subcategoryId: aluguel.Id);
        _categoryRuleRepository
            .Setup(r => r.GetTrackedByKeysAsync(userId, It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([existing]);

        await ConfirmWithSubcategoryAsync(userId, importId, row, category.Id, null);

        existing.SubcategoryId.Should().BeNull();
        existing.HitCount.Should().Be(1);
    }

    [Fact]
    public async Task Handle_DeveValerAUltimaEscolha_QuandoAMesmaDescricaoTemSubcategoriasDiferentesNoLote()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var aluguel = new Subcategory { Id = Guid.NewGuid(), Name = "Aluguel" };
        var condominio = new Subcategory { Id = Guid.NewGuid(), Name = "Condomínio" };
        var (bankImport, first, category) = SubcategoryScenario(userId, importId, "IMOBILIARIA SOL 1", aluguel, condominio);
        var second = new BankImportTransaction
        {
            Id = Guid.NewGuid(), Hash = "h2", Amount = 20m, Description = "IMOBILIARIA SOL 2",
            Type = TransactionType.Expense, Date = DateTime.UtcNow, IsSelected = true,
        };
        bankImport.Transactions = [first, second];

        await CreateHandler().Handle(new ConfirmImportCommand(importId, userId,
            new ConfirmImportRequestDto([
                new ConfirmImportItemDto(first.Id, true, category.Id, "Expense", SubcategoryId: aluguel.Id),
                new ConfirmImportItemDto(second.Id, true, category.Id, "Expense", SubcategoryId: condominio.Id),
            ])), default);

        _categoryRuleRepository.Verify(r => r.Add(It.Is<CategoryRule>(c =>
            c.Key == "imobiliaria sol" && c.SubcategoryId == condominio.Id && c.HitCount == 1)), Times.Once);
        _categoryRuleRepository.Verify(r => r.Add(It.IsAny<CategoryRule>()), Times.Once);
    }

    // ── Escolhas diferentes para a mesma descrição no lote (o usuário muda só uma linha) ───────────────

    // Confirma as linhas do mesmo estabelecimento ("IMOBILIARIA SOL n"), cada uma com a sua subcategoria
    private async Task ConfirmSameMerchantAsync(
        Guid userId, Guid importId, BankImport bankImport, BankImportTransaction first, Guid categoryId,
        params Guid[] subcategoryIds)
    {
        var rows = new List<BankImportTransaction> { first };
        for (var i = 1; i < subcategoryIds.Length; i++)
            rows.Add(new BankImportTransaction
            {
                Id = Guid.NewGuid(), Hash = "h" + (i + 1), Amount = 20m, Description = $"IMOBILIARIA SOL {i + 1}",
                Type = TransactionType.Expense, Date = DateTime.UtcNow, IsSelected = true,
            });
        bankImport.Transactions = rows;

        await CreateHandler().Handle(new ConfirmImportCommand(importId, userId,
            new ConfirmImportRequestDto(rows
                .Select((row, i) => new ConfirmImportItemDto(row.Id, true, categoryId, "Expense", SubcategoryId: subcategoryIds[i]))
                .ToList())), default);
    }

    [Fact]
    public async Task Handle_DeveAprenderAEscolhaMaisFrequente_QuandoAMesmaDescricaoDivergeNoLote()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var aluguel = new Subcategory { Id = Guid.NewGuid(), Name = "Aluguel" };
        var condominio = new Subcategory { Id = Guid.NewGuid(), Name = "Condomínio" };
        var (bankImport, first, category) = SubcategoryScenario(userId, importId, "IMOBILIARIA SOL 1", aluguel, condominio);

        // Duas linhas em "Aluguel" e a última em "Condomínio": a exceção não vira a regra
        await ConfirmSameMerchantAsync(userId, importId, bankImport, first, category.Id, aluguel.Id, aluguel.Id, condominio.Id);

        _categoryRuleRepository.Verify(r => r.Add(It.Is<CategoryRule>(c =>
            c.Key == "imobiliaria sol" && c.SubcategoryId == aluguel.Id && c.HitCount == 2)), Times.Once);
        _categoryRuleRepository.Verify(r => r.Add(It.IsAny<CategoryRule>()), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveManterARegraExistente_QuandoOLoteEmpataComEla()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var aluguel = new Subcategory { Id = Guid.NewGuid(), Name = "Aluguel" };
        var condominio = new Subcategory { Id = Guid.NewGuid(), Name = "Condomínio" };
        var (bankImport, first, category) = SubcategoryScenario(userId, importId, "IMOBILIARIA SOL 1", aluguel, condominio);
        var existing = CategoryRule.Create(
            userId, TransactionType.Expense, "imobiliaria sol", category.Id, subcategoryId: aluguel.Id);
        existing.HitCount = 3;
        _categoryRuleRepository
            .Setup(r => r.GetTrackedByKeysAsync(userId, It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([existing]);

        // Empate de 1 a 1 e a última linha é a exceção: a regra que já existia continua valendo
        await ConfirmSameMerchantAsync(userId, importId, bankImport, first, category.Id, aluguel.Id, condominio.Id);

        existing.SubcategoryId.Should().Be(aluguel.Id);
        existing.HitCount.Should().Be(4);
        _categoryRuleRepository.Verify(r => r.Add(It.IsAny<CategoryRule>()), Times.Never);
    }

    [Fact]
    public async Task Handle_DeveTrocarARegraExistente_QuandoOutraEscolhaVenceNoLote()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var aluguel = new Subcategory { Id = Guid.NewGuid(), Name = "Aluguel" };
        var condominio = new Subcategory { Id = Guid.NewGuid(), Name = "Condomínio" };
        var (bankImport, first, category) = SubcategoryScenario(userId, importId, "IMOBILIARIA SOL 1", aluguel, condominio);
        var existing = CategoryRule.Create(
            userId, TransactionType.Expense, "imobiliaria sol", category.Id, subcategoryId: aluguel.Id);
        existing.HitCount = 9;
        _categoryRuleRepository
            .Setup(r => r.GetTrackedByKeysAsync(userId, It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([existing]);

        // Duas linhas em "Condomínio" contra uma em "Aluguel": a maioria do lote vence a regra antiga
        await ConfirmSameMerchantAsync(userId, importId, bankImport, first, category.Id, condominio.Id, aluguel.Id, condominio.Id);

        existing.SubcategoryId.Should().Be(condominio.Id);
        existing.HitCount.Should().Be(2);
    }

    [Fact]
    public async Task Handle_DeveManterAOrigemDaSugestao_QuandoOUsuarioAceitaCategoriaESubcategoria()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var condominio = new Subcategory { Id = Guid.NewGuid(), Name = "Condomínio" };
        var (_, row, category) = SubcategoryScenario(userId, importId, "IMOBILIARIA SOL", condominio);
        row.SuggestedCategoryId = category.Id;
        row.SuggestedSubcategoryId = condominio.Id;
        row.SuggestionSource = CategorySuggestionSource.Rule;

        await ConfirmWithSubcategoryAsync(userId, importId, row, category.Id, condominio.Id);

        row.SuggestionSource.Should().Be(CategorySuggestionSource.Rule);
    }

    [Fact]
    public async Task Handle_DeveLimparAOrigemDaSugestao_QuandoOUsuarioTrocaSoASubcategoria()
    {
        var userId = Guid.NewGuid();
        var importId = Guid.NewGuid();
        var aluguel = new Subcategory { Id = Guid.NewGuid(), Name = "Aluguel" };
        var condominio = new Subcategory { Id = Guid.NewGuid(), Name = "Condomínio" };
        var (_, row, category) = SubcategoryScenario(userId, importId, "IMOBILIARIA SOL", aluguel, condominio);
        row.SuggestedCategoryId = category.Id;
        row.SuggestedSubcategoryId = aluguel.Id;
        row.SuggestionSource = CategorySuggestionSource.Rule;

        await ConfirmWithSubcategoryAsync(userId, importId, row, category.Id, condominio.Id);

        row.SuggestionSource.Should().BeNull();
        row.SuggestedSubcategoryId.Should().Be(condominio.Id);
    }
}
