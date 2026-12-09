using FinanceFlow.Domain.Entities;
using FluentAssertions;

namespace FinanceFlow.UnitTests.CategoryRules;

public class CategoryRuleTests
{
    [Fact]
    public void Create_DeveIniciarComUmaConfirmacao()
    {
        var userId = Guid.NewGuid();
        var categoryId = Guid.NewGuid();

        var rule = CategoryRule.Create(userId, TransactionType.Expense, "mercado extra", categoryId);

        rule.UserId.Should().Be(userId);
        rule.Key.Should().Be("mercado extra");
        rule.Type.Should().Be(TransactionType.Expense);
        rule.CategoryId.Should().Be(categoryId);
        rule.HitCount.Should().Be(1);
    }

    [Fact]
    public void Reinforce_DeveSomarConfirmacoes_QuandoACategoriaEAMesma()
    {
        var categoryId = Guid.NewGuid();
        var rule = CategoryRule.Create(Guid.NewGuid(), TransactionType.Expense, "uber trip", categoryId);

        rule.Reinforce(categoryId, 3);

        rule.CategoryId.Should().Be(categoryId);
        rule.HitCount.Should().Be(4);
    }

    [Fact]
    public void Reinforce_DeveTrocarACategoriaERecomecarAContagem_QuandoOUsuarioMuda()
    {
        var rule = CategoryRule.Create(Guid.NewGuid(), TransactionType.Expense, "uber trip", Guid.NewGuid());
        rule.Reinforce(rule.CategoryId, 4);
        var newCategory = Guid.NewGuid();

        rule.Reinforce(newCategory);

        rule.CategoryId.Should().Be(newCategory);
        rule.HitCount.Should().Be(1);
    }

    [Fact]
    public void Create_DeveGuardarASubcategoria_QuandoInformada()
    {
        var subcategoryId = Guid.NewGuid();

        var rule = CategoryRule.Create(
            Guid.NewGuid(), TransactionType.Expense, "imobiliaria sol", Guid.NewGuid(), subcategoryId: subcategoryId);

        rule.SubcategoryId.Should().Be(subcategoryId);
    }

    [Fact]
    public void Create_NaoDeveTerSubcategoria_QuandoSoACategoriaFoiEscolhida()
    {
        var rule = CategoryRule.Create(Guid.NewGuid(), TransactionType.Expense, "imobiliaria sol", Guid.NewGuid());

        rule.SubcategoryId.Should().BeNull();
    }

    [Fact]
    public void Reinforce_DeveSomarConfirmacoes_QuandoCategoriaESubcategoriaSaoAsMesmas()
    {
        var categoryId = Guid.NewGuid();
        var subcategoryId = Guid.NewGuid();
        var rule = CategoryRule.Create(
            Guid.NewGuid(), TransactionType.Expense, "imobiliaria sol", categoryId, subcategoryId: subcategoryId);

        rule.Reinforce(categoryId, 2, subcategoryId);

        rule.SubcategoryId.Should().Be(subcategoryId);
        rule.HitCount.Should().Be(3);
    }

    [Fact]
    public void Reinforce_DeveRecomecarAContagem_QuandoSoASubcategoriaMuda()
    {
        var categoryId = Guid.NewGuid();
        var rule = CategoryRule.Create(
            Guid.NewGuid(), TransactionType.Expense, "imobiliaria sol", categoryId, subcategoryId: Guid.NewGuid());
        rule.Reinforce(categoryId, 4, rule.SubcategoryId);
        var newSubcategory = Guid.NewGuid();

        rule.Reinforce(categoryId, 1, newSubcategory);

        rule.CategoryId.Should().Be(categoryId);
        rule.SubcategoryId.Should().Be(newSubcategory);
        rule.HitCount.Should().Be(1);
    }

    [Fact]
    public void Reinforce_DeveEsquecerASubcategoria_QuandoOUsuarioVoltaParaSoACategoria()
    {
        var categoryId = Guid.NewGuid();
        var rule = CategoryRule.Create(
            Guid.NewGuid(), TransactionType.Expense, "imobiliaria sol", categoryId, subcategoryId: Guid.NewGuid());

        rule.Reinforce(categoryId);

        rule.SubcategoryId.Should().BeNull();
        rule.HitCount.Should().Be(1);
    }

    [Fact]
    public void Reinforce_DeveTrocarCategoriaESubcategoriaJuntas()
    {
        var rule = CategoryRule.Create(
            Guid.NewGuid(), TransactionType.Expense, "imobiliaria sol", Guid.NewGuid(), subcategoryId: Guid.NewGuid());
        var newCategory = Guid.NewGuid();
        var newSubcategory = Guid.NewGuid();

        rule.Reinforce(newCategory, 1, newSubcategory);

        rule.CategoryId.Should().Be(newCategory);
        rule.SubcategoryId.Should().Be(newSubcategory);
    }
}
