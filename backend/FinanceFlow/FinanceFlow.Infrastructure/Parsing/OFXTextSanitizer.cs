using System.Globalization;
using System.Text.RegularExpressions;
using OFXSharp;

namespace FinanceFlow.Infrastructure.Parsing;

/// <summary>
/// Acerta, antes de o OFXSharp ler o arquivo, os valores que cada banco escreve do seu jeito e que a biblioteca
/// recusa ou, pior, lê errado. O OFXSharp converte tudo de forma rígida (Enum.Parse no TRNTYPE, Convert.ToDecimal
/// invariante no valor e no saldo), então um único campo fora do padrão derrubava o arquivo inteiro.
/// O PagBank, por exemplo, manda TRNTYPE "OUT"/"IN" e o saldo como "R$ 2,74" com a data "25/10/2026".
/// </summary>
internal static partial class OFXTextSanitizer
{
    private const string PlaceholderBalance =
        "<LEDGERBAL><BALAMT>0.00</BALAMT><DTASOF>20000101</DTASOF></LEDGERBAL>";

    private static readonly HashSet<string> KnownTransactionTypes =
        new(Enum.GetNames<OFXTransactionType>(), StringComparer.OrdinalIgnoreCase);

    // Os valores folha vão até o próximo "<" ou até o fim da linha: no OFX em SGML eles não têm tag de fechamento
    [GeneratedRegex(@"<STMTTRN\s*>.*?</STMTTRN\s*>", RegexOptions.IgnoreCase | RegexOptions.Singleline)]
    private static partial Regex TransactionBlock { get; }

    [GeneratedRegex(@"<STMTTRN\s*>", RegexOptions.IgnoreCase)]
    private static partial Regex TransactionOpenTag { get; }

    [GeneratedRegex(@"(?<open><TRNAMT\s*>[ \t]*)(?<value>[^<\r\n]*)", RegexOptions.IgnoreCase)]
    private static partial Regex TransactionAmount { get; }

    [GeneratedRegex(@"(?<open><TRNTYPE\s*>[ \t]*)(?<value>[^<\r\n]*)", RegexOptions.IgnoreCase)]
    private static partial Regex TransactionType { get; }

    [GeneratedRegex(@"<LEDGERBAL\s*>(?<body>.*?)</LEDGERBAL\s*>", RegexOptions.IgnoreCase | RegexOptions.Singleline)]
    private static partial Regex LedgerBalanceBlock { get; }

    [GeneratedRegex(@"<LEDGERBAL\s*>", RegexOptions.IgnoreCase)]
    private static partial Regex LedgerBalanceTag { get; }

    // O saldo disponível não é usado e o OFXSharp também o converte de forma rígida: sai do arquivo
    [GeneratedRegex(@"<AVAILBAL\s*>.*?</AVAILBAL\s*>", RegexOptions.IgnoreCase | RegexOptions.Singleline)]
    private static partial Regex AvailableBalanceBlock { get; }

    [GeneratedRegex(@"</(CC)?STMTRS\s*>", RegexOptions.IgnoreCase)]
    private static partial Regex StatementEndTag { get; }

    [GeneratedRegex(@"<BALAMT\s*>[ \t]*(?<value>[^<\r\n]*)", RegexOptions.IgnoreCase)]
    private static partial Regex BalanceAmount { get; }

    [GeneratedRegex(@"<DTASOF\s*>[ \t]*(?<value>[^<\r\n]*)", RegexOptions.IgnoreCase)]
    private static partial Regex BalanceDate { get; }

    // Moeda opcional ("R$", "BRL") antes ou depois do número; o sinal vem antes da moeda, depois dela ou depois do número
    [GeneratedRegex(
        @"^\s*(?<sign1>[-+−])?\s*(?:R\$|BRL)?\s*(?<sign2>[-+−])?\s*(?<number>[0-9][0-9.,]*)\s*(?<sign3>[-+−])?\s*(?:BRL)?\s*$",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex AmountText { get; }

    private static readonly string[] DateFormats = ["yyyyMMdd", "dd/MM/yyyy", "yyyy-MM-dd"];

    [GeneratedRegex(@"^\s*(?<date>[0-9]{8}|[0-9]{2}/[0-9]{2}/[0-9]{4}|[0-9]{4}-[0-9]{2}-[0-9]{2})")]
    private static partial Regex DateText { get; }

    /// <param name="hasBalance">Verdadeiro quando o arquivo traz um saldo (LEDGERBAL) que pôde ser lido.</param>
    public static string Sanitize(string content, out bool hasBalance)
    {
        content = TransactionBlock.Replace(content, match => NormalizeTransaction(match.Value));
        return NormalizeBalances(content, out hasBalance);
    }

    // Valor com vírgula decimal ("-28,30") o OFXSharp leria como -2830; tipo fora da lista ("OUT"/"IN") o faria recusar
    // o arquivo. O tipo desconhecido vira DEBIT/CREDIT pelo sinal do valor, que é como a importação já decide
    // entre receita e despesa.
    private static string NormalizeTransaction(string block)
    {
        var amountMatch = TransactionAmount.Match(block);
        var amountText = amountMatch.Groups["value"].Value;
        if (!amountMatch.Success || string.IsNullOrWhiteSpace(amountText))
            return block; // sem valor o OFXSharp recusa o arquivo, e é o certo

        // Um valor que não dá para ler com certeza (ex.: "12,34,56", que o OFXSharp leria como 123456) recusa o arquivo:
        // errar o valor de um lançamento é pior do que pedir ao usuário um arquivo legível
        if (!TryParseAmount(amountText, out var amount))
            throw new FormatException($"Valor do lançamento ilegível: \"{amountText.Trim()}\".");

        block =TransactionAmount.Replace(block, m => m.Groups["open"].Value + Format(amount), 1);

        var typeMatch = TransactionType.Match(block);
        var type = typeMatch.Success ? typeMatch.Groups["value"].Value.Trim() : string.Empty;

        var normalized = KnownTransactionTypes.Contains(type)
            ? type.ToUpperInvariant()
            : amount < 0 ? "DEBIT" : amount > 0 ? "CREDIT" : "OTHER";

        if (typeMatch.Success)
            return TransactionType.Replace(block, m => m.Groups["open"].Value + normalized, 1);

        // Sem TRNTYPE o OFXSharp também recusa o arquivo: o tipo entra logo depois da abertura do lançamento
        var open = TransactionOpenTag.Match(block);
        return block.Insert(open.Index + open.Length, $"<TRNTYPE>{normalized}</TRNTYPE>");
    }

    // LEDGERBAL é opcional no OFX, mas o OFXSharp recusa o arquivo sem ele (ou com um saldo que não consegue converter):
    // entra um saldo neutro só para o arquivo ser lido, e depois ele é ignorado (sem saldo, sem conciliação)
    private static string NormalizeBalances(string content, out bool hasBalance)
    {
        content = AvailableBalanceBlock.Replace(content, string.Empty);

        var block = LedgerBalanceBlock.Match(content);
        if (!block.Success)
        {
            // Sem a tag de fechamento o arquivo está quebrado: fica como está para o OFXSharp decidir
            hasBalance = LedgerBalanceTag.IsMatch(content);
            return hasBalance
                ? content
                : StatementEndTag.Replace(content, PlaceholderBalance + "$0", 1);
        }

        var body = block.Groups["body"].Value;
        var amountText = BalanceAmount.Match(body).Groups["value"].Value;
        var dateText = BalanceDate.Match(body).Groups["value"].Value;

        if (TryParseAmount(amountText, out var amount) && TryParseDate(dateText, out var date))
        {
            hasBalance = true;
            var canonical =
                $"<LEDGERBAL><BALAMT>{Format(amount)}</BALAMT><DTASOF>{date.ToString("yyyyMMdd", CultureInfo.InvariantCulture)}</DTASOF></LEDGERBAL>";
            return LedgerBalanceBlock.Replace(content, canonical, 1);
        }

        hasBalance = false;
        return LedgerBalanceBlock.Replace(content, PlaceholderBalance, 1);
    }

    private static string Format(decimal amount) => amount.ToString(CultureInfo.InvariantCulture);

    /// <summary>
    /// Lê um valor monetário como o banco escreveu: "-28.30", "-28,30", "R$ 2,74", "1.234,56", "1,234.56".
    /// Na dúvida recusa (o chamador trata como valor ilegível) em vez de adivinhar e gravar um valor errado.
    /// </summary>
    internal static bool TryParseAmount(string? text, out decimal value)
    {
        value = 0m;

        if (string.IsNullOrWhiteSpace(text))
            return false;

        var match = AmountText.Match(text);
        if (!match.Success)
            return false;

        var sign = match.Groups["sign1"].Value + match.Groups["sign2"].Value + match.Groups["sign3"].Value;
        if (sign.Length > 1) // dois sinais ("- R$ -2,74") não é um valor que dê para confiar
            return false;

        if (!TryNormalizeNumber(match.Groups["number"].Value, out var canonical) ||
            !decimal.TryParse(canonical, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out value))
            return false;

        if (sign is "-" or "−")
            value = -value;

        return true;
    }

    // Só dígitos, "." e ",". Com os dois, o último é o decimal; só com "," ele é o decimal (o OFX permite);
    // só com "." um é o decimal e vários são separador de milhar (grupos de 3). O resto é ambíguo.
    private static bool TryNormalizeNumber(string number, out string canonical)
    {
        canonical = string.Empty;

        var lastDot = number.LastIndexOf('.');
        var lastComma = number.LastIndexOf(',');
        var dots = number.Count(c => c == '.');
        var commas = number.Count(c => c == ',');

        if (dots > 0 && commas > 0)
        {
            var decimalSeparator = lastDot > lastComma ? '.' : ',';
            var thousandsSeparator = decimalSeparator == '.' ? ',' : '.';
            var decimalCount = decimalSeparator == '.' ? dots : commas;

            if (decimalCount != 1 || number.LastIndexOf(thousandsSeparator) > number.LastIndexOf(decimalSeparator))
                return false;

            canonical = number.Replace(thousandsSeparator.ToString(), string.Empty).Replace(decimalSeparator, '.');
            return true;
        }

        if (commas > 0)
        {
            if (commas != 1)
                return false;

            // "1,234" tanto pode ser 1,234 (vírgula decimal) quanto 1.234 (milhar): na dúvida não adivinha
            var parts = number.Split(',');
            if (parts[1].Length == 3 && parts[0] != "0")
                return false;

            canonical = number.Replace(',', '.');
            return true;
        }

        if (dots > 1)
        {
            var groups = number.Split('.');
            if (groups[0].Length > 3 || groups.Skip(1).Any(g => g.Length != 3))
                return false;

            canonical = string.Concat(groups);
            return true;
        }

        canonical = number;
        return true;
    }

    /// <summary>
    /// Lê a data como o banco escreveu: "20261025", "20261025120000[-3:BRT]" (o resto depois do dia é ignorado,
    /// como o OFXSharp faz), "25/10/2026" ou "2026-10-25". Barras são dia/mês/ano, o formato dos bancos brasileiros.
    /// </summary>
    internal static bool TryParseDate(string? text, out DateTime value)
    {
        value = default;

        if (string.IsNullOrWhiteSpace(text))
            return false;

        var match = DateText.Match(text);
        return match.Success &&
               DateTime.TryParseExact(match.Groups["date"].Value, DateFormats, CultureInfo.InvariantCulture,
                   DateTimeStyles.None, out value);
    }
}
