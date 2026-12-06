namespace FinanceFlow.Domain.Entities;

/// <summary>Código de recuperação de uso único do 2FA. Só o hash é armazenado.</summary>
public class TwoFactorRecoveryCode : BaseEntity
{
    public Guid UserId { get; set; }
    public string CodeHash { get; set; } = string.Empty;
    public DateTime? UsedAt { get; set; }
    public User User { get; set; } = null!;
}
