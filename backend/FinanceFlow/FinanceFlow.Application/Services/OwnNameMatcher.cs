namespace FinanceFlow.Application.Services;

/// <summary>
/// Reconhece, na descrição de um pix ou transferência, o nome do próprio usuário: é dinheiro passando entre contas
/// dele, não receita nem despesa. Casa quando a descrição tem uma palavra de transferência (pix, ted, doc, transf...)
/// e duas palavras do nome do usuário, na ordem em que aparecem no nome: nome + sobrenome, nome do meio + sobrenome,
/// ou o nome completo. Duas palavras para não confundir com outra pessoa que só divide o primeiro nome ou um sobrenome.
/// </summary>
public sealed class OwnNameMatcher
{
    // Partículas que ligam nomes e não identificam ninguém
    private static readonly HashSet<string> Particles = new(StringComparer.Ordinal)
    {
        "de", "da", "do", "das", "dos", "e", "di", "du",
    };

    /// <summary>Quantas palavras podem aparecer entre o nome e o sobrenome na descrição (nome do meio, "da"...).</summary>
    private const int MaxGap = 3;

    /// <summary>Extratos cortam a descrição num tamanho fixo: a última palavra pode vir pela metade ("HES" de "HESS").</summary>
    private const int MinTruncatedLength = 3;

    private readonly string[] _nameTokens;

    // Só as palavras da primeira metade do nome podem começar o par: o primeiro token é sempre um nome próprio e
    // os últimos são sobrenomes. Dois sobrenomes sozinhos ("SILVA SANTOS") costumam ser uma loja, não o usuário.
    private readonly int _givenNameCount;

    private OwnNameMatcher(string[] nameTokens)
    {
        _nameTokens = nameTokens;
        _givenNameCount = (nameTokens.Length + 1) / 2;
    }

    /// <summary>Matcher do nome completo do usuário. Nome ausente ou de uma palavra só nunca casa.</summary>
    public static OwnNameMatcher For(string? fullName) =>
        new(TextTokens.Split(fullName)
            .Where(t => t.Length > 1 && !Particles.Contains(t) && !t.Any(char.IsDigit))
            .ToArray());

    public bool IsSelfTransfer(string? description)
    {
        if (_nameTokens.Length < 2)
            return false;

        var tokens = TextTokens.Split(description);

        return tokens.Any(IsTransferWord) && HasNamePair(tokens);
    }

    private static bool IsTransferWord(string token) =>
        token is "pix" or "ted" or "doc" or "tef" || token.StartsWith("transf", StringComparison.Ordinal);

    private bool HasNamePair(List<string> tokens)
    {
        for (var p = 0; p < tokens.Count; p++)
        {
            for (var i = 0; i < _givenNameCount; i++)
            {
                if (!SameWord(tokens, p, _nameTokens[i]))
                    continue;

                var last = Math.Min(tokens.Count - 1, p + 1 + MaxGap);

                for (var q = p + 1; q <= last; q++)
                {
                    for (var j = i + 1; j < _nameTokens.Length; j++)
                    {
                        if (SameWord(tokens, q, _nameTokens[j]))
                            return true;
                    }
                }
            }
        }

        return false;
    }

    private static bool SameWord(List<string> tokens, int position, string nameToken)
    {
        var token = tokens[position];

        if (token == nameToken)
            return true;

        // Só a última palavra da descrição pode ter sido cortada pelo banco
        return position == tokens.Count - 1
            && token.Length >= MinTruncatedLength
            && nameToken.StartsWith(token, StringComparison.Ordinal);
    }
}
