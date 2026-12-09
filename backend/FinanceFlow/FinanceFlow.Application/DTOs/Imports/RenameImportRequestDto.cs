namespace FinanceFlow.Application.DTOs.Imports;

/// <summary>Nome que o usuário dá à importação no histórico. Vazio volta ao nome padrão.</summary>
public record RenameImportRequestDto(string? Name);
