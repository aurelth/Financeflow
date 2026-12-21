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
/// Excluir uma importação concluída leva os lançamentos que ela criou junto, para que o mesmo extrato
/// possa ser importado de novo sem tudo aparecer como duplicado.
/// </summary>
public class ImportDeletionEndpointsTests(FinanceFlowWebApplicationFactory factory)
    : IClassFixture<FinanceFlowWebApplicationFactory>
{
    private readonly HttpClient _client = factory.CreateClient();
    private Guid _userId;

    private static readonly System.Text.Json.JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new System.Text.Json.Serialization.JsonStringEnumConverter() },
    };

    // ── Setup ─────────────────────────────────────────────────────────────────

    private static async Task<(Guid UserId, string Token)> RegisterAsync(HttpClient client, string email)
    {
        await client.PostAsJsonAsync("/api/auth/register", new RegisterRequestDto(
            Name: "Exclusão Teste",
            Email: email,
            Password: "Teste@123",
            Cpf: TestCpfGenerator.Next(),
            Gender: "Male",
            Currency: "BRL",
            Timezone: "America/Sao_Paulo"));

        var login = await client.PostAsJsonAsync("/api/auth/login", new LoginRequestDto(email, "Teste@123"));
        login.EnsureSuccessStatusCode();

        var auth = await login.Content.ReadAsJsonAsync<AuthResponseDto>();
        return (auth!.User.Id, auth.AccessToken);
    }

    private async Task AuthenticateAsync(string email)
    {
        var (userId, token) = await RegisterAsync(_client, email);
        _userId = userId;
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
    }

    private async Task<AccountDto> CreateAccountAsync(string name, decimal initialBalance = 0m)
    {
        var response = await _client.PostAsJsonAsync("/api/accounts", new CreateAccountRequestDto(
            Name: name,
            Type: AccountType.Checking,
            BankName: null,
            InitialBalance: initialBalance,
            InitialBalanceDate: new DateTime(2020, 1, 1),
            Currency: null,
            Color: null,
            Icon: null));

        response.StatusCode.Should().Be(HttpStatusCode.Created);
        return (await response.Content.ReadAsJsonAsync<AccountDto>())!;
    }

    private async Task<Guid> CreateCategoryAsync(string name, TransactionType type)
    {
        var response = await _client.PostAsJsonAsync("/api/categories",
            new CreateCategoryRequestDto(name, "🏷️", "#6366f1", type));

        response.StatusCode.Should().Be(HttpStatusCode.Created);
        return (await response.Content.ReadAsJsonAsync<CategoryDto>())!.Id;
    }

    private async Task<decimal> BalanceOfAsync(Guid accountId)
    {
        var accounts = await _client.GetFromJsonAsync<List<AccountDto>>("/api/accounts?includeArchived=true", JsonOptions);
        return accounts!.Single(a => a.Id == accountId).Balance;
    }

    private async Task<TransactionDto> CreateManualTransactionAsync(
        Guid accountId, decimal amount, TransactionType type, DateTime date, string description, Guid categoryId)
    {
        var form = new MultipartFormDataContent
        {
            { new StringContent(amount.ToString("F2", CultureInfo.InvariantCulture)), "amount" },
            { new StringContent(((int)type).ToString()), "type" },
            { new StringContent(date.ToString("o")), "date" },
            { new StringContent(description), "description" },
            { new StringContent(((int)TransactionStatus.Paid).ToString()), "status" },
            { new StringContent("false"), "isRecurring" },
            { new StringContent(((int)RecurrenceType.None).ToString()), "recurrenceType" },
            { new StringContent(categoryId.ToString()), "categoryId" },
            { new StringContent(accountId.ToString()), "accountId" },
        };

        var response = await _client.PostAsync("/api/transactions", form);
        response.StatusCode.Should().Be(HttpStatusCode.Created, await response.Content.ReadAsStringAsync());
        return (await response.Content.ReadAsJsonAsync<TransactionDto>())!;
    }

    private async Task<List<TransactionDto>> ListTransactionsAsync()
    {
        var response = await _client.GetAsync("/api/transactions?pageSize=100");
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var page = await response.Content.ReadAsJsonAsync<PagedResultDto<TransactionDto>>();
        return page!.Items.ToList();
    }

    private async Task<HttpStatusCode> GetTransactionStatusAsync(Guid id) =>
        (await _client.GetAsync($"/api/transactions/{id}")).StatusCode;

    // ── OFX / importação ──────────────────────────────────────────────────────

    private record OfxRow(DateTime Date, decimal Amount, string FitId, string Memo);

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

    /// <summary>Envia o OFX para a conta e roda o processamento que, em produção, é feito pelo Worker.</summary>
    private async Task<BankImportPreviewDto> UploadAndProcessAsync(Guid accountId, string ofx)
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

        var upload = await _client.PostAsync("/api/imports/ofx", content);
        upload.StatusCode.Should().Be(HttpStatusCode.Created, await upload.Content.ReadAsStringAsync());
        var import = (await upload.Content.ReadAsJsonAsync<BankImportDto>())!;

        var process = await _client.PostAsJsonAsync(
            $"/api/imports/{import.Id}/process", new ProcessImportRequestDto(_userId));
        process.StatusCode.Should().Be(HttpStatusCode.NoContent);

        return await GetPreviewAsync(import.Id);
    }

    private async Task<BankImportPreviewDto> GetPreviewAsync(Guid importId)
    {
        var response = await _client.GetAsync($"/api/imports/{importId}/preview");
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        return (await response.Content.ReadAsJsonAsync<BankImportPreviewDto>())!;
    }

    private async Task ConfirmAsync(Guid importId, params ConfirmImportItemDto[] items)
    {
        var response = await _client.PostAsJsonAsync(
            $"/api/imports/{importId}/confirm", new ConfirmImportRequestDto(items));

        response.StatusCode.Should().Be(HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
    }

    private static BankImportTransactionDto Row(BankImportPreviewDto preview, string memoPart) =>
        preview.Transactions.Single(t => t.Description.Contains(memoPart, StringComparison.OrdinalIgnoreCase));

    private async Task<List<BankImportDto>> ListImportsAsync()
    {
        var response = await _client.GetAsync("/api/imports");
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        return (await response.Content.ReadAsJsonAsync<List<BankImportDto>>())!;
    }

    private static string StatementFor(string acctId) =>
        BuildOfx(acctId,
            new OfxRow(new DateTime(2026, 2, 10), 5000m, "A1", "SALARIO EMPRESA XYZ"),
            new OfxRow(new DateTime(2026, 2, 12), -300m, "A2", "SUPERMERCADO BOM"),
            new OfxRow(new DateTime(2026, 2, 13), -50m, "A3", "FARMACIA SAO JOAO"));

    private async Task<BankImportPreviewDto> ImportAndConfirmStatementAsync(Guid accountId, string acctId)
    {
        var income = await CreateCategoryAsync($"Receita {Guid.NewGuid():N}", TransactionType.Income);
        var expense = await CreateCategoryAsync($"Despesa {Guid.NewGuid():N}", TransactionType.Expense);

        var preview = await UploadAndProcessAsync(accountId, StatementFor(acctId));

        await ConfirmAsync(preview.ImportId,
            new ConfirmImportItemDto(Row(preview, "SALARIO").Id, true, income, "Income"),
            new ConfirmImportItemDto(Row(preview, "SUPERMERCADO").Id, true, expense, "Expense"),
            new ConfirmImportItemDto(Row(preview, "FARMACIA").Id, true, expense, "Expense"));

        return preview;
    }

    // ── DELETE /api/imports/{id} ──────────────────────────────────────────────

    [Fact]
    public async Task Delete_ImportacaoConcluida_DeveExcluirOsLancamentosCriados_EVoltarOSaldo()
    {
        await AuthenticateAsync("import.delete.confirmed@teste.com");
        var account = await CreateAccountAsync("Conta A", 1000m);

        var preview = await ImportAndConfirmStatementAsync(account.Id, "11111");

        (await ListTransactionsAsync()).Should().HaveCount(3);
        (await BalanceOfAsync(account.Id)).Should().Be(1000m + 5000m - 300m - 50m);

        var response = await _client.DeleteAsync($"/api/imports/{preview.ImportId}");

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await ListTransactionsAsync()).Should().BeEmpty();
        (await BalanceOfAsync(account.Id)).Should().Be(1000m);
        (await ListImportsAsync()).Should().NotContain(i => i.Id == preview.ImportId);
        (await _client.GetAsync($"/api/imports/{preview.ImportId}/preview")).StatusCode
            .Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Delete_ImportacaoConcluida_DevePermitirImportarOMesmoExtratoDeNovo_SemDuplicatas()
    {
        await AuthenticateAsync("import.delete.reimport@teste.com");
        var account = await CreateAccountAsync("Conta A", 0m);

        var first = await ImportAndConfirmStatementAsync(account.Id, "11111");

        // Antes de excluir, o mesmo arquivo é reconhecido como já importado
        var whileImported = await UploadAndProcessAsync(account.Id, StatementFor("11111"));
        whileImported.Transactions.Should().OnlyContain(t => t.IsDuplicate);

        // Exclui as duas importações (a original e essa tentativa) e envia de novo
        (await _client.DeleteAsync($"/api/imports/{whileImported.ImportId}")).StatusCode
            .Should().Be(HttpStatusCode.NoContent);
        (await _client.DeleteAsync($"/api/imports/{first.ImportId}")).StatusCode
            .Should().Be(HttpStatusCode.NoContent);

        var again = await UploadAndProcessAsync(account.Id, StatementFor("11111"));

        again.Transactions.Should().HaveCount(3);
        again.Transactions.Should().OnlyContain(t => !t.IsDuplicate);
        again.Duplicates.Should().Be(0);
    }

    [Fact]
    public async Task Delete_ImportacaoNaoConfirmada_NaoDeveTocarNosLancamentosExistentes()
    {
        await AuthenticateAsync("import.delete.pending@teste.com");
        var account = await CreateAccountAsync("Conta A", 100m);
        var category = await CreateCategoryAsync("Mercado do teste", TransactionType.Expense);

        var manual = await CreateManualTransactionAsync(
            account.Id, 40m, TransactionType.Expense, new DateTime(2026, 2, 5), "COMPRA MANUAL", category);

        var preview = await UploadAndProcessAsync(account.Id, StatementFor("11111"));

        var response = await _client.DeleteAsync($"/api/imports/{preview.ImportId}");

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await GetTransactionStatusAsync(manual.Id)).Should().Be(HttpStatusCode.OK);
        (await ListTransactionsAsync()).Should().ContainSingle(t => t.Id == manual.Id);
        (await BalanceOfAsync(account.Id)).Should().Be(100m - 40m);
    }

    [Fact]
    public async Task Delete_ImportacaoConcluida_NaoDeveExcluirLancamentosDeOutrasOrigens()
    {
        await AuthenticateAsync("import.delete.others@teste.com");
        var account = await CreateAccountAsync("Conta A", 0m);
        var category = await CreateCategoryAsync("Mercado do teste", TransactionType.Expense);

        var manual = await CreateManualTransactionAsync(
            account.Id, 40m, TransactionType.Expense, new DateTime(2026, 2, 5), "COMPRA MANUAL", category);

        var preview = await ImportAndConfirmStatementAsync(account.Id, "11111");

        (await ListTransactionsAsync()).Should().HaveCount(4);

        (await _client.DeleteAsync($"/api/imports/{preview.ImportId}")).StatusCode
            .Should().Be(HttpStatusCode.NoContent);

        // Só o que a importação criou saiu; o lançamento manual continua
        (await ListTransactionsAsync()).Should().ContainSingle(t => t.Id == manual.Id);
    }

    [Fact]
    public async Task Delete_ImportacaoConcluida_DeveSerIdempotente_QuandoUmLancamentoJaFoiExcluidoAMao()
    {
        await AuthenticateAsync("import.delete.manual@teste.com");
        var account = await CreateAccountAsync("Conta A", 0m);

        var preview = await ImportAndConfirmStatementAsync(account.Id, "11111");

        var created = await ListTransactionsAsync();
        (await _client.DeleteAsync($"/api/transactions/{created[0].Id}")).StatusCode
            .Should().Be(HttpStatusCode.NoContent);

        var response = await _client.DeleteAsync($"/api/imports/{preview.ImportId}");

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await ListTransactionsAsync()).Should().BeEmpty();
    }

    [Fact]
    public async Task Delete_ImportacaoComTransferenciaPareada_DeveDesfazerOVinculo_EDeixarAOutraPontaPendente()
    {
        await AuthenticateAsync("import.delete.transfer@teste.com");
        var a = await CreateAccountAsync("Conta A", 1000m);
        var b = await CreateAccountAsync("Conta B", 0m);
        var incomeCategory = await CreateCategoryAsync("Depósito do teste", TransactionType.Income);

        // 1) Conta B recebe o Pix como receita comum
        var previewB = await UploadAndProcessAsync(b.Id, BuildOfx("22222",
            new OfxRow(new DateTime(2026, 2, 12), 1000m, "B1", "PIX RECEBIDO CONTA A")));
        await ConfirmAsync(previewB.ImportId,
            new ConfirmImportItemDto(Row(previewB, "PIX").Id, true, incomeCategory, "Income"));

        // 2) Conta A importa o Pix enviado: pareia com a receita de B (que vira transferência)
        var previewA = await UploadAndProcessAsync(a.Id, BuildOfx("11111",
            new OfxRow(new DateTime(2026, 2, 12), -1000m, "A2", "PIX ENVIADO CONTA B")));
        var pixOut = Row(previewA, "PIX");
        pixOut.TransferMatch.Should().NotBeNull();
        await ConfirmAsync(previewA.ImportId,
            new ConfirmImportItemDto(pixOut.Id, true, Guid.Empty, "Transfer", TransferAction: "Link"));

        var linked = (await ListTransactionsAsync()).Single(t => t.AccountId == b.Id);
        linked.TransferLinkId.Should().NotBeNull();

        // 3) Excluir a importação da conta A desfaz o vínculo
        (await _client.DeleteAsync($"/api/imports/{previewA.ImportId}")).StatusCode
            .Should().Be(HttpStatusCode.NoContent);

        var remaining = (await ListTransactionsAsync()).Should().ContainSingle().Subject;
        remaining.Id.Should().Be(linked.Id);
        remaining.AccountId.Should().Be(b.Id);
        remaining.TransferLinkId.Should().BeNull();
        remaining.CounterpartTransactionId.Should().BeNull();
        remaining.Type.Should().Be(TransactionType.Transfer);
        remaining.TransferDirection.Should().Be(TransferDirection.In);

        (await BalanceOfAsync(a.Id)).Should().Be(1000m);

        var pending = (await _client.GetFromJsonAsync<List<PendingTransferDto>>("/api/transfers/pending", JsonOptions))!;
        pending.Should().ContainSingle(p => p.Transaction.TransactionId == linked.Id);

        // 4) Importar o extrato da conta A de novo pareia outra vez com a ponta que ficou pendente
        var again = await UploadAndProcessAsync(a.Id, BuildOfx("11111",
            new OfxRow(new DateTime(2026, 2, 12), -1000m, "A2", "PIX ENVIADO CONTA B")));

        var pixAgain = Row(again, "PIX");
        pixAgain.IsDuplicate.Should().BeFalse();
        pixAgain.TransferMatch.Should().NotBeNull();
        pixAgain.TransferMatch!.TransactionId.Should().Be(linked.Id);
    }

    [Fact]
    public async Task Delete_ImportacaoDeOutroUsuario_DeveRetornar404_ENaoExcluirNada()
    {
        await AuthenticateAsync("import.delete.owner@teste.com");
        var account = await CreateAccountAsync("Conta A", 0m);
        var preview = await ImportAndConfirmStatementAsync(account.Id, "11111");

        // Outro usuário tenta excluir a importação do primeiro
        var intruder = factory.CreateClient();
        var (_, token) = await RegisterAsync(intruder, "import.delete.intruder@teste.com");
        intruder.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var response = await intruder.DeleteAsync($"/api/imports/{preview.ImportId}");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await ListTransactionsAsync()).Should().HaveCount(3);
        (await ListImportsAsync()).Should().Contain(i => i.Id == preview.ImportId);
    }

    // ── GET /api/imports/{id}/preview ─────────────────────────────────────────

    [Fact]
    public async Task Preview_DeveInformarQuantosLancamentosAImportacaoCriou_SoDepoisDeConfirmada()
    {
        await AuthenticateAsync("import.preview.imported@teste.com");
        var account = await CreateAccountAsync("Conta A", 0m);

        var preview = await ImportAndConfirmStatementAsync(account.Id, "11111");

        // Antes de confirmar (o preview do upload) a importação ainda não criou nada
        preview.Imported.Should().Be(0);

        // Depois de confirmada, reabrir a revisão informa os 3 lançamentos criados
        var reopened = await _client.GetAsync($"/api/imports/{preview.ImportId}/preview");
        reopened.StatusCode.Should().Be(HttpStatusCode.OK);
        (await reopened.Content.ReadAsJsonAsync<BankImportPreviewDto>())!.Imported.Should().Be(3);
    }

    [Fact]
    public async Task Preview_DeveExporAChaveDoEstabelecimento_EOParCompraEstorno()
    {
        await AuthenticateAsync("import.preview.reversal@teste.com");
        var account = await CreateAccountAsync("Conta A", 0m);

        var preview = await UploadAndProcessAsync(account.Id, BuildOfx("11111",
            new OfxRow(new DateTime(2026, 2, 1), -80.89m, "R1", "COMPRA DEBITO - IFD*DVINO EMPORIO"),
            new OfxRow(new DateTime(2026, 2, 3), 80.89m, "R2", "ESTORNO DE COMPRA DEBITO - IFD DVINO"),
            new OfxRow(new DateTime(2026, 2, 5), -100m, "R3", "PIX ENVIADO - PRIME AXIS"),
            new OfxRow(new DateTime(2026, 2, 9), -250m, "R4", "PIX ENVIADO - PRIME AXIS")));

        var purchase = Row(preview, "IFD*DVINO");
        var refund = Row(preview, "ESTORNO");

        purchase.Reversal.Should().NotBeNull();
        purchase.Reversal!.Role.Should().Be("Original");
        purchase.Reversal.OtherId.Should().Be(refund.Id);
        refund.Reversal.Should().NotBeNull();
        refund.Reversal!.Role.Should().Be("Reversal");
        refund.Reversal.OtherId.Should().Be(purchase.Id);

        var pix = preview.Transactions.Where(t => t.Description.Contains("PRIME AXIS")).ToList();
        pix.Should().HaveCount(2);
        pix.Select(t => t.MerchantKey).Should().OnlyContain(k => k == "prime axis");
        pix.Should().OnlyContain(t => t.Reversal == null);
    }
}
