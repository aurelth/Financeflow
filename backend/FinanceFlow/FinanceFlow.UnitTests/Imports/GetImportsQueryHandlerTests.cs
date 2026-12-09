using FinanceFlow.Application.UseCases.Imports.Queries.GetImports;
using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Enums;
using FinanceFlow.Domain.Interfaces;
using FluentAssertions;
using Moq;

namespace FinanceFlow.UnitTests.Imports;

public class GetImportsQueryHandlerTests
{
    private static readonly Guid UserId = Guid.NewGuid();

    [Fact]
    public async Task Handle_DeveDevolverOHistoricoComBancoPeriodoENomeDoUsuario()
    {
        var conta = new Account { Id = Guid.NewGuid(), Name = "Itaú" };
        var comNome = new BankImport
        {
            Id = Guid.NewGuid(),
            UserId = UserId,
            FileName = "colado-20261208-2248.ofx",
            BankName = "Itaú",
            CustomName = "Itaú outubro",
            Status = BankImportStatus.Completed,
            AccountId = conta.Id,
            Account = conta,
            StatementStart = new DateTime(2026, 10, 1),
            StatementEnd = new DateTime(2026, 10, 31),
        };
        var semNome = new BankImport
        {
            Id = Guid.NewGuid(),
            UserId = UserId,
            FileName = "extrato.csv",
            Status = BankImportStatus.Pending,
            AccountId = conta.Id,
            Account = conta,
        };

        var repository = new Mock<IBankImportRepository>();
        repository.Setup(r => r.GetAllByUserAsync(UserId, default)).ReturnsAsync([comNome, semNome]);

        var result = (await new GetImportsQueryHandler(repository.Object)
            .Handle(new GetImportsQuery(UserId), default)).ToList();

        result.Should().HaveCount(2);

        result[0].BankName.Should().Be("Itaú");
        result[0].CustomName.Should().Be("Itaú outubro");
        result[0].StatementStart.Should().Be(new DateTime(2026, 10, 1));
        result[0].StatementEnd.Should().Be(new DateTime(2026, 10, 31));
        result[0].FileName.Should().Be("colado-20261208-2248.ofx");
        result[0].AccountName.Should().Be("Itaú");

        result[1].BankName.Should().BeNull();
        result[1].CustomName.Should().BeNull();
        result[1].StatementStart.Should().BeNull();
        result[1].StatementEnd.Should().BeNull();
    }
}
