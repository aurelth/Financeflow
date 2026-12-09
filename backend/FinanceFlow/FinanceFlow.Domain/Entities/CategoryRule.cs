using FinanceFlow.Domain.Enums;

namespace FinanceFlow.Domain.Entities;

/// <summary>
/// Regra aprendida: "descrição normalizada → categoria (e subcategoria, quando o usuário escolheu uma)", por usuário
/// e por tipo (receita/despesa). Nasce quando o usuário confirma uma importação e é aplicada nas próximas.
/// A última escolha do usuário sempre vence; <see cref="HitCount"/> conta quantas vezes ela foi confirmada.
/// </summary>
public class CategoryRule : BaseEntity
{
    public const int MaxKeyLength = 120;

    public Guid UserId { get; set; }

    /// <summary>Descrição já normalizada (ver DescriptionNormalizer). Nunca vazia.</summary>
    public string Key { get; set; } = string.Empty;

    public TransactionType Type { get; set; }

    public Guid CategoryId { get; set; }
    public Category Category { get; set; } = null!;

    /// <summary>Subcategoria escolhida junto com a categoria; nula quando o usuário escolheu só a categoria.</summary>
    public Guid? SubcategoryId { get; set; }
    public Subcategory? Subcategory { get; set; }

    /// <summary>Quantas vezes o usuário confirmou esta mesma escolha.</summary>
    public int HitCount { get; set; } = 1;

    public DateTime LastUsedAt { get; set; } = DateTime.UtcNow;

    public static CategoryRule Create(
        Guid userId, TransactionType type, string key, Guid categoryId, int hits = 1, Guid? subcategoryId = null) =>
        new()
        {
            UserId = userId,
            Type = type,
            Key = key,
            CategoryId = categoryId,
            SubcategoryId = subcategoryId,
            HitCount = hits,
        };

    /// <summary>
    /// Registra uma nova confirmação. A escolha é o par categoria + subcategoria: trocar qualquer um dos dois
    /// recomeça a contagem, porque a regra antiga deixou de valer.
    /// </summary>
    public void Reinforce(Guid categoryId, int times = 1, Guid? subcategoryId = null)
    {
        if (CategoryId == categoryId && SubcategoryId == subcategoryId)
        {
            HitCount += times;
        }
        else
        {
            // Só as FKs mudam: o EF reposiciona as navegações (anular a da categoria, numa relação obrigatória,
            // quebraria o SaveChanges)
            CategoryId = categoryId;
            SubcategoryId = subcategoryId;
            HitCount = times;
        }

        LastUsedAt = DateTime.UtcNow;
    }
}
