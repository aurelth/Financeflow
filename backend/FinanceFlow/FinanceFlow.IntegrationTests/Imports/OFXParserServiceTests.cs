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
