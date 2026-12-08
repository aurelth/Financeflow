using FinanceFlow.Application.Services;
using FluentAssertions;

namespace FinanceFlow.UnitTests.Imports;

public class MonthLabelsTests
{
    [Theory]
    [InlineData(2026, 1, "MMM/yyyy", "Jan/2026")]
    [InlineData(2026, 2, "MMM/yyyy", "Fev/2026")]
    [InlineData(2026, 5, "MMM/yyyy", "Mai/2026")]
    [InlineData(2026, 9, "MMM/yyyy", "Set/2026")]
    [InlineData(2026, 12, "MMM/yyyy", "Dez/2026")]
    [InlineData(2026, 12, "MMM/yy", "Dez/26")]
    public void Short_DeveDevolverMesAbreviadoComInicialMaiuscula_SemPonto(
        int year, int month, string format, string expected) =>
        MonthLabels.Short(new DateTime(year, month, 1), format).Should().Be(expected);

    [Fact]
    public void Short_NaoDeveTerPontoNemInicialMinuscula()
    {
        for (var month = 1; month <= 12; month++)
        {
            var label = MonthLabels.Short(new DateTime(2026, month, 1), "MMM/yyyy");

            label.Should().NotContain(".");
            char.IsUpper(label[0]).Should().BeTrue($"o rótulo '{label}' deve começar com maiúscula");
        }
    }

    [Fact]
    public void Short_DeveCapitalizarSoAPrimeiraLetra_DeQualquerFormato() =>
        MonthLabels.Short(new DateTime(2026, 12, 1), "'dez' yyyy").Should().Be("Dez 2026");
}
