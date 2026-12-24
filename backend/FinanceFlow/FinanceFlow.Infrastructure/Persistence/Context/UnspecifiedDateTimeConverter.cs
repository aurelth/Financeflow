using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace FinanceFlow.Infrastructure.Persistence.Context;

/// <summary>
/// Grava e lê <see cref="DateTime"/> sem fuso, com o mesmo dia e a mesma hora. O Npgsql recusa um valor
/// Kind = Utc numa coluna "timestamp without time zone", então o Kind é retirado antes de gravar.
/// Não converte horário: quem grava já usa UTC.
/// </summary>
public class UnspecifiedDateTimeConverter() : ValueConverter<DateTime, DateTime>(
    value => DateTime.SpecifyKind(value, DateTimeKind.Unspecified),
    value => DateTime.SpecifyKind(value, DateTimeKind.Unspecified));
