using FinanceFlow.Application.Common.Exceptions;
using FinanceFlow.Application.Services;
using FinanceFlow.Domain.Entities;
using FinanceFlow.Domain.Interfaces;
using MediatR;

namespace FinanceFlow.Application.UseCases.Imports.Commands.DeleteImport;

/// <summary>
/// Exclui a importação. Quando ela já foi confirmada, os lançamentos que ela criou saem junto (soft delete):
/// sem isso, importar o mesmo extrato de novo marcaria todas as linhas como duplicadas dos lançamentos antigos.
/// Transferências vinculadas têm o vínculo desfeito e a outra ponta continua como transferência pendente,
/// do mesmo jeito que acontece ao excluir um lançamento avulso. As regras de categoria aprendidas permanecem.
/// </summary>
public class DeleteImportCommandHandler(
    IBankImportRepository bankImportRepository,
    ITransactionRepository transactionRepository,
    ITransferRepository transferRepository,
    IDashboardCacheInvalidator dashboardCacheInvalidator)
    : IRequestHandler<DeleteImportCommand>
{
    public async Task Handle(
        DeleteImportCommand request,
        CancellationToken cancellationToken)
    {
        var bankImport = await bankImportRepository.GetByIdAsync(
            request.ImportId, request.UserId, cancellationToken);

        if (bankImport is null)
            throw new NotFoundException("Importação não encontrada.");

        var createdIds = bankImport.Transactions
            .Where(t => t.TransactionId.HasValue)
            .Select(t => t.TransactionId!.Value)
            .Distinct()
            .ToList();

        // Primeiro os lançamentos, depois a importação: se algo falhar no meio, a importação ainda existe
        // (e ainda aponta para os lançamentos) e o usuário pode tentar excluir de novo
        if (createdIds.Count > 0)
            await DeleteCreatedTransactionsAsync(request.UserId, createdIds, cancellationToken);

        await bankImportRepository.DeleteAsync(
            request.ImportId, request.UserId, cancellationToken);
    }

    private async Task DeleteCreatedTransactionsAsync(
        Guid userId,
        List<Guid> ids,
        CancellationToken cancellationToken)
    {
        // Só os que ainda existem: o que o usuário já excluiu à mão não volta e não precisa ser tocado
        var transactions = await transactionRepository.GetByIdsAsync(userId, ids, cancellationToken);
        if (transactions.Count == 0)
            return;

        var now = DateTime.UtcNow;
        var linksToRemove = new Dictionary<Guid, TransferLink>();

        foreach (var transaction in transactions)
        {
            var link = transaction.LinkAsOut ?? transaction.LinkAsIn;
            if (link is not null)
            {
                // Só a chave importa para apagar o vínculo. Um "esqueleto" evita arrastar para o rastreamento
                // o grafo carregado na leitura (as pontas da transferência, atualizadas à parte)
                linksToRemove.TryAdd(link.Id, new TransferLink
                {
                    Id = link.Id,
                    UserId = link.UserId,
                    OutTransactionId = link.OutTransactionId,
                    InTransactionId = link.InTransactionId,
                });
            }

            transaction.DeletedAt = now;
        }

        // O vínculo sai no mesmo SaveChanges da exclusão
        foreach (var link in linksToRemove.Values)
            transferRepository.RemoveLink(link);

        await transactionRepository.UpdateRangeAsync(transactions, cancellationToken);

        await dashboardCacheInvalidator.InvalidateAsync(
            userId, transactions.Select(t => t.Date), cancellationToken);
    }
}
