using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using FinanceFlow.Application.DTOs;
using FinanceFlow.Application.DTOs.Accounts;
using FinanceFlow.Application.DTOs.Imports;
using FinanceFlow.Domain.Enums;
using FluentAssertions;

namespace FinanceFlow.IntegrationTests.Imports;

/// <summary>
/// Envio do OFX como o banco gera: o PagBank manda VERSION:100 no cabeçalho (que o OFXSharp recusava e virava
/// erro 500), e um arquivo que não é OFX tem que voltar como 422 com mensagem, nunca como erro interno.
/// </summary>
public class ImportOfxFormatEndpointsTests(FinanceFlowWebApplicationFactory factory)
    : IClassFixture<FinanceFlowWebApplicationFactory>
{
    private sealed record ApiError(string? Message);

    private static async Task<HttpClient> AuthenticatedClientAsync(FinanceFlowWebApplicationFactory factory, string email)
    {
        var client = factory.CreateClient();

        await client.PostAsJsonAsync("/api/auth/register", new RegisterRequestDto(
            Name: "Formato OFX",
            Email: email,
            Password: "Teste@123",
            Cpf: TestCpfGenerator.Next(),
            Gender: "Male",
            Currency: "BRL",
            Timezone: "America/Sao_Paulo"));

        var login = await client.PostAsJsonAsync("/api/auth/login", new LoginRequestDto(email, "Teste@123"));
        login.EnsureSuccessStatusCode();

        var auth = await login.Content.ReadAsJsonAsync<AuthResponseDto>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth!.AccessToken);
        return client;
    }

    private static async Task<AccountDto> CreateAccountAsync(HttpClient client, string name)
    {
        var response = await client.PostAsJsonAsync("/api/accounts", new CreateAccountRequestDto(
            Name: name,
            Type: AccountType.Checking,
            BankName: null,
            InitialBalance: 0m,
            InitialBalanceDate: new DateTime(2020, 1, 1),
            Currency: null,
            Color: null,
            Icon: null));

        response.StatusCode.Should().Be(HttpStatusCode.Created);
        return (await response.Content.ReadAsJsonAsync<AccountDto>())!;
    }

    // Extrato no formato do PagBank: cabeçalho VERSION:100 e a instituição em <FI>
    private const string PagBankOfx = """
        OFXHEADER:100
        DATA:OFXSGML
        VERSION:100
        SECURITY:NONE
        ENCODING:USASCII
        CHARSET:1252
        COMPRESSION:NONE
        OLDFILEUID:NONE
        NEWFILEUID:NONE

        <OFX>
        <SIGNONMSGSRSV1>
        <SONRS>
        <STATUS><CODE>0</CODE><SEVERITY>INFO</SEVERITY></STATUS>
        <DTSERVER>20261209</DTSERVER>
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
        <ACCTID>445566-7</ACCTID>
        <ACCTTYPE>CHECKING</ACCTTYPE>
        </BANKACCTFROM>
        <BANKTRANLIST>
        <DTSTART>20261101</DTSTART>
        <DTEND>20261130</DTEND>
        <STMTTRN>
        <TRNTYPE>DEBIT</TRNTYPE>
        <DTPOSTED>20261105</DTPOSTED>
        <TRNAMT>-42.90</TRNAMT>
        <FITID>PB-9001</FITID>
        <MEMO>PIX ENVIADO PADARIA</MEMO>
        </STMTTRN>
        <STMTTRN>
        <TRNTYPE>CREDIT</TRNTYPE>
        <DTPOSTED>20261110</DTPOSTED>
        <TRNAMT>300.00</TRNAMT>
        <FITID>PB-9002</FITID>
        <MEMO>PIX RECEBIDO</MEMO>
        </STMTTRN>
        </BANKTRANLIST>
        </STMTRS>
        </STMTTRNRS>
        </BANKMSGSRSV1>
        </OFX>
        """;

    private static Task<HttpResponseMessage> UploadAsync(
        HttpClient client, string content, string fileName = "PagBank.ofx", Guid? accountId = null)
    {
        var form = new MultipartFormDataContent
        {
            {
                new StreamContent(new MemoryStream(Encoding.UTF8.GetBytes(content)))
                {
                    Headers = { ContentType = new MediaTypeHeaderValue("application/octet-stream") }
                },
                "file",
                fileName
            }
        };

        if (accountId is { } id) form.Add(new StringContent(id.ToString()), "accountId");

        return client.PostAsync("/api/imports/ofx", form);
    }

    [Fact]
    public async Task Upload_DeveImportarNaContaEscolhida_QuandoOCabecalhoTemVersion100()
    {
        var client = await AuthenticatedClientAsync(factory, "ofx.formato.v100@teste.com");
        var pagbank = await CreateAccountAsync(client, "PagBank");

        var response = await UploadAsync(client, PagBankOfx, accountId: pagbank.Id);

        response.StatusCode.Should().Be(HttpStatusCode.Created);
        var result = (await response.Content.ReadAsJsonAsync<BankImportDto>())!;
        result.TotalRecords.Should().Be(2);
        result.AccountId.Should().Be(pagbank.Id);
        result.AccountName.Should().Be("PagBank");
        result.BankName.Should().Be("PagBank");
    }

    [Fact]
    public async Task Upload_DeveImportarNaContaPrincipal_QuandoOCabecalhoTemVersion100ENenhumaContaEEscolhida()
    {
        var client = await AuthenticatedClientAsync(factory, "ofx.formato.v100.auto@teste.com");

        var response = await UploadAsync(client, PagBankOfx);

        response.StatusCode.Should().Be(HttpStatusCode.Created);
        var result = (await response.Content.ReadAsJsonAsync<BankImportDto>())!;
        result.TotalRecords.Should().Be(2);
    }

    [Theory]
    [InlineData("isto não é um extrato OFX")]
    [InlineData("OFXHEADER:100\nDATA:OFXSGML\nVERSION:100\n\n<OFX><BANKMSGSRSV1>")]
    [InlineData("<html><body>Página de erro do banco</body></html>")]
    public async Task Upload_DeveRetornar422ComMensagem_QuandoOArquivoNaoEUmOfxValido(string conteudo)
    {
        var client = await AuthenticatedClientAsync(factory, $"ofx.formato.invalido.{Math.Abs(conteudo.GetHashCode())}@teste.com");

        var response = await UploadAsync(client, conteudo);

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        var error = await response.Content.ReadAsJsonAsync<ApiError>();
        error!.Message.Should().StartWith("Não foi possível ler este arquivo OFX");
    }

    [Fact]
    public async Task Upload_DeveRetornar422EmPortuguesDoBrasil_QuandoOArquivoNaoTemExtensaoOfx()
    {
        var client = await AuthenticatedClientAsync(factory, "ofx.formato.extensao@teste.com");

        var response = await UploadAsync(client, PagBankOfx, fileName: "extrato.pdf");

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await response.Content.ReadAsStringAsync()).Should().Be("Apenas arquivos .ofx são suportados.");
    }

    [Fact]
    public async Task Upload_DeveRetornar422EmPortuguesDoBrasil_QuandoOArquivoEstaVazio()
    {
        var client = await AuthenticatedClientAsync(factory, "ofx.formato.vazio@teste.com");

        var response = await UploadAsync(client, string.Empty);

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await response.Content.ReadAsStringAsync()).Should().Be("Nenhum arquivo enviado.");
    }
}
