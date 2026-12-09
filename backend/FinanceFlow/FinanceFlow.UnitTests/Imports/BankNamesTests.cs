using FinanceFlow.Domain.ValueObjects;
using FluentAssertions;

namespace FinanceFlow.UnitTests.Imports;

public class BankNamesTests
{
    [Theory]
    [InlineData("341", "Itaú")]
    [InlineData("0341", "Itaú")]
    [InlineData(" 260 ", "Nubank")]
    [InlineData("0260", "Nubank")]
    [InlineData("323", "Mercado Pago")]
    [InlineData("237", "Bradesco")]
    [InlineData("001", "Banco do Brasil")]
    [InlineData("1", "Banco do Brasil")]
    public void Resolve_DeveUsarONomeConhecido_QuandoOCodigoDoBancoEConhecido(string code, string esperado)
    {
        BankNames.Resolve(code, null, null).Should().Be(esperado);
    }

    [Fact]
    public void Resolve_DevePreferirOCodigoAoOrg_ParaMostrarONomeDoBancoEmVezDaRazaoSocial()
    {
        BankNames.Resolve("0260", null, "NU PAGAMENTOS S.A.").Should().Be("Nubank");
    }

    [Fact]
    public void Resolve_DeveUsarOFid_QuandoOBankIdNaoTrazCodigoConhecido()
    {
        BankNames.Resolve("", "341", null).Should().Be("Itaú");
        BankNames.Resolve("9999", "0237", "Qualquer").Should().Be("Bradesco");
    }

    [Fact]
    public void Resolve_DeveUsarOOrgComoEscrito_QuandoOCodigoNaoEConhecido()
    {
        BankNames.Resolve("9999", "9999", "Banco de Teste").Should().Be("Banco de Teste");
        BankNames.Resolve(null, null, "Banco de Teste").Should().Be("Banco de Teste");
    }

    [Fact]
    public void Resolve_DeveLimparOOrg_RemovendoEspacosExtrasEEntidades()
    {
        BankNames.Resolve(null, null, "  Banco   &amp;  Cia \t ").Should().Be("Banco & Cia");
    }

    [Fact]
    public void Resolve_DeveLimitarOTamanhoDoOrg()
    {
        var longo = new string('A', 250);

        BankNames.Resolve(null, null, longo)!.Length.Should().Be(BankNames.MaxLength);
    }

    [Theory]
    [InlineData(null, null, null)]
    [InlineData("", "", "")]
    [InlineData("  ", " ", "   ")]
    [InlineData("abc", "xyz", null)]
    [InlineData("9999999999", null, null)]
    public void Resolve_DeveRetornarNulo_QuandoOArquivoNaoIdentificaOBanco(string? bankId, string? fid, string? org)
    {
        BankNames.Resolve(bankId, fid, org).Should().BeNull();
    }

    [Fact]
    public void ReadInstitution_DeveLerOrgEFid_NoFormatoSgmlSemTagsDeFechamento()
    {
        const string ofx = "<OFX>\n<SIGNONMSGSRSV1>\n<SONRS>\n<FI>\n<ORG>Banco Teste\n<FID>999\n</FI>\n</SONRS>";

        var (org, fid) = BankNames.ReadInstitution(ofx);

        org.Should().Be("Banco Teste");
        fid.Should().Be("999");
    }

    [Fact]
    public void ReadInstitution_DeveLerOrgEFid_NoFormatoXmlComTagsDeFechamento()
    {
        const string ofx = "<SONRS><FI><ORG>Itau</ORG><FID>341</FID></FI></SONRS>";

        var (org, fid) = BankNames.ReadInstitution(ofx);

        org.Should().Be("Itau");
        fid.Should().Be("341");
    }

    [Fact]
    public void ReadInstitution_DeveIgnorarMaiusculasEMinusculasNasTags()
    {
        var (org, fid) = BankNames.ReadInstitution("<fi><org>Inter</org><fid>077</fid></fi>");

        org.Should().Be("Inter");
        fid.Should().Be("077");
    }

    [Fact]
    public void ReadInstitution_DeveRetornarNulos_QuandoOArquivoNaoTemInstituicao()
    {
        var (org, fid) = BankNames.ReadInstitution("<OFX><SONRS><LANGUAGE>POR</LANGUAGE></SONRS></OFX>");

        org.Should().BeNull();
        fid.Should().BeNull();
    }
}
