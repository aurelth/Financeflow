using FinanceFlow.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace FinanceFlow.Infrastructure.Persistence.Context;

public class FinanceFlowDbContext(DbContextOptions<FinanceFlowDbContext> options)
    : DbContext(options)
{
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

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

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
