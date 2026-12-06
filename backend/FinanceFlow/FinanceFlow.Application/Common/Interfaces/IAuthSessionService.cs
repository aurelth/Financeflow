using FinanceFlow.Application.DTOs;
using FinanceFlow.Domain.Entities;

namespace FinanceFlow.Application.Common.Interfaces;

public interface IAuthSessionService
{
    /// <summary>Emite access token + refresh token (salvo no Redis) para o usuário.</summary>
    Task<AuthResponseDto> IssueAsync(User user, CancellationToken cancellationToken = default);
}
