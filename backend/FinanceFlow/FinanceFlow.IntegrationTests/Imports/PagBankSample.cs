namespace FinanceFlow.IntegrationTests.Imports;

/// <summary>
/// Extrato do PagBank exatamente como o app exporta (conta, nome e identificadores trocados), com tudo o que
/// o OFXSharp não aceita de fábrica: VERSION:100 com ENCODING:UTF-8 e CHARSET:NONE no cabeçalho, TRNTYPE "OUT"/"IN",
/// datas com fuso "[-3:BRT]", resposta sem TRNUID e o saldo escrito como "R$ 2,74" com a data "25/10/2026".
/// </summary>
internal static class PagBankSample
{
    public const string Statement = """
        OFXHEADER:100
        DATA:OFXSGML
        VERSION:100
        SECURITY:NONE
        ENCODING:UTF-8
        CHARSET:NONE
        COMPRESSION:NONE
        OLDFILEUID:NONE
        NEWFILEUID:NONE
        <OFX>
          <SIGNONMSGSRSV1>
            <SONRS>
              <STATUS>
                <CODE>0</CODE>
                <SEVERITY>INFO</SEVERITY>
              </STATUS>
              <DTSERVER>20261207151002[-3:BRT]</DTSERVER>
              <LANGUAGE>POR</LANGUAGE>
              <FI>
                <ORG>PagSeguro Internet S/A</ORG>
                <FID>290</FID>
              </FI>
            </SONRS>
          </SIGNONMSGSRSV1>
          <BANKMSGSRSV1>
            <STMTTRNRS>
              <STATUS>
                <CODE>0</CODE>
                <SEVERITY>INFO</SEVERITY>
              </STATUS>
              <STMTRS>
                <CURDEF>BRL</CURDEF>
                <BANKACCTFROM>
                  <BANKID>290</BANKID>
                  <ACCTID>12345678-9</ACCTID>
                  <ACCTTYPE>CHECKING</ACCTTYPE>
                </BANKACCTFROM>
                <BANKTRANLIST>
                  <DTSTART>20261001000000[-3:BRT]</DTSTART>
                  <DTEND>20261031000000[-3:BRT]</DTEND>
                  <STMTTRN>
                    <TRNTYPE>OUT</TRNTYPE>
                    <DTPOSTED>20261002054112[-3:BRT]</DTPOSTED>
                    <TRNAMT>-28.30</TRNAMT>
                    <FITID>11111111-aaaa-4bbb-8ccc-000000000001</FITID>
                    <MEMO>Cartão da Conta - Anthropic                +14152360599 Us</MEMO>
                  </STMTTRN>
                  <STMTTRN>
                    <TRNTYPE>IN</TRNTYPE>
                    <DTPOSTED>20261002053730[-3:BRT]</DTPOSTED>
                    <TRNAMT>30.00</TRNAMT>
                    <FITID>11111111-aaaa-4bbb-8ccc-000000000002</FITID>
                    <MEMO>Pix recebido - Maria da Silva</MEMO>
                  </STMTTRN>
                  <STMTTRN>
                    <TRNTYPE>OUT</TRNTYPE>
                    <DTPOSTED>20261020100310[-3:BRT]</DTPOSTED>
                    <TRNAMT>-120.16</TRNAMT>
                    <FITID>11111111-aaaa-4bbb-8ccc-000000000003</FITID>
                    <MEMO>Cartão da Conta - Anthropic* Claude Sub    +14152360599 Us</MEMO>
                  </STMTTRN>
                  <STMTTRN>
                    <TRNTYPE>IN</TRNTYPE>
                    <DTPOSTED>20261020093158[-3:BRT]</DTPOSTED>
                    <TRNAMT>130.00</TRNAMT>
                    <FITID>11111111-aaaa-4bbb-8ccc-000000000004</FITID>
                    <MEMO>Pix recebido - Maria da Silva</MEMO>
                  </STMTTRN>
                  <STMTTRN>
                    <TRNTYPE>OUT</TRNTYPE>
                    <DTPOSTED>20261022033828[-3:BRT]</DTPOSTED>
                    <TRNAMT>-7.00</TRNAMT>
                    <FITID>11111111-aaaa-4bbb-8ccc-000000000005</FITID>
                    <MEMO>Cartão da Conta - Apple.com/bill           Sao Paulo    Br</MEMO>
                  </STMTTRN>
                  <STMTTRN>
                    <TRNTYPE>IN</TRNTYPE>
                    <DTPOSTED>20261024192345[-3:BRT]</DTPOSTED>
                    <TRNAMT>63.00</TRNAMT>
                    <FITID>11111111-aaaa-4bbb-8ccc-000000000006</FITID>
                    <MEMO>Pix recebido - Maria da Silva</MEMO>
                  </STMTTRN>
                  <STMTTRN>
                    <TRNTYPE>OUT</TRNTYPE>
                    <DTPOSTED>20261025095051[-3:BRT]</DTPOSTED>
                    <TRNAMT>-64.90</TRNAMT>
                    <FITID>11111111-aaaa-4bbb-8ccc-000000000007</FITID>
                    <MEMO>Cartão da Conta - Apple.com/bill           Sao Paulo    Br</MEMO>
                  </STMTTRN>
                </BANKTRANLIST>
                <LEDGERBAL>
                  <BALAMT>R$ 2,74</BALAMT>
                  <DTASOF>25/10/2026</DTASOF>
                </LEDGERBAL>
              </STMTRS>
            </STMTTRNRS>
          </BANKMSGSRSV1>
        </OFX>
        """;
}
