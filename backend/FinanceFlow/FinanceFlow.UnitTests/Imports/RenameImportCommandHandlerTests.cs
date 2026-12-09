using FinanceFlow.Application.Common.Exceptions;
using FinanceFlow.Application.UseCases.Imports.Commands.RenameImport;
using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Enums;
using FinanceFlow.Domain.Interfaces;
using FluentAssertions;
using Moq;

namespace FinanceFlow.UnitTests.Imports;

public class RenameImportCommandHandlerTests
{
    private static readonly Guid UserId = Guid.NewGuid();
    private readonly Mock<IBankImportRepository> _repository = new();

    private RenameImportCommandHandler CreateHandler() => new(_repository.Object);

    private static BankImport NewImport(string? customName = null) => new()
    {
        Id = Guid.NewGuid(),
        UserId = UserId,
        FileName = "colado-20261209-1521.ofx",
        BankName = "Nubank",
        CustomName = customName,
        Status = BankImportStatus.Completed,
        StatementStart = new DateTime(2026, 10, 1),
        StatementEnd = new DateTime(2026, 10, 31),
        Account = new Account { Name = "Nubank" },
    };

    private void SetupRename(BankImport bankImport) =>
        _repository
            .Setup(r => r.SetCustomNameAsync(bankImport.Id, UserId, It.IsAny<string?>(), default))
            .ReturnsAsync((Guid _, Guid _, string? name, CancellationToken _) =>
            {
                bankImport.CustomName = name;
                return bankImport;
            });

    [Fact]
    public async Task Handle_DeveGuardarONomeSemOsEspacosDasPontas()
    {
        var bankImport = NewImport();
        SetupRename(bankImport);

        var result = await CreateHandler().Handle(
            new RenameImportCommand(bankImport.Id, UserId, "  Extrato de outubro  "), default);

        _repository.Verify(r => r.SetCustomNameAsync(bankImport.Id, UserId, "Extrato de outubro", default), Times.Once);
        result.CustomName.Should().Be("Extrato de outubro");
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Handle_DeveVoltarAoNomePadrao_QuandoONomeEstaVazio(string? name)
    {
        var bankImport = NewImport(customName: "Meu nome");
        SetupRename(bankImport);

        var result = await CreateHandler().Handle(
            new RenameImportCommand(bankImport.Id, UserId, name), default);

        _repository.Verify(r => r.SetCustomNameAsync(bankImport.Id, UserId, null, default), Times.Once);
        result.CustomName.Should().BeNull();
    }

    [Fact]
    public async Task Handle_DeveDevolverBancoPeriodoEContaParaATelaMontarONomePadrao()
    {
        var bankImport = NewImport();
        SetupRename(bankImport);

        var result = await CreateHandler().Handle(
            new RenameImportCommand(bankImport.Id, UserId, "Outubro"), default);

        result.Id.Should().Be(bankImport.Id);
        result.FileName.Should().Be("colado-20261209-1521.ofx");
        result.BankName.Should().Be("Nubank");
        result.StatementStart.Should().Be(new DateTime(2026, 10, 1));
        result.StatementEnd.Should().Be(new DateTime(2026, 10, 31));
        result.AccountName.Should().Be("Nubank");
    }

    [Fact]
    public async Task Handle_DeveLancarNotFound_QuandoAImportacaoNaoExisteOuNaoEDoUsuario()
    {
        var id = Guid.NewGuid();
        _repository
            .Setup(r => r.SetCustomNameAsync(id, UserId, It.IsAny<string?>(), default))
            .ReturnsAsync((BankImport?)null);

        var act = () => CreateHandler().Handle(new RenameImportCommand(id, UserId, "Qualquer"), default);

        await act.Should().ThrowAsync<NotFoundException>();
    }
}

public class RenameImportCommandValidatorTests
{
    private readonly RenameImportCommandValidator _validator = new();

    private static RenameImportCommand Command(string? name) => new(Guid.NewGuid(), Guid.NewGuid(), name);

    [Fact]
    public void Validate_DeveAceitarNomeNuloOuVazio_QueVoltaAoPadrao()
    {
        _validator.Validate(Command(null)).IsValid.Should().BeTrue();
        _validator.Validate(Command("")).IsValid.Should().BeTrue();
        _validator.Validate(Command("   ")).IsValid.Should().BeTrue();
    }

    [Fact]
    public void Validate_DeveAceitarNomeNoLimite()
    {
        _validator.Validate(Command(new string('a', BankImport.MaxCustomNameLength))).IsValid.Should().BeTrue();
    }

    [Fact]
    public void Validate_DeveContarSemOsEspacosDasPontas()
    {
        var nome = "  " + new string('a', BankImport.MaxCustomNameLength) + "  ";

        _validator.Validate(Command(nome)).IsValid.Should().BeTrue();
    }

    [Fact]
    public void Validate_DeveRecusarNomeMaiorQueOLimite()
    {
        var result = _validator.Validate(Command(new string('a', BankImport.MaxCustomNameLength + 1)));

        result.IsValid.Should().BeFalse();
        result.Errors.Should().ContainSingle()
            .Which.ErrorMessage.Should().Contain(BankImport.MaxCustomNameLength.ToString());
    }
}
