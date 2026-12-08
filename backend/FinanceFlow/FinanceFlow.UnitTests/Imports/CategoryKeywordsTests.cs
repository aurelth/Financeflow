using FinanceFlow.Application.Services;
using FinanceFlow.Domain.Entities;
using FluentAssertions;

namespace FinanceFlow.UnitTests.Imports;

public class CategoryKeywordsTests
{
    private static Category Cat(string name, TransactionType type = TransactionType.Expense) =>
        new() { Id = Guid.NewGuid(), Name = name, Type = type, IsDefault = true };

    // As categorias padrão do sistema, como o DbSeeder as cria
    private readonly Category _alimentacao = Cat("Alimentação");
    private readonly Category _transporte = Cat("Transporte");
    private readonly Category _saude = Cat("Saúde");
    private readonly Category _moradia = Cat("Moradia");
    private readonly Category _educacao = Cat("Educação");
    private readonly Category _lazer = Cat("Lazer");
    private readonly Category _viagem = Cat("Viagem");
    private readonly Category _vestuario = Cat("Vestuário");
    private readonly Category _tecnologia = Cat("Tecnologia");
    private readonly Category _outrosDespesa = Cat("Outros");
    private readonly Category _salario = Cat("Salário", TransactionType.Income);
    private readonly Category _freelance = Cat("Freelance", TransactionType.Income);
    private readonly Category _investimentos = Cat("Investimentos", TransactionType.Income);
    private readonly Category _outrosReceita = Cat("Outros", TransactionType.Income);

    private List<Category> All() =>
    [
        _alimentacao, _transporte, _saude, _moradia, _educacao, _lazer, _viagem, _vestuario, _tecnologia,
        _outrosDespesa, _salario, _freelance, _investimentos, _outrosReceita,
    ];

    private Guid? Suggest(string description, TransactionType type = TransactionType.Expense) =>
        CategoryKeywords.Suggest(description, type, All());

    // ── Alimentação ───────────────────────────────────────────────────────────

    [Theory]
    [InlineData("COMPRA DÉBITO - IFD*DVINO EMPORIO")]
    [InlineData("IFD*CONFEITARIA ARTE")]
    [InlineData("IFD*12345")]
    [InlineData("IFOOD *RESTAURANTE")]
    [InlineData("IFOOD.COM.BR")]
    [InlineData("SUPERMERCADO BOM")]
    [InlineData("MERCADO EXTRA")]
    [InlineData("PADARIA DO ZE")]
    [InlineData("Café Central")]
    [InlineData("UBER EATS BR")]
    [InlineData("99 FOOD")]
    [InlineData("MC DONALDS")]
    [InlineData("RESTAURANTE SABOR")]
    public void Suggest_DeveSugerirAlimentacao(string description) =>
        Suggest(description).Should().Be(_alimentacao.Id);

    // ── Demais categorias de despesa ──────────────────────────────────────────

    [Theory]
    [InlineData("UBER *TRIP", "transporte")]
    [InlineData("99 POP", "transporte")]
    [InlineData("POSTO IPIRANGA", "transporte")]
    [InlineData("SEM PARAR", "transporte")]
    [InlineData("FARMACIA SAO JOAO", "saude")]
    [InlineData("FARMÁCIA POPULAR", "saude")]
    [InlineData("UNIMED SEGUROS", "saude")]
    [InlineData("SMART FIT", "saude")]
    [InlineData("UDEMY", "educacao")]
    [InlineData("FACULDADE XYZ", "educacao")]
    [InlineData("NETFLIX.COM", "lazer")]
    [InlineData("SPOTIFY", "lazer")]
    [InlineData("BAR DO ZE", "lazer")]
    [InlineData("CELESC DISTRIBUICAO", "moradia")]
    [InlineData("ALUGUEL APTO", "moradia")]
    [InlineData("RENNER", "vestuario")]
    [InlineData("HOSTINGER", "tecnologia")]
    [InlineData("GITHUB", "tecnologia")]
    [InlineData("TARIFA PACOTE DE SERVICOS", "outros")]
    [InlineData("POLICIA FEDERAL", "outros")]
    [InlineData("ANUIDADE CARTAO", "outros")]
    public void Suggest_DeveSugerirACategoriaDoGrupo(string description, string group)
    {
        var expected = group switch
        {
            "transporte" => _transporte,
            "saude" => _saude,
            "educacao" => _educacao,
            "lazer" => _lazer,
            "moradia" => _moradia,
            "vestuario" => _vestuario,
            "tecnologia" => _tecnologia,
            _ => _outrosDespesa,
        };

        Suggest(description).Should().Be(expected.Id);
    }

    // ── Viagem ────────────────────────────────────────────────────────────────

    [Theory]
    [InlineData("AIRBNB * HMXYZ123")]
    [InlineData("BOOKING.COM HOTEL")]
    [InlineData("DECOLAR.COM")]
    [InlineData("HURB")]
    [InlineData("EXPEDIA 12345")]
    [InlineData("CVC VIAGENS")]
    [InlineData("TRIP.COM")]
    [InlineData("HOTEL FAZENDA BELA VISTA")]
    [InlineData("POUSADA DO MAR")]
    [InlineData("RESORT COSTA DO SAUIPE")]
    [InlineData("HOSTEL CENTRO")]
    [InlineData("LATAM AIRLINES BRASIL")]
    [InlineData("LATAM*BR")]
    [InlineData("GOL LINHAS AEREAS")]
    [InlineData("AZUL LINHAS AEREAS BRASILEIRAS")]
    [InlineData("VOEPASS LINHAS AEREAS")]
    [InlineData("AVIANCA")]
    [InlineData("TAP AIR PORTUGAL")]
    [InlineData("AIR FRANCE")]
    [InlineData("LUFTHANSA")]
    [InlineData("EMIRATES")]
    [InlineData("QATAR AIRWAYS")]
    [InlineData("PASSAGEM AEREA SAO PAULO")]
    [InlineData("SEGURO VIAGEM ASSIST CARD")]
    [InlineData("Hospedagem Beira Mar")]
    public void Suggest_DeveSugerirViagem(string description) =>
        Suggest(description).Should().Be(_viagem.Id);

    [Theory]
    [InlineData("HOTELARIA")]            // início de palavra: "hotel*" cobre
    [InlineData("AIRBNB")]
    [InlineData("GOL LINHAS AEREAS")]
    public void Suggest_DeveSugerirLazer_QuandoOUsuarioNaoTemACategoriaViagem(string description)
    {
        var semViagem = All().Where(c => c != _viagem).ToList();

        CategoryKeywords.Suggest(description, TransactionType.Expense, semViagem).Should().Be(_lazer.Id);
    }

    [Theory]
    [InlineData("Viagens")]
    [InlineData("VIAGEM")]
    public void Suggest_DeveUsarQualquerCategoriaDeViagem_PeloNome(string nome)
    {
        var propria = Cat(nome);
        var categorias = All().Where(c => c != _viagem).Append(propria).ToList();

        CategoryKeywords.Suggest("BOOKING.COM", TransactionType.Expense, categorias).Should().Be(propria.Id);
    }

    [Theory]
    [InlineData("TAPIOCARIA DO ZE")]     // "tap" não é palavra inteira de companhia aérea
    [InlineData("GOLDEN BURGER")]         // "gol" só vale com "linhas"
    [InlineData("AZULEJOS E CIA")]
    [InlineData("BOOKINGS ASSESSORIA")]   // "booking" é palavra inteira
    public void Suggest_NaoDeveSugerirViagem_ParaPalavrasParecidas(string description) =>
        Suggest(description).Should().NotBe(_viagem.Id);

    [Fact]
    public void Suggest_NaoDeveSugerirViagem_ParaReceita()
    {
        // Não existe "Viagem" de receita: o crédito de uma companhia aérea (reembolso) cai em "Outros" de receita
        Suggest("LATAM AIRLINES REEMBOLSO", TransactionType.Income).Should().Be(_outrosReceita.Id);
    }

    [Fact]
    public void Suggest_DeveEscolherUberEatsComoAlimentacao_EUberComoTransporte()
    {
        Suggest("UBER EATS").Should().Be(_alimentacao.Id);
        Suggest("UBER *TRIP").Should().Be(_transporte.Id);
    }

    // ── Receitas ──────────────────────────────────────────────────────────────

    [Theory]
    [InlineData("SALARIO EMPRESA XYZ", "salario")]
    [InlineData("FOLHA DE PAGAMENTO", "salario")]
    [InlineData("RENDIMENTOS POUPANCA", "investimentos")]
    [InlineData("REND PAGO APLIC AUT MAIS", "investimentos")]
    [InlineData("DIVIDENDOS PETR4", "investimentos")]
    [InlineData("FREELA SITE", "freelance")]
    [InlineData("ESTORNO TARIFA", "outros")]
    [InlineData("REEMBOLSO DESPESA", "outros")]
    public void Suggest_DeveSugerirCategoriaDeReceita(string description, string group)
    {
        var expected = group switch
        {
            "salario" => _salario,
            "investimentos" => _investimentos,
            "freelance" => _freelance,
            _ => _outrosReceita,
        };

        Suggest(description, TransactionType.Income).Should().Be(expected.Id);
    }

    [Fact]
    public void Suggest_DeveClassificarEstornoDeCompraComoOutrosReceita_MesmoCitandoOIfood()
    {
        // "IFD" pertenceria a Alimentação, mas o estorno é um crédito e Alimentação só existe para despesa
        Suggest("ESTORNO DE COMPRA DÉBITO - IFD D", TransactionType.Income).Should().Be(_outrosReceita.Id);
    }

    [Fact]
    public void Suggest_NaoDeveUsarCategoriaDeOutroTipo()
    {
        // Receita com palavra de supermercado: não há "Alimentação" de receita
        Suggest("SUPERMERCADO BOM", TransactionType.Income).Should().BeNull();
        // Despesa com palavra de salário: não há "Salário" de despesa
        Suggest("SALARIO EMPRESA", TransactionType.Expense).Should().BeNull();
    }

    // ── Palavra inteira, nunca pedaço de texto ───────────────────────────────

    [Theory]
    [InlineData("COMPRA 1099 LOJA XYZ")]
    [InlineData("BARBEARIA DO ZE")]
    [InlineData("PIX ENVIADO - PRIME AXIS")]
    [InlineData("ACME COMERCIO")]
    [InlineData("COMPRA NO DEBITO 12/11 1234")]
    public void Suggest_NaoDeveSugerir_QuandoNenhumaPalavraCasaPorInteiro(string description) =>
        Suggest(description).Should().BeNull();

    [Theory]
    [InlineData("MERCADO LIVRE*PEDIDO123")]
    [InlineData("MERCADOLIVRE")]
    [InlineData("MERCADO PAGO")]
    [InlineData("MERCADOPAGO*LOJA")]
    public void Suggest_NaoDeveSugerir_ParaMarketplacesEGateways(string description) =>
        Suggest(description).Should().BeNull();

    [Fact]
    public void Suggest_DeveCasarOInicioDaPalavra_QuandoOTermoTerminaComAsterisco()
    {
        // "ifd*" casa com "IFD" e com "IFDXYZ" (início de palavra), mas "restaurante*" não casa no meio
        Suggest("IFDXYZ").Should().Be(_alimentacao.Id);
        Suggest("MEGARESTAURANTE").Should().BeNull();
    }

    [Fact]
    public void Suggest_DeveExigirPalavrasJuntasENaOrdem_NosTermosCompostos()
    {
        Suggest("UBER EATS").Should().Be(_alimentacao.Id);
        // "eats" sozinho e fora de ordem não formam "uber eats": cai em "uber" (transporte)
        Suggest("EATS UBER").Should().Be(_transporte.Id);
    }

    [Fact]
    public void Suggest_DeveIgnorarAcentosECaixa()
    {
        Suggest("FARMÁCIA SÃO JOÃO").Should().Be(_saude.Id);
        Suggest("farmacia sao joao").Should().Be(_saude.Id);
    }

    // ── Categorias que não existem para o usuário ────────────────────────────

    [Fact]
    public void Suggest_DeveCairNoProximoGrupo_QuandoACategoriaDoGrupoNaoExiste()
    {
        // "IFD*" é Alimentação; sem essa categoria, nada mais casa: sem sugestão
        var semAlimentacao = All().Where(c => c.Id != _alimentacao.Id).ToList();

        CategoryKeywords.Suggest("IFD*DVINO EMPORIO", TransactionType.Expense, semAlimentacao).Should().BeNull();
    }

    [Fact]
    public void Suggest_DeveUsarOGrupoSeguinte_QuandoOPrimeiroNaoTemCategoriaDoTipo()
    {
        // Só existe "Alimentação" de despesa; para um crédito com "estorno" o grupo seguinte (Outros) é que vale
        var categorias = new List<Category> { _alimentacao, _outrosReceita };

        CategoryKeywords.Suggest("ESTORNO IFD", TransactionType.Income, categorias).Should().Be(_outrosReceita.Id);
    }

    [Fact]
    public void Suggest_DeveReconhecerCategoriaPeloNomeSemAcentoECaixa()
    {
        var categorias = new List<Category> { Cat("ALIMENTAÇÃO E BEBIDAS") };

        CategoryKeywords.Suggest("PADARIA", TransactionType.Expense, categorias).Should().Be(categorias[0].Id);
    }

    [Fact]
    public void Suggest_DeveEscolherAPrimeiraCategoriaDoTipoQuandoHaMaisDeUma()
    {
        var primeira = Cat("Alimentação");
        var segunda = Cat("Alimentação fora de casa");

        CategoryKeywords.Suggest("PADARIA", TransactionType.Expense, [primeira, segunda]).Should().Be(primeira.Id);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("***")]
    public void Suggest_DeveRetornarNulo_QuandoNaoHaTexto(string? description) =>
        CategoryKeywords.Suggest(description!, TransactionType.Expense, All()).Should().BeNull();

    [Fact]
    public void Suggest_DeveRetornarNulo_QuandoNaoHaCategorias() =>
        CategoryKeywords.Suggest("SUPERMERCADO", TransactionType.Expense, []).Should().BeNull();
}
