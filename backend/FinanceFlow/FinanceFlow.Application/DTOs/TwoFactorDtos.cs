namespace FinanceFlow.Application.DTOs;

/// <summary>Resultado do login: tokens prontos, ou um desafio de 2FA a ser concluído.</summary>
public record LoginResultDto(AuthResponseDto? Auth, string? ChallengeToken);

public record VerifyTwoFactorRequestDto(string ChallengeToken, string Code);

public record EnableTwoFactorRequestDto(string Code);

/// <summary>Confirmação de operação sensível: senha atual + código do app (ou de recuperação).</summary>
public record TwoFactorConfirmRequestDto(string Password, string Code);

public record TwoFactorSetupDto(string Secret, string OtpAuthUri);

public record EnableTwoFactorResultDto(IReadOnlyList<string> RecoveryCodes, AuthResponseDto Auth);

public record RecoveryCodesDto(IReadOnlyList<string> RecoveryCodes);

public record TwoFactorStatusDto(
    bool Enabled,
    int RecoveryCodesRemaining,
    bool Required,
    bool Available);
