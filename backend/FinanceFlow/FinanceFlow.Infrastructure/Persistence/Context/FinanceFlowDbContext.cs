using FinanceFlow.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace FinanceFlow.Infrastructure.Persistence.Context;

public class FinanceFlowDbContext(DbContextOptions<FinanceFlowDbContext> options)
    : DbContext(options)
{
    /// <summary>
    /// Comparação de texto que ignora maiúsculas e minúsculas, mas respeita acentos. O PostgreSQL diferencia
    /// "Uber" de "uber" por padrão; as colunas de nome, e-mail e descrição usam esta regra na busca, na ordenação
    /// e nos índices únicos.
    /// </summary>
    public const string CaseInsensitiveCollation = "ff_ignore_case";

    public DbSet<User> Users => Set<User>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Subcategory> Subcategories => Set<Subcategory>();
    public DbSet<Transaction> Transactions => Set<Transaction>();
    public DbSet<Budget> Budgets => Set<Budget>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<Report> Reports => Set<Report>();
    public DbSet<PasswordResetToken> PasswordResetTokens => Set<PasswordResetToken>();
    public DbSet<BankImport> BankImports => Set<BankImport>();
    public DbSet<BankImportTransaction> BankImportTransactions => Set<BankImportTransaction>();
    public DbSet<Goal> Goals => Set<Goal>();
    public DbSet<Account> Accounts => Set<Account>();
    public DbSet<TransferLink> TransferLinks => Set<TransferLink>();
    public DbSet<TransferRejection> TransferRejections => Set<TransferRejection>();
    public DbSet<CategoryRule> CategoryRules => Set<CategoryRule>();
    public DbSet<AiUsage> AiUsages => Set<AiUsage>();
    public DbSet<DismissedRecurrence> DismissedRecurrences => Set<DismissedRecurrence>();
    public DbSet<TwoFactorRecoveryCode> TwoFactorRecoveryCodes => Set<TwoFactorRecoveryCode>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        // O sistema grava as datas em UTC, sem fuso na coluna. O "timestamp with time zone" do Npgsql devolveria
        // Kind = Utc e a API passaria a mandar as datas com "Z": no navegador (UTC-3) um lançamento do dia 30
        // apareceria no dia 29.
        configurationBuilder.Properties<DateTime>()
            .HaveConversion<UnspecifiedDateTimeConverter>()
            .HaveColumnType("timestamp without time zone");
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // ICU nível 2: compara letras e acentos, ignora maiúsculas/minúsculas. Só colações não determinísticas fazem isso.
        // A busca por trecho (LIKE) com elas exige PostgreSQL 18 ou mais novo.
        modelBuilder.HasCollation(
            CaseInsensitiveCollation, locale: "und-u-ks-level2", provider: "icu", deterministic: false);

        // Aplica todas as configurações Fluent API da pasta Configurations
        modelBuilder.ApplyConfigurationsFromAssembly(
            typeof(FinanceFlowDbContext).Assembly);

        // Filtro global de soft delete para todas as entidades BaseEntity
        modelBuilder.Entity<User>().HasQueryFilter(u => u.DeletedAt == null);
        modelBuilder.Entity<Category>().HasQueryFilter(c => c.DeletedAt == null);
        modelBuilder.Entity<Subcategory>().HasQueryFilter(s => s.DeletedAt == null);
        modelBuilder.Entity<Transaction>().HasQueryFilter(t => t.DeletedAt == null);
        modelBuilder.Entity<Budget>().HasQueryFilter(b => b.DeletedAt == null);
        modelBuilder.Entity<Notification>().HasQueryFilter(n => n.DeletedAt == null);
        modelBuilder.Entity<PasswordResetToken>().HasQueryFilter(p => p.DeletedAt == null);
        modelBuilder.Entity<BankImport>().HasQueryFilter(b => b.DeletedAt == null);
        modelBuilder.Entity<BankImportTransaction>().HasQueryFilter(t => t.DeletedAt == null);
        modelBuilder.Entity<Goal>().HasQueryFilter(g => g.DeletedAt == null);
        modelBuilder.Entity<Account>().HasQueryFilter(a => a.DeletedAt == null);
        modelBuilder.Entity<TransferLink>().HasQueryFilter(l => l.DeletedAt == null);
        modelBuilder.Entity<TransferRejection>().HasQueryFilter(r => r.DeletedAt == null);
        modelBuilder.Entity<CategoryRule>().HasQueryFilter(r => r.DeletedAt == null);
        modelBuilder.Entity<AiUsage>().HasQueryFilter(u => u.DeletedAt == null);
        modelBuilder.Entity<DismissedRecurrence>().HasQueryFilter(d => d.DeletedAt == null);
        modelBuilder.Entity<TwoFactorRecoveryCode>().HasQueryFilter(c => c.DeletedAt == null);
    }

    public override Task<int> SaveChangesAsync(
        CancellationToken cancellationToken = default)
    {
        // Atualiza automaticamente UpdatedAt ao modificar uma entidade
        foreach (var entry in ChangeTracker.Entries<BaseEntity>())
        {
            if (entry.State == EntityState.Modified)
                entry.Entity.UpdatedAt = DateTime.UtcNow;
        }

        return base.SaveChangesAsync(cancellationToken);
    }
}
