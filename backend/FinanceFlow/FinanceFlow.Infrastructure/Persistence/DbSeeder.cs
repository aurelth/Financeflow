using FinanceFlow.Domain.Constants;
using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Enums;
using FinanceFlow.Infrastructure.Persistence.Context;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace FinanceFlow.Infrastructure.Persistence;

public static class DbSeeder
{
    public static async Task SeedAsync(
        FinanceFlowDbContext context,
        ILogger logger,
        IConfiguration configuration)
    {
        try
        {
            await context.Database.MigrateAsync();
            await SeedCategoriesAsync(context, logger);
            await EnsureLaterDefaultCategoriesAsync(context, logger);
            await SeedAdminAsync(context, logger, configuration);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Erro ao executar o seed do banco de dados.");
            throw;
        }
    }

    /// <summary>Nome da categoria padrão de viagens (o resto do sistema a reconhece pelo início "Viage").</summary>
    private const string TravelCategoryName = "Viagem";

    /// <summary>Nome da categoria padrão de receita para dinheiro devolvido: reembolsos, estornos parciais, rateios.</summary>
    private const string ReimbursementCategoryName = "Reembolsos";

    /// <summary>
    /// Categorias padrão que nasceram depois do lançamento. <c>NamePrefix</c> é como a busca as reconhece num banco
    /// que já as tem (mesmo renomeadas pelo admin para algo que ainda comece igual, ou excluídas).
    /// </summary>
    private sealed record LaterDefaultCategory(string Name, string NamePrefix, string Icon, string Color, TransactionType Type);

    private static readonly LaterDefaultCategory[] LaterDefaultCategories =
    [
        new(TravelCategoryName,        "Viage",    "plane",  "#0ea5e9", TransactionType.Expense),
        new(ReimbursementCategoryName, "Reembols", "undo-2", "#84cc16", TransactionType.Income),
    ];

    private static async Task SeedCategoriesAsync(
        FinanceFlowDbContext context,
        ILogger logger)
    {
        if (await context.Categories.IgnoreQueryFilters().AnyAsync(c => c.IsDefault == true))
        {
            logger.LogInformation("Seed de categorias ignorado — já existem categorias padrão.");
            return;
        }

        logger.LogInformation("Executando seed de categorias padrão...");

        var categories = new List<Category>
        {
            // Despesas
            new() { Id = Guid.NewGuid(), Name = "Alimentação",   Icon = "utensils",         Color = "#f97316", Type = TransactionType.Expense,  IsDefault = true, UserId = null },
            new() { Id = Guid.NewGuid(), Name = "Transporte",    Icon = "car",              Color = "#3b82f6", Type = TransactionType.Expense,  IsDefault = true, UserId = null },
            new() { Id = Guid.NewGuid(), Name = "Saúde",         Icon = "heart-pulse",      Color = "#ef4444", Type = TransactionType.Expense,  IsDefault = true, UserId = null },
            new() { Id = Guid.NewGuid(), Name = "Moradia",       Icon = "house",            Color = "#8b5cf6", Type = TransactionType.Expense,  IsDefault = true, UserId = null },
            new() { Id = Guid.NewGuid(), Name = "Educação",      Icon = "graduation-cap",   Color = "#06b6d4", Type = TransactionType.Expense,  IsDefault = true, UserId = null },
            new() { Id = Guid.NewGuid(), Name = "Lazer",         Icon = "gamepad-2",        Color = "#ec4899", Type = TransactionType.Expense,  IsDefault = true, UserId = null },
            new() { Id = Guid.NewGuid(), Name = TravelCategoryName, Icon = "plane",         Color = "#0ea5e9", Type = TransactionType.Expense,  IsDefault = true, UserId = null },
            new() { Id = Guid.NewGuid(), Name = "Vestuário",     Icon = "shirt",            Color = "#f59e0b", Type = TransactionType.Expense,  IsDefault = true, UserId = null },
            new() { Id = Guid.NewGuid(), Name = "Tecnologia",    Icon = "monitor",          Color = "#6366f1", Type = TransactionType.Expense,  IsDefault = true, UserId = null },
            new() { Id = Guid.NewGuid(), Name = "Outros",        Icon = "ellipsis",         Color = "#6b7280", Type = TransactionType.Expense,  IsDefault = true, UserId = null },
            // Receitas
            new() { Id = Guid.NewGuid(), Name = "Salário",       Icon = "briefcase",        Color = "#22c55e", Type = TransactionType.Income,   IsDefault = true, UserId = null },
            new() { Id = Guid.NewGuid(), Name = "Freelance",     Icon = "laptop",           Color = "#10b981", Type = TransactionType.Income,   IsDefault = true, UserId = null },
            new() { Id = Guid.NewGuid(), Name = "Investimentos", Icon = "trending-up",      Color = "#14b8a6", Type = TransactionType.Income,   IsDefault = true, UserId = null },
            new() { Id = Guid.NewGuid(), Name = ReimbursementCategoryName, Icon = "undo-2", Color = "#84cc16", Type = TransactionType.Income,   IsDefault = true, UserId = null },
            new() { Id = Guid.NewGuid(), Name = "Outros",        Icon = "ellipsis",         Color = "#6b7280", Type = TransactionType.Income,   IsDefault = true, UserId = null },
            // Categoria padrão de transferência com GUID fixo
            new() { Id = WellKnownIds.TransferCategoryId, Name = "Transferência", Icon = "arrow-left-right", Color = "#818cf8", Type = TransactionType.Transfer, IsDefault = true, UserId = null },
        };

        await context.Categories.AddRangeAsync(categories);
        await context.SaveChangesAsync();

        logger.LogInformation(
            "Seed concluído — {Count} categorias padrão criadas.", categories.Count);
    }

    /// <summary>
    /// Categorias padrão criadas depois do lançamento do produto. O seed inicial só roda em banco sem categorias, então
    /// os bancos que já existem recebem as novas aqui, a cada inicialização. Uma categoria que o admin excluiu (soft
    /// delete) ou renomeou não volta: a busca olha o início do nome, do mesmo tipo, inclusive entre as excluídas.
    /// </summary>
    private static async Task EnsureLaterDefaultCategoriesAsync(
        FinanceFlowDbContext context,
        ILogger logger)
    {
        foreach (var later in LaterDefaultCategories)
        {
            var exists = await context.Categories
                .IgnoreQueryFilters()
                .AnyAsync(c => c.IsDefault && c.Type == later.Type && c.Name.StartsWith(later.NamePrefix));

            if (exists)
                continue;

            await context.Categories.AddAsync(new Category
            {
                Id = Guid.NewGuid(),
                Name = later.Name,
                Icon = later.Icon,
                Color = later.Color,
                Type = later.Type,
                IsDefault = true,
                UserId = null,
            });
            await context.SaveChangesAsync();

            logger.LogInformation("Categoria padrão \"{Name}\" criada.", later.Name);
        }
    }

    private static async Task SeedAdminAsync(
        FinanceFlowDbContext context,
        ILogger logger,
        IConfiguration configuration)
    {
        var adminExists = await context.Users
            .IgnoreQueryFilters()
            .AnyAsync(u => u.Role == UserRole.Admin && u.DeletedAt == null);

        if (adminExists)
        {
            logger.LogInformation("Seed de Admin ignorado — já existe um Admin ativo.");
            return;
        }

        logger.LogInformation("Executando seed do Admin padrão...");

        var adminConfig = configuration.GetSection("AdminSeed");
        var email = adminConfig["Email"] ?? "admin@financeflow.com";
        var password = adminConfig["Password"] ?? "Admin@123";
        var name = adminConfig["Name"] ?? "Administrador";

        var existingUserId = await context.Users
            .IgnoreQueryFilters()
            .Where(u => u.Email == email && u.DeletedAt == null)
            .Select(u => u.Id)
            .FirstOrDefaultAsync();

        if (existingUserId != Guid.Empty)
        {
            var user = await context.Users
                .IgnoreQueryFilters()
                .FirstOrDefaultAsync(u => u.Id == existingUserId);

            if (user is not null)
            {
                user.Role = UserRole.Admin;
                user.DeletedAt = null;
                await context.SaveChangesAsync();
            }

            logger.LogInformation("Usuário existente promovido a Admin: {Email}", email);
            return;
        }

        var passwordHash = BCrypt.Net.BCrypt.HashPassword(password, 12);

        var admin = new User
        {
            Id = Guid.NewGuid(),
            Name = name,
            Email = email,
            PasswordHash = passwordHash,
            Cpf = string.Empty,
            Gender = Gender.Male,
            Currency = "BRL",
            Timezone = "America/Sao_Paulo",
            Role = UserRole.Admin,
            CreatedAt = DateTime.UtcNow,
            Accounts = [Account.CreateDefault(Guid.Empty, "BRL")],
            NotificationPreferences = new UserNotificationPreferences
            {
                BudgetWarningEnabled = true,
                BudgetCriticalEnabled = true,
                TransactionDueTomorrowEnabled = true,
                TransactionDueIn3DaysEnabled = true,
                TransactionDueTodayEnabled = true,
                TransactionOverdueEnabled = true,
                WeeklySummaryEnabled = true,
                WeeklySummaryEmailEnabled = true,
            }
        };

        await context.Users.AddAsync(admin);
        await context.SaveChangesAsync();

        logger.LogInformation("Admin padrão criado: {Email}", email);
    }
}
