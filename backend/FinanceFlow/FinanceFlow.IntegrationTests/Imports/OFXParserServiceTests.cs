using System.Text;
using FinanceFlow.Application.Common.Exceptions;
using FinanceFlow.Infrastructure.Parsing;
using FluentAssertions;
using Microsoft.Extensions.Logging.Abstractions;

namespace FinanceFlow.IntegrationTests.Imports;

/// <summary>
/// Leitura do OFX com o OFXSharp de verdade: cada banco escreve o cabeçalho de um jeito
/// (o PagBank manda VERSION:100, e o OFXSharp só aceitava VERSION:102).
/// </summary>
public class OFXParserServiceTests
{
    private const string Body = """
        <OFX>
        <SIGNONMSGSRSV1>
        <SONRS>
        <STATUS><CODE>0</CODE><SEVERITY>INFO</SEVERITY></STATUS>
        <DTSERVER>20261101</DTSERVER>
        <LANGUAGE>POR</LANGUAGE>
        <FI><ORG>PAGSEGURO INTERNET S.A.</ORG><FID>290</FID></FI>
        </SONRS>
        </SIGNONMSGSRSV1>
        <BANKMSGSRSV1>
        <STMTTRNRS>
        <TRNUID>1</TRNUID>
        <STMTRS>
        <CURDEF>BRL</CURDEF>
        <BANKACCTFROM>
        <BANKID>0290</BANKID>
        <ACCTID>987654</ACCTID>
        <ACCTTYPE>CHECKING</ACCTTYPE>
        </BANKACCTFROM>
        <BANKTRANLIST>
        <DTSTART>20261001</DTSTART>
        <DTEND>20261031</DTEND>
        <STMTTRN>
        <TRNTYPE>DEBIT</TRNTYPE>
        <DTPOSTED>20261015</DTPOSTED>
        <TRNAMT>-150.00</TRNAMT>
        <FITID>PB-001</FITID>
        <MEMO>PIX ENVIADO MERCADO</MEMO>
        </STMTTRN>
        <STMTTRN>
        <TRNTYPE>CREDIT</TRNTYPE>
        <DTPOSTED>20261020</DTPOSTED>
        <TRNAMT>2500.00</TRNAMT>
        <FITID>PB-002</FITID>
        <MEMO>SALARIO</MEMO>
        </STMTTRN>
        </BANKTRANLIST>
        <LEDGERBAL><BALAMT>1000.00</BALAMT><DTASOF>20261031</DTASOF></LEDGERBAL>
        </STMTRS>
        </STMTTRNRS>
        </BANKMSGSRSV1>
        </OFX>
        """;

    private static OFXParserService NewParser() => new(NullLogger<OFXParserService>.Instance);

    private static FinanceFlow.Domain.ValueObjects.OFXParseResult Parse(string ofx)
    {
        using var stream = new MemoryStream(Encoding.UTF8.GetBytes(ofx));
        return NewParser().Parse(stream);
    }

    private static string Sgml(string header) => header.Replace("\r\n", "\n").Replace("\n", "\r\n") + "\r\n\r\n" + Body;

    private const string HeaderV100 =
        "OFXHEADER:100\nDATA:OFXSGML\nVERSION:100\nSECURITY:NONE\nENCODING:USASCII\nCHARSET:1252\nCOMPRESSION:NONE\nOLDFILEUID:NONE\nNEWFILEUID:NONE";

    private const string StandardBalance = "<LEDGERBAL><BALAMT>1000.00</BALAMT><DTASOF>20261031</DTASOF></LEDGERBAL>";

    // Primeiro lançamento do arquivo com o tipo e o valor trocados (o resto do arquivo é o padrão do Body)
    private static string WithFirstTransaction(string trnType, string amount) =>
        Sgml(HeaderV100)
            .Replace("<TRNTYPE>DEBIT</TRNTYPE>", trnType)
            .Replace("<TRNAMT>-150.00</TRNAMT>", $"<TRNAMT>{amount}</TRNAMT>");

    private static string WithBalance(string ledgerBalance) => Sgml(HeaderV100).Replace(StandardBalance, ledgerBalance);

    [Theory]
    [InlineData("OFXHEADER:100\nDATA:OFXSGML\nVERSION:100\nSECURITY:NONE\nENCODING:USASCII\nCHARSET:1252\nCOMPRESSION:NONE\nOLDFILEUID:NONE\nNEWFILEUID:NONE")]
    [InlineData("OFXHEADER:100\nDATA:OFXSGML\nVERSION:151\nSECURITY:NONE\nENCODING:UTF-8\nCHARSET:NONE\nCOMPRESSION:NONE\nOLDFILEUID:NONE\nNEWFILEUID:NONE")]
    [InlineData("OFXHEADER:100\nDATA:OFXSGML\nVERSION:102\nSECURITY:NONE\nENCODING:USASCII\nCHARSET:1252\nCOMPRESSION:NONE\nOLDFILEUID:NONE\nNEWFILEUID:NONE")]
    // Cabeçalho incompleto, com espaços e linhas extras: o que o OFXSharp recusava por estar fora do padrão
    [InlineData("OFXHEADER:100\nDATA:OFXSGML\nVERSION:100\nSECURITY:NONE\nENCODING:USASCII")]
    [InlineData("OFXHEADER: 100  \nDATA:OFXSGML \nVERSION:100 \nSECURITY:NONE\nENCODING:UNICODE\nCHARSET:1252\nCOMPRESSION:NONE\nOLDFILEUID:NONE\nNEWFILEUID:NONE\nX-EXTRA:1")]
    public void Parse_DeveLerOArquivo_QualquerQueSejaOCabecalhoSgml(string header)
    {
        var result = Parse(Sgml(header));

        result.BankId.Should().Be("0290");
        result.AccountId.Should().Be("987654");
        result.Transactions.Should().HaveCount(2);
        result.Transactions.Select(t => t.FitId).Should().BeEquivalentTo(["PB-001", "PB-002"]);
        result.Transactions.Select(t => t.Amount).Should().BeEquivalentTo([-150.00m, 2500.00m]);
        result.LedgerBalance.Should().Be(1000.00m);
    }

    [Fact]
    public void Parse_DeveLerOArquivo_ComFimDeLinhaLfEBomNoComeco()
    {
        var ofx = "﻿OFXHEADER:100\nDATA:OFXSGML\nVERSION:100\nSECURITY:NONE\nENCODING:USASCII\nCHARSET:1252\n" +
                  "COMPRESSION:NONE\nOLDFILEUID:NONE\nNEWFILEUID:NONE\n\n" + Body.Replace("\r\n", "\n");

        Parse(ofx).Transactions.Should().HaveCount(2);
    }

    [Fact]
    public void Parse_DeveLerOArquivo_EmXmlDoOfx2()
    {
        var xml = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n" +
                  "<?OFX OFXHEADER=\"200\" VERSION=\"211\" SECURITY=\"NONE\" OLDFILEUID=\"NONE\" NEWFILEUID=\"NONE\"?>\n" +
                  Body;

        var result = Parse(xml);

        result.BankId.Should().Be("0290");
        result.Transactions.Should().HaveCount(2);
    }

    [Fact]
    public void Parse_DeveLerOArquivo_SemSaldo()
    {
        var semSaldo = Body.Replace("<LEDGERBAL><BALAMT>1000.00</BALAMT><DTASOF>20261031</DTASOF></LEDGERBAL>", "");
        var result = Parse(Sgml("OFXHEADER:100\nDATA:OFXSGML\nVERSION:100\nSECURITY:NONE\nENCODING:USASCII\nCHARSET:1252\nCOMPRESSION:NONE\nOLDFILEUID:NONE\nNEWFILEUID:NONE")
            .Replace(Body, semSaldo));

        result.Transactions.Should().HaveCount(2);
        result.LedgerBalance.Should().BeNull();
    }

    [Fact]
    public void Parse_DeveLerOExtratoRealDoPagBank()
    {
        var result = Parse(PagBankSample.Statement);

        result.BankName.Should().Be("PagBank");
        result.BankId.Should().Be("290");
        result.AccountId.Should().Be("12345678-9");
        result.StartDate.Should().Be(new DateTime(2026, 10, 1));
        result.EndDate.Should().Be(new DateTime(2026, 10, 31));

        // O saldo vem como "R$ 2,74" em "25/10/2026"
        result.LedgerBalance.Should().Be(2.74m);
        result.LedgerBalanceDate.Should().Be(new DateTime(2026, 10, 25));

        var transactions = result.Transactions.ToList();
        transactions.Should().HaveCount(7);
        transactions.Select(t => t.Amount).Should().Equal(-28.30m, 30.00m, -120.16m, 130.00m, -7.00m, 63.00m, -64.90m);

        // OUT/IN não existem no OFX: viram DEBIT/CREDIT pelo sinal do valor
        transactions.Select(t => t.Type).Should().Equal("DEBIT", "CREDIT", "DEBIT", "CREDIT", "DEBIT", "CREDIT", "DEBIT");
        transactions.Select(t => t.Date).Should().Equal(
            new DateTime(2026, 10, 2), new DateTime(2026, 10, 2), new DateTime(2026, 10, 20), new DateTime(2026, 10, 20),
            new DateTime(2026, 10, 22), new DateTime(2026, 10, 24), new DateTime(2026, 10, 25));
        transactions.Select(t => t.FitId).Should().OnlyHaveUniqueItems().And.OnlyContain(id => id.Length == 36);
        transactions[0].Description.Should().Be("Cartão da Conta - Anthropic                +14152360599 Us");
        transactions[1].Description.Should().Be("Pix recebido - Maria da Silva");
    }

    [Fact]
    public void Parse_DeveLerOExtratoDoPagBank_QuandoOArquivoTemFimDeLinhaCrlf()
    {
        var result = Parse(PagBankSample.Statement.Replace("\r\n", "\n").Replace("\n", "\r\n"));

        result.Transactions.Should().HaveCount(7);
        result.LedgerBalance.Should().Be(2.74m);
    }

    [Theory]
    // Tipos que não existem no OFX viram DEBIT/CREDIT pelo sinal do valor
    [InlineData("<TRNTYPE>OUT</TRNTYPE>", "-150.00", "DEBIT")]
    [InlineData("<TRNTYPE>IN</TRNTYPE>", "150.00", "CREDIT")]
    [InlineData("<TRNTYPE>PIX</TRNTYPE>", "150.00", "CREDIT")]
    [InlineData("<TRNTYPE>PIX</TRNTYPE>", "-150.00", "DEBIT")]
    [InlineData("<TRNTYPE>TRANSFERENCIA</TRNTYPE>", "0.00", "OTHER")]
    // Lançamento sem tipo
    [InlineData("", "-150.00", "DEBIT")]
    [InlineData("", "150.00", "CREDIT")]
    [InlineData("<TRNTYPE></TRNTYPE>", "-150.00", "DEBIT")]
    // Tipos do OFX continuam como o banco mandou, só que em maiúsculas
    [InlineData("<TRNTYPE>debit</TRNTYPE>", "-150.00", "DEBIT")]
    [InlineData("<TRNTYPE>Credit</TRNTYPE>", "150.00", "CREDIT")]
    [InlineData("<TRNTYPE>XFER</TRNTYPE>", "-150.00", "XFER")]
    [InlineData("<TRNTYPE>pos</TRNTYPE>", "-150.00", "POS")]
    [InlineData("<TRNTYPE> FEE </TRNTYPE>", "-9.90", "FEE")]
    public void Parse_DeveNormalizarOTipoDoLancamento(string trnType, string amount, string expected)
    {
        var result = Parse(WithFirstTransaction(trnType, amount));

        result.Transactions.Should().HaveCount(2);
        result.Transactions.First().Type.Should().Be(expected);
        result.Transactions.Last().Type.Should().Be("CREDIT"); // o segundo lançamento não é afetado
    }

    [Theory]
    [InlineData("-150.00", -150.00)]
    [InlineData("-150,00", -150.00)]
    [InlineData("-28,3", -28.3)]
    [InlineData("1.234,56", 1234.56)]
    [InlineData("1,234.56", 1234.56)]
    [InlineData("-1.234,56", -1234.56)]
    [InlineData("R$ -150,00", -150.00)]
    [InlineData("-R$ 150,00", -150.00)]
    [InlineData("R$ 150,00", 150.00)]
    [InlineData("+150,00", 150.00)]
    [InlineData("150.00-", -150.00)]
    [InlineData("  2500,5  ", 2500.5)]
    [InlineData("0,125", 0.125)]
    public void Parse_DeveLerOValorDoLancamento_QualquerQueSejaOFormatoDoBanco(string amount, double expected)
    {
        var result = Parse(WithFirstTransaction("<TRNTYPE>DEBIT</TRNTYPE>", amount));

        result.Transactions.First().Amount.Should().Be((decimal)expected);
    }

    [Theory]
    [InlineData("abc")]
    [InlineData("12,34,56")]   // o OFXSharp leria 123456
    [InlineData("1,234")]      // 1,234 ou 1.234? Na dúvida, recusa
    [InlineData("- R$ -10,00")]
    [InlineData("")]
    public void Parse_DeveLancarValidationException_QuandoOValorDoLancamentoNaoEConfiavel(string amount)
    {
        var act = () => Parse(WithFirstTransaction("<TRNTYPE>DEBIT</TRNTYPE>", amount));

        act.Should().Throw<ValidationException>()
            .WithMessage("Não foi possível ler este arquivo OFX*");
    }

    [Theory]
    [InlineData("R$ 2,74", "25/10/2026", "2.74", "2026-10-25")]
    [InlineData("1.234,56", "20261031", "1234.56", "2026-10-31")]
    [InlineData("-10,50", "2026-10-31", "-10.50", "2026-10-31")]
    [InlineData("R$ -10,50", "20261031120000[-3:BRT]", "-10.50", "2026-10-31")]
    [InlineData("1000.00", "20261031", "1000.00", "2026-10-31")]
    [InlineData("0.00", "31/10/2026", "0.00", "2026-10-31")]
    public void Parse_DeveLerOSaldo_QualquerQueSejaOFormatoDoBanco(
        string amount, string date, string expectedBalance, string expectedDate)
    {
        var result = Parse(WithBalance($"<LEDGERBAL><BALAMT>{amount}</BALAMT><DTASOF>{date}</DTASOF></LEDGERBAL>"));

        result.Transactions.Should().HaveCount(2);
        result.LedgerBalance.Should().Be(decimal.Parse(expectedBalance, System.Globalization.CultureInfo.InvariantCulture));
        result.LedgerBalanceDate.Should().Be(DateTime.Parse(expectedDate, System.Globalization.CultureInfo.InvariantCulture));
    }

    [Theory]
    // Saldo que não dá para ler com certeza não impede a importação: o arquivo só fica sem saldo (sem conciliação)
    [InlineData("abc", "20261031")]
    [InlineData("1,234", "20261031")]
    [InlineData("100.00", "")]
    [InlineData("100.00", "31/02/2026")]
    [InlineData("100.00", "outubro")]
    [InlineData("", "20261031")]
    public void Parse_DeveImportarSemSaldo_QuandoOSaldoNaoEConfiavel(string amount, string date)
    {
        var result = Parse(WithBalance($"<LEDGERBAL><BALAMT>{amount}</BALAMT><DTASOF>{date}</DTASOF></LEDGERBAL>"));

        result.Transactions.Should().HaveCount(2);
        result.LedgerBalance.Should().BeNull();
        result.LedgerBalanceDate.Should().BeNull();
    }

    [Fact]
    public void Parse_DeveIgnorarOSaldoDisponivel_MesmoQuandoEstaForaDoPadrao()
    {
        var result = Parse(WithBalance(
            StandardBalance + "<AVAILBAL><BALAMT>R$ 1,00</BALAMT><DTASOF>31/10/2026</DTASOF></AVAILBAL>"));

        result.Transactions.Should().HaveCount(2);
        result.LedgerBalance.Should().Be(1000.00m);
    }

    [Fact]
    public void Parse_DeveLerOArquivo_SgmlSemTagsDeFechamentoNosCampos()
    {
        // Como os bancos escrevem o OFX 1.x: os campos não fecham, só os blocos
        const string body = """
            <OFX>
            <SIGNONMSGSRSV1>
            <SONRS>
            <STATUS>
            <CODE>0
            <SEVERITY>INFO
            </STATUS>
            <DTSERVER>20261101
            <LANGUAGE>POR
            <FI>
            <ORG>PagSeguro Internet S/A
            <FID>290
            </FI>
            </SONRS>
            </SIGNONMSGSRSV1>
            <BANKMSGSRSV1>
            <STMTTRNRS>
            <TRNUID>1
            <STMTRS>
            <CURDEF>BRL
            <BANKACCTFROM>
            <BANKID>290
            <ACCTID>555
            <ACCTTYPE>CHECKING
            </BANKACCTFROM>
            <BANKTRANLIST>
            <DTSTART>20261001
            <DTEND>20261031
            <STMTTRN>
            <TRNTYPE>OUT
            <DTPOSTED>20261002
            <TRNAMT>-28,30
            <FITID>A1
            <MEMO>Cartão
            </STMTTRN>
            <STMTTRN>
            <TRNTYPE>IN
            <DTPOSTED>20261003
            <TRNAMT>30,00
            <FITID>A2
            <MEMO>Pix
            </STMTTRN>
            </BANKTRANLIST>
            <LEDGERBAL>
            <BALAMT>R$ 2,74
            <DTASOF>25/10/2026
            </LEDGERBAL>
            </STMTRS>
            </STMTTRNRS>
            </BANKMSGSRSV1>
            </OFX>
            """;

        var result = Parse(HeaderV100.Replace("\n", "\r\n") + "\r\n\r\n" + body);

        result.Transactions.Select(t => (t.Type, t.Amount)).Should().Equal(("DEBIT", -28.30m), ("CREDIT", 30.00m));
        result.LedgerBalance.Should().Be(2.74m);
        result.LedgerBalanceDate.Should().Be(new DateTime(2026, 10, 25));
    }

    [Theory]
    [InlineData("")]
    [InlineData("isto não é um OFX")]
    [InlineData("OFXHEADER:100\nDATA:OFXSGML\nVERSION:100\n\n<OFX><BANKMSGSRSV1>")]
    [InlineData("<html><body>Erro 404</body></html>")]
    [InlineData("%PDF-1.7 \u0001\u0002\u0003 binário")]
    public void Parse_DeveLancarValidationException_QuandoOArquivoNaoELegivel(string conteudo)
    {
        var act = () => Parse(conteudo);

        act.Should().Throw<ValidationException>()
            .WithMessage("Não foi possível ler este arquivo OFX*");
    }
}
