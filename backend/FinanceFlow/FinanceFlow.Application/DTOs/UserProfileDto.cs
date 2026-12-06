namespace FinanceFlow.Application.DTOs;

public record UserProfileDto(
    Guid Id,
    string Name,
    string Email,
    string Cpf,
    string Gender,
    string Currency,
    string Timezone,
    string Language,
    DateTime CreatedAt,
    string Role,
    string? AvatarUrl,
    bool TwoFactorEnabled = false,
    bool TwoFactorSetupRequired = false
);
