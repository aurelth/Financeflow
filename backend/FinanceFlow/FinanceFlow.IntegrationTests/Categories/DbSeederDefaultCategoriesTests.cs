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
/// A categoria padrão "Viagem" foi criada depois do lançamento: bancos que já tinham categorias a recebem na
/// inicialização, sem duplicar e sem ressuscitar o que o admin excluiu ou renomeou.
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

    private async Task<List<Category>> TravelCategoriesAsync()
    {
        using var scope = factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<FinanceFlowDbContext>();

        return await context.Categories
            .IgnoreQueryFilters()
            .AsNoTracking()
            .Where(c => c.IsDefault && c.Name.StartsWith("Viage"))
            .ToListAsync();
    }

    private async Task MutateTravelAsync(Action<Category> change)
    {
        using var scope = factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<FinanceFlowDbContext>();

        var travel = await context.Categories
            .IgnoreQueryFilters()
            .SingleAsync(c => c.IsDefault && c.Name.StartsWith("Viage"));

        change(travel);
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
}
