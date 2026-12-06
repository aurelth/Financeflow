using FinanceFlow.Domain.Enums;

namespace FinanceFlow.Domain.Entities;

public class User : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string Cpf { get; set; } = string.Empty;
    public Gender Gender { get; set; }
    public string Currency { get; set; } = "BRL";
    public string Timezone { get; set; } = "America/Sao_Paulo";
    public string Language { get; set; } = "pt-BR";
    public UserRole Role { get; set; } = UserRole.User;
    public string? AvatarPath { get; set; }

    // Quando o usuário dispensou o checklist de primeiros passos (null = ainda visível)
    public DateTime? OnboardingChecklistDismissedAt { get; set; }

    // Autenticação em dois fatores (TOTP)
    public bool TwoFactorEnabled { get; set; }

    // Segredo base32 criptografado. Enquanto TwoFactorEnabled = false, é o segredo "pendente" do setup.
    public string? TwoFactorSecretEncrypted { get; set; }
    public DateTime? TwoFactorEnabledAt { get; set; }

    // Último passo de 30 s aceito: impede reutilizar o mesmo código dentro da janela de validade
    public long? TwoFactorLastUsedStep { get; set; }

    // Navegação
    public ICollection<Category> Categories { get; set; } = [];
    public ICollection<Transaction> Transactions { get; set; } = [];
    public ICollection<Account> Accounts { get; set; } = [];
    public ICollection<Budget> Budgets { get; set; } = [];
    public ICollection<Notification> Notifications { get; set; } = [];
    public ICollection<Report> Reports { get; set; } = [];
    public ICollection<PasswordResetToken> PasswordResetTokens { get; set; } = [];
    public ICollection<TwoFactorRecoveryCode> TwoFactorRecoveryCodes { get; set; } = [];
    public UserNotificationPreferences? NotificationPreferences { get; set; }
}
