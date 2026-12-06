using System.Security.Cryptography;
using System.Text;
using FinanceFlow.Domain.Interfaces;
using StackExchange.Redis;

namespace FinanceFlow.Infrastructure.Auth;

public class TwoFactorChallengeService(IConnectionMultiplexer redis) : ITwoFactorChallengeService
{
    private static readonly TimeSpan ChallengeTtl = TimeSpan.FromMinutes(5);
    private static readonly TimeSpan LockDuration = TimeSpan.FromMinutes(15);
    private const int MaxFailures = 5;

    // Só o hash do token vai para o Redis
    private static string ChallengeKey(string token) =>
        $"2fa_challenge:{Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)))}";

    private static string FailuresKey(Guid userId) => $"2fa_failures:{userId}";

    public async Task<string> CreateAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var token = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))
            .Replace('+', '-').Replace('/', '_').TrimEnd('=');

        await redis.GetDatabase().StringSetAsync(ChallengeKey(token), userId.ToString(), ChallengeTtl);
        return token;
    }

    public async Task<Guid?> ResolveAsync(string challengeToken, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(challengeToken))
            return null;

        var value = await redis.GetDatabase().StringGetAsync(ChallengeKey(challengeToken));
        return value.HasValue && Guid.TryParse(value.ToString(), out var id) ? id : null;
    }

    public async Task CompleteAsync(string challengeToken, CancellationToken cancellationToken = default) =>
        await redis.GetDatabase().KeyDeleteAsync(ChallengeKey(challengeToken));

    public async Task<bool> IsLockedAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var value = await redis.GetDatabase().StringGetAsync(FailuresKey(userId));
        return value.HasValue && (long)value >= MaxFailures;
    }

    public async Task RegisterFailureAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var db = redis.GetDatabase();
        var key = FailuresKey(userId);

        var failures = await db.StringIncrementAsync(key);

        // A janela de contagem e o bloqueio duram 15 minutos a partir do 1º erro / do erro que travou
        if (failures == 1 || failures == MaxFailures)
            await db.KeyExpireAsync(key, LockDuration);
    }

    public async Task ResetFailuresAsync(Guid userId, CancellationToken cancellationToken = default) =>
        await redis.GetDatabase().KeyDeleteAsync(FailuresKey(userId));
}
