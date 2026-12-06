using FinanceFlow.Application.Common.Exceptions;

namespace FinanceFlow.Application.Common;

/// <summary>
/// Erros do 2FA como ValidationException (HTTP 422): o front traduz pelo código em errors[campo][0]
/// e o interceptor de 401 do axios não é acionado.
/// </summary>
public static class TwoFactorErrors
{
    private static ValidationException Make(string field, string code, string message) =>
        new(message, new Dictionary<string, string[]> { { field, [code] } });

    public static ValidationException InvalidCode() =>
        Make("Code", "invalid", "Código de verificação inválido.");

    public static ValidationException Locked() =>
        Make("Code", "locked", "Muitas tentativas incorretas. Tente novamente em alguns minutos.");

    public static ValidationException ChallengeExpired() =>
        Make("Challenge", "expired", "A verificação expirou. Faça login novamente.");

    public static ValidationException InvalidPassword() =>
        Make("Password", "invalid", "Senha incorreta.");

    public static ValidationException Unavailable() =>
        Make("TwoFactor", "unavailable", "A autenticação em dois fatores não está disponível neste ambiente.");

    public static ValidationException AlreadyEnabled() =>
        Make("TwoFactor", "already_enabled", "A autenticação em dois fatores já está ativa.");

    public static ValidationException NotEnabled() =>
        Make("TwoFactor", "not_enabled", "A autenticação em dois fatores não está ativa.");

    public static ValidationException SetupRequired() =>
        Make("TwoFactor", "setup_required", "Inicie a configuração antes de confirmar o código.");

    public static ValidationException RequiredForAdmin() =>
        Make("TwoFactor", "required_for_admin", "A autenticação em dois fatores é obrigatória para administradores.");

    public static ValidationException SelfReset() =>
        Make("UserId", "self_reset", "Você não pode redefinir o seu próprio 2FA.");
}
