using System.Security.Cryptography;
using System.Text;
using FinanceFlow.Application.Common.Interfaces;
using FinanceFlow.Application.DTOs.Imports;
using FinanceFlow.Application.Services;
using FinanceFlow.Application.UseCases.Imports.Commands.UploadOFX;
using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Enums;
using FinanceFlow.Domain.Interfaces;
using FinanceFlow.Domain.ValueObjects;
using FluentAssertions;
using Microsoft.Extensions.Configuration;
using Moq;

namespace FinanceFlow.UnitTests.Imports;

public class UploadOFXCommandHandlerTests
{
    private readonly Mock<IBankImportRepository> _bankImportRepository = new();
    private readonly Mock<IOFXParserService> _ofxParserService = new();
    private readonly Mock<ICategoryRepository> _categoryRepository = new();
    private readonly Mock<ICategoryRuleRepository> _categoryRuleRepository = new();
    private readonly Mock<IAccountRepository> _accountRepository = new();
    private readonly Mock<IAccountKeyHasher> _accountKeyHasher = new();
    private readonly Mock<IEventPublisher> _eventPublisher = new();
    private readonly IConfiguration _configuration;

    public UploadOFXCommandHandlerTests()
    {
        _categoryRuleRepository
            .Setup(r => r.GetByKeysAsync(It.IsAny<Guid>(), It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([]);
        _accountKeyHasher
            .Setup(h => h.ComputeKey(It.IsAny<Guid>(), It.IsAny<string?>(), It.IsAny<string>()))
            .Returns("chave-da-conta");
        _accountKeyHasher
            .Setup(h => h.Last4(It.IsAny<string>()))
            .Returns("1234");
        _accountRepository
            .Setup(r => r.GetOrCreateDefaultAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(() => Account.CreateDefault(Guid.NewGuid()));

        _configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Kafka:Topics:BankImportCreated"] = "finance.bankimport.created",
            })
            .Build();
    }

    // O handler só lê o OFX; criar a importação é do serviço compartilhado com o CSV
    private UploadOFXCommandHandler CreateHandler() =>
        new(_ofxParserService.Object,
            new StatementImportService(
                _bankImportRepository.Object,
                _categoryRepository.Object,
                _categoryRuleRepository.Object,
                _accountRepository.Object,
                _accountKeyHasher.Object,
                _eventPublisher.Object,
                _configuration));

    [Fact]
    public async Task Handle_DeveCriarBankImport_QuandoOFXValido()
    {
        // Arrange
        var userId = Guid.NewGuid();
        var transactions = new List<OFXTransaction>
        {
            new("FIT001", DateTime.UtcNow, -150.00m, "IFOOD*RESTAURANTE", "DEBIT"),
            new("FIT002", DateTime.UtcNow, -50.00m,  "UBER TRIP",         "DEBIT"),
        };

        var parseResult = new OFXParseResult(
            AccountId: "12345",
            BankId: "001",
            StartDate: DateTime.UtcNow.AddDays(-30),
            EndDate: DateTime.UtcNow,
            Transactions: transactions);

        _ofxParserService
            .Setup(s => s.Parse(It.IsAny<Stream>()))
            .Returns(parseResult);

        _categoryRepository
            .Setup(r => r.GetAllDefaultAsync(default))
            .ReturnsAsync([]);

        var command = new UploadOFXCommand(
            UserId: userId,
            FileStream: new MemoryStream(),
            FileName: "extrato.ofx");

        // Act
        var result = await CreateHandler().Handle(command, default);

        // Assert
        result.Should().NotBeNull();
        result.FileName.Should().Be("extrato.ofx");
        result.TotalRecords.Should().Be(2);

        _bankImportRepository.Verify(r =>
            r.AddAsync(It.Is<BankImport>(b =>
                b.UserId == userId &&
                b.FileName == "extrato.ofx" &&
                b.TotalRecords == 2),
            default), Times.Once);

        _eventPublisher.Verify(p =>
            p.PublishAsync(
                "finance.bankimport.created",
                It.IsAny<object>(),
                default),
            Times.Once);
    }

    [Fact]
    public async Task Handle_DeveGuardarOBancoEDevolverBancoEPeriodo_QuandoOFXInformaOBanco()
    {
        var parseResult = new OFXParseResult(
            AccountId: "12345",
            BankId: "260",
            StartDate: new DateTime(2026, 10, 1),
            EndDate: new DateTime(2026, 10, 31),
            Transactions: [new("FIT001", new DateTime(2026, 10, 10), -10m, "UBER", "DEBIT")],
            BankName: "Nubank");

        _ofxParserService.Setup(s => s.Parse(It.IsAny<Stream>())).Returns(parseResult);
        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([]);

        var result = await CreateHandler().Handle(
            new UploadOFXCommand(Guid.NewGuid(), new MemoryStream(Encoding.UTF8.GetBytes("ofx")), "colado.ofx"), default);

        result.BankName.Should().Be("Nubank");
        result.StatementStart.Should().Be(new DateTime(2026, 10, 1));
        result.StatementEnd.Should().Be(new DateTime(2026, 10, 31));
        result.CustomName.Should().BeNull();

        _bankImportRepository.Verify(r =>
            r.AddAsync(It.Is<BankImport>(b => b.BankName == "Nubank" && b.CustomName == null), default),
            Times.Once);
    }

    [Fact]
    public async Task Handle_DeveDeixarOBancoVazio_QuandoOArquivoNaoIdentificaOBanco()
    {
        var parseResult = new OFXParseResult(
            AccountId: "12345",
            BankId: "001",
            StartDate: new DateTime(2026, 10, 1),
            EndDate: new DateTime(2026, 10, 31),
            Transactions: [new("FIT001", new DateTime(2026, 10, 10), -10m, "UBER", "DEBIT")]);

        _ofxParserService.Setup(s => s.Parse(It.IsAny<Stream>())).Returns(parseResult);
        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([]);

        var result = await CreateHandler().Handle(
            new UploadOFXCommand(Guid.NewGuid(), new MemoryStream(Encoding.UTF8.GetBytes("ofx")), "extrato.ofx"), default);

        result.BankName.Should().BeNull();

        _bankImportRepository.Verify(r =>
            r.AddAsync(It.Is<BankImport>(b => b.BankName == null), default), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveGuardarSaldoEPeriodoDoExtrato_QuandoOFXTrazLedgerBalance()
    {
        var userId = Guid.NewGuid();
        var parseResult = new OFXParseResult(
            AccountId: "12345",
            BankId: "001",
            StartDate: new DateTime(2026, 2, 1),
            EndDate: new DateTime(2026, 2, 28),
            Transactions: [new("FIT001", new DateTime(2026, 2, 10), -10m, "UBER", "DEBIT")],
            LedgerBalance: 1234.56m,
            LedgerBalanceDate: new DateTime(2026, 2, 28));

        _ofxParserService.Setup(s => s.Parse(It.IsAny<Stream>())).Returns(parseResult);
        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([]);

        await CreateHandler().Handle(
            new UploadOFXCommand(userId, new MemoryStream(Encoding.UTF8.GetBytes("ofx")), "fev.ofx"), default);

        _bankImportRepository.Verify(r => r.AddAsync(It.Is<BankImport>(b =>
            b.LedgerBalance == 1234.56m &&
            b.LedgerBalanceDate == new DateTime(2026, 2, 28) &&
            b.StatementStart == new DateTime(2026, 2, 1) &&
            b.StatementEnd == new DateTime(2026, 2, 28) &&
            b.ConfirmedAt == null), default), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveDeixarSaldoVazio_QuandoOFXNaoTrazLedgerBalance()
    {
        var parseResult = new OFXParseResult(
            AccountId: "12345",
            BankId: "001",
            StartDate: default,
            EndDate: default,
            Transactions: [new("FIT001", new DateTime(2026, 2, 10), -10m, "UBER", "DEBIT")]);

        _ofxParserService.Setup(s => s.Parse(It.IsAny<Stream>())).Returns(parseResult);
        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([]);

        await CreateHandler().Handle(
            new UploadOFXCommand(Guid.NewGuid(), new MemoryStream(Encoding.UTF8.GetBytes("ofx")), "fev.ofx"), default);

        _bankImportRepository.Verify(r => r.AddAsync(It.Is<BankImport>(b =>
            b.LedgerBalance == null &&
            b.LedgerBalanceDate == null &&
            b.StatementStart == null &&
            b.StatementEnd == null), default), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveCalcularHashCorretamente()
    {
        // Arrange
        var date = new DateTime(2026, 1, 15);
        var amount = -150.00m;
        var description = "IFOOD*RESTAURANTE";
        var type = "DEBIT";

        var raw = $"{date:yyyy-MM-dd}|{amount}|{description.Trim().ToUpperInvariant()}|{type}";
        var expectedHash = Convert.ToHexString(
            SHA256.HashData(Encoding.UTF8.GetBytes(raw))).ToLowerInvariant();

        var transactions = new List<OFXTransaction>
        {
            new("FIT001", date, amount, description, type),
        };

        var parseResult = new OFXParseResult("123", "001", date, date, transactions);

        _ofxParserService.Setup(s => s.Parse(It.IsAny<Stream>())).Returns(parseResult);
        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([]);

        var command = new UploadOFXCommand(Guid.NewGuid(), new MemoryStream(), "extrato.ofx");

        // Act
        await CreateHandler().Handle(command, default);

        // Assert
        _bankImportRepository.Verify(r =>
            r.AddAsync(It.Is<BankImport>(b =>
                b.Transactions.First().Hash == expectedHash),
            default), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveSugerirCategoria_QuandoDescricaoContemPalavraChave()
    {
        // Arrange
        var alimentacaoCategory = new Category
        {
            Id = Guid.NewGuid(),
            Name = "Alimentação",
            IsDefault = true,
            Type = TransactionType.Expense,
        };

        var transactions = new List<OFXTransaction>
        {
            new("FIT001", DateTime.UtcNow, -50.00m, "IFOOD*RESTAURANTE", "DEBIT"),
        };

        _ofxParserService
            .Setup(s => s.Parse(It.IsAny<Stream>()))
            .Returns(new OFXParseResult("123", "001", DateTime.UtcNow, DateTime.UtcNow, transactions));

        _categoryRepository
            .Setup(r => r.GetAllDefaultAsync(default))
            .ReturnsAsync([alimentacaoCategory]);

        var command = new UploadOFXCommand(Guid.NewGuid(), new MemoryStream(), "extrato.ofx");

        // Act
        await CreateHandler().Handle(command, default);

        // Assert
        _bankImportRepository.Verify(r =>
            r.AddAsync(It.Is<BankImport>(b =>
                b.Transactions.First().SuggestedCategoryId == alimentacaoCategory.Id),
            default), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveDefinirTipoExpense_QuandoValorNegativo()
    {
        // Arrange
        var transactions = new List<OFXTransaction>
        {
            new("FIT001", DateTime.UtcNow, -100.00m, "COMPRA", "DEBIT"),
        };

        _ofxParserService
            .Setup(s => s.Parse(It.IsAny<Stream>()))
            .Returns(new OFXParseResult("123", "001", DateTime.UtcNow, DateTime.UtcNow, transactions));

        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([]);

        var command = new UploadOFXCommand(Guid.NewGuid(), new MemoryStream(), "extrato.ofx");

        // Act
        await CreateHandler().Handle(command, default);

        // Assert
        _bankImportRepository.Verify(r =>
            r.AddAsync(It.Is<BankImport>(b =>
                b.Transactions.First().Type == TransactionType.Expense &&
                b.Transactions.First().Amount == 100.00m),
            default), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveDefinirTipoIncome_QuandoValorPositivo()
    {
        // Arrange
        var transactions = new List<OFXTransaction>
        {
            new("FIT001", DateTime.UtcNow, 5000.00m, "SALARIO", "CREDIT"),
        };

        _ofxParserService
            .Setup(s => s.Parse(It.IsAny<Stream>()))
            .Returns(new OFXParseResult("123", "001", DateTime.UtcNow, DateTime.UtcNow, transactions));

        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([]);

        var command = new UploadOFXCommand(Guid.NewGuid(), new MemoryStream(), "extrato.ofx");

        // Act
        await CreateHandler().Handle(command, default);

        // Assert
        _bankImportRepository.Verify(r =>
            r.AddAsync(It.Is<BankImport>(b =>
                b.Transactions.First().Type == TransactionType.Income),
            default), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveDefinirTipoExpense_QuandoTRNTYPEEhDEBIT()
    {
        // Arrange
        var transactions = new List<OFXTransaction>
    {
        new("FIT001", DateTime.UtcNow, -100.00m, "COMPRA", "DEBIT"),
    };

        _ofxParserService
            .Setup(s => s.Parse(It.IsAny<Stream>()))
            .Returns(new OFXParseResult("123", "001", DateTime.UtcNow, DateTime.UtcNow, transactions));

        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([]);

        var command = new UploadOFXCommand(Guid.NewGuid(), new MemoryStream(), "extrato.ofx");

        // Act
        await CreateHandler().Handle(command, default);

        // Assert — TRNTYPE=DEBIT deve resultar em Expense independentemente do valor
        _bankImportRepository.Verify(r =>
            r.AddAsync(It.Is<BankImport>(b =>
                b.Transactions.First().Type == TransactionType.Expense),
            default), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveDefinirTipoIncome_QuandoTRNTYPEEhCREDIT()
    {
        // Arrange
        var transactions = new List<OFXTransaction>
    {
        new("FIT001", DateTime.UtcNow, 5000.00m, "SALARIO", "CREDIT"),
    };

        _ofxParserService
            .Setup(s => s.Parse(It.IsAny<Stream>()))
            .Returns(new OFXParseResult("123", "001", DateTime.UtcNow, DateTime.UtcNow, transactions));

        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([]);

        var command = new UploadOFXCommand(Guid.NewGuid(), new MemoryStream(), "extrato.ofx");

        // Act
        await CreateHandler().Handle(command, default);

        // Assert — TRNTYPE=CREDIT deve resultar em Income independentemente do valor
        _bankImportRepository.Verify(r =>
            r.AddAsync(It.Is<BankImport>(b =>
                b.Transactions.First().Type == TransactionType.Income),
            default), Times.Once);
    }

    // ── Resolução da conta da importação ──────────────────────────────────

    private void SetupOfx(string accountId = "12345", string bankId = "001")
    {
        var parseResult = new OFXParseResult(
            AccountId: accountId,
            BankId: bankId,
            StartDate: DateTime.UtcNow.AddDays(-30),
            EndDate: DateTime.UtcNow,
            Transactions: [new("FIT001", DateTime.UtcNow, -10m, "PADARIA", "DEBIT")]);

        _ofxParserService.Setup(s => s.Parse(It.IsAny<Stream>())).Returns(parseResult);
        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([]);
    }

    private static Account NewAccount(Guid userId, string name = "Nubank", string? key = null, bool archived = false) => new()
    {
        Id = Guid.NewGuid(),
        UserId = userId,
        Name = name,
        AccountKeyHash = key,
        IsArchived = archived,
    };

    [Fact]
    public async Task Handle_DeveReconhecerContaPeloOfx_QuandoNenhumaContaEscolhida()
    {
        var userId = Guid.NewGuid();
        var account = NewAccount(userId, key: "chave-da-conta");
        SetupOfx();
        _accountRepository
            .Setup(r => r.GetByKeyAsync(userId, "001", "chave-da-conta", default))
            .ReturnsAsync(account);

        var result = await CreateHandler().Handle(
            new UploadOFXCommand(userId, new MemoryStream(), "extrato.ofx"), default);

        result.AccountId.Should().Be(account.Id);
        result.AccountName.Should().Be("Nubank");
        result.AccountResolution.Should().Be(AccountResolutions.Recognized);
        _bankImportRepository.Verify(r =>
            r.AddAsync(It.Is<BankImport>(b => b.AccountId == account.Id), default), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveUsarContaPrincipal_QuandoNadaIdentificaAConta()
    {
        var userId = Guid.NewGuid();
        SetupOfx();

        var result = await CreateHandler().Handle(
            new UploadOFXCommand(userId, new MemoryStream(), "extrato.ofx"), default);

        result.AccountResolution.Should().Be(AccountResolutions.Defaulted);
        result.AccountName.Should().Be(Account.DefaultName);
    }

    [Fact]
    public async Task Handle_DeveAprenderChaveDaConta_QuandoUsuarioEscolheContaSemChave()
    {
        var userId = Guid.NewGuid();
        var chosen = NewAccount(userId);
        SetupOfx();
        _accountRepository.Setup(r => r.GetByIdAsync(chosen.Id, userId, default)).ReturnsAsync(chosen);

        var result = await CreateHandler().Handle(
            new UploadOFXCommand(userId, new MemoryStream(), "extrato.ofx", chosen.Id), default);

        result.AccountResolution.Should().Be(AccountResolutions.Learned);
        chosen.AccountKeyHash.Should().Be("chave-da-conta");
        chosen.BankId.Should().Be("001");
        chosen.AccountLast4.Should().Be("1234");
        _accountRepository.Verify(r => r.UpdateAsync(chosen, default), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveRecusar_QuandoArquivoPertenceAOutraContaDoUsuario()
    {
        var userId = Guid.NewGuid();
        var chosen = NewAccount(userId, "Itaú");
        var owner = NewAccount(userId, "Nubank", key: "chave-da-conta");
        SetupOfx();
        _accountRepository.Setup(r => r.GetByIdAsync(chosen.Id, userId, default)).ReturnsAsync(chosen);
        _accountRepository.Setup(r => r.GetByKeyAsync(userId, "001", "chave-da-conta", default)).ReturnsAsync(owner);

        var act = async () => await CreateHandler().Handle(
            new UploadOFXCommand(userId, new MemoryStream(), "extrato.ofx", chosen.Id), default);

        (await act.Should().ThrowAsync<FinanceFlow.Application.Common.Exceptions.ValidationException>())
            .WithMessage("*Nubank*");
        _bankImportRepository.Verify(r => r.AddAsync(It.IsAny<BankImport>(), default), Times.Never);
    }

    // Texto colado: a identificação do arquivo não é confiável (IA repete códigos inventados), então vale a escolha

    [Fact]
    public async Task Handle_DeveUsarAContaEscolhida_QuandoOTextoColadoTemOCodigoDeOutraConta()
    {
        var userId = Guid.NewGuid();
        var chosen = NewAccount(userId, "PagBank");
        var owner = NewAccount(userId, "Itaú", key: "chave-da-conta");
        SetupOfx();
        _accountRepository.Setup(r => r.GetByIdAsync(chosen.Id, userId, default)).ReturnsAsync(chosen);
        _accountRepository.Setup(r => r.GetByKeyAsync(userId, "001", "chave-da-conta", default)).ReturnsAsync(owner);

        var result = await CreateHandler().Handle(
            new UploadOFXCommand(userId, new MemoryStream(), "colado-20261209-1720.ofx", chosen.Id, Pasted: true), default);

        result.AccountId.Should().Be(chosen.Id);
        result.AccountName.Should().Be("PagBank");
        result.AccountResolution.Should().Be(AccountResolutions.Provided);
    }

    [Fact]
    public async Task Handle_NaoDeveVincularOCodigoAConta_QuandoOTextoColado()
    {
        var userId = Guid.NewGuid();
        var chosen = NewAccount(userId, "PagBank");
        SetupOfx();
        _accountRepository.Setup(r => r.GetByIdAsync(chosen.Id, userId, default)).ReturnsAsync(chosen);

        await CreateHandler().Handle(
            new UploadOFXCommand(userId, new MemoryStream(), "colado-20261209-1720.ofx", chosen.Id, Pasted: true), default);

        chosen.AccountKeyHash.Should().BeNull();
        chosen.BankId.Should().BeNull();
        _accountRepository.Verify(r => r.UpdateAsync(It.IsAny<Account>(), default), Times.Never);
        _accountRepository.Verify(r =>
            r.GetByKeyAsync(It.IsAny<Guid>(), It.IsAny<string?>(), It.IsAny<string>(), It.IsAny<CancellationToken>()),
            Times.Never);
        _bankImportRepository.Verify(r =>
            r.AddAsync(It.Is<BankImport>(b =>
                b.AccountKeyHash == null && b.BankId == null && b.AccountLast4 == null),
            default), Times.Once);
    }

    [Fact]
    public async Task Handle_NaoDeveReconhecerConta_QuandoOTextoColadoENenhumaContaEscolhida()
    {
        var userId = Guid.NewGuid();
        var known = NewAccount(userId, "Itaú", key: "chave-da-conta");
        SetupOfx();
        _accountRepository.Setup(r => r.GetByKeyAsync(userId, "001", "chave-da-conta", default)).ReturnsAsync(known);

        var result = await CreateHandler().Handle(
            new UploadOFXCommand(userId, new MemoryStream(), "colado-20261209-1720.ofx", Pasted: true), default);

        result.AccountResolution.Should().Be(AccountResolutions.Defaulted);
        result.AccountId.Should().NotBe(known.Id);
    }

    [Fact]
    public async Task Handle_DeveManterOBancoDoArquivo_QuandoOTextoColado()
    {
        var date = new DateTime(2026, 11, 10);
        _ofxParserService
            .Setup(s => s.Parse(It.IsAny<Stream>()))
            .Returns(new OFXParseResult("12345", "290", date, date,
                [new("FIT1", date, -10m, "CAFE", "DEBIT")], BankName: "PagBank"));
        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([]);

        var result = await CreateHandler().Handle(
            new UploadOFXCommand(Guid.NewGuid(), new MemoryStream(), "colado-20261209-1720.ofx", Pasted: true), default);

        result.BankName.Should().Be("PagBank");
    }

    [Fact]
    public async Task Handle_DeveRecusar_QuandoContaEscolhidaEstaArquivada()
    {
        var userId = Guid.NewGuid();
        var chosen = NewAccount(userId, archived: true);
        SetupOfx();
        _accountRepository.Setup(r => r.GetByIdAsync(chosen.Id, userId, default)).ReturnsAsync(chosen);

        var act = async () => await CreateHandler().Handle(
            new UploadOFXCommand(userId, new MemoryStream(), "extrato.ofx", chosen.Id), default);

        await act.Should().ThrowAsync<FinanceFlow.Application.Common.Exceptions.ValidationException>();
    }

    [Fact]
    public async Task Handle_DeveLancarNotFound_QuandoContaEscolhidaNaoExiste()
    {
        var userId = Guid.NewGuid();
        SetupOfx();

        var act = async () => await CreateHandler().Handle(
            new UploadOFXCommand(userId, new MemoryStream(), "extrato.ofx", Guid.NewGuid()), default);

        await act.Should().ThrowAsync<FinanceFlow.Application.Common.Exceptions.NotFoundException>();
    }

    // Linhas idênticas no mesmo arquivo recebem hashes distintos (1ª, 2ª ocorrência)
    [Fact]
    public async Task Handle_DeveGerarHashesDistintos_ParaLinhasIdenticasNoMesmoArquivo()
    {
        var date = new DateTime(2026, 11, 10);
        var transactions = new List<OFXTransaction>
        {
            new("", date, -9.50m, "CAFE", "DEBIT"),
            new("", date, -9.50m, "CAFE", "DEBIT"),
            new("", date, -9.50m, "CAFE", "DEBIT"),
        };

        _ofxParserService
            .Setup(s => s.Parse(It.IsAny<Stream>()))
            .Returns(new OFXParseResult("123", "001", date, date, transactions));
        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([]);

        var command = new UploadOFXCommand(Guid.NewGuid(), new MemoryStream(), "extrato.ofx");

        await CreateHandler().Handle(command, default);

        _bankImportRepository.Verify(r =>
            r.AddAsync(It.Is<BankImport>(b =>
                b.Transactions.Select(t => t.Hash).Distinct().Count() == 3),
            default), Times.Once);
    }

    // A 1ª ocorrência mantém o hash antigo, compatível com lançamentos já importados
    [Fact]
    public async Task Handle_DeveManterHashAntigo_NaPrimeiraOcorrencia()
    {
        var date = new DateTime(2026, 11, 10);
        var expected = FinanceFlow.Application.Services.ImportHashing
            .ComputeBaseHash(date, -9.50m, "CAFE", "DEBIT");

        _ofxParserService
            .Setup(s => s.Parse(It.IsAny<Stream>()))
            .Returns(new OFXParseResult("123", "001", date, date,
                [new("", date, -9.50m, "CAFE", "DEBIT"), new("", date, -9.50m, "CAFE", "DEBIT")]));
        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([]);

        await CreateHandler().Handle(
            new UploadOFXCommand(Guid.NewGuid(), new MemoryStream(), "extrato.ofx"), default);

        _bankImportRepository.Verify(r =>
            r.AddAsync(It.Is<BankImport>(b => b.Transactions.First().Hash == expected), default), Times.Once);
    }

    // A identificação do arquivo (em hash) é guardada para validar/aprender a conta ao trocá-la no preview
    [Fact]
    public async Task Handle_DeveGuardarIdentificacaoDoArquivoNaImportacao()
    {
        var date = new DateTime(2026, 11, 10);
        _ofxParserService
            .Setup(s => s.Parse(It.IsAny<Stream>()))
            .Returns(new OFXParseResult("12345-6", "001", date, date,
                [new("FIT1", date, -10m, "CAFE", "DEBIT")]));
        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([]);

        await CreateHandler().Handle(
            new UploadOFXCommand(Guid.NewGuid(), new MemoryStream(), "extrato.ofx"), default);

        _bankImportRepository.Verify(r =>
            r.AddAsync(It.Is<BankImport>(b =>
                b.BankId == "001" &&
                b.AccountKeyHash == "chave-da-conta" &&
                b.AccountLast4 == "1234"),
            default), Times.Once);
    }

    // ── Regras de categorização aprendidas ───────────────────────────────────

    private static Category Cat(string name, TransactionType type = TransactionType.Expense) =>
        new() { Id = Guid.NewGuid(), Name = name, Type = type, IsDefault = true };

    private static OFXTransaction Line(DateTime date, decimal amount, string description, string type) =>
        new("F1", date, amount, description, type);

    private async Task<BankImport> UploadAsync(Guid userId, params OFXTransaction[] lines)
    {
        BankImport? captured = null;
        _bankImportRepository
            .Setup(r => r.AddAsync(It.IsAny<BankImport>(), It.IsAny<CancellationToken>()))
            .Callback<BankImport, CancellationToken>((b, _) => captured = b)
            .Returns(Task.CompletedTask);
        _ofxParserService
            .Setup(s => s.Parse(It.IsAny<Stream>()))
            .Returns(new OFXParseResult("12345", "001", DateTime.UtcNow.AddDays(-30), DateTime.UtcNow, lines));

        await CreateHandler().Handle(new UploadOFXCommand(userId, new MemoryStream(), "extrato.ofx"), default);
        return captured!;
    }

    [Fact]
    public async Task Handle_DeveUsarRegraAprendida_AntesDasPalavrasChave()
    {
        var userId = Guid.NewGuid();
        var alimentacao = Cat("Alimentação");
        var mercadoDaCasa = Cat("Compras da casa");

        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([alimentacao]);
        _categoryRepository
            .Setup(r => r.GetAllByUserAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync([alimentacao, mercadoDaCasa]);
        _categoryRuleRepository
            .Setup(r => r.GetByKeysAsync(userId, It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([CategoryRule.Create(userId, TransactionType.Expense, "mercado extra", mercadoDaCasa.Id)]);

        // "mercado" também casa com a palavra-chave de Alimentação: a regra do usuário precisa vencer
        var import = await UploadAsync(userId,
            Line(DateTime.UtcNow, -80m, "COMPRA NO DEBITO 12/11 MERCADO EXTRA 1234", "DEBIT"));

        var row = import.Transactions.Should().ContainSingle().Subject;
        row.SuggestedCategoryId.Should().Be(mercadoDaCasa.Id);
        row.SuggestionSource.Should().Be(CategorySuggestionSource.Rule);
    }

    [Fact]
    public async Task Handle_DeveCairNasPalavrasChave_QuandoNaoHaRegra()
    {
        var userId = Guid.NewGuid();
        var alimentacao = Cat("Alimentação");
        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([alimentacao]);

        var import = await UploadAsync(userId, Line(DateTime.UtcNow, -80m, "SUPERMERCADO BOM", "DEBIT"));

        var row = import.Transactions.Should().ContainSingle().Subject;
        row.SuggestedCategoryId.Should().Be(alimentacao.Id);
        row.SuggestionSource.Should().Be(CategorySuggestionSource.Keyword);
    }

    [Fact]
    public async Task Handle_NaoDeveSugerir_QuandoNenhumaRegraNemPalavraChaveCasa()
    {
        var userId = Guid.NewGuid();
        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([Cat("Alimentação")]);

        var import = await UploadAsync(userId, Line(DateTime.UtcNow, -80m, "ACME COMERCIO", "DEBIT"));

        var row = import.Transactions.Should().ContainSingle().Subject;
        row.SuggestedCategoryId.Should().BeNull();
        row.SuggestionSource.Should().BeNull();
    }

    [Fact]
    public async Task Handle_DeveIgnorarRegra_QuandoACategoriaNaoEstaMaisDisponivel()
    {
        var userId = Guid.NewGuid();
        var alimentacao = Cat("Alimentação");
        var arquivada = Guid.NewGuid(); // fora de GetAllByUserAsync: excluída, arquivada ou de meta

        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([alimentacao]);
        _categoryRepository
            .Setup(r => r.GetAllByUserAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync([alimentacao]);
        _categoryRuleRepository
            .Setup(r => r.GetByKeysAsync(userId, It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([CategoryRule.Create(userId, TransactionType.Expense, "mercado extra", arquivada)]);

        var import = await UploadAsync(userId, Line(DateTime.UtcNow, -80m, "MERCADO EXTRA", "DEBIT"));

        var row = import.Transactions.Should().ContainSingle().Subject;
        row.SuggestedCategoryId.Should().Be(alimentacao.Id); // volta para a palavra-chave
        row.SuggestionSource.Should().Be(CategorySuggestionSource.Keyword);
    }

    private static Category UserCat(string name, params Subcategory[] subcategories)
    {
        var category = new Category { Id = Guid.NewGuid(), Name = name, Type = TransactionType.Expense, UserId = Guid.NewGuid() };
        foreach (var sub in subcategories)
        {
            sub.CategoryId = category.Id;
            category.Subcategories.Add(sub);
        }
        return category;
    }

    private async Task<BankImportTransaction> UploadWithRuleAsync(Category casa, Guid? subcategoryId)
    {
        var userId = Guid.NewGuid();
        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([]);
        _categoryRepository
            .Setup(r => r.GetAllByUserAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync([casa]);
        _categoryRuleRepository
            .Setup(r => r.GetByKeysAsync(userId, It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([CategoryRule.Create(userId, TransactionType.Expense, "imobiliaria sol", casa.Id, subcategoryId: subcategoryId)]);

        var import = await UploadAsync(userId, Line(DateTime.UtcNow, -900m, "PIX ENVIADO - IMOBILIARIA SOL", "DEBIT"));

        return import.Transactions.Should().ContainSingle().Subject;
    }

    [Fact]
    public async Task Handle_DeveSugerirASubcategoriaAprendida_JuntoComACategoria()
    {
        var condominio = new Subcategory { Id = Guid.NewGuid(), Name = "Condomínio" };
        var casa = UserCat("Casa", new Subcategory { Id = Guid.NewGuid(), Name = "Aluguel" }, condominio);

        var row = await UploadWithRuleAsync(casa, condominio.Id);

        row.SuggestedCategoryId.Should().Be(casa.Id);
        row.SuggestedSubcategoryId.Should().Be(condominio.Id);
        row.SuggestionSource.Should().Be(CategorySuggestionSource.Rule);
    }

    [Fact]
    public async Task Handle_DeveSugerirSoACategoria_QuandoARegraNaoTemSubcategoria()
    {
        var casa = UserCat("Casa", new Subcategory { Id = Guid.NewGuid(), Name = "Aluguel" });

        var row = await UploadWithRuleAsync(casa, null);

        row.SuggestedCategoryId.Should().Be(casa.Id);
        row.SuggestedSubcategoryId.Should().BeNull();
    }

    [Fact]
    public async Task Handle_DeveSugerirSoACategoria_QuandoASubcategoriaAprendidaFoiApagada()
    {
        var apagada = new Subcategory { Id = Guid.NewGuid(), Name = "Condomínio", DeletedAt = DateTime.UtcNow };
        var casa = UserCat("Casa", apagada);

        var row = await UploadWithRuleAsync(casa, apagada.Id);

        row.SuggestedCategoryId.Should().Be(casa.Id);
        row.SuggestedSubcategoryId.Should().BeNull();
        row.SuggestionSource.Should().Be(CategorySuggestionSource.Rule);
    }

    [Fact]
    public async Task Handle_DeveSugerirSoACategoria_QuandoASubcategoriaAprendidaFoiInativada()
    {
        var inativa = new Subcategory { Id = Guid.NewGuid(), Name = "Condomínio", IsActive = false };
        var casa = UserCat("Casa", inativa);

        var row = await UploadWithRuleAsync(casa, inativa.Id);

        row.SuggestedCategoryId.Should().Be(casa.Id);
        row.SuggestedSubcategoryId.Should().BeNull();
    }

    [Fact]
    public async Task Handle_DeveSugerirSoACategoria_QuandoASubcategoriaAprendidaNaoPertenceMaisACategoria()
    {
        var casa = UserCat("Casa", new Subcategory { Id = Guid.NewGuid(), Name = "Aluguel" });

        var row = await UploadWithRuleAsync(casa, Guid.NewGuid());

        row.SuggestedCategoryId.Should().Be(casa.Id);
        row.SuggestedSubcategoryId.Should().BeNull();
    }

    [Fact]
    public async Task Handle_NaoDeveSugerirSubcategoria_QuandoASugestaoVemDePalavraChave()
    {
        var userId = Guid.NewGuid();
        var alimentacao = Cat("Alimentação");
        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([alimentacao]);

        var import = await UploadAsync(userId, Line(DateTime.UtcNow, -80m, "SUPERMERCADO BOM", "DEBIT"));

        var row = import.Transactions.Should().ContainSingle().Subject;
        row.SuggestionSource.Should().Be(CategorySuggestionSource.Keyword);
        row.SuggestedSubcategoryId.Should().BeNull();
    }

    [Fact]
    public async Task Handle_NaoDeveAplicarRegraDeDespesa_NumaReceita()
    {
        var userId = Guid.NewGuid();
        var despesa = Cat("Compras da casa");
        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([]);
        _categoryRepository
            .Setup(r => r.GetAllByUserAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync([despesa]);
        _categoryRuleRepository
            .Setup(r => r.GetByKeysAsync(userId, It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([CategoryRule.Create(userId, TransactionType.Expense, "joao silva", despesa.Id)]);

        // O mesmo nome entrando como CRÉDITO: a regra é de despesa e não vale aqui
        var import = await UploadAsync(userId, Line(DateTime.UtcNow, 200m, "PIX RECEBIDO JOAO SILVA", "CREDIT"));

        import.Transactions.Single().SuggestedCategoryId.Should().BeNull();
    }

    [Fact]
    public async Task Handle_NaoDeveConsultarRegras_QuandoNenhumaDescricaoIdentificaAlguem()
    {
        var userId = Guid.NewGuid();
        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([]);

        await UploadAsync(userId, Line(DateTime.UtcNow, -10m, "PIX ENVIADO", "DEBIT"));

        _categoryRuleRepository.Verify(r => r.GetByKeysAsync(
            It.IsAny<Guid>(), It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    // ── Reconhecimento automático por palavras-chave ─────────────────────────

    [Theory]
    [InlineData("COMPRA DÉBITO - IFD*DVINO EMPORIO")]
    [InlineData("IFD*CONFEITARIA ARTE")]
    [InlineData("IFOOD *RESTAURANTE")]
    public async Task Handle_DeveSugerirAlimentacao_ParaComprasDoIfood(string description)
    {
        var userId = Guid.NewGuid();
        var alimentacao = Cat("Alimentação");
        var transporte = Cat("Transporte");
        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([transporte, alimentacao]);

        var import = await UploadAsync(userId, Line(DateTime.UtcNow, -80.89m, description, "DEBIT"));

        var row = import.Transactions.Should().ContainSingle().Subject;
        row.SuggestedCategoryId.Should().Be(alimentacao.Id);
        row.SuggestionSource.Should().Be(CategorySuggestionSource.Keyword);
    }

    [Fact]
    public async Task Handle_DeveSugerirOutrosReceita_ParaEstorno()
    {
        var userId = Guid.NewGuid();
        var outrosDespesa = Cat("Outros");
        var outrosReceita = Cat("Outros", TransactionType.Income);
        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([outrosDespesa, outrosReceita]);

        var import = await UploadAsync(userId,
            Line(DateTime.UtcNow, 80.89m, "ESTORNO DE COMPRA DÉBITO - IFD D", "CREDIT"));

        import.Transactions.Single().SuggestedCategoryId.Should().Be(outrosReceita.Id);
    }

    [Fact]
    public async Task Handle_NaoDeveSugerirCategoriaInativa_NemArquivada_NemDeMeta()
    {
        var userId = Guid.NewGuid();
        var inativa = Cat("Alimentação");
        inativa.IsActive = false;
        var arquivada = Cat("Alimentação");
        arquivada.IsArchived = true;
        var deMeta = Cat("Alimentação");
        deMeta.IsGoalCategory = true;
        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([inativa, arquivada, deMeta]);

        var import = await UploadAsync(userId, Line(DateTime.UtcNow, -80m, "SUPERMERCADO BOM", "DEBIT"));

        // Uma categoria que o usuário não vê na lista nunca pode aparecer como sugestão (o combobox ficaria vazio)
        var row = import.Transactions.Should().ContainSingle().Subject;
        row.SuggestedCategoryId.Should().BeNull();
        row.SuggestionSource.Should().BeNull();
    }

    [Fact]
    public async Task Handle_DeveSugerirACategoriaVisivel_QuandoExistemVisivelEInativa()
    {
        var userId = Guid.NewGuid();
        var inativa = Cat("Alimentação");
        inativa.IsActive = false;
        var visivel = Cat("Alimentação");
        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([inativa, visivel]);

        var import = await UploadAsync(userId, Line(DateTime.UtcNow, -80m, "SUPERMERCADO BOM", "DEBIT"));

        import.Transactions.Single().SuggestedCategoryId.Should().Be(visivel.Id);
    }

    [Fact]
    public async Task Handle_NaoDeveSugerirNada_ParaMercadoLivre()
    {
        var userId = Guid.NewGuid();
        _categoryRepository.Setup(r => r.GetAllDefaultAsync(default)).ReturnsAsync([Cat("Alimentação")]);

        // "mercado" em "Mercado Livre" é marketplace, não supermercado
        var import = await UploadAsync(userId, Line(DateTime.UtcNow, -80m, "MERCADO LIVRE*PEDIDO", "DEBIT"));

        import.Transactions.Single().SuggestedCategoryId.Should().BeNull();
    }
}
