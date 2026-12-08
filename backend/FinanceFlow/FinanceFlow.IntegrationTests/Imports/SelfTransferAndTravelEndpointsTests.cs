using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using FinanceFlow.Application.DTOs;
using FinanceFlow.Application.DTOs.Accounts;
using FinanceFlow.Application.DTOs.Imports;
using FinanceFlow.Application.DTOs.Transfers;
using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Enums;
using FluentAssertions;

namespace FinanceFlow.IntegrationTests.Imports;

/// <summary>
/// Importação de ponta a ponta: a categoria padrão "Viagem" para companhias aéreas e plataformas de hospedagem, e
/// pix/transferência com o nome do próprio usuário chegando na revisão já marcado como transferência.
/// </summary>
public class SelfTransferAndTravelEndpointsTests(FinanceFlowWebApplicationFactory factory)
    : IClassFixture<FinanceFlowWebApplicationFactory>
{
    private sealed record Session(HttpClient Client, Guid UserId);

    private sealed record OfxRow(string FitId, DateTime Date, decimal Amount, string Memo);

    private async Task<Session> AuthenticateAsync(string email, string name)
    {
        var client = factory.CreateClient();

        await client.PostAsJsonAsync("/api/auth/register", new RegisterRequestDto(
            Name: name,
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
        return new Session(client, auth.User.Id);
    }

    private static async Task<AccountDto> CreateAccountAsync(Session s, string name)
    {
        var response = await s.Client.PostAsJsonAsync("/api/accounts", new CreateAccountRequestDto(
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

    private static string BuildOfx(string acctId, params OfxRow[] rows)
    {
        var sb = new StringBuilder();
        sb.AppendLine("OFXHEADER:100");
        sb.AppendLine("DATA:OFXSGML");
        sb.AppendLine("VERSION:102");
        sb.AppendLine("SECURITY:NONE");
        sb.AppendLine("ENCODING:USASCII");
        sb.AppendLine("CHARSET:1252");
        sb.AppendLine("COMPRESSION:NONE");
        sb.AppendLine("OLDFILEUID:NONE");
        sb.AppendLine("NEWFILEUID:NONE");
        sb.AppendLine("<OFX><SIGNONMSGSRSV1><SONRS>");
        sb.AppendLine("<STATUS><CODE>0</CODE><SEVERITY>INFO</SEVERITY></STATUS>");
        sb.AppendLine("<DTSERVER>20260301</DTSERVER><LANGUAGE>POR</LANGUAGE>");
        sb.AppendLine("</SONRS></SIGNONMSGSRSV1>");
        sb.AppendLine("<BANKMSGSRSV1><STMTTRNRS><TRNUID>1</TRNUID><STMTRS><CURDEF>BRL</CURDEF>");
        sb.AppendLine($"<BANKACCTFROM><BANKID>001</BANKID><ACCTID>{acctId}</ACCTID><ACCTTYPE>CHECKING</ACCTTYPE></BANKACCTFROM>");
        sb.AppendLine("<BANKTRANLIST><DTSTART>20260201</DTSTART><DTEND>20260228</DTEND>");

        foreach (var row in rows)
        {
            sb.AppendLine("<STMTTRN>");
            sb.AppendLine($"<TRNTYPE>{(row.Amount < 0 ? "DEBIT" : "CREDIT")}</TRNTYPE>");
            sb.AppendLine($"<DTPOSTED>{row.Date:yyyyMMdd}</DTPOSTED>");
            sb.AppendLine($"<TRNAMT>{row.Amount.ToString("F2", CultureInfo.InvariantCulture)}</TRNAMT>");
            sb.AppendLine($"<FITID>{row.FitId}</FITID>");
            sb.AppendLine($"<MEMO>{row.Memo}</MEMO>");
            sb.AppendLine("</STMTTRN>");
        }

        sb.AppendLine("</BANKTRANLIST>");
        sb.AppendLine("<LEDGERBAL><BALAMT>0.00</BALAMT><DTASOF>20260228</DTASOF></LEDGERBAL>");
        sb.AppendLine("</STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>");
        return sb.ToString();
    }

    private static async Task<BankImportPreviewDto> UploadAndProcessAsync(Session s, Guid accountId, string ofx)
    {
        var content = new MultipartFormDataContent
        {
            {
                new StreamContent(new MemoryStream(Encoding.UTF8.GetBytes(ofx)))
                {
                    Headers = { ContentType = new MediaTypeHeaderValue("application/octet-stream") }
                },
                "file",
                "extrato.ofx"
            },
            { new StringContent(accountId.ToString()), "accountId" },
        };

        var upload = await s.Client.PostAsync("/api/imports/ofx", content);
        upload.StatusCode.Should().Be(HttpStatusCode.Created, await upload.Content.ReadAsStringAsync());
        var import = (await upload.Content.ReadAsJsonAsync<BankImportDto>())!;

        var process = await s.Client.PostAsJsonAsync(
            $"/api/imports/{import.Id}/process", new ProcessImportRequestDto(s.UserId));
        process.StatusCode.Should().Be(HttpStatusCode.NoContent);

        var preview = await s.Client.GetAsync($"/api/imports/{import.Id}/preview");
        preview.StatusCode.Should().Be(HttpStatusCode.OK);
        return (await preview.Content.ReadAsJsonAsync<BankImportPreviewDto>())!;
    }

    // ── Categoria padrão "Viagem" ─────────────────────────────────────────────

    [Fact]
    public async Task Categorias_DeveListarViagemComoCategoriaPadraoDeDespesa()
    {
        var s = await AuthenticateAsync("viagem.lista@teste.com", "Viajante Teste");

        var response = await s.Client.GetAsync("/api/categories");
        response.StatusCode.Should().Be(HttpStatusCode.OK);

        var categories = (await response.Content.ReadAsJsonAsync<List<CategoryDto>>())!;
        var travel = categories.Where(c => c.Name == "Viagem").Should().ContainSingle().Subject;

        travel.IsDefault.Should().BeTrue();
        travel.Type.Should().Be(TransactionType.Expense);
        travel.Icon.Should().Be("plane");
    }

    [Fact]
    public async Task Upload_DeveSugerirViagem_ParaAirbnbECompanhiaAerea()
    {
        var s = await AuthenticateAsync("viagem.sugestao@teste.com", "Viajante Sugestao");
        var account = await CreateAccountAsync(s, "Conta Viagem");

        var preview = await UploadAndProcessAsync(s, account.Id, BuildOfx("70001",
            new OfxRow("V1", new DateTime(2026, 2, 3), -850m, "AIRBNB * HMX123456"),
            new OfxRow("V2", new DateTime(2026, 2, 4), -1290.5m, "LATAM AIRLINES BRASIL"),
            new OfxRow("V3", new DateTime(2026, 2, 5), -310m, "BOOKING.COM HOTEL LISBOA"),
            new OfxRow("V4", new DateTime(2026, 2, 6), -35m, "PADARIA DO ZE")));

        preview.Transactions.Single(t => t.Description.StartsWith("AIRBNB")).SuggestedCategoryName.Should().Be("Viagem");
        preview.Transactions.Single(t => t.Description.StartsWith("LATAM")).SuggestedCategoryName.Should().Be("Viagem");
        preview.Transactions.Single(t => t.Description.StartsWith("BOOKING")).SuggestedCategoryName.Should().Be("Viagem");
        preview.Transactions.Single(t => t.Description.StartsWith("PADARIA")).SuggestedCategoryName.Should().Be("Alimentação");

        preview.Transactions
            .Where(t => t.SuggestedCategoryName == "Viagem")
            .Should().OnlyContain(t => t.SuggestionSource == CategorySuggestionSource.Keyword);
    }

    // ── Transferência com o nome do próprio usuário ───────────────────────────

    [Fact]
    public async Task Preview_DeveMarcarComoTransferencia_PixComONomeDoUsuario()
    {
        var s = await AuthenticateAsync("self.pix@teste.com", "Maria Aparecida Souza");
        var account = await CreateAccountAsync(s, "Conta Self");

        var preview = await UploadAndProcessAsync(s, account.Id, BuildOfx("70002",
            new OfxRow("S1", new DateTime(2026, 2, 3), -500m, "PIX ENVIADO MARIA SOUZA"),
            new OfxRow("S2", new DateTime(2026, 2, 4), 1200m, "PIX RECEBIDO - Maria Aparecida Souza"),
            new OfxRow("S3", new DateTime(2026, 2, 5), -90m, "PIX ENVIADO - PRIME AXIS"),
            new OfxRow("S4", new DateTime(2026, 2, 6), -45m, "COMPRA NO DEBITO MARIA SOUZA LTDA"),
            new OfxRow("S5", new DateTime(2026, 2, 7), -70m, "PIX ENVIADO JOAO SOUZA")));

        var selfFlags = preview.Transactions.ToDictionary(t => t.Description, t => t.IsSelfTransfer);

        selfFlags["PIX ENVIADO MARIA SOUZA"].Should().BeTrue();
        selfFlags["PIX RECEBIDO - Maria Aparecida Souza"].Should().BeTrue();
        selfFlags["PIX ENVIADO - PRIME AXIS"].Should().BeFalse();
        selfFlags["COMPRA NO DEBITO MARIA SOUZA LTDA"].Should().BeFalse();
        selfFlags["PIX ENVIADO JOAO SOUZA"].Should().BeFalse();
    }

    [Fact]
    public async Task Confirmar_DeveCriarTransferenciaSemPar_ParaALinhaMarcadaPeloNomeDoUsuario()
    {
        var s = await AuthenticateAsync("self.confirma@teste.com", "Carlos Eduardo Lima");
        var account = await CreateAccountAsync(s, "Conta Confirma");

        var preview = await UploadAndProcessAsync(s, account.Id, BuildOfx("70003",
            new OfxRow("C1", new DateTime(2026, 2, 3), -500m, "PIX ENVIADO CARLOS LIMA")));

        var row = preview.Transactions.Should().ContainSingle().Subject;
        row.IsSelfTransfer.Should().BeTrue();

        // A tela de revisão manda a linha marcada como transferência, sem categoria
        var confirm = await s.Client.PostAsJsonAsync(
            $"/api/imports/{preview.ImportId}/confirm",
            new ConfirmImportRequestDto([new ConfirmImportItemDto(row.Id, true, Guid.Empty, "Transfer")]));
        confirm.StatusCode.Should().Be(HttpStatusCode.OK, await confirm.Content.ReadAsStringAsync());

        // Vira a ponta de uma transferência esperando a outra metade
        var pending = await s.Client.GetAsync("/api/transfers/pending");
        pending.StatusCode.Should().Be(HttpStatusCode.OK);

        var list = (await pending.Content.ReadAsJsonAsync<List<PendingTransferDto>>())!;
        var side = list.Should().ContainSingle().Subject.Transaction;
        side.Description.Should().Be("PIX ENVIADO CARLOS LIMA");
        side.Amount.Should().Be(500m);
        side.Direction.Should().Be(TransferDirection.Out);
    }
}
