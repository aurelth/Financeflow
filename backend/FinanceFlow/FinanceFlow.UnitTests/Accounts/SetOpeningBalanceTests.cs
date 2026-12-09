using FinanceFlow.Application.Common.Exceptions;
using FinanceFlow.Application.UseCases.Accounts.Commands.SetOpeningBalance;
using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Enums;
using FinanceFlow.Domain.Interfaces;
using FluentAssertions;
using Moq;

namespace FinanceFlow.UnitTests.Accounts;

public class SetOpeningBalanceTests
{
    private static readonly Guid UserId = Guid.NewGuid();
    private readonly Mock<IAccountRepository> _repository = new();

    private static Account NewAccount(decimal initialBalance = 0m, DateTime? initialDate = null) => new()
    {
        Id = Guid.NewGuid(),
        UserId = UserId,
        Name = "Itaú",
        Type = AccountType.Checking,
        InitialBalance = initialBalance,
        InitialBalanceDate = initialDate,
    };

    [Fact]
    public async Task Handle_DeveGuardarSaldoEDataEDevolverOSaldoAtual()
    {
        var account = NewAccount(0m, new DateTime(2026, 10, 1));
        _repository.Setup(r => r.GetByIdAsync(account.Id, UserId, default)).ReturnsAsync(account);
        _repository.Setup(r => r.GetMovementTotalsAsync(UserId, default))
            .ReturnsAsync(new Dictionary<Guid, decimal> { [account.Id] = -734.80m });

        var handler = new SetOpeningBalanceCommandHandler(_repository.Object);

        var result = await handler.Handle(
            new SetOpeningBalanceCommand(account.Id, UserId, 3617.39m, new DateTime(2026, 10, 1)), default);

        account.InitialBalance.Should().Be(3617.39m);
        account.InitialBalanceDate.Should().Be(new DateTime(2026, 10, 1));
        result.InitialBalance.Should().Be(3617.39m);
        result.Balance.Should().Be(2882.59m);
        _repository.Verify(r => r.UpdateAsync(account, default), Times.Once);
    }

    [Fact]
    public async Task Handle_DeveDescartarAHoraDaData()
    {
        var account = NewAccount();
        _repository.Setup(r => r.GetByIdAsync(account.Id, UserId, default)).ReturnsAsync(account);
        _repository.Setup(r => r.GetMovementTotalsAsync(UserId, default))
            .ReturnsAsync(new Dictionary<Guid, decimal>());

        var handler = new SetOpeningBalanceCommandHandler(_repository.Object);

        await handler.Handle(
            new SetOpeningBalanceCommand(account.Id, UserId, 100m, new DateTime(2026, 9, 30, 15, 45, 0)), default);

        account.InitialBalanceDate.Should().Be(new DateTime(2026, 9, 30));
    }

    [Fact]
    public async Task Handle_DevePermitirLimparADataEVoltarAoSaldoAnterior()
    {
        // É o "desfazer" do ajuste: restaura o saldo e a data que a conta tinha antes
        var account = NewAccount(3617.39m, new DateTime(2026, 10, 1));
        _repository.Setup(r => r.GetByIdAsync(account.Id, UserId, default)).ReturnsAsync(account);
        _repository.Setup(r => r.GetMovementTotalsAsync(UserId, default))
            .ReturnsAsync(new Dictionary<Guid, decimal>());

        var handler = new SetOpeningBalanceCommandHandler(_repository.Object);

        await handler.Handle(new SetOpeningBalanceCommand(account.Id, UserId, 0m, null), default);

        account.InitialBalance.Should().Be(0m);
        account.InitialBalanceDate.Should().BeNull();
    }

    [Fact]
    public async Task Handle_DeveAceitarSaldoNegativo()
    {
        var account = NewAccount();
        _repository.Setup(r => r.GetByIdAsync(account.Id, UserId, default)).ReturnsAsync(account);
        _repository.Setup(r => r.GetMovementTotalsAsync(UserId, default))
            .ReturnsAsync(new Dictionary<Guid, decimal>());

        var handler = new SetOpeningBalanceCommandHandler(_repository.Object);

        var result = await handler.Handle(
            new SetOpeningBalanceCommand(account.Id, UserId, -250.5m, new DateTime(2026, 10, 1)), default);

        result.InitialBalance.Should().Be(-250.5m);
        result.Balance.Should().Be(-250.5m);
    }

    [Fact]
    public async Task Handle_DeveLancarNaoEncontrado_QuandoAContaNaoEDoUsuario()
    {
        var handler = new SetOpeningBalanceCommandHandler(_repository.Object);

        var act = async () => await handler.Handle(
            new SetOpeningBalanceCommand(Guid.NewGuid(), UserId, 10m, null), default);

        await act.Should().ThrowAsync<NotFoundException>();
        _repository.Verify(r => r.UpdateAsync(It.IsAny<Account>(), default), Times.Never);
    }

    // ── Validação ─────────────────────────────────────────────────────────

    [Theory]
    [InlineData(0)]
    [InlineData(3617.39)]
    [InlineData(-3617.39)]
    [InlineData(9999999999999.99)]
    public void Validator_DeveAceitarSaldosDentroDoLimite(double amount)
    {
        var result = new SetOpeningBalanceCommandValidator().Validate(
            new SetOpeningBalanceCommand(Guid.NewGuid(), UserId, (decimal)amount, null));

        result.IsValid.Should().BeTrue();
    }

    [Fact]
    public void Validator_DeveRejeitarSaldoAcimaDoLimite()
    {
        var result = new SetOpeningBalanceCommandValidator().Validate(
            new SetOpeningBalanceCommand(Guid.NewGuid(), UserId, 10_000_000_000_000m, null));

        result.IsValid.Should().BeFalse();
    }

    [Fact]
    public void Validator_DeveRejeitarMaisDeDuasCasasDecimais()
    {
        var result = new SetOpeningBalanceCommandValidator().Validate(
            new SetOpeningBalanceCommand(Guid.NewGuid(), UserId, 10.123m, null));

        result.IsValid.Should().BeFalse();
    }
}
