using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace FinanceFlow.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddSubcategoryToImportRules : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "SubcategoryId",
                table: "CategoryRules",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "SuggestedSubcategoryId",
                table: "BankImportTransactions",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_CategoryRules_SubcategoryId",
                table: "CategoryRules",
                column: "SubcategoryId");

            migrationBuilder.CreateIndex(
                name: "IX_BankImportTransactions_SuggestedSubcategoryId",
                table: "BankImportTransactions",
                column: "SuggestedSubcategoryId");

            migrationBuilder.AddForeignKey(
                name: "FK_BankImportTransactions_Subcategories_SuggestedSubcategoryId",
                table: "BankImportTransactions",
                column: "SuggestedSubcategoryId",
                principalTable: "Subcategories",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_CategoryRules_Subcategories_SubcategoryId",
                table: "CategoryRules",
                column: "SubcategoryId",
                principalTable: "Subcategories",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_BankImportTransactions_Subcategories_SuggestedSubcategoryId",
                table: "BankImportTransactions");

            migrationBuilder.DropForeignKey(
                name: "FK_CategoryRules_Subcategories_SubcategoryId",
                table: "CategoryRules");

            migrationBuilder.DropIndex(
                name: "IX_CategoryRules_SubcategoryId",
                table: "CategoryRules");

            migrationBuilder.DropIndex(
                name: "IX_BankImportTransactions_SuggestedSubcategoryId",
                table: "BankImportTransactions");

            migrationBuilder.DropColumn(
                name: "SubcategoryId",
                table: "CategoryRules");

            migrationBuilder.DropColumn(
                name: "SuggestedSubcategoryId",
                table: "BankImportTransactions");
        }
    }
}
