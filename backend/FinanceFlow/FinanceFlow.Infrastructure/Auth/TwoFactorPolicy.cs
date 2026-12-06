using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Enums;
using FinanceFlow.Domain.Interfaces;
using Microsoft.Extensions.Configuration;

namespace FinanceFlow.Infrastructure.Auth;

public class TwoFactorPolicy(IConfiguration configuration) : ITwoFactorPolicy
{
    public bool IsConfigured => TwoFactorKey.TryGet(configuration) is not null;

    public bool IsRequiredFor(User user) =>
        user.Role == UserRole.Admin && IsEnforcedForAdmins(configuration);

    public bool IsSetupRequired(User user) =>
        IsRequiredFor(user) && !user.TwoFactorEnabled;

    /// <summary>
    /// Regra "2FA obrigatório para Admin": ligada por padrão, mas só vale se a chave de
    /// criptografia estiver configurada (sem ela o 2FA não funciona e o Admin ficaria trancado).
    /// </summary>
    public static bool IsEnforcedForAdmins(IConfiguration configuration)
    {
        var raw = configuration["TwoFactor:RequireForAdmin"];
        var requireForAdmin = !bool.TryParse(raw, out var parsed) || parsed;

        return requireForAdmin && TwoFactorKey.TryGet(configuration) is not null;
    }
}
