using System.Globalization;

namespace FinanceFlow.Application.Services;

/// <summary>Rótulos de mês para gráficos e tabelas: sempre com a inicial maiúscula e sem o ponto da abreviação.</summary>
public static class MonthLabels
{
    private static readonly CultureInfo PtBR = CultureInfo.GetCultureInfo("pt-BR");

    /// <summary>Ex.: "MMM/yyyy" → "Dez/2026" (o .NET devolve "dez./2026").</summary>
    public static string Short(DateTime date, string format)
    {
        var text = date.ToString(format, PtBR).Replace(".", string.Empty);

        return text.Length == 0
            ? text
            : char.ToUpper(text[0], PtBR) + text[1..];
    }
}
