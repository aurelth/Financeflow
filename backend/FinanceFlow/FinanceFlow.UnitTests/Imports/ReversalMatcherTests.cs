using FinanceFlow.Application.Services;
using FinanceFlow.Domain.Entities;
using FluentAssertions;

namespace FinanceFlow.UnitTests.Imports;

public class ReversalMatcherTests
{
    private static readonly DateTime Dec1 = new(2026, 12, 1);

    private static ReversalMatcher.Row Purchase(
        string description, decimal amount, DateTime date, Guid? id = null) =>
        new(id ?? Guid.NewGuid(), date, amount, description, TransactionType.Expense);

    private static ReversalMatcher.Row Refund(
        string description, decimal amount, DateTime date, Guid? id = null) =>
        new(id ?? Guid.NewGuid(), date, amount, description, TransactionType.Income);

    // ── LooksLikeReversal ─────────────────────────────────────────────────────

    [Theory]
    [InlineData("ESTORNO DE COMPRA DÉBITO - IFD D")]
    [InlineData("Estorno compra")]
    [InlineData("COMPRA ESTORNADA")]
    [InlineData("DEVOLUÇÃO DE COMPRA")]
    [InlineData("DEVOLUCAO PIX")]
    [InlineData("REEMBOLSO DE VIAGEM")]
    [InlineData("CHARGEBACK LOJA")]
    public void LooksLikeReversal_DeveReconhecerCreditoComPalavraDeEstorno(string description) =>
        ReversalMatcher.LooksLikeReversal(description, TransactionType.Income).Should().BeTrue();

    [Theory]
    [InlineData("PIX RECEBIDO - JOAO")]
    [InlineData("SALARIO")]
    [InlineData("RENDIMENTOS")]
    [InlineData("")]
    [InlineData(null)]
    public void LooksLikeReversal_NaoDeveReconhecerCreditoComum(string? description) =>
        ReversalMatcher.LooksLikeReversal(description, TransactionType.Income).Should().BeFalse();

    [Fact]
    public void LooksLikeReversal_NaoDeveReconhecerDebito_MesmoComAPalavraEstorno()
    {
        ReversalMatcher.LooksLikeReversal("ESTORNO", TransactionType.Expense).Should().BeFalse();
        ReversalMatcher.LooksLikeReversal("ESTORNO", TransactionType.Transfer).Should().BeFalse();
    }

    [Fact]
    public void LooksLikeReversal_DeveExigirAPalavraInteira()
    {
        ReversalMatcher.LooksLikeReversal("RESTORNO", TransactionType.Income).Should().BeFalse();
    }

    // ── FindPairs ─────────────────────────────────────────────────────────────

    [Fact]
    public void FindPairs_DeveParearCompraEEstorno_QuandoMesmoValorEEstabelecimento()
    {
        var purchase = Purchase("COMPRA DÉBITO - IFD*DVINO EMPORIO", 80.89m, Dec1);
        var refund = Refund("ESTORNO DE COMPRA DÉBITO - IFD DVINO", 80.89m, Dec1.AddDays(2));

        var pairs = ReversalMatcher.FindPairs([purchase, refund]);

        pairs.Should().ContainSingle()
            .Which.Should().Be(new ReversalMatcher.Pair(purchase.Id, refund.Id));
    }

    [Fact]
    public void FindPairs_DeveParearNoMesmoDia()
    {
        var purchase = Purchase("COMPRA - IFD*LOJA X", 20m, Dec1);
        var refund = Refund("ESTORNO COMPRA - IFD LOJA", 20m, Dec1);

        ReversalMatcher.FindPairs([purchase, refund]).Should().ContainSingle();
    }

    [Fact]
    public void FindPairs_NaoDevePerear_QuandoOValorNaoBate()
    {
        var purchase = Purchase("COMPRA - IFD*LOJA X", 80.89m, Dec1);
        var refund = Refund("ESTORNO COMPRA - IFD LOJA", 80.90m, Dec1.AddDays(1));

        ReversalMatcher.FindPairs([purchase, refund]).Should().BeEmpty();
    }

    [Fact]
    public void FindPairs_NaoDevePerear_QuandoOEstornoVemAntesDaCompra()
    {
        var purchase = Purchase("COMPRA - IFD*LOJA X", 50m, Dec1.AddDays(5));
        var refund = Refund("ESTORNO COMPRA - IFD LOJA", 50m, Dec1);

        ReversalMatcher.FindPairs([purchase, refund]).Should().BeEmpty();
    }

    [Fact]
    public void FindPairs_NaoDevePerear_QuandoPassouDe45Dias()
    {
        var purchase = Purchase("COMPRA - IFD*LOJA X", 50m, Dec1);

        ReversalMatcher.FindPairs([purchase, Refund("ESTORNO IFD LOJA", 50m, Dec1.AddDays(46))]).Should().BeEmpty();
        ReversalMatcher.FindPairs([purchase, Refund("ESTORNO IFD LOJA", 50m, Dec1.AddDays(45))]).Should().ContainSingle();
    }

    [Fact]
    public void FindPairs_NaoDeveTratarCreditoComumComoEstorno()
    {
        var purchase = Purchase("COMPRA - MERCADO EXTRA", 50m, Dec1);
        var credit = Refund("PIX RECEBIDO - MERCADO EXTRA", 50m, Dec1.AddDays(1));

        ReversalMatcher.FindPairs([purchase, credit]).Should().BeEmpty();
    }

    [Fact]
    public void FindPairs_DeveEscolherACompraComMaisPalavrasEmComum()
    {
        var other = Purchase("COMPRA - IFD*OUTRO LOJA", 30m, Dec1);
        var right = Purchase("COMPRA - IFD*DVINO EMPORIO", 30m, Dec1.AddDays(1));
        var refund = Refund("ESTORNO DE COMPRA - IFD DVINO", 30m, Dec1.AddDays(3));

        var pair = ReversalMatcher.FindPairs([other, right, refund]).Should().ContainSingle().Subject;

        pair.OriginalId.Should().Be(right.Id);
    }

    [Fact]
    public void FindPairs_DeveDesempatarPelaCompraMaisProxima_QuandoEmpatamAsPalavras()
    {
        var older = Purchase("COMPRA - IFD*LOJA", 30m, Dec1);
        var recent = Purchase("COMPRA - IFD*LOJA", 30m, Dec1.AddDays(4));
        var refund = Refund("ESTORNO - IFD LOJA", 30m, Dec1.AddDays(5));

        var pair = ReversalMatcher.FindPairs([older, recent, refund]).Should().ContainSingle().Subject;

        pair.OriginalId.Should().Be(recent.Id);
    }

    [Fact]
    public void FindPairs_DeveUsarCadaCompraUmaUnicaVez()
    {
        var a = Purchase("COMPRA - IFD*LOJA", 30m, Dec1);
        var b = Purchase("COMPRA - IFD*LOJA", 30m, Dec1.AddDays(1));
        var refundA = Refund("ESTORNO - IFD LOJA", 30m, Dec1.AddDays(2));
        var refundB = Refund("ESTORNO - IFD LOJA", 30m, Dec1.AddDays(3));

        var pairs = ReversalMatcher.FindPairs([a, b, refundA, refundB]);

        pairs.Should().HaveCount(2);
        pairs.Select(p => p.OriginalId).Should().OnlyHaveUniqueItems();
        pairs.Select(p => p.ReversalId).Should().BeEquivalentTo([refundA.Id, refundB.Id]);
    }

    [Fact]
    public void FindPairs_SemPalavrasEmComum_DeveParearSoComUmaCompraUnicaERecente()
    {
        var purchase = Purchase("COMPRA CARTAO LOJA ALFA", 99.90m, Dec1);
        var refund = Refund("ESTORNO TARIFA", 99.90m, Dec1.AddDays(3));

        ReversalMatcher.FindPairs([purchase, refund]).Should().ContainSingle();
    }

    [Fact]
    public void FindPairs_SemPalavrasEmComum_NaoDevePerear_QuandoHaMaisDeUmaCandidata()
    {
        var a = Purchase("LOJA ALFA", 99.90m, Dec1);
        var b = Purchase("LOJA BETA", 99.90m, Dec1.AddDays(1));
        var refund = Refund("ESTORNO TARIFA", 99.90m, Dec1.AddDays(3));

        ReversalMatcher.FindPairs([a, b, refund]).Should().BeEmpty();
    }

    [Fact]
    public void FindPairs_SemPalavrasEmComum_NaoDevePerear_QuandoACompraEstaLonge()
    {
        var purchase = Purchase("LOJA ALFA", 99.90m, Dec1);
        var refund = Refund("ESTORNO TARIFA", 99.90m, Dec1.AddDays(8));

        ReversalMatcher.FindPairs([purchase, refund]).Should().BeEmpty();
    }

    [Fact]
    public void FindPairs_DeveIgnorarLinhasDeTransferencia()
    {
        var transfer = new ReversalMatcher.Row(Guid.NewGuid(), Dec1, 50m, "COMPRA - IFD*LOJA", TransactionType.Transfer);
        var refund = Refund("ESTORNO - IFD LOJA", 50m, Dec1.AddDays(1));

        ReversalMatcher.FindPairs([transfer, refund]).Should().BeEmpty();
    }

    [Fact]
    public void FindPairs_DeveRetornarVazio_QuandoNaoHaEstorno()
    {
        ReversalMatcher.FindPairs([Purchase("COMPRA - IFD*LOJA", 50m, Dec1)]).Should().BeEmpty();
        ReversalMatcher.FindPairs([]).Should().BeEmpty();
    }
}
