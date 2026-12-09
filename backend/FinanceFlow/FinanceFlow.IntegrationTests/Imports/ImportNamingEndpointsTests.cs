using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using FinanceFlow.Application.DTOs;
using FinanceFlow.Application.DTOs.Imports;
using FluentAssertions;

namespace FinanceFlow.IntegrationTests.Imports;

/// <summary>Banco e período lidos do OFX para montar o nome do extrato, e o nome dado pelo usuário no histórico.</summary>
public class ImportNamingEndpointsTests(FinanceFlowWebApplicationFactory factory)
    : IClassFixture<FinanceFlowWebApplicationFactory>
{
    private HttpClient CreateClient() => factory.CreateClient();

    private static async Task AuthenticateAsync(HttpClient client, string email)
    {
        await client.PostAsJsonAsync("/api/auth/register", new RegisterRequestDto(
            Name: "Nome Extrato",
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
    }

    // OFX mínimo; o bloco <FI> (ORG/FID) e o BANKID mudam por teste
    private static string Ofx(string bankId, string institution = "") => $"""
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
        {institution}
        </SONRS>
        </SIGNONMSGSRSV1>
        <BANKMSGSRSV1>
        <STMTTRNRS>
        <TRNUID>1</TRNUID>
        <STMTRS>
        <CURDEF>BRL</CURDEF>
        <BANKACCTFROM>
        <BANKID>{bankId}</BANKID>
        <ACCTID>98765</ACCTID>
        <ACCTTYPE>CHECKING</ACCTTYPE>
        </BANKACCTFROM>
        <BANKTRANLIST>
        <DTSTART>20261001</DTSTART>
        <DTEND>20261031</DTEND>
        <STMTTRN>
        <TRNTYPE>DEBIT</TRNTYPE>
        <DTPOSTED>20261015</DTPOSTED>
        <TRNAMT>-150.00</TRNAMT>
        <FITID>NOME001</FITID>
        <MEMO>IFOOD RESTAURANTE</MEMO>
        </STMTTRN>
        </BANKTRANLIST>
        <LEDGERBAL>
        <BALAMT>1000.00</BALAMT>
        <DTASOF>20261031</DTASOF>
        </LEDGERBAL>
        </STMTRS>
        </STMTTRNRS>
        </BANKMSGSRSV1>
        </OFX>
        """;

    private static async Task<BankImportDto> UploadAsync(HttpClient client, string ofx)
    {
        var content = new MultipartFormDataContent
        {
            {
                new StreamContent(new MemoryStream(Encoding.UTF8.GetBytes(ofx)))
                {
                    Headers = { ContentType = new MediaTypeHeaderValue("application/octet-stream") }
                },
                "file",
                "colado-20261209-1521.ofx"
            }
        };

        var response = await client.PostAsync("/api/imports/ofx", content);
        response.StatusCode.Should().Be(HttpStatusCode.Created);

        return (await response.Content.ReadAsJsonAsync<BankImportDto>())!;
    }

    private static Task<HttpResponseMessage> RenameAsync(HttpClient client, Guid id, string? name) =>
        client.PutAsJsonAsync($"/api/imports/{id}/name", new RenameImportRequestDto(name));

    private static async Task<BankImportDto> FindInHistoryAsync(HttpClient client, Guid id)
    {
        // O status vem como texto: ReadAsJsonAsync já usa as opções de JSON da API
        var response = await client.GetAsync("/api/imports");
        response.StatusCode.Should().Be(HttpStatusCode.OK);

        var list = await response.Content.ReadAsJsonAsync<List<BankImportDto>>();
        return list!.Single(i => i.Id == id);
    }

    // Banco e período no upload

    [Fact]
    public async Task Upload_DeveGuardarOBancoDoOrg_QuandoOCodigoNaoEConhecido()
    {
        var client = CreateClient();
        await AuthenticateAsync(client, "naming.org@teste.com");

        var result = await UploadAsync(client,
            Ofx(bankId: "9999", institution: "<FI><ORG>Banco de Teste</ORG><FID>9999</FID></FI>"));

        result.BankName.Should().Be("Banco de Teste");
        result.StatementStart.Should().Be(new DateTime(2026, 10, 1));
        result.StatementEnd.Should().Be(new DateTime(2026, 10, 31));
        result.CustomName.Should().BeNull();
        result.FileName.Should().Be("colado-20261209-1521.ofx");
    }

    [Fact]
    public async Task Upload_DeveUsarONomeConhecidoDoBanco_QuandoOCodigoEConhecido()
    {
        var client = CreateClient();
        await AuthenticateAsync(client, "naming.code@teste.com");

        var result = await UploadAsync(client,
            Ofx(bankId: "0341", institution: "<FI><ORG>ITAU UNIBANCO S.A.</ORG><FID>0341</FID></FI>"));

        result.BankName.Should().Be("Itaú");
    }

    [Fact]
    public async Task Upload_DeveLerOBancoDoFid_QuandoOBankIdNaoEConhecido()
    {
        var client = CreateClient();
        await AuthenticateAsync(client, "naming.fid@teste.com");

        var result = await UploadAsync(client,
            Ofx(bankId: "0", institution: "<FI><ORG>NU PAGAMENTOS S.A.</ORG><FID>260</FID></FI>"));

        result.BankName.Should().Be("Nubank");
    }

    [Fact]
    public async Task Upload_DeveDeixarOBancoVazio_QuandoOArquivoNaoIdentificaOBanco()
    {
        var client = CreateClient();
        await AuthenticateAsync(client, "naming.none@teste.com");

        var result = await UploadAsync(client, Ofx(bankId: "9999"));

        result.BankName.Should().BeNull();
        result.StatementStart.Should().Be(new DateTime(2026, 10, 1));
        result.StatementEnd.Should().Be(new DateTime(2026, 10, 31));
    }

    [Fact]
    public async Task GetAll_DeveDevolverBancoPeriodoENomeDoUsuarioDeCadaImportacao()
    {
        var client = CreateClient();
        await AuthenticateAsync(client, "naming.history@teste.com");

        var uploaded = await UploadAsync(client,
            Ofx(bankId: "9999", institution: "<FI><ORG>Banco de Teste</ORG></FI>"));

        var item = await FindInHistoryAsync(client, uploaded.Id);

        item.BankName.Should().Be("Banco de Teste");
        item.StatementStart.Should().Be(new DateTime(2026, 10, 1));
        item.StatementEnd.Should().Be(new DateTime(2026, 10, 31));
        item.CustomName.Should().BeNull();
    }

    // PUT /api/imports/{id}/name

    [Fact]
    public async Task Rename_DeveRetornar401_QuandoSemToken()
    {
        var client = CreateClient();

        var response = await RenameAsync(client, Guid.NewGuid(), "Qualquer");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Rename_DeveRetornar404_QuandoAImportacaoNaoExiste()
    {
        var client = CreateClient();
        await AuthenticateAsync(client, "naming.notfound@teste.com");

        var response = await RenameAsync(client, Guid.NewGuid(), "Qualquer");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Rename_DeveRetornar404_QuandoAImportacaoEDeOutroUsuario()
    {
        var owner = CreateClient();
        await AuthenticateAsync(owner, "naming.owner@teste.com");
        var import = await UploadAsync(owner, Ofx(bankId: "9999"));

        var other = CreateClient();
        await AuthenticateAsync(other, "naming.intruder@teste.com");

        var response = await RenameAsync(other, import.Id, "Invadido");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await FindInHistoryAsync(owner, import.Id)).CustomName.Should().BeNull();
    }

    [Fact]
    public async Task Rename_DeveGuardarONomeSemEspacosDasPontas_EMostrarNoHistorico()
    {
        var client = CreateClient();
        await AuthenticateAsync(client, "naming.rename@teste.com");
        var import = await UploadAsync(client, Ofx(bankId: "9999"));

        var response = await RenameAsync(client, import.Id, "  Itaú - outubro  ");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var dto = await response.Content.ReadAsJsonAsync<BankImportDto>();
        dto!.CustomName.Should().Be("Itaú - outubro");
        dto.FileName.Should().Be("colado-20261209-1521.ofx");

        (await FindInHistoryAsync(client, import.Id)).CustomName.Should().Be("Itaú - outubro");
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("    ")]
    public async Task Rename_DeveVoltarAoNomePadrao_QuandoONomeVemVazio(string? name)
    {
        var client = CreateClient();
        await AuthenticateAsync(client, $"naming.reset.{(name is null ? "null" : name.Length.ToString())}@teste.com");
        var import = await UploadAsync(client, Ofx(bankId: "9999"));
        (await RenameAsync(client, import.Id, "Meu nome")).EnsureSuccessStatusCode();

        var response = await RenameAsync(client, import.Id, name);

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        (await FindInHistoryAsync(client, import.Id)).CustomName.Should().BeNull();
    }

    [Fact]
    public async Task Rename_DeveAceitarONomeNoLimiteERecusarMaiorQueIsso()
    {
        var client = CreateClient();
        await AuthenticateAsync(client, "naming.limit@teste.com");
        var import = await UploadAsync(client, Ofx(bankId: "9999"));

        var atLimit = await RenameAsync(client, import.Id, new string('n', 120));
        var overLimit = await RenameAsync(client, import.Id, new string('n', 121));

        atLimit.StatusCode.Should().Be(HttpStatusCode.OK);
        overLimit.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await FindInHistoryAsync(client, import.Id)).CustomName.Should().Be(new string('n', 120));
    }
}
