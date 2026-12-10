using FinanceFlow.Application.Common.Exceptions;
using FinanceFlow.Domain.Interfaces;
using FinanceFlow.Domain.ValueObjects;
using Microsoft.Extensions.Logging;
using System.Text.RegularExpressions;
using OFXSharp;

namespace FinanceFlow.Infrastructure.Parsing;

public partial class OFXParserService(ILogger<OFXParserService> logger) : IOFXParserService
{
    private const string PlaceholderBalance =
        "<LEDGERBAL><BALAMT>0.00</BALAMT><DTASOF>20000101</DTASOF></LEDGERBAL>";

    // O OFXSharp só lê o cabeçalho SGML se ele for exatamente este: nesta ordem, com VERSION:102 e sem linhas a mais
    // ou a menos. Os bancos variam (PagBank manda VERSION:100, outros 151, ENCODING:UTF-8, CHARSET:NONE...), então
    // o cabeçalho é reescrito no formato esperado. O texto já chega decodificado, então ENCODING/CHARSET não importam.
    private const string CanonicalHeader =
        "OFXHEADER:100\r\nDATA:OFXSGML\r\nVERSION:102\r\nSECURITY:NONE\r\nENCODING:USASCII\r\n" +
        "CHARSET:1252\r\nCOMPRESSION:NONE\r\nOLDFILEUID:NONE\r\nNEWFILEUID:NONE\r\n";

    private const string UnreadableMessage =
        "Não foi possível ler este arquivo OFX. Confira se ele é um extrato exportado pelo banco, sem alterações.";

    [GeneratedRegex(@"OFXHEADER\s*:", RegexOptions.IgnoreCase)]
    private static partial Regex SgmlHeaderMarker { get; }

    [GeneratedRegex(@"<LEDGERBAL\s*>", RegexOptions.IgnoreCase)]
    private static partial Regex LedgerBalTag { get; }

    [GeneratedRegex(@"</(CC)?STMTRS\s*>", RegexOptions.IgnoreCase)]
    private static partial Regex StatementEndTag { get; }

    public OFXParseResult Parse(Stream stream)
    {
        using var reader = new StreamReader(stream);
        var ofxContent = NormalizeHeader(reader.ReadToEnd());

        // LEDGERBAL é opcional no OFX, mas o OFXSharp recusa o arquivo sem ele: insere um saldo neutro
        // só para o arquivo ser lido e ignora esse valor depois (sem saldo, sem conciliação)
        var hasBalance = LedgerBalTag.IsMatch(ofxContent);
        if (!hasBalance)
            ofxContent = StatementEndTag.Replace(ofxContent, PlaceholderBalance + "$0", 1);

        var document = Import(ofxContent);

        var transactions = document.Transactions?
            .Select(t => new OFXTransaction(
                // Sem FITID o valor fica vazio: um Guid aleatório faria o mesmo lançamento parecer novo a cada importação
                FitId: (t.TransactionID ?? string.Empty).Trim(),
                Date: t.Date,
                Amount: t.Amount,
                Description: t.Memo ?? t.Name ?? string.Empty,
                Type: t.TransType.ToString()
            )) ?? [];

        var (ledgerBalance, ledgerBalanceDate) = hasBalance
            ? ReadLedgerBalance(document)
            : (null, null);

        // O OFXSharp não expõe a instituição (<FI><ORG>/<FID>): lê direto do texto
        var (org, fid) = BankNames.ReadInstitution(ofxContent);
        var bankId = document.Account?.BankID ?? string.Empty;

        return new OFXParseResult(
            AccountId: document.Account?.AccountID ?? string.Empty,
            BankId: bankId,
            StartDate: document.StatementStart,
            EndDate: document.StatementEnd,
            Transactions: transactions,
            LedgerBalance: ledgerBalance,
            LedgerBalanceDate: ledgerBalanceDate,
            BankName: BankNames.Resolve(bankId, fid, org)
        );
    }

    private static string NormalizeHeader(string content)
    {
        content = content.TrimStart('\uFEFF', ' ', '\t', '\r', '\n');

        var bodyStart = content.IndexOf('<');
        if (bodyStart <= 0)
            return content;

        // Sem "OFXHEADER:" é o OFX 2.x em XML (começa em "<?xml"), que o OFXSharp lê como está
        return SgmlHeaderMarker.IsMatch(content.AsSpan(0, bodyStart))
            ? CanonicalHeader + content[bodyStart..]
            : content;
    }

    // Arquivo que não é OFX (ou está corrompido) faz o OFXSharp lançar de OFXParseException a NullReferenceException;
    // para o usuário é sempre "arquivo ilegível" (422), nunca um erro interno do servidor
    private OFXDocument Import(string ofxContent)
    {
        try
        {
            return new OFXDocumentParser().Import(ofxContent);
        }
        catch (Exception ex)
        {
            logger.LogWarning("Arquivo OFX ilegível ({ExceptionType}): {Reason}", ex.GetType().Name, ex.Message);
            throw new ValidationException(UnreadableMessage);
        }
    }

    // O saldo (LEDGERBAL) é opcional no OFX e o OFXSharp lança exceção quando ele não foi informado;
    // sem saldo o arquivo continua importável, apenas não entra na conciliação.
    private static (decimal? Balance, DateTime? Date) ReadLedgerBalance(OFXDocument document)
    {
        try
        {
            var balance = document.Balance;
            if (balance is null)
                return (null, null);

            var date = balance.LedgerBalanceDate;
            return (balance.LedgerBalance, date == default ? null : date);
        }
        catch (Exception)
        {
            return (null, null);
        }
    }
}
