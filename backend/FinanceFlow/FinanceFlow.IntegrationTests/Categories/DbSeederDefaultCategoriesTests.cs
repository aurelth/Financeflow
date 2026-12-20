using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Enums;
using FinanceFlow.Infrastructure.Persistence;
using FinanceFlow.Infrastructure.Persistence.Context;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;

namespace FinanceFlow.IntegrationTests.Categories;

/// <summary>
/// As categorias padrão "Viagem" (despesa) e "Reembolsos" (receita) foram criadas depois do lançamento: bancos que já
/// tinham categorias as recebem na inicialização, sem duplicar e sem ressuscitar o que o admin excluiu ou renomeou.
/// </summary>
public class DbSeederDefaultCategoriesTests(FinanceFlowWebApplicationFactory factory)
    : IClassFixture<FinanceFlowWebApplicationFactory>
{
    private async Task RunSeedAsync()
    {
        using var scope = factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<FinanceFlowDbContext>();
        var configuration = scope.ServiceProvider.GetRequiredService<IConfiguration>();

        await DbSeeder.SeedAsync(context, NullLogger.Instance, configuration);
    }

    private Task<List<Category>> TravelCategoriesAsync() => DefaultCategoriesAsync("Viage");

    private Task MutateTravelAsync(Action<Category> change) => MutateDefaultAsync("Viage", change);

    private Task<List<Category>> ReimbursementCategoriesAsync() => DefaultCategoriesAsync("Reembols");

    private Task MutateReimbursementAsync(Action<Category> change) => MutateDefaultAsync("Reembols", change);

    private async Task<List<Category>> DefaultCategoriesAsync(string namePrefix)
    {
        using var scope = factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<FinanceFlowDbContext>();

        return await context.Categories
            .IgnoreQueryFilters()
            .AsNoTracking()
            .Where(c => c.IsDefault && c.Name.StartsWith(namePrefix))
            .ToListAsync();
    }

    private async Task MutateDefaultAsync(string namePrefix, Action<Category> change)
    {
        using var scope = factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<FinanceFlowDbContext>();

        var category = await context.Categories
            .IgnoreQueryFilters()
            .SingleAsync(c => c.IsDefault && c.Name.StartsWith(namePrefix));

        change(category);
        await context.SaveChangesAsync();
    }

    [Fact]
    public async Task Seed_DeveTerExatamenteUmaViagemPadrao_AposAInicializacao()
    {
        var travel = (await TravelCategoriesAsync()).Should().ContainSingle().Subject;

        travel.Name.Should().Be("Viagem");
        travel.Icon.Should().Be("plane");
        travel.Type.Should().Be(TransactionType.Expense);
        travel.UserId.Should().BeNull();
    }

    [Fact]
    public async Task Seed_NaoDeveDuplicarViagem_AoRodarDeNovo()
    {
        await RunSeedAsync();
        await RunSeedAsync();

        (await TravelCategoriesAsync()).Should().ContainSingle();
    }

    [Fact]
    public async Task Seed_DeveCriarViagem_EmBancoQueJaTinhaCategoriasSemEla()
    {
        // Banco de produção antes desta versão: tinha as categorias padrão, menos Viagem
        using (var scope = factory.Services.CreateScope())
        {
            var context = scope.ServiceProvider.GetRequiredService<FinanceFlowDbContext>();
            await context.Categories
                .IgnoreQueryFilters()
                .Where(c => c.IsDefault && c.Name == "Viagem")
                .ExecuteDeleteAsync();
        }

        (await TravelCategoriesAsync()).Should().BeEmpty();

        await RunSeedAsync();

        (await TravelCategoriesAsync()).Should().ContainSingle().Which.Name.Should().Be("Viagem");
    }

    [Fact]
    public async Task Seed_NaoDeveCriarOutraViagem_QuandoOAdminRenomeouACategoria()
    {
        await MutateTravelAsync(c => c.Name = "Viagens e passeios");

        await RunSeedAsync();

        var all = await TravelCategoriesAsync();
        all.Should().ContainSingle().Which.Name.Should().Be("Viagens e passeios");

        await MutateTravelAsync(c => c.Name = "Viagem");
    }

    [Fact]
    public async Task Seed_NaoDeveRessuscitarViagem_QuandoOAdminExcluiu()
    {
        await MutateTravelAsync(c => c.DeletedAt = DateTime.UtcNow);

        await RunSeedAsync();

        var all = await TravelCategoriesAsync();
        all.Should().ContainSingle().Which.DeletedAt.Should().NotBeNull();

        await MutateTravelAsync(c => c.DeletedAt = null);
    }

    // ── "Reembolsos" (receita) ────────────────────────────────────────────────

    [Fact]
    public async Task Seed_DeveTerExatamenteUmaReembolsosPadrao_AposAInicializacao()
    {
        var reimbursements = (await ReimbursementCategoriesAsync()).Should().ContainSingle().Subject;

        reimbursements.Name.Should().Be("Reembolsos");
        reimbursements.Icon.Should().Be("undo-2");
        reimbursements.Color.Should().Be("#84cc16");
        reimbursements.Type.Should().Be(TransactionType.Income);
        reimbursements.UserId.Should().BeNull();
    }

    [Fact]
    public async Task Seed_NaoDeveDuplicarReembolsos_AoRodarDeNovo()
    {
        await RunSeedAsync();
        await RunSeedAsync();

        (await ReimbursementCategoriesAsync()).Should().ContainSingle();
    }

    [Fact]
    public async Task Seed_DeveCriarReembolsos_EmBancoQueJaTinhaCategoriasSemEla()
    {
        // Banco de produção antes desta versão: tinha as categorias padrão, menos Reembolsos
        using (var scope = factory.Services.CreateScope())
        {
            var context = scope.ServiceProvider.GetRequiredService<FinanceFlowDbContext>();
            await context.Categories
                .IgnoreQueryFilters()
                .Where(c => c.IsDefault && c.Name == "Reembolsos")
                .ExecuteDeleteAsync();
        }

        (await ReimbursementCategoriesAsync()).Should().BeEmpty();

        await RunSeedAsync();

        var created = (await ReimbursementCategoriesAsync()).Should().ContainSingle().Subject;
        created.Name.Should().Be("Reembolsos");
        created.Type.Should().Be(TransactionType.Income);
    }

    [Fact]
    public async Task Seed_NaoDeveCriarOutraReembolsos_QuandoOAdminRenomeouACategoria()
    {
        await MutateReimbursementAsync(c => c.Name = "Reembolsos e estornos");

        await RunSeedAsync();

        var all = await ReimbursementCategoriesAsync();
        all.Should().ContainSingle().Which.Name.Should().Be("Reembolsos e estornos");

        await MutateReimbursementAsync(c => c.Name = "Reembolsos");
    }

    [Fact]
    public async Task Seed_NaoDeveRessuscitarReembolsos_QuandoOAdminExcluiu()
    {
        await MutateReimbursementAsync(c => c.DeletedAt = DateTime.UtcNow);

        await RunSeedAsync();

        var all = await ReimbursementCategoriesAsync();
        all.Should().ContainSingle().Which.DeletedAt.Should().NotBeNull();

        await MutateReimbursementAsync(c => c.DeletedAt = null);
    }

    [Fact]
    public async Task Seed_NaoDeveConfundirReembolsosDeReceita_ComUmaCategoriaDeDespesaDeNomeParecido()
    {
        // Uma despesa padrão chamada "Reembolsos..." não pode impedir a criação da receita padrão
        await MutateReimbursementAsync(c => c.Type = TransactionType.Expense);

        try
        {
            await RunSeedAsync();

            var all = await ReimbursementCategoriesAsync();
            all.Should().HaveCount(2);
            all.Should().ContainSingle(c => c.Type == TransactionType.Income);
        }
        finally
        {
            // Restaura o banco compartilhado: apaga a receita recém-criada e devolve a original para receita
            using (var scope = factory.Services.CreateScope())
            {
                var context = scope.ServiceProvider.GetRequiredService<FinanceFlowDbContext>();
                await context.Categories
                    .IgnoreQueryFilters()
                    .Where(c => c.IsDefault && c.Name.StartsWith("Reembols") && c.Type == TransactionType.Income)
                    .ExecuteDeleteAsync();
            }
            await MutateReimbursementAsync(c => c.Type = TransactionType.Income);
        }
    }
}
