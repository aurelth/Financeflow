using FinanceFlow.Application.Services;
using FluentAssertions;

namespace FinanceFlow.UnitTests.Imports;

public class OwnNameMatcherTests
{
    private static bool Matches(string fullName, string description) =>
        OwnNameMatcher.For(fullName).IsSelfTransfer(description);

    // ── Casos que devem virar transferência ───────────────────────────────────

    [Theory]
    [InlineData("PIX ENVIADO AUREL THOMAZ HESS")]          // nome completo
    [InlineData("PIX ENVIADO AUREL HESS")]                  // nome + sobrenome
    [InlineData("Pix recebido - Thomaz Hess")]              // nome do meio + sobrenome
    [InlineData("TRANSFERENCIA PIX AUREL TH HESS")]         // inicial no meio
    [InlineData("TED AUREL T HESS 0001")]
    [InlineData("TRANSF ENVIADA AUREL HESS")]
    [InlineData("TRANSFERÊNCIA RECEBIDA AUREL HESS")]       // acento e maiúsculas
    [InlineData("DOC AUREL HESS")]
    [InlineData("pix enviado aurel hes")]                   // sobrenome cortado pelo banco
    [InlineData("PIX ENVIADO - Aurel Hess - 12/12")]
    public void IsSelfTransfer_DeveReconhecerONomeDoUsuario(string description) =>
        Matches("Aurel Thomaz Hess", description).Should().BeTrue();

    [Fact]
    public void IsSelfTransfer_DeveIgnorarAcentosENomeEmMaiusculas()
    {
        Matches("JOÃO ANDRÉ SANTOS", "PIX ENVIADO JOAO SANTOS").Should().BeTrue();
        Matches("João André Santos", "PIX ENVIADO ANDRE SANTOS").Should().BeTrue();
    }

    [Fact]
    public void IsSelfTransfer_DeveIgnorarParticulasDoNome()
    {
        // "da" não conta como palavra do nome: "Maria da Silva" tem duas palavras, Maria e Silva
        Matches("Maria da Silva", "PIX RECEBIDO MARIA SILVA").Should().BeTrue();
        Matches("Maria da Silva", "PIX RECEBIDO MARIA DA SILVA").Should().BeTrue();
    }

    [Fact]
    public void IsSelfTransfer_DeveAceitarNomeDoMeioEntreONomeEOSobrenome()
    {
        Matches("Maria Aparecida Silva Santos", "PIX ENVIADO MARIA APARECIDA SILVA").Should().BeTrue();
        Matches("Maria Aparecida Silva Santos", "PIX ENVIADO APARECIDA SANTOS").Should().BeTrue();
        Matches("Maria Aparecida Silva Santos", "PIX ENVIADO MARIA SANTOS").Should().BeTrue();
    }

    // ── Casos que NÃO devem virar transferência ───────────────────────────────

    [Theory]
    [InlineData("PIX ENVIADO AUREL")]                       // só o primeiro nome
    [InlineData("PIX ENVIADO HESS")]                        // só o sobrenome
    [InlineData("PIX ENVIADO AUREL SILVA")]                 // outro sobrenome
    [InlineData("PIX ENVIADO MARIA HESS")]                  // outro nome
    [InlineData("PIX ENVIADO HESS AUREL")]                  // ordem invertida
    [InlineData("PIX ENVIADO - PRIME AXIS")]
    [InlineData("PIX ENVIADO")]
    [InlineData("")]
    public void IsSelfTransfer_NaoDeveReconhecerOutrasPessoas(string description) =>
        Matches("Aurel Thomaz Hess", description).Should().BeFalse();

    [Fact]
    public void IsSelfTransfer_NaoDeveMarcarCompraComONomeDoUsuario()
    {
        // Sem palavra de transferência (pix, ted, doc, transf): é uma compra, mesmo com o nome na descrição
        Matches("Aurel Thomaz Hess", "COMPRA NO DEBITO AUREL HESS").Should().BeFalse();
        Matches("Aurel Thomaz Hess", "AUREL HESS ME").Should().BeFalse();
    }

    [Fact]
    public void IsSelfTransfer_NaoDeveCasarDoisSobrenomesSozinhos()
    {
        // "Silva" e "Santos" são sobrenomes do usuário, mas juntos parecem uma loja ou outra família
        Matches("Maria Aparecida Silva Santos", "PIX ENVIADO PADARIA SILVA SANTOS").Should().BeFalse();
    }

    [Fact]
    public void IsSelfTransfer_NaoDeveCasarPalavrasDistantes()
    {
        Matches("Aurel Thomaz Hess", "PIX ENVIADO AUREL PAGAMENTO DE SERVICOS PRESTADOS EM NOVEMBRO HESS").Should().BeFalse();
    }

    [Fact]
    public void IsSelfTransfer_NaoDeveAceitarPedacoDePalavraNoMeioDaDescricao()
    {
        // Só a última palavra da descrição pode ter sido cortada
        Matches("Aurel Thomaz Hess", "PIX ENVIADO AUREL HES SERVICOS").Should().BeFalse();
        // E um pedaço muito curto não vale
        Matches("Aurel Thomaz Hess", "PIX ENVIADO AUREL HE").Should().BeFalse();
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("Aurel")]               // uma palavra só: não dá para distinguir de outra pessoa
    [InlineData("Aurel da")]            // a partícula não conta
    public void IsSelfTransfer_NuncaDeveCasar_QuandoONomeNaoTemDuasPalavras(string? name) =>
        OwnNameMatcher.For(name).IsSelfTransfer("PIX ENVIADO AUREL HESS").Should().BeFalse();

    [Fact]
    public void IsSelfTransfer_DeveTolerarDescricaoNula() =>
        OwnNameMatcher.For("Aurel Thomaz Hess").IsSelfTransfer(null).Should().BeFalse();
}
