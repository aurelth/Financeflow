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
/// Conta escolhida no envio do extrato: o arquivo do banco protege contra a conta errada, mas o texto
/// colado (muitas vezes gerado por IA, com códigos de conta inventados) nunca é reconhecido por código.
/// </summary>
public class ImportAccountChoiceEndpointsTests(FinanceFlowWebApplicationFactory factory)
    : IClassFixture<FinanceFlowWebApplicationFactory>
{
    private sealed record ApiError(string? Message);

    private static async Task<HttpClient> AuthenticatedClientAsync(FinanceFlowWebApplicationFactory factory, string email)
    {
        var client = factory.CreateClient();

        await client.PostAsJsonAsync("/api/auth/register", new RegisterRequestDto(
            Name: "Conta Escolhida",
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

    // Mesmo BANKID/ACCTID em todos os arquivos: é o que acontece quando a IA repete números inventados
    private static string Ofx(string fitId) => $"""
        OFXHEADER:100
        DATA:OFXSGML
        VERSION:102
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
        <DTSERVER>20261101</DTSERVER>
        <LANGUAGE>POR</LANGUAGE>
        </SONRS>
        </SIGNONMSGSRSV1>
        <BANKMSGSRSV1>
        <STMTTRNRS>
        <TRNUID>1</TRNUID>
        <STMTRS>
        <CURDEF>BRL</CURDEF>
        <BANKACCTFROM>
        <BANKID>0001</BANKID>
        <ACCTID>12345</ACCTID>
        <ACCTTYPE>CHECKING</ACCTTYPE>
        </BANKACCTFROM>
        <BANKTRANLIST>
        <DTSTART>20261001</DTSTART>
        <DTEND>20261031</DTEND>
        <STMTTRN>
        <TRNTYPE>DEBIT</TRNTYPE>
        <DTPOSTED>20261015</DTPOSTED>
        <TRNAMT>-150.00</TRNAMT>
        <FITID>{fitId}</FITID>
        <MEMO>IFOOD RESTAURANTE</MEMO>
        </STMTTRN>
        </BANKTRANLIST>
        </STMTRS>
        </STMTTRNRS>
        </BANKMSGSRSV1>
        </OFX>
        """;

    private static Task<HttpResponseMessage> UploadAsync(
        HttpClient client, string fitId, Guid? accountId = null, bool pasted = false)
    {
        var content = new MultipartFormDataContent
        {
            {
                new StreamContent(new MemoryStream(Encoding.UTF8.GetBytes(Ofx(fitId))))
                {
                    Headers = { ContentType = new MediaTypeHeaderValue("application/octet-stream") }
                },
                "file",
                pasted ? "colado-20261209-1720.ofx" : "extrato.ofx"
            }
        };

        if (accountId is { } id) content.Add(new StringContent(id.ToString()), "accountId");
        if (pasted) content.Add(new StringContent("true"), "pasted");

        return client.PostAsync("/api/imports/ofx", content);
    }

    private static async Task<BankImportDto> UploadOkAsync(
        HttpClient client, string fitId, Guid? accountId = null, bool pasted = false)
    {
        var response = await UploadAsync(client, fitId, accountId, pasted);
        response.StatusCode.Should().Be(HttpStatusCode.Created);
        return (await response.Content.ReadAsJsonAsync<BankImportDto>())!;
    }

    // Arquivo do banco

    [Fact]
    public async Task Upload_DeveAprenderAContaEEscolhida_NoPrimeiroEnvioDoArquivo()
    {
        var client = await AuthenticatedClientAsync(factory, "escolha.aprende@teste.com");
        var itau = await CreateAccountAsync(client, "Itaú");

        var result = await UploadOkAsync(client, "A1", itau.Id);

        result.AccountId.Should().Be(itau.Id);
        result.AccountResolution.Should().Be(AccountResolutions.Learned);
    }

    [Fact]
    public async Task Upload_DeveRecusarComAMensagemDaConta_QuandoOArquivoDoBancoPertenceAOutraConta()
    {
        var client = await AuthenticatedClientAsync(factory, "escolha.recusa@teste.com");
        var itau = await CreateAccountAsync(client, "Itaú");
        var pagbank = await CreateAccountAsync(client, "PagBank");
        await UploadOkAsync(client, "B1", itau.Id);

        var response = await UploadAsync(client, "B2", pagbank.Id);

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        var error = await response.Content.ReadAsJsonAsync<ApiError>();
        error!.Message.Should().Contain("Itaú").And.Contain("Selecione essa conta");
    }

    [Fact]
    public async Task Upload_DeveReconhecerAConta_QuandoNenhumaContaEEscolhida()
    {
        var client = await AuthenticatedClientAsync(factory, "escolha.reconhece@teste.com");
        var itau = await CreateAccountAsync(client, "Itaú");
        await UploadOkAsync(client, "C1", itau.Id);

        var result = await UploadOkAsync(client, "C2");

        result.AccountId.Should().Be(itau.Id);
        result.AccountResolution.Should().Be(AccountResolutions.Recognized);
    }

    // Texto colado

    [Fact]
    public async Task Upload_DeveImportarNaContaEscolhida_QuandoOTextoColadoTemOMesmoCodigoDeOutraConta()
    {
        var client = await AuthenticatedClientAsync(factory, "escolha.colado@teste.com");
        var itau = await CreateAccountAsync(client, "Itaú");
        var pagbank = await CreateAccountAsync(client, "PagBank");
        await UploadOkAsync(client, "D1", itau.Id);

        var result = await UploadOkAsync(client, "D2", pagbank.Id, pasted: true);

        result.AccountId.Should().Be(pagbank.Id);
        result.AccountName.Should().Be("PagBank");
        result.AccountResolution.Should().Be(AccountResolutions.Provided);
    }

    [Fact]
    public async Task Upload_NaoDeveVincularOCodigoAConta_QuandoOTextoColado()
    {
        var client = await AuthenticatedClientAsync(factory, "escolha.colado.naoaprende@teste.com");
        var pagbank = await CreateAccountAsync(client, "PagBank");

        var pasted = await UploadOkAsync(client, "E1", pagbank.Id, pasted: true);
        var later = await UploadOkAsync(client, "E2");

        pasted.AccountResolution.Should().Be(AccountResolutions.Provided);
        later.AccountResolution.Should().Be(AccountResolutions.Defaulted);
        later.AccountId.Should().NotBe(pagbank.Id);
    }

    [Fact]
    public async Task Upload_NaoDeveReconhecerAConta_QuandoOTextoColadoEANenhumaContaEEscolhida()
    {
        var client = await AuthenticatedClientAsync(factory, "escolha.colado.auto@teste.com");
        var itau = await CreateAccountAsync(client, "Itaú");
        await UploadOkAsync(client, "F1", itau.Id);

        var result = await UploadOkAsync(client, "F2", pasted: true);

        result.AccountResolution.Should().Be(AccountResolutions.Defaulted);
        result.AccountId.Should().NotBe(itau.Id);
    }
}
