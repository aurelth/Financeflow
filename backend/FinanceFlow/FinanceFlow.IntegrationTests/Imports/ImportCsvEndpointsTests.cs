using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using FinanceFlow.Application.DTOs;
using FinanceFlow.Application.DTOs.Accounts;
using FinanceFlow.Application.DTOs.Imports;
using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Enums;
using FluentAssertions;

namespace FinanceFlow.IntegrationTests.Imports;

/// <summary>Importação de extrato em CSV: análise das colunas, envio com a conta escolhida e as recusas.</summary>
public class ImportCsvEndpointsTests(FinanceFlowWebApplicationFactory factory)
    : IClassFixture<FinanceFlowWebApplicationFactory>
{
    private sealed record ApiError(string? Message);

    private const string Csv =
        "Data;Descrição;Valor\n" +
        "01/10/2026;IFOOD RESTAURANTE;-150,00\n" +
        "05/10/2026;SALARIO;5.000,00\n";

    private static readonly CsvMappingDto Mapping = new(
        Delimiter: ";",
        HasHeader: true,
        DateColumn: 0,
        DescriptionColumn: 1,
        AmountColumn: 2,
        DebitColumn: null,
        CreditColumn: null,
        DateFormat: CsvDateFormats.DayMonthYear,
        DecimalSeparator: ",");

    private static async Task<HttpClient> AuthenticatedClientAsync(FinanceFlowWebApplicationFactory factory, string email)
    {
        var client = factory.CreateClient();

        await client.PostAsJsonAsync("/api/auth/register", new RegisterRequestDto(
            Name: "Importação CSV",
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

    private static MultipartFormDataContent Form(
        byte[] bytes, string fileName, string? mapping = null, Guid? accountId = null)
    {
        var form = new MultipartFormDataContent
        {
            {
                new StreamContent(new MemoryStream(bytes))
                {
                    Headers = { ContentType = new MediaTypeHeaderValue("text/csv") }
                },
                "file",
                fileName
            }
        };

        if (mapping is not null) form.Add(new StringContent(mapping), "mapping");
        if (accountId is { } id) form.Add(new StringContent(id.ToString()), "accountId");
        return form;
    }

    private static string MappingJson(CsvMappingDto? mapping = null) =>
        JsonSerializer.Serialize(mapping ?? Mapping, JsonSerializerOptions.Web);

    private static Task<HttpResponseMessage> AnalyzeAsync(
        HttpClient client, string csv = Csv, string fileName = "extrato.csv", string? mapping = null) =>
        client.PostAsync("/api/imports/csv/analyze", Form(Encoding.UTF8.GetBytes(csv), fileName, mapping));

    private static Task<HttpResponseMessage> UploadAsync(
        HttpClient client, string csv = Csv, string fileName = "extrato.csv", string? mapping = "",
        Guid? accountId = null) =>
        client.PostAsync("/api/imports/csv", Form(
            Encoding.UTF8.GetBytes(csv), fileName, mapping == string.Empty ? MappingJson() : mapping, accountId));

    // Análise

    [Fact]
    public async Task Analyze_DeveSugerirOMapeamentoEMostrarAsLinhas()
    {
        var client = await AuthenticatedClientAsync(factory, "csv.analisa@teste.com");

        var response = await AnalyzeAsync(client);

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var analysis = (await response.Content.ReadAsJsonAsync<CsvAnalysisDto>())!;
        analysis.Encoding.Should().Be("UTF-8");
        analysis.Columns.Should().Be(3);
        analysis.Headers.Should().Equal("Data", "Descrição", "Valor");
        analysis.Mapping.Should().BeEquivalentTo(Mapping);
        analysis.TotalRows.Should().Be(2);
        analysis.ValidRows.Should().Be(2);
        analysis.InvalidRows.Should().Be(0);
        analysis.Preview.Select(p => p.Amount).Should().Equal(-150.00m, 5000.00m);
        analysis.Preview.Select(p => p.Type).Should().Equal(TransactionType.Expense, TransactionType.Income);
    }

    [Fact]
    public async Task Analyze_DeveLerArquivoEmWindows1252()
    {
        var client = await AuthenticatedClientAsync(factory, "csv.analisa.latin1@teste.com");

        var response = await client.PostAsync("/api/imports/csv/analyze",
            Form(Encoding.Latin1.GetBytes(Csv.Replace("IFOOD", "AÇAÍ")), "extrato.csv"));

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var analysis = (await response.Content.ReadAsJsonAsync<CsvAnalysisDto>())!;
        analysis.Encoding.Should().Be("ISO-8859-1");
        analysis.Preview[0].Description.Should().Be("AÇAÍ RESTAURANTE");
    }

    [Fact]
    public async Task Analyze_DeveRefazerASugestao_QuandoOMapeamentoEnviadoNaoServeParaOArquivo()
    {
        var client = await AuthenticatedClientAsync(factory, "csv.analisa.refaz@teste.com");

        var response = await AnalyzeAsync(client, mapping: MappingJson(Mapping with { AmountColumn = 9 }));

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var analysis = (await response.Content.ReadAsJsonAsync<CsvAnalysisDto>())!;
        analysis.Mapping.AmountColumn.Should().Be(2);
        analysis.ValidRows.Should().Be(2);
    }

    [Fact]
    public async Task Analyze_DeveApontarAsLinhasInvalidas()
    {
        var client = await AuthenticatedClientAsync(factory, "csv.analisa.invalidas@teste.com");
        var csv = Csv + "99/99/2026;DATA RUIM;-10,00\n" + "06/10/2026;VALOR RUIM;abc\n";

        var response = await AnalyzeAsync(client, csv);

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var analysis = (await response.Content.ReadAsJsonAsync<CsvAnalysisDto>())!;
        analysis.ValidRows.Should().Be(2);
        analysis.InvalidRows.Should().Be(2);
        analysis.Errors.Select(e => e.Code).Should().Equal(CsvRowErrors.InvalidDate, CsvRowErrors.InvalidAmount);
    }

    [Fact]
    public async Task Analyze_DeveRetornar422EmPortuguesDoBrasil_QuandoNaoEUmCsv()
    {
        var client = await AuthenticatedClientAsync(factory, "csv.analisa.extensao@teste.com");

        var response = await AnalyzeAsync(client, fileName: "extrato.pdf");

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await response.Content.ReadAsStringAsync()).Should().Be("Apenas arquivos .csv ou .txt são suportados.");
    }

    [Fact]
    public async Task Analyze_DeveRetornar422EmPortuguesDoBrasil_QuandoOArquivoEstaVazio()
    {
        var client = await AuthenticatedClientAsync(factory, "csv.analisa.vazio@teste.com");

        var response = await AnalyzeAsync(client, csv: string.Empty);

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await response.Content.ReadAsStringAsync()).Should().Be("Nenhum arquivo enviado.");
    }

    [Fact]
    public async Task Analyze_DeveRetornar422ComMensagem_QuandoOArquivoNaoTemColunas()
    {
        var client = await AuthenticatedClientAsync(factory, "csv.analisa.semcolunas@teste.com");

        var response = await AnalyzeAsync(client, csv: "texto solto\nsem separador\n");

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        var error = await response.Content.ReadAsJsonAsync<ApiError>();
        error!.Message.Should().StartWith("Não foi possível identificar as colunas");
    }

    // Envio

    [Fact]
    public async Task Upload_DeveImportarNaContaPrincipal_QuandoNenhumaContaEEscolhida()
    {
        var client = await AuthenticatedClientAsync(factory, "csv.envia.padrao@teste.com");

        var response = await UploadAsync(client);

        response.StatusCode.Should().Be(HttpStatusCode.Created);
        var result = (await response.Content.ReadAsJsonAsync<BankImportDto>())!;
        result.TotalRecords.Should().Be(2);
        result.SkippedRows.Should().Be(0);
        result.AccountResolution.Should().Be(AccountResolutions.Defaulted);
        result.FileName.Should().Be("extrato.csv");
    }

    [Fact]
    public async Task Upload_DeveImportarNaContaEscolhida_SemAprenderCodigoDeConta()
    {
        var client = await AuthenticatedClientAsync(factory, "csv.envia.escolhida@teste.com");
        var pagbank = await CreateAccountAsync(client, "PagBank");

        var response = await UploadAsync(client, accountId: pagbank.Id);

        response.StatusCode.Should().Be(HttpStatusCode.Created);
        var result = (await response.Content.ReadAsJsonAsync<BankImportDto>())!;
        result.AccountId.Should().Be(pagbank.Id);
        result.AccountName.Should().Be("PagBank");
        result.AccountResolution.Should().Be(AccountResolutions.Provided);
    }

    [Fact]
    public async Task Upload_DeveContarAsLinhasIgnoradas()
    {
        var client = await AuthenticatedClientAsync(factory, "csv.envia.ignoradas@teste.com");

        var response = await UploadAsync(client, Csv + "99/99/2026;DATA RUIM;-10,00\n");

        response.StatusCode.Should().Be(HttpStatusCode.Created);
        var result = (await response.Content.ReadAsJsonAsync<BankImportDto>())!;
        result.TotalRecords.Should().Be(2);
        result.SkippedRows.Should().Be(1);
    }

    [Fact]
    public async Task Upload_DeveGerarOPreviewComAsLinhasDoArquivo()
    {
        var client = await AuthenticatedClientAsync(factory, "csv.envia.preview@teste.com");

        var upload = await UploadAsync(client);
        var created = (await upload.Content.ReadAsJsonAsync<BankImportDto>())!;

        var preview = await client.GetAsync($"/api/imports/{created.Id}/preview");
        preview.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await preview.Content.ReadAsStringAsync();
        body.Should().Contain("IFOOD RESTAURANTE").And.Contain("SALARIO");
    }

    [Fact]
    public async Task Upload_DeveRetornar404_QuandoAContaEscolhidaEDeOutroUsuario()
    {
        var owner = await AuthenticatedClientAsync(factory, "csv.envia.dono@teste.com");
        var other = await AuthenticatedClientAsync(factory, "csv.envia.outro@teste.com");
        var ownerAccount = await CreateAccountAsync(owner, "Conta do dono");

        var response = await UploadAsync(other, accountId: ownerAccount.Id);

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Upload_DeveRetornar422ComMensagem_QuandoOMapeamentoNaoServeParaOArquivo()
    {
        var client = await AuthenticatedClientAsync(factory, "csv.envia.mapeamento@teste.com");

        var response = await UploadAsync(client, mapping: MappingJson(Mapping with { AmountColumn = 9 }));

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        var error = await response.Content.ReadAsJsonAsync<ApiError>();
        error!.Message.Should().StartWith("O mapeamento das colunas não corresponde a este arquivo");
    }

    [Fact]
    public async Task Upload_DeveRetornar422ComMensagem_QuandoNenhumaLinhaEValida()
    {
        var client = await AuthenticatedClientAsync(factory, "csv.envia.semlinhas@teste.com");
        var csv = "Data;Descrição;Valor\n99/99/2026;DATA RUIM;-10,00\n06/10/2026;VALOR RUIM;abc\n";

        var response = await UploadAsync(client, csv);

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        var error = await response.Content.ReadAsJsonAsync<ApiError>();
        error!.Message.Should().StartWith("Nenhuma linha válida foi encontrada");
    }

    [Fact]
    public async Task Upload_DeveRetornar422_QuandoOMapeamentoNaoFoiEnviado()
    {
        var client = await AuthenticatedClientAsync(factory, "csv.envia.semmapa@teste.com");

        var response = await UploadAsync(client, mapping: null);

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await response.Content.ReadAsStringAsync()).Should().Be("Informe o mapeamento das colunas.");
    }

    [Fact]
    public async Task Upload_DeveRetornar422_QuandoOMapeamentoNaoEUmJsonValido()
    {
        var client = await AuthenticatedClientAsync(factory, "csv.envia.jsonruim@teste.com");

        var response = await UploadAsync(client, mapping: "{isto nao e json");

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await response.Content.ReadAsStringAsync()).Should().Be("Mapeamento de colunas inválido.");
    }

    [Fact]
    public async Task Upload_DeveRetornar422EmPortuguesDoBrasil_QuandoNaoEUmCsv()
    {
        var client = await AuthenticatedClientAsync(factory, "csv.envia.extensao@teste.com");

        var response = await UploadAsync(client, fileName: "extrato.ofx");

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await response.Content.ReadAsStringAsync()).Should().Be("Apenas arquivos .csv ou .txt são suportados.");
    }
}
