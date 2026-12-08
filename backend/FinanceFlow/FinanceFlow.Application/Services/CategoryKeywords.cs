using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Enums;

namespace FinanceFlow.Application.Services;

/// <summary>
/// Palavras-chave que sugerem a categoria de uma linha do extrato quando o usuário ainda não ensinou nada ao sistema.
/// A busca é por palavra inteira (ou início de palavra, quando o termo termina com "*"), nunca por pedaço de texto:
/// "99" casa com "99 POP", mas não com "R$ 1.099"; "bar" casa com "BAR DO ZE", mas não com "BARBEARIA".
/// Termos com mais de uma palavra ("uber eats") só casam quando as palavras aparecem juntas e nessa ordem.
/// </summary>
public static class CategoryKeywords
{
    /// <summary>Descrição que não deve receber sugestão nenhuma (marketplaces e gateways: o que se compra varia).</summary>
    private static readonly string[] NoSuggestion =
    [
        "mercado livre", "mercadolivre", "mercado pago", "mercadopago",
    ];

    // Plataformas de viagem, hospedagem e companhias aéreas. Valem para "Viagem" e, se o usuário não enxerga essa
    // categoria, caem em "Lazer" (o grupo seguinte), como era antes de "Viagem" existir.
    private static readonly string[] TravelTerms =
    [
        // plataformas, agências e seguros
        "airbnb", "booking", "decolar", "hurb", "expedia", "trivago", "kayak", "agoda", "hostelworld", "vrbo",
        "despegar", "viajanet", "voopter", "maxmilhas", "123milhas", "skyscanner", "momondo", "trip com", "cvc",
        "azul viagens", "submarino viagens", "agencia de viagens", "turismo", "excursao*", "excursoes",
        "cruzeiro*", "msc cruzeiros", "costa cruzeiros", "seguro viagem", "assist card", "viagem", "viagens",
        // hospedagem
        "hotel*", "hoteis", "pousada*", "hostel*", "resort*", "hospedagem", "hospedagens", "hospedaria*",
        "chale", "chales", "albergue*",
        // companhias aéreas e passagens
        "linhas aereas", "passagem aerea", "passagens aereas", "airlines", "airways", "latam", "gol linhas",
        "voegol", "voeazul", "azul linhas", "avianca", "voepass", "passaredo", "tap air", "tap portugal",
        "jetsmart", "sky airline", "flybondi", "aerolineas", "aeromexico", "klm", "lufthansa", "iberia",
        "emirates", "ryanair", "easyjet", "vueling", "air france", "air canada", "copa air",
    ];

    // Ordem importa: o primeiro grupo que casa E tem categoria do tipo da linha vence.
    // A chave é um trecho do nome (sem acento) da categoria padrão que recebe a sugestão.
    private static readonly (string Category, string[] Terms)[] Groups =
    [
        ("alimentacao",
        [
            "ifd*", "ifood*", "rappi", "uber eats", "ubereats", "99 food", "99food", "aiqfome",
            "mercado", "mercadinho*", "mercadao", "supermercado*", "hipermercado*", "mercearia*", "minimercado*", "mini mercado",
            "restaurante*", "restaurant", "lanche*", "lanchonete*", "padaria*", "panificadora*",
            "pizza*", "pizzaria*", "hamburguer*", "hamburgueria*", "burger*", "burguer*", "sushi*",
            "churrasco*", "churrascaria*", "espetinho*", "pastel*", "pastelaria*", "tapioca*", "empada*",
            "acougue*", "hortifruti*", "sacolao", "sorvete*", "sorveteria*", "acai*", "cafe", "cafeteria*",
            "coffee", "confeitaria*", "doceria*", "salgado*", "marmita*", "marmitaria*", "bistro", "cantina",
            "grill", "food*", "emporio*", "adega*", "cervejaria*", "choperia*",
            "atacadao", "assai", "atacadista*", "carrefour", "angeloni", "giassi", "bistek", "komprao",
            "pao de acucar", "condor", "zaffari", "sams club", "makro",
            "mc donalds", "mcdonalds", "burger king", "bobs", "subway", "starbucks", "outback", "habibs",
            "madero", "spoleto", "kfc", "dominos", "dunkin", "cacau show", "kopenhagen", "brasil cacau",
        ]),
        ("transporte",
        [
            "uber", "99", "99pop", "99app", "99taxi", "taxi*", "cabify", "indriver", "onibus", "metro",
            "combustivel", "combustiveis", "gasolina", "etanol", "posto", "postos", "shell", "ipiranga",
            "petrobras", "br mania", "estacionamento*", "estapar", "pedagio*", "sem parar", "semparar",
            "conectcar", "veloe", "bilhete unico", "cptm", "buser", "clickbus", "flixbus",
            "localiza", "movida", "unidas", "detran*", "ipva", "lava jato", "lava rapido", "lavajato",
            "mecanica*", "auto pecas", "autopecas", "borracharia*", "tembici",
        ]),
        ("saude",
        [
            "farmacia*", "drogaria*", "drogasil", "droga raia", "raia", "pague menos", "panvel", "ultrafarma",
            "hospital*", "clinica*", "medico*", "laboratorio*", "exame*", "dasa", "fleury", "delboni", "sabin",
            "unimed", "amil", "hapvida", "notredame", "sulamerica", "bradesco saude", "plano de saude",
            "odonto*", "dentista*", "psicolog*", "fisioterap*", "nutricionista*",
            "smart fit", "smartfit", "bluefit", "bio ritmo", "academia*", "optica*", "otica*", "oculos",
        ]),
        ("educacao",
        [
            "escola*", "colegio*", "faculdade*", "universidade*", "curso*", "livro*", "livraria*", "papelaria*",
            "furb", "unisul", "uninter", "unip", "anhanguera", "estacio", "senac", "senai",
            "udemy", "alura", "coursera", "hotmart", "duolingo", "rocketseat", "platzi", "domestika",
            "pluralsight", "kumon", "wizard", "ccaa", "fisk", "saraiva",
        ]),
        ("viage", TravelTerms),
        ("lazer",
        [
            "cinema*", "cinemark", "kinoplex", "teatro*", "netflix", "spotify", "steam*", "jogo*",
            "ingresso*", "sympla", "eventim", "ticketmaster",
            "show", "shows", "balada*", "bar", "bares", "pub", "boteco*", "clube*", "parque*", "disney*",
            "hbo", "hbomax", "prime video", "primevideo", "youtube", "deezer", "tidal", "playstation", "xbox",
            "nintendo", "epic games", "globoplay", "paramount", "apple tv", "crunchyroll", "twitch", "boliche*",
            .. TravelTerms,
        ]),
        ("moradia",
        [
            "aluguel", "alugueis", "condominio*", "luz", "agua", "energia*", "internet", "telefone*",
            "celesc", "samae", "casan", "copel", "cemig", "enel", "cpfl", "equatorial", "sabesp", "comgas",
            "ultragaz", "liquigas", "supergasbras", "gas natural", "claro", "vivo", "tim", "oi fibra",
            "brisanet", "iptu", "seguro residencial", "imobiliaria*", "leroy merlin", "telhanorte", "tok stok",
            "madeiramadeira", "ferragem", "ferragens", "material de construcao", "diarista*", "faxina*",
        ]),
        ("vestuario",
        [
            "roupa*", "calcado*", "tenis", "camisa*", "calca*", "vestido*", "sapato*", "moda*", "boutique*",
            "lingerie*", "renner", "riachuelo", "marisa", "zara", "hering", "dafiti", "zattini", "netshoes",
            "centauro", "nike", "adidas", "puma", "arezzo", "havaianas", "shein",
        ]),
        ("tecnologia",
        [
            "apple", "icloud", "google", "microsoft", "adobe", "figma", "notion", "jetbrains", "github",
            "gitlab", "openai", "anthropic", "claude", "chatgpt", "vercel", "netlify", "cloudflare",
            "digitalocean", "hostinger", "godaddy", "namecheap", "locaweb", "hostgator", "registro br",
            "aws", "amazon web", "azure", "dropbox", "zoom", "slack", "canva", "sentry", "better stack",
            "sendgrid", "twilio", "kabum", "pichau", "terabyteshop", "fastshop", "samsung", "xiaomi",
            "dell", "lenovo", "logitech",
        ]),
        // Despesas sem categoria própria (tarifas, impostos, taxas) e créditos que devolvem dinheiro (estornos)
        ("outros",
        [
            "tarifa*", "anuidade*", "iof", "juros", "multa*", "taxa", "taxas", "imposto*", "darf",
            "policia federal", "receita federal", "cartorio*", "saque*", "pacote de servicos",
            "estorno*", "estornado", "estornada", "devolucao*", "reembolso*", "chargeback", "cashback",
        ]),
        ("salario",
        [
            "salario*", "folha", "pro labore", "prolabore", "decimo terceiro", "13o salario", "ferias",
            "adiantamento salarial",
        ]),
        ("investimentos",
        [
            "rendimento*", "rend", "rentabilidade*", "dividendo*", "jcp", "juros sobre capital", "resgate*",
            "cdb", "lci", "lca", "tesouro", "aplic aut", "fii", "b3",
        ]),
        ("freelance",
        [
            "freela*", "freelancer*", "honorario*",
        ]),
    ];

    private sealed record Term(string[] Words, bool PrefixOnLastWord);

    private static readonly Term[] NoSuggestionTerms = NoSuggestion.Select(Parse).ToArray();

    private static readonly (string Category, Term[] Terms)[] ParsedGroups =
        Groups.Select(g => (g.Category, g.Terms.Select(Parse).ToArray())).ToArray();

    /// <summary>
    /// Categoria sugerida pelas palavras-chave, entre as categorias que o usuário pode ver e que são do tipo da linha.
    /// Devolve null quando nada casa (ou quando casa só com grupos que não existem para o tipo da linha).
    /// </summary>
    public static Guid? Suggest(string description, TransactionType type, IReadOnlyCollection<Category> categories)
    {
        var tokens = TextTokens.Split(description);
        if (tokens.Count == 0)
            return null;

        if (NoSuggestionTerms.Any(term => Matches(tokens, term)))
            return null;

        foreach (var (categoryKey, terms) in ParsedGroups)
        {
            if (!terms.Any(term => Matches(tokens, term)))
                continue;

            var category = categories.FirstOrDefault(c =>
                c.Type == type &&
                TextTokens.RemoveAccents(c.Name.ToLowerInvariant()).Contains(categoryKey));

            if (category is not null)
                return category.Id;
        }

        return null;
    }

    private static Term Parse(string raw)
    {
        var words = raw.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var prefix = words[^1].EndsWith('*');
        if (prefix)
            words[^1] = words[^1][..^1];

        return new Term(words, prefix);
    }

    private static bool Matches(List<string> tokens, Term term)
    {
        var length = term.Words.Length;

        for (var start = 0; start + length <= tokens.Count; start++)
        {
            var ok = true;

            for (var k = 0; k < length && ok; k++)
            {
                var token = tokens[start + k];
                var word = term.Words[k];
                var isLast = k == length - 1;

                ok = isLast && term.PrefixOnLastWord
                    ? token.StartsWith(word, StringComparison.Ordinal)
                    : token == word;
            }

            if (ok)
                return true;
        }

        return false;
    }
}
