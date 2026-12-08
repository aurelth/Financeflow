using Anthropic.SDK;
using Anthropic.SDK.Messaging;
using FinanceFlow.Application.Common.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace FinanceFlow.Infrastructure.AI;

public class AnthropicService : IAnthropicService
{
    private readonly AnthropicClient _client;
    private readonly string _model;
    private readonly int _maxTokens;
    private readonly ILogger<AnthropicService> _logger;

    public AnthropicService(IConfiguration configuration, ILogger<AnthropicService> logger)
    {
        _logger = logger;
        var apiKey = configuration["Anthropic:ApiKey"]
            ?? throw new InvalidOperationException("Anthropic:ApiKey não configurada.");
        _model = configuration["Anthropic:Model"] ?? "claude-sonnet-5-5";
        _maxTokens = int.TryParse(configuration["Anthropic:MaxTokens"], out var mt) ? mt : 4096;
        _client = new AnthropicClient(apiKey);
    }

    public async Task<string> SendMessageAsync(
        string systemPrompt,
        string userMessage,
        CancellationToken cancellationToken = default)
    {
        _logger.LogInformation("Enviando mensagem para a API Anthropic.");

        var parameters = new MessageParameters
        {
            Model = _model,
            MaxTokens = _maxTokens,
            OutputConfig = new OutputConfig { Effort = ThinkingEffort.low },
            System = [new SystemMessage(systemPrompt)],
            Messages =
            [
                new Message(RoleType.User, userMessage)
            ]
        };

        var response = await _client.Messages.GetClaudeMessageAsync(parameters, cancellationToken);

        _logger.LogInformation("Resposta recebida da API Anthropic.");

        return ReadText(response);
    }

    public async Task<string> SendMessageWithImagesAsync(
        string systemPrompt,
        string userMessage,
        IReadOnlyList<AiImage> images,
        CancellationToken cancellationToken = default)
    {
        _logger.LogInformation("Enviando mensagem com {Count} imagem(ns) para a API Anthropic.", images.Count);

        var content = new List<ContentBase>();
        foreach (var image in images)
        {
            content.Add(new ImageContent
            {
                Source = new ImageSource
                {
                    MediaType = image.MediaType,
                    Data = Convert.ToBase64String(image.Data),
                },
            });
        }

        content.Add(new TextContent { Text = userMessage });

        var parameters = new MessageParameters
        {
            Model = _model,
            MaxTokens = _maxTokens,
            // Sem Temperature: os modelos novos (Sonnet 5.x) rejeitam temperature, top_p e top_k
            OutputConfig = new OutputConfig { Effort = ThinkingEffort.low },
            System = [new SystemMessage(systemPrompt)],
            Messages = [new Message { Role = RoleType.User, Content = content }],
        };

        var response = await _client.Messages.GetClaudeMessageAsync(parameters, cancellationToken);

        _logger.LogInformation("Resposta recebida da API Anthropic.");

        return ReadText(response);
    }

    // Os modelos novos pensam por padrão: a resposta pode começar com um bloco de raciocínio (thinking) e o raciocínio
    // conta no limite de MaxTokens. Por isso o esforço é baixo (basta para extrair lançamentos e responder perguntas
    // curtas) e o texto vem só dos blocos de texto, nunca do primeiro bloco da resposta.
    private string ReadText(MessageResponse response)
    {
        var text = response.Content.OfType<TextContent>().FirstOrDefault()?.Text;

        if (string.IsNullOrEmpty(text))
            _logger.LogWarning("Resposta da API Anthropic sem texto (stop_reason: {StopReason}).", response.StopReason);

        return text ?? string.Empty;
    }
}
