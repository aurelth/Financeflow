using FinanceFlow.Domain.Entities;

namespace FinanceFlow.Domain.Interfaces;

public interface ITwoFactorPolicy
{
    /// <summary>True se a chave de criptografia do 2FA está configurada neste ambiente.</summary>
    bool IsConfigured { get; }

    /// <summary>True se o 2FA é obrigatório para este usuário (Admin, com a regra ligada e o recurso configurado).</summary>
    bool IsRequiredFor(User user);

    /// <summary>True se o 2FA é obrigatório para o usuário e ele ainda não o ativou.</summary>
    bool IsSetupRequired(User user);
}
