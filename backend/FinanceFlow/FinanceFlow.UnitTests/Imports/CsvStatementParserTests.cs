using System.Text;
using FinanceFlow.Application.Common.Exceptions;
using FinanceFlow.Application.DTOs.Imports;
using FinanceFlow.Application.Services;
using FluentAssertions;

namespace FinanceFlow.UnitTests.Imports;

public class CsvStatementParserTests
{
    private static CsvDocument Read(string text, char? delimiter = null) =>
        CsvStatementParser.Read(new MemoryStream(Encoding.UTF8.GetBytes(text)), delimiter);

    // ───────────── Leitura ─────────────

    [Fact]
    public void Read_DeveDescobrirOSeparadorPontoEVirgula()
    {
        var doc = Read("Data;Descrição;Valor\n01/10/2026;IFOOD;-150,00\n02/10/2026;UBER;-23,90");

        doc.Delimiter.Should().Be(';');
        doc.Rows.Should().HaveCount(3);
        doc.Rows[1].Should().Equal("01/10/2026", "IFOOD", "-150,00");
    }

    [Fact]
    public void Read_DeveDescobrirOSeparadorVirgula_QuandoOsValoresVemEntreAspas()
    {
        var doc = Read("Date,Description,Amount\n2026-10-01,\"Mercado, Bairro\",\"-150.00\"\n2026-10-02,Uber,-23.90");

        doc.Delimiter.Should().Be(',');
        doc.Rows[1].Should().Equal("2026-10-01", "Mercado, Bairro", "-150.00");
    }

    [Fact]
    public void Read_DeveManterAQuebraDeLinhaDentroDeAspasENumerarAsLinhasDoArquivo()
    {
        var doc = Read("Data;Descrição;Valor\n01/10/2026;\"PIX\nENVIADO\";-10,00\n02/10/2026;UBER;-5,00");

        doc.Rows[1][1].Should().Be("PIX\nENVIADO");
        doc.Lines.Should().Equal(1, 2, 4);
    }

    [Fact]
    public void Read_DeveIgnorarLinhasEmBranco()
    {
        var doc = Read("Data;Valor\n\n01/10/2026;-10,00\n;\n02/10/2026;-5,00\n");

        doc.Rows.Should().HaveCount(3);
    }

    [Fact]
    public void Read_DeveDecodificarUtf8ComBom()
    {
        var bytes = Encoding.UTF8.GetPreamble()
            .Concat(Encoding.UTF8.GetBytes("Data;Descrição;Valor\n01/10/2026;Açaí;-10,00"))
            .ToArray();

        var doc = CsvStatementParser.Read(new MemoryStream(bytes));

        doc.Encoding.Should().Be("UTF-8");
        doc.Rows[0][0].Should().Be("Data");
        doc.Rows[1][1].Should().Be("Açaí");
    }

    [Fact]
    public void Read_DeveDecodificarWindows1252_QuandoNaoEUtf8()
    {
        var bytes = Encoding.Latin1.GetBytes("Data;Descrição;Valor\n01/10/2026;Açaí;-10,00");

        var doc = CsvStatementParser.Read(new MemoryStream(bytes));

        doc.Encoding.Should().Be("ISO-8859-1");
        doc.Rows[0][1].Should().Be("Descrição");
        doc.Rows[1][1].Should().Be("Açaí");
    }

    [Theory]
    [InlineData("")]
    [InlineData("\n\n  \n")]
    public void Read_DeveLancarValidationException_QuandoOArquivoEstaVazio(string text)
    {
        var act = () => Read(text);

        act.Should().Throw<ValidationException>().WithMessage("O arquivo CSV está vazio.");
    }

    [Fact]
    public void Read_DeveLancarValidationException_QuandoNaoHaColunas()
    {
        var act = () => Read("so uma coluna\noutra linha");

        act.Should().Throw<ValidationException>().WithMessage("Não foi possível identificar as colunas*");
    }

    [Fact]
    public void Read_DeveLancarValidationException_QuandoPassaDe5000Linhas()
    {
        var text = "Data;Valor\n" + string.Join('\n', Enumerable.Range(0, 5001).Select(_ => "01/10/2026;-1,00"));

        var act = () => Read(text);

        act.Should().Throw<ValidationException>().WithMessage("O arquivo tem mais de 5.000 linhas*");
    }

    // ───────────── Sugestão de mapeamento ─────────────

    [Fact]
    public void Suggest_DeveMapearDataDescricaoEValor_PeloCabecalho()
    {
        var doc = Read("Data;Descrição;Valor;Saldo\n01/10/2026;IFOOD RESTAURANTE;-150,00;1.000,00\n05/10/2026;SALARIO;5.000,00;6.000,00");

        var mapping = CsvStatementParser.Suggest(doc);

        mapping.HasHeader.Should().BeTrue();
        mapping.DateColumn.Should().Be(0);
        mapping.DescriptionColumn.Should().Be(1);
        mapping.AmountColumn.Should().Be(2);
        mapping.DebitColumn.Should().BeNull();
        mapping.DateFormat.Should().Be(CsvDateFormats.DayMonthYear);
        mapping.DecimalSeparator.Should().Be(",");
        mapping.InvertSign.Should().BeFalse();
    }

    [Fact]
    public void Suggest_DeveMapearDebitoECredito_QuandoOValorVemSeparado()
    {
        var doc = Read("Data;Histórico;Débito;Crédito\n01/10/2026;IFOOD;150,00;\n05/10/2026;SALARIO;;5.000,00");

        var mapping = CsvStatementParser.Suggest(doc);

        mapping.AmountColumn.Should().BeNull();
        mapping.DebitColumn.Should().Be(2);
        mapping.CreditColumn.Should().Be(3);
        mapping.DescriptionColumn.Should().Be(1);
    }

    [Fact]
    public void Suggest_DeveFuncionarSemCabecalhoEComPontoDecimal()
    {
        var doc = Read("2026-10-01,Mercado Bairro,-150.25\n2026-10-02,Uber,-23.90\n2026-10-03,Salário,3200.00");

        var mapping = CsvStatementParser.Suggest(doc);

        mapping.HasHeader.Should().BeFalse();
        mapping.DateFormat.Should().Be(CsvDateFormats.IsoDate);
        mapping.DecimalSeparator.Should().Be(".");
        mapping.DateColumn.Should().Be(0);
        mapping.DescriptionColumn.Should().Be(1);
        mapping.AmountColumn.Should().Be(2);
    }

    [Fact]
    public void Suggest_DeveSugerirInverterOSinal_QuandoTodasAsComprasSaoPositivas()
    {
        var doc = Read("Data;Descrição;Valor\n01/10/2026;A;10,00\n02/10/2026;B;20,00\n03/10/2026;C;30,00\n04/10/2026;D;40,00\n05/10/2026;E;50,00");

        CsvStatementParser.Suggest(doc).InvertSign.Should().BeTrue();
    }

    // ───────────── Conversão ─────────────

    [Fact]
    public void Apply_DeveConverterAsLinhasEApontarAsInvalidas()
    {
        var doc = Read(
            "Data;Descrição;Valor\n" +
            "01/10/2026;IFOOD;-150,00\n" +
            "99/99/2026;DATA RUIM;-10,00\n" +
            "03/10/2026;VALOR RUIM;abc\n" +
            "04/10/2026;ZERADO;0,00\n" +
            "05/10/2026;SALARIO;5.000,00");
        var mapping = CsvStatementParser.Suggest(doc);

        var outcome = CsvStatementParser.Apply(doc, mapping);

        outcome.TotalRows.Should().Be(5);
        outcome.Rows.Select(r => r.Amount).Should().Equal(-150.00m, 5000.00m);
        outcome.Rows[0].Date.Should().Be(new DateTime(2026, 10, 1, 12, 0, 0));
        outcome.Errors.Select(e => (e.Line, e.Code)).Should().Equal(
            (3, CsvRowErrors.InvalidDate),
            (4, CsvRowErrors.InvalidAmount),
            (5, CsvRowErrors.ZeroAmount));
    }

    [Fact]
    public void Apply_DeveCalcularCreditoMenosDebito_QuandoOValorVemSeparado()
    {
        var doc = Read("Data;Histórico;Débito;Crédito\n01/10/2026;IFOOD;150,00;\n05/10/2026;SALARIO;;5.000,00");

        var outcome = CsvStatementParser.Apply(doc, CsvStatementParser.Suggest(doc));

        outcome.Rows.Select(r => r.Amount).Should().Equal(-150.00m, 5000.00m);
    }

    [Fact]
    public void Apply_DeveInverterOSinal_QuandoPedido()
    {
        var doc = Read("Data;Descrição;Valor\n01/10/2026;COMPRA;120,00");
        var mapping = CsvStatementParser.Suggest(doc) with { InvertSign = true };

        CsvStatementParser.Apply(doc, mapping).Rows.Single().Amount.Should().Be(-120.00m);
    }

    [Fact]
    public void Apply_DeveApontarLinhaCurta_ComoColunasFaltando()
    {
        var doc = Read("Data;Descrição;Valor\n01/10/2026;IFOOD;-150,00\n02/10/2026;UBER");
        var mapping = CsvStatementParser.Suggest(doc);

        var outcome = CsvStatementParser.Apply(doc, mapping);

        outcome.Rows.Should().HaveCount(1);
        outcome.Errors.Should().ContainSingle().Which.Code.Should().Be(CsvRowErrors.MissingColumns);
    }

    [Fact]
    public void IsUsable_DeveRecusarMapeamentoComColunaInexistenteOuSemValor()
    {
        var doc = Read("Data;Descrição;Valor\n01/10/2026;IFOOD;-150,00");
        var ok = CsvStatementParser.Suggest(doc);

        CsvStatementParser.IsUsable(doc, ok).Should().BeTrue();
        CsvStatementParser.IsUsable(doc, ok with { AmountColumn = 9 }).Should().BeFalse();
        CsvStatementParser.IsUsable(doc, ok with { AmountColumn = null }).Should().BeFalse();
        CsvStatementParser.IsUsable(doc, ok with { DateFormat = "yyyyMMdd" }).Should().BeFalse();
        CsvStatementParser.IsUsable(doc, ok with { DecimalSeparator = ";" }).Should().BeFalse();
    }

    [Fact]
    public void ToParseResult_NaoDeveTrazerIdentificacaoDeConta()
    {
        var doc = Read("Data;Descrição;Valor\n01/10/2026;IFOOD;-150,00\n05/10/2026;SALARIO;5.000,00");
        var outcome = CsvStatementParser.Apply(doc, CsvStatementParser.Suggest(doc));

        var result = CsvStatementParser.ToParseResult(outcome);

        result.AccountId.Should().BeEmpty();
        result.BankId.Should().BeEmpty();
        result.Transactions.Select(t => t.Type).Should().Equal("DEBIT", "CREDIT");
        result.StartDate.Should().Be(new DateTime(2026, 10, 1, 12, 0, 0));
        result.EndDate.Should().Be(new DateTime(2026, 10, 5, 12, 0, 0));
    }

    // ───────────── Valores e datas ─────────────

    [Theory]
    [InlineData("1.234,56", ",", 1234.56)]
    [InlineData("-150,00", ",", -150.00)]
    [InlineData("(150,00)", ",", -150.00)]
    [InlineData("150,00-", ",", -150.00)]
    [InlineData("R$ 150,00", ",", 150.00)]
    [InlineData("R$ -1.500,5", ",", -1500.50)]
    [InlineData("150,00 D", ",", -150.00)]
    [InlineData("150,00 C", ",", 150.00)]
    [InlineData("+25,00", ",", 25.00)]
    [InlineData("1,234.56", ".", 1234.56)]
    [InlineData("-150.00", ".", -150.00)]
    [InlineData("42", ",", 42)]
    public void ParseAmount_DeveInterpretarOsFormatosDeBanco(string raw, string separator, double esperado)
    {
        CsvStatementParser.ParseAmount(raw, separator).Should().Be((decimal)esperado);
    }

    [Theory]
    [InlineData("")]
    [InlineData("abc")]
    [InlineData("1.2.3,4,5")]
    [InlineData("12,34,56")]
    [InlineData("9999999999999,00")]
    public void ParseAmount_DeveDevolverNulo_QuandoNaoEUmValorValido(string raw)
    {
        CsvStatementParser.ParseAmount(raw, ",").Should().BeNull();
    }

    [Theory]
    [InlineData("01/10/2026", CsvDateFormats.DayMonthYear)]
    [InlineData("01/10/26", CsvDateFormats.DayMonthShortYear)]
    [InlineData("01-10-2026", CsvDateFormats.DayMonthYearDash)]
    [InlineData("01.10.2026", CsvDateFormats.DayMonthYearDot)]
    [InlineData("2026-10-01", CsvDateFormats.IsoDate)]
    [InlineData("10/01/2026", CsvDateFormats.MonthDayYear)]
    [InlineData("01/10/2026 14:32", CsvDateFormats.DayMonthYear)]
    [InlineData("2026-10-01T14:32:00", CsvDateFormats.IsoDate)]
    public void ParseDate_DeveLerAData_ECortarOHorario(string raw, string format)
    {
        CsvStatementParser.ParseDate(raw, format).Should().Be(new DateTime(2026, 10, 1, 12, 0, 0));
    }

    [Theory]
    [InlineData("", CsvDateFormats.DayMonthYear)]
    [InlineData("32/10/2026", CsvDateFormats.DayMonthYear)]
    [InlineData("01/10/1850", CsvDateFormats.DayMonthYear)]
    [InlineData("2026-10-01", CsvDateFormats.DayMonthYear)]
    public void ParseDate_DeveDevolverNulo_QuandoADataNaoServe(string raw, string format)
    {
        CsvStatementParser.ParseDate(raw, format).Should().BeNull();
    }
}
