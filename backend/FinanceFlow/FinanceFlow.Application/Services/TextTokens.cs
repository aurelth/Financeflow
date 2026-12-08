using System.Globalization;
using System.Text;

namespace FinanceFlow.Application.Services;

/// <summary>
/// Quebra o texto de uma linha de extrato em palavras comparáveis: minúsculas, sem acento, só letras e dígitos.
/// "Café*Central - 12/05" vira ["cafe", "central", "12", "05"].
/// </summary>
public static class TextTokens
{
    public static List<string> Split(string? text)
    {
        var tokens = new List<string>();
        if (string.IsNullOrWhiteSpace(text))
            return tokens;

        var current = new StringBuilder();

        foreach (var c in RemoveAccents(text.ToLowerInvariant()))
        {
            if (char.IsLetterOrDigit(c))
            {
                current.Append(c);
            }
            else if (current.Length > 0)
            {
                tokens.Add(current.ToString());
                current.Clear();
            }
        }

        if (current.Length > 0)
            tokens.Add(current.ToString());

        return tokens;
    }

    public static string RemoveAccents(string text)
    {
        var decomposed = text.Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(decomposed.Length);

        foreach (var c in decomposed)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
                sb.Append(c);
        }

        return sb.ToString();
    }
}
