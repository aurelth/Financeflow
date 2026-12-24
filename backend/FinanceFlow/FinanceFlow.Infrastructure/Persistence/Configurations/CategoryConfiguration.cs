using FinanceFlow.Domain.Entities;
using FinanceFlow.Infrastructure.Persistence.Context;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FinanceFlow.Infrastructure.Persistence.Configurations;

public class CategoryConfiguration : IEntityTypeConfiguration<Category>
{
    public void Configure(EntityTypeBuilder<Category> builder)
    {
        builder.ToTable("Categories");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Name).IsRequired().HasMaxLength(100)
               .UseCollation(FinanceFlowDbContext.CaseInsensitiveCollation);
        builder.Property(c => c.Icon).HasMaxLength(50);
        builder.Property(c => c.Color).HasMaxLength(20).HasDefaultValue("#6366f1");
        builder.Property(c => c.Type).IsRequired();
        builder.Property(c => c.IsGoalCategory).HasDefaultValue(false);
        builder.Property(c => c.IsArchived).HasDefaultValue(false);
        builder.HasOne(c => c.User)
               .WithMany(u => u.Categories)
               .HasForeignKey(c => c.UserId)
               .OnDelete(DeleteBehavior.Restrict)
               .IsRequired(false);
    }
}
