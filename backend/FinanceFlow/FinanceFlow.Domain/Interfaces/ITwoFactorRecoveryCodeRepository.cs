using FinanceFlow.Domain.Entities;

namespace FinanceFlow.Domain.Interfaces;

public interface ITwoFactorRecoveryCodeRepository
{
    Task<List<TwoFactorRecoveryCode>> GetUnusedAsync(Guid userId, CancellationToken cancellationToken = default);

    Task<int> CountUnusedAsync(Guid userId, CancellationToken cancellationToken = default);

    /// <summary>Apaga todos os códigos do usuário e grava os novos hashes.</summary>
    Task ReplaceAllAsync(Guid userId, IEnumerable<string> codeHashes, CancellationToken cancellationToken = default);

    Task DeleteAllAsync(Guid userId, CancellationToken cancellationToken = default);

    /// <summary>Marca o código como usado de forma atômica. False se já tinha sido usado (corrida).</summary>
    Task<bool> MarkUsedAsync(TwoFactorRecoveryCode code, CancellationToken cancellationToken = default);
}
