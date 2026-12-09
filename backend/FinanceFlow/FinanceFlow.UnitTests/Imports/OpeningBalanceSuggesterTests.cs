using FinanceFlow.Application.Services;
using FluentAssertions;

namespace FinanceFlow.UnitTests.Imports;

public class OpeningBalanceSuggesterTests
{
    private static (DateTime Date, decimal Amount) Mov(int month, int day, decimal amount) =>
        (new DateTime(2026, month, day), amount);

    [Fact]
    public void Suggest_DeveDeduzirOSaldoAntesDoPrimeiroLancamento()
    {
        // Caso real: saldo final 2.882,59 em 30/10 e lançamentos que somam -814,80 → a conta tinha 3.697,39 em 30/09
        var movements = new[]
        {
            Mov(10, 1, -80m),
            Mov(10, 2, -54.90m),
            Mov(10, 5, 120m),
            Mov(10, 20, -799.90m),
        };

        var suggestion = OpeningBalanceSuggester.Suggest(2882.59m, new DateTime(2026, 10, 30), movements);

        suggestion.Should().NotBeNull();
        suggestion!.Amount.Should().Be(3697.39m);
        suggestion.Date.Should().Be(new DateTime(2026, 9, 30));
        suggestion.StatementBalance.Should().Be(2882.59m);
        suggestion.StatementDate.Should().Be(new DateTime(2026, 10, 30));
        suggestion.TransactionsTotal.Should().Be(-814.80m);
    }

    [Fact]
    public void Suggest_DeveUsarODiaAnteriorAoPrimeiroLancamento_MesmoComVariosNoMesmoDia()
    {
        var movements = new[]
        {
            (new DateTime(2026, 10, 1, 9, 30, 0), -10m),
            (new DateTime(2026, 10, 1, 18, 0, 0), -20m),
            (new DateTime(2026, 10, 3), 5m),
        };

        var suggestion = OpeningBalanceSuggester.Suggest(100m, new DateTime(2026, 10, 31), movements);

        suggestion!.Date.Should().Be(new DateTime(2026, 9, 30));
        suggestion.Amount.Should().Be(125m);
    }

    [Fact]
    public void Suggest_DeveIgnorarLancamentosDepoisDaDataDoSaldo()
    {
        // O saldo vale em 30/10; o que veio depois não participou dele
        var movements = new[]
        {
            Mov(10, 10, -100m),
            Mov(10, 31, -999m),
            Mov(11, 2, 500m),
        };

        var suggestion = OpeningBalanceSuggester.Suggest(1000m, new DateTime(2026, 10, 30), movements);

        suggestion!.Amount.Should().Be(1100m);
        suggestion.TransactionsTotal.Should().Be(-100m);
        suggestion.Date.Should().Be(new DateTime(2026, 10, 9));
    }

    [Fact]
    public void Suggest_DeveContarOLancamentoDoDiaDoSaldo()
    {
        var movements = new[] { (new DateTime(2026, 10, 30, 23, 59, 0), -50m) };

        var suggestion = OpeningBalanceSuggester.Suggest(950m, new DateTime(2026, 10, 30), movements);

        suggestion!.Amount.Should().Be(1000m);
    }

    [Fact]
    public void Suggest_DevePermitirSaldoInicialNegativo()
    {
        // A conta fechou o período com saldo menor do que o movimento: ela já começou devendo
        var suggestion = OpeningBalanceSuggester.Suggest(
            100m, new DateTime(2026, 10, 30), [Mov(10, 2, 400m)]);

        suggestion!.Amount.Should().Be(-300m);
    }

    [Fact]
    public void Suggest_DeveRetornarNulo_QuandoNaoHaLancamentos()
    {
        OpeningBalanceSuggester.Suggest(500m, new DateTime(2026, 10, 30), []).Should().BeNull();
    }

    [Fact]
    public void Suggest_DeveRetornarNulo_QuandoTodosOsLancamentosSaoPosterioresAoSaldo()
    {
        OpeningBalanceSuggester.Suggest(500m, new DateTime(2026, 10, 30), [Mov(11, 5, -10m)]).Should().BeNull();
    }

    [Fact]
    public void Suggest_DeveRetornarNulo_QuandoOSaldoInicialDeduzidoEhZero()
    {
        // O extrato fecha com o próprio movimento: não há saldo anterior a sugerir
        OpeningBalanceSuggester.Suggest(
            -100m, new DateTime(2026, 10, 30), [Mov(10, 2, -60m), Mov(10, 3, -40m)]).Should().BeNull();
    }

    [Fact]
    public void Suggest_DeveArredondarParaCentavos()
    {
        var suggestion = OpeningBalanceSuggester.Suggest(
            10.005m, new DateTime(2026, 10, 30), [Mov(10, 2, 0.001m)]);

        suggestion!.Amount.Should().Be(10m);
    }
}
