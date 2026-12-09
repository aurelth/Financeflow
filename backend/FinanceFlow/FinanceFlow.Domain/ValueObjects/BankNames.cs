using System.Net;
using System.Text.RegularExpressions;

namespace FinanceFlow.Domain.ValueObjects;

/// <summary>
/// Nome do banco de um extrato OFX. O código do banco (BANKID ou FID, padrão COMPE) vira o nome
/// conhecido do banco ("341" → "Itaú") e, quando o código não é conhecido, vale o ORG escrito no arquivo.
/// Extrato sem nenhuma das duas informações fica sem nome de banco.
/// </summary>
public static partial class BankNames
{
    public const int MaxLength = 100;

    // Bancos e instituições de pagamento mais usados no Brasil, pelo código COMPE
    private static readonly Dictionary<int, string> KnownBanks = new()
    {
        [1] = "Banco do Brasil",
        [33] = "Santander",
        [41] = "Banrisul",
        [70] = "BRB",
        [77] = "Inter",
        [104] = "Caixa",
        [197] = "Stone",
        [208] = "BTG Pactual",
        [212] = "Original",
        [237] = "Bradesco",
        [260] = "Nubank",
        [290] = "PagBank",
        [323] = "Mercado Pago",
        [336] = "C6 Bank",
        [341] = "Itaú",
        [380] = "PicPay",
        [403] = "Cora",
        [422] = "Safra",
        [735] = "Neon",
        [748] = "Sicredi",
        [756] = "Sicoob",
    };

    [GeneratedRegex(@"<ORG\s*>\s*([^<\r\n]*)", RegexOptions.IgnoreCase)]
    private static partial Regex OrgTag { get; }

    [GeneratedRegex(@"<FID\s*>\s*([^<\r\n]*)", RegexOptions.IgnoreCase)]
    private static partial Regex FidTag { get; }

    [GeneratedRegex(@"\s+")]
    private static partial Regex Spaces { get; }

    /// <summary>Lê o ORG (nome) e o FID (código) da instituição financeira, no cabeçalho do OFX.</summary>
    public static (string? Org, string? Fid) ReadInstitution(string ofxText)
    {
        var org = OrgTag.Match(ofxText);
        var fid = FidTag.Match(ofxText);

        return (
            org.Success ? org.Groups[1].Value : null,
            fid.Success ? fid.Groups[1].Value : null);
    }

    /// <summary>
    /// Nome do banco para o histórico de importações: o do código (BANKID, depois FID) quando conhecido;
    /// senão o ORG do arquivo, como foi escrito. Nulo quando o arquivo não identifica o banco.
    /// </summary>
    public static string? Resolve(string? bankId, string? fid, string? org)
    {
        foreach (var code in new[] { bankId, fid })
        {
            if (TryParseCode(code, out var number) && KnownBanks.TryGetValue(number, out var name))
                return name;
        }

        return Clean(org);
    }

    private static bool TryParseCode(string? code, out int number)
    {
        number = 0;

        var text = code?.Trim();
        return !string.IsNullOrEmpty(text)
               && text.All(char.IsAsciiDigit)
               && text.Length <= 6
               && int.TryParse(text, out number);
    }

    private static string? Clean(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
            return null;

        var text = Spaces.Replace(WebUtility.HtmlDecode(value), " ").Trim();

        if (text.Length == 0)
            return null;

        return text.Length > MaxLength ? text[..MaxLength].TrimEnd() : text;
    }
}
