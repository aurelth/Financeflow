namespace FinanceFlow.Domain.Interfaces;

/// <summary>
/// Desafio do 2º passo do login (Redis) e bloqueio por excesso de tentativas de código.
/// </summary>
public interface ITwoFactorChallengeService
{
    /// <summary>Cria um desafio de uso único (5 minutos) para o usuário que acertou a senha.</summary>
    Task<string> CreateAsync(Guid userId, CancellationToken cancellationToken = default);

    /// <summary>Retorna o usuário do desafio, ou null se expirou/não existe.</summary>
    Task<Guid?> ResolveAsync(string challengeToken, CancellationToken cancellationToken = default);

    Task CompleteAsync(string challengeToken, CancellationToken cancellationToken = default);

    /// <summary>True se o usuário errou códigos demais e está temporariamente bloqueado.</summary>
    Task<bool> IsLockedAsync(Guid userId, CancellationToken cancellationToken = default);

    Task RegisterFailureAsync(Guid userId, CancellationToken cancellationToken = default);

    Task ResetFailuresAsync(Guid userId, CancellationToken cancellationToken = default);
}
