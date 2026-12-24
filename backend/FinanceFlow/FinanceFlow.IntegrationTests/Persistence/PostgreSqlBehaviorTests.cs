using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FinanceFlow.Application.DTOs;
using FinanceFlow.Application.DTOs.Accounts;
using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Enums;
using FinanceFlow.Domain.Interfaces;
using FinanceFlow.Infrastructure.Persistence.Context;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace FinanceFlow.IntegrationTests.Persistence;

/// <summary>
/// Comportamentos que o SQL Server dava de graça e que no PostgreSQL dependem da configuração do contexto:
/// texto sem diferenciar maiúsculas de minúsculas e datas sem fuso, devolvidas exatamente como foram gravadas.
/// </summary>
public class PostgreSqlBehaviorTests(FinanceFlowWebApplicationFactory factory)
    : IClassFixture<FinanceFlowWebApplicationFactory>
{
    private async Task<HttpClient> CreateClientAsync(string email)
    {
        var client = factory.CreateClient();

        await client.PostAsJsonAsync("/api/auth/register", new RegisterRequestDto(
            Name: "Aurel Postgres",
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

    private static Task<HttpResponseMessage> PostCategoryAsync(HttpClient client, string name) =>
        client.PostAsJsonAsync("/api/categories", new CreateCategoryRequestDto(
            Name: name, Icon: "tag", Color: "#6366f1", Type: TransactionType.Expense));

    private static async Task<Guid> CreateCategoryAsync(HttpClient client, string name)
    {
        var response = await PostCategoryAsync(client, name);
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadAsJsonAsync<CategoryDto>())!.Id;
    }

    private static async Task CreateTransactionAsync(
        HttpClient client, Guid categoryId, string description, string date, int status = 1)
    {
        var form = new MultipartFormDataContent
        {
            { new StringContent("25.90"),               "amount"         },
            { new StringContent("2"),                   "type"           },
            { new StringContent(date),                  "date"           },
            { new StringContent(description),           "description"    },
            { new StringContent(status.ToString(CultureInfo.InvariantCulture)), "status" },
            { new StringContent("false"),               "isRecurring"    },
            { new StringContent("0"),                   "recurrenceType" },
            { new StringContent(categoryId.ToString()), "categoryId"     },
        };

        (await client.PostAsync("/api/transactions", form)).EnsureSuccessStatusCode();
    }

    private static async Task<List<JsonElement>> SearchAsync(HttpClient client, string query)
    {
        using var json = JsonDocument.Parse(await client.GetStringAsync($"/api/transactions?{query}"));
        return json.RootElement.GetProperty("items").EnumerateArray().Select(e => e.Clone()).ToList();
    }

    // Texto

    [Theory]
    [InlineData("uber", 2)]
    [InlineData("UBER", 2)]
    [InlineData("Uber", 2)]
    [InlineData("trip", 1)]
    [InlineData("PÃO", 1)]
    [InlineData("pão", 1)]
    [InlineData("100%", 1)]
    [InlineData("a_b", 1)]
    [InlineData("nada disso", 0)]
    public async Task Busca_DeveIgnorarMaiusculas_NaDescricao(string search, int expected)
    {
        var client = await CreateClientAsync($"busca.{Guid.NewGuid():N}@teste.com");
        var categoryId = await CreateCategoryAsync(client, "Busca");

        await CreateTransactionAsync(client, categoryId, "Uber *Trip", "2026-11-10");
        await CreateTransactionAsync(client, categoryId, "Compra UBER Eats", "2026-11-11");
        await CreateTransactionAsync(client, categoryId, "Pão de queijo", "2026-11-12");
        // "%" e "_" são curingas do LIKE: a busca precisa tratá-los como texto comum
        await CreateTransactionAsync(client, categoryId, "Suco 100% uva", "2026-11-13");
        await CreateTransactionAsync(client, categoryId, "Código a_b", "2026-11-14");
        await CreateTransactionAsync(client, categoryId, "Mercado 1000 axb", "2026-11-15");

        var items = await SearchAsync(client, $"search={Uri.EscapeDataString(search)}");

        items.Should().HaveCount(expected);
    }

    [Fact]
    public async Task Categoria_DeveRecusarMesmoNome_ComOutraCaixa()
    {
        var client = await CreateClientAsync("categoria.caixa@teste.com");
        await CreateCategoryAsync(client, "Farmácia");

        (await PostCategoryAsync(client, "FARMÁCIA")).IsSuccessStatusCode.Should().BeFalse();
        // Acento continua diferenciando, como no SQL Server
        (await PostCategoryAsync(client, "Farmacia")).IsSuccessStatusCode.Should().BeTrue();
    }

    [Fact]
    public async Task Conta_DeveRecusarMesmoNome_ComOutraCaixa()
    {
        var client = await CreateClientAsync("conta.caixa@teste.com");

        Task<HttpResponseMessage> Create(string name) => client.PostAsJsonAsync("/api/accounts",
            new CreateAccountRequestDto(name, AccountType.Checking, null, 0, null, "BRL", "#10B981", "landmark"));

        (await Create("Itaú")).IsSuccessStatusCode.Should().BeTrue();
        (await Create("ITAÚ")).IsSuccessStatusCode.Should().BeFalse();
    }

    [Fact]
    public async Task Ordenacao_DeveIgnorarMaiusculasEManterAcentosNoLugar()
    {
        var client = await CreateClientAsync("ordem@teste.com");
        foreach (var name in new[] { "zebra", "Água", "abacaxi", "Banana", "ÉPOCA", "dado" })
            await CreateCategoryAsync(client, name);

        using var json = JsonDocument.Parse(await client.GetStringAsync("/api/categories"));
        var names = json.RootElement.EnumerateArray()
            .Where(c => !c.GetProperty("isDefault").GetBoolean())
            .Select(c => c.GetProperty("name").GetString());

        names.Should().Equal("abacaxi", "Água", "Banana", "dado", "ÉPOCA", "zebra");
    }

    [Fact]
    public async Task Email_DeveSerUnico_IndependenteDaCaixa()
    {
        await CreateClientAsync("caixa.unica@teste.com");

        using var scope = factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<FinanceFlowDbContext>();

        var user = await context.Users.AsNoTracking().SingleAsync(u => u.Email == "CAIXA.Unica@teste.com");
        user.Id = Guid.NewGuid();
        user.Email = "CAIXA.UNICA@TESTE.COM";
        user.Cpf = TestCpfGenerator.Next();
        context.Users.Add(user);

        await context.Invoking(c => c.SaveChangesAsync()).Should().ThrowAsync<DbUpdateException>();
    }

    // Datas

    [Fact]
    public async Task Data_DeveVoltarSemFuso_NoMesmoDiaEHora()
    {
        var client = await CreateClientAsync("data.fuso@teste.com");
        var categoryId = await CreateCategoryAsync(client, "Datas");
        await CreateTransactionAsync(client, categoryId, "Meia-noite", "2026-11-30");

        var item = (await SearchAsync(client, "dateFrom=2026-11-30&dateTo=2026-11-30T23:59:59")).Should().ContainSingle().Subject;

        // Com "Z" no fim, o navegador (UTC-3) mostraria o lançamento no dia 29
        item.GetProperty("date").GetString().Should().Be("2026-11-30T00:00:00");
        item.GetProperty("createdAt").GetString().Should().NotEndWith("Z").And.NotContain("+");
    }

    [Theory]
    [InlineData(DateTimeKind.Utc)]
    [InlineData(DateTimeKind.Local)]
    [InlineData(DateTimeKind.Unspecified)]
    public async Task Data_DeveGravarQualquerKind_SemMexerNoHorario(DateTimeKind kind)
    {
        var client = await CreateClientAsync($"kind.{kind}@teste.com".ToLowerInvariant());
        var categoryId = await CreateCategoryAsync(client, "Kind");
        await CreateTransactionAsync(client, categoryId, "Kind", "2026-11-15");

        var date = DateTime.SpecifyKind(new DateTime(2026, 11, 30, 23, 59, 59, 123), kind);
        Guid id;

        using (var scope = factory.Services.CreateScope())
        {
            var context = scope.ServiceProvider.GetRequiredService<FinanceFlowDbContext>();
            var transaction = await context.Transactions.SingleAsync(t => t.CategoryId == categoryId);
            transaction.Date = date;
            await context.SaveChangesAsync();
            id = transaction.Id;
        }

        using (var scope = factory.Services.CreateScope())
        {
            var context = scope.ServiceProvider.GetRequiredService<FinanceFlowDbContext>();
            // A data também entra como parâmetro da consulta, com o Kind que vier
            var saved = await context.Transactions.SingleAsync(t => t.Id == id && t.Date == date);

            saved.Date.Ticks.Should().Be(date.Ticks);
            saved.Date.Kind.Should().Be(DateTimeKind.Unspecified);
        }
    }

    [Fact]
    public async Task LancamentosDoDia_DevemConsiderarSoADataSemAHora()
    {
        var client = await CreateClientAsync("vencimento.dia@teste.com");
        var categoryId = await CreateCategoryAsync(client, "Vencimento");
        await CreateTransactionAsync(client, categoryId, "Vence cedo", "2027-03-10T00:00:00", status: 3);
        await CreateTransactionAsync(client, categoryId, "Vence tarde", "2027-03-10T23:30:00", status: 3);
        await CreateTransactionAsync(client, categoryId, "Vence depois", "2027-03-11T00:00:00", status: 3);

        using var scope = factory.Services.CreateScope();
        var repository = scope.ServiceProvider.GetRequiredService<ITransactionRepository>();

        var due = await repository.GetDueTransactionsAsync(
            DateTime.SpecifyKind(new DateTime(2027, 3, 10, 15, 0, 0), DateTimeKind.Utc));

        due.Where(t => t.CategoryId == categoryId).Select(t => t.Description)
            .Should().BeEquivalentTo("Vence cedo", "Vence tarde");
    }

    // Paginação

    [Fact]
    public async Task Paginacao_NaoDeveRepetirNemPularLinhas_ComDataECriacaoIguais()
    {
        var client = await CreateClientAsync("paginacao@teste.com");
        var categoryId = await CreateCategoryAsync(client, "Paginação");
        await CreateTransactionAsync(client, categoryId, "Modelo", "2026-11-20");

        using (var scope = factory.Services.CreateScope())
        {
            var context = scope.ServiceProvider.GetRequiredService<FinanceFlowDbContext>();
            var model = await context.Transactions.AsNoTracking().SingleAsync(t => t.CategoryId == categoryId);

            for (var i = 0; i < 59; i++)
            {
                context.Transactions.Add(new Transaction
                {
                    UserId = model.UserId,
                    AccountId = model.AccountId,
                    CategoryId = categoryId,
                    Amount = 1,
                    Type = TransactionType.Expense,
                    Status = TransactionStatus.Paid,
                    Description = $"Linha {i}",
                    Date = model.Date,
                    CreatedAt = model.CreatedAt,
                });
            }

            await context.SaveChangesAsync();
        }

        var ids = new List<string?>();
        for (var page = 1; page <= 6; page++)
            ids.AddRange((await SearchAsync(client, $"page={page}&pageSize=10")).Select(i => i.GetProperty("id").GetString()));

        ids.Should().HaveCount(60).And.OnlyHaveUniqueItems();
    }

    // Saúde

    [Fact]
    public async Task Health_DeveResponder200_ComOPostgreSqlNoAr()
    {
        var response = await factory.CreateClient().GetAsync("/health");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Modelo_NaoDeveTerMudancasForaDasMigrations()
    {
        using var scope = factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<FinanceFlowDbContext>();

        context.Database.HasPendingModelChanges().Should().BeFalse();
        (await context.Database.GetPendingMigrationsAsync()).Should().BeEmpty();
    }
}
