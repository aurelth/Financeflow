using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Interfaces;
using FinanceFlow.Infrastructure.Persistence.Context;
using Microsoft.EntityFrameworkCore;

namespace FinanceFlow.Infrastructure.Persistence.Repositories;

public class TwoFactorRecoveryCodeRepository(FinanceFlowDbContext context)
    : ITwoFactorRecoveryCodeRepository
{
    public async Task<List<TwoFactorRecoveryCode>> GetUnusedAsync(
        Guid userId, CancellationToken cancellationToken = default) =>
        await context.TwoFactorRecoveryCodes
            .AsNoTracking()
            .Where(c => c.UserId == userId && c.UsedAt == null)
            .ToListAsync(cancellationToken);

    public async Task<int> CountUnusedAsync(
        Guid userId, CancellationToken cancellationToken = default) =>
        await context.TwoFactorRecoveryCodes
            .CountAsync(c => c.UserId == userId && c.UsedAt == null, cancellationToken);

    public async Task ReplaceAllAsync(
        Guid userId, IEnumerable<string> codeHashes, CancellationToken cancellationToken = default)
    {
        await using var transaction = await context.Database.BeginTransactionAsync(cancellationToken);

        await context.TwoFactorRecoveryCodes
            .Where(c => c.UserId == userId)
            .ExecuteDeleteAsync(cancellationToken);

        context.TwoFactorRecoveryCodes.AddRange(
            codeHashes.Select(hash => new TwoFactorRecoveryCode { UserId = userId, CodeHash = hash }));

        await context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }

    public async Task DeleteAllAsync(Guid userId, CancellationToken cancellationToken = default) =>
        await context.TwoFactorRecoveryCodes
            .Where(c => c.UserId == userId)
            .ExecuteDeleteAsync(cancellationToken);

    public async Task<bool> MarkUsedAsync(
        TwoFactorRecoveryCode code, CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;

        var affected = await context.TwoFactorRecoveryCodes
            .Where(c => c.Id == code.Id && c.UsedAt == null)
            .ExecuteUpdateAsync(
                s => s.SetProperty(c => c.UsedAt, now)
                      .SetProperty(c => c.UpdatedAt, now),
                cancellationToken);

        return affected > 0;
    }
}
