import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import ImportsPage from '@/features/imports/pages/ImportsPage'
import type { BankImportDto } from '@/features/imports/types/imports.types'
import type { Account } from '@/features/accounts/types/account.types'
import { toast } from 'sonner'
import { makeAccount, nubank } from './../accounts/fixtures'
import { chooseOption } from '../selectOption'

vi.mock('react-i18next', async () => (await import('../ptBRI18nMock')).ptBRI18nMock)

vi.mock('sonner', () => ({
    toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}))

let mockAccounts: Account[] = []
vi.mock('@/features/accounts/api/useAccounts', () => ({
    useAccounts: () => ({ data: mockAccounts }),
}))

const mockNavigate = vi.fn()
const mockUploadMutate = vi.fn()
const mockDeleteMutate = vi.fn()
const mockRefetch = vi.fn()

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom')
    return { ...actual, useNavigate: () => mockNavigate }
})

// Lista mutável para controlar dados por teste
let mockImportsList: BankImportDto[] = []

vi.mock('@/features/imports/api/useImports', () => ({
    useImports: () => ({ data: mockImportsList, isLoading: false, refetch: mockRefetch }),
    useUploadOFX: () => ({ mutate: mockUploadMutate, isPending: false }),
    useDeleteImport: () => ({ mutate: mockDeleteMutate, isPending: false }),
}))

const mockImports: BankImportDto[] = [
    {
        id: 'imp-1',
        fileName: 'extrato-janeiro.ofx',
        status: 'Completed',
        totalRecords: 5,
        imported: 4,
        duplicates: 1,
        errors: 0,
        errorMessage: null,
        createdAt: '2026-01-15T10:00:00',
    },
    {
        id: 'imp-2',
        fileName: 'extrato-fevereiro.ofx',
        status: 'Pending',
        totalRecords: 3,
        imported: 0,
        duplicates: 0,
        errors: 0,
        errorMessage: null,
        createdAt: '2026-02-10T08:00:00',
    },
]

const renderPage = () => {
    const qc = new QueryClient()
    return render(
        <QueryClientProvider client={qc}>
            <MemoryRouter>
                <ImportsPage />
            </MemoryRouter>
        </QueryClientProvider>
    )
}

describe('ImportsPage', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        mockDeleteMutate.mockReset()
        mockImportsList = [...mockImports] // Reset da lista antes de cada teste
        mockAccounts = [makeAccount()]
    })

    it('deve renderizar o título da página', () => {
        renderPage()
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Importar extrato')
    })

    it('deve exibir a zona de upload', () => {
        renderPage()
        expect(screen.getByText('Arraste o arquivo OFX aqui')).toBeInTheDocument()
    })

    it('deve exibir o histórico de importações', () => {
        renderPage()
        expect(screen.getByText('extrato-janeiro.ofx')).toBeInTheDocument()
        expect(screen.getByText('extrato-fevereiro.ofx')).toBeInTheDocument()
    })

    it('deve exibir o status correto para cada importação', () => {
        renderPage()
        expect(screen.getByText('Concluído')).toBeInTheDocument()
        expect(screen.getByText('Pendente')).toBeInTheDocument()
    })

    it('deve exibir o total de transações de cada importação', () => {
        renderPage()
        expect(screen.getByText(/5 transações/)).toBeInTheDocument()
        expect(screen.getByText(/3 transações/)).toBeInTheDocument()
    })

    it('deve exibir botão "Ver preview" para importações Completed e Pending', () => {
        renderPage()
        const previewButtons = screen.getAllByRole('button', { name: /ver preview/i })
        expect(previewButtons).toHaveLength(2)
    })

    it('deve navegar para preview ao clicar em "Ver preview"', async () => {
        renderPage()
        const user = userEvent.setup()

        const previewButtons = screen.getAllByRole('button', { name: /ver preview/i })
        await user.click(previewButtons[0])

        expect(mockNavigate).toHaveBeenCalledWith('/imports/imp-1/preview')
    })

    it('deve exibir resumo de importadas e duplicadas para importações concluídas', () => {
        renderPage()
        expect(screen.getByText(/4 importadas/)).toBeInTheDocument()
        expect(screen.getByText(/1 duplicadas/)).toBeInTheDocument()
    })

    it('deve exibir estado vazio quando não há importações', () => {
        mockImportsList = []
        renderPage()
        expect(screen.getByText('Nenhuma importação encontrada')).toBeInTheDocument()
    })

    it('deve exibir erro ao selecionar arquivo não OFX', async () => {
        renderPage()

        const input = document.getElementById('ofx-input') as HTMLInputElement
        const file = new File(['csv,data'], 'extrato.csv', { type: 'text/csv' })

        // Dispara evento diretamente pois o input está hidden
        Object.defineProperty(input, 'files', { value: [file], configurable: true })
        input.dispatchEvent(new Event('change', { bubbles: true }))

        await waitFor(() => {
            expect(screen.getByText('Apenas arquivos .ofx são suportados.')).toBeInTheDocument()
        })
    })

    it('deve exibir arquivo selecionado ao escolher OFX válido', async () => {
        renderPage()
        const user = userEvent.setup()

        const input = document.getElementById('ofx-input') as HTMLInputElement
        const file = new File(['ofx content'], 'extrato.ofx', { type: 'application/octet-stream' })

        await user.upload(input, file)

        await waitFor(() => {
            expect(screen.getByText('extrato.ofx')).toBeInTheDocument()
            expect(screen.getByRole('button', { name: /enviar/i })).toBeInTheDocument()
        })
    })

    it('deve chamar upload ao clicar em enviar', async () => {
        renderPage()
        const user = userEvent.setup()

        const input = document.getElementById('ofx-input') as HTMLInputElement
        const file = new File(['ofx content'], 'extrato.ofx', { type: 'application/octet-stream' })

        await user.upload(input, file)

        await waitFor(() => {
            expect(screen.getByRole('button', { name: /enviar/i })).toBeInTheDocument()
        })

        await user.click(screen.getByRole('button', { name: /enviar/i }))

        expect(mockUploadMutate).toHaveBeenCalledWith({ file, accountId: undefined }, expect.any(Object))
    })

    describe('escolha da conta no upload', () => {
        const selectFile = async (user: ReturnType<typeof userEvent.setup>) => {
            const input = document.getElementById('ofx-input') as HTMLInputElement
            const file = new File(['ofx content'], 'extrato.ofx', { type: 'application/octet-stream' })
            await user.upload(input, file)
            return file
        }

        it('não deve perguntar a conta quando o utilizador só tem uma', async () => {
            renderPage()
            const user = userEvent.setup()

            await selectFile(user)

            expect(screen.queryByText('A qual conta pertence este extrato?')).not.toBeInTheDocument()
        })

        it('deve perguntar a conta quando há mais de uma e enviar a escolhida', async () => {
            mockAccounts = [makeAccount(), nubank]
            renderPage()
            const user = userEvent.setup()

            const file = await selectFile(user)

            expect(screen.getByText('A qual conta pertence este extrato?')).toBeInTheDocument()
            await chooseOption(user, screen.getByLabelText('A qual conta pertence este extrato?'), 'acc-2')
            await user.click(screen.getByRole('button', { name: /enviar/i }))

            expect(mockUploadMutate).toHaveBeenCalledWith({ file, accountId: 'acc-2' }, expect.any(Object))
        })

        it('deve enviar sem conta quando o utilizador deixa em "Reconhecer automaticamente"', async () => {
            mockAccounts = [makeAccount(), nubank]
            renderPage()
            const user = userEvent.setup()

            const file = await selectFile(user)
            await user.click(screen.getByRole('button', { name: /enviar/i }))

            expect(mockUploadMutate).toHaveBeenCalledWith({ file, accountId: undefined }, expect.any(Object))
        })

        it.each([
            ['Recognized', 'Conta reconhecida pelo arquivo: Nubank'],
            ['Learned',    'Conta Nubank vinculada a este banco. Os próximos extratos serão reconhecidos sozinhos.'],
            ['Defaulted',  'Nenhuma conta informada — usamos Nubank. Você pode escolher outra antes de importar.'],
        ] as const)('deve avisar como a conta foi decidida (%s)', async (resolution, expectedKey) => {
            mockUploadMutate.mockImplementation((_vars, options) =>
                options.onSuccess({ id: 'imp-9', accountName: 'Nubank', accountResolution: resolution }))
            renderPage()
            const user = userEvent.setup()

            await selectFile(user)
            await user.click(screen.getByRole('button', { name: /enviar/i }))

            expect(toast.info).toHaveBeenCalledWith(expectedKey)
            expect(mockNavigate).toHaveBeenCalledWith('/imports/imp-9/preview')
        })

        it('deve mostrar o nome da conta no histórico', () => {
            mockImportsList = [{ ...mockImports[0], accountName: 'Nubank' }]
            renderPage()

            expect(screen.getByText(/5 transações · Nubank/)).toBeInTheDocument()
        })
    })

    it('deve exibir botão de excluir para cada importação', () => {
        renderPage()
        const deleteButtons = screen.getAllByTitle('Excluir importação')
        expect(deleteButtons).toHaveLength(2)
    })

    describe('exclusão de importação', () => {
        const openDialog = async (index: number) => {
            const user = userEvent.setup()
            renderPage()
            await user.click(screen.getAllByTitle('Excluir importação')[index])
            return user
        }

        it('deve pedir confirmação antes de excluir, sem chamar a API ao clicar na lixeira', async () => {
            await openDialog(0)

            expect(screen.getByRole('dialog')).toBeInTheDocument()
            expect(screen.getByRole('heading', { name: 'Excluir esta importação?' })).toBeInTheDocument()
            expect(mockDeleteMutate).not.toHaveBeenCalled()
        })

        it('deve avisar que os lançamentos criados saem junto quando a importação já foi confirmada', async () => {
            await openDialog(0)

            const dialog = screen.getByRole('dialog')
            expect(dialog).toHaveTextContent('extrato-janeiro.ofx')
            expect(dialog).toHaveTextContent('junto com os 4 lançamentos que ela criou')
            expect(dialog).toHaveTextContent('Depois disso você pode importar o arquivo de novo')
            expect(dialog).toHaveTextContent('transferência pareada')
        })

        it('deve usar o singular quando só um lançamento foi criado', async () => {
            mockImportsList = [{ ...mockImports[0], imported: 1 }]
            await openDialog(0)

            expect(screen.getByRole('dialog')).toHaveTextContent('junto com o 1 lançamento que ela criou')
        })

        it('deve dizer que nada foi criado quando a importação ainda não foi confirmada', async () => {
            await openDialog(1)

            const dialog = screen.getByRole('dialog')
            expect(dialog).toHaveTextContent('extrato-fevereiro.ofx')
            expect(dialog).toHaveTextContent('Nenhum lançamento foi criado a partir dela')
            expect(dialog).not.toHaveTextContent('transferência pareada')
        })

        it('deve fechar o diálogo sem excluir ao cancelar', async () => {
            const user = await openDialog(0)

            await user.click(screen.getByRole('button', { name: 'Cancelar' }))

            expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
            expect(mockDeleteMutate).not.toHaveBeenCalled()
        })

        it('deve excluir a importação escolhida ao confirmar', async () => {
            const user = await openDialog(1)

            await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Excluir importação' }))

            expect(mockDeleteMutate).toHaveBeenCalledTimes(1)
            expect(mockDeleteMutate.mock.calls[0][0]).toBe('imp-2')
        })

        it('deve fechar o diálogo e avisar que os lançamentos também saíram quando a importação concluída é excluída', async () => {
            mockDeleteMutate.mockImplementation((_id: string, options: { onSuccess: () => void }) => options.onSuccess())
            const user = await openDialog(0)

            await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Excluir importação' }))

            expect(mockDeleteMutate.mock.calls[0][0]).toBe('imp-1')
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
            expect(toast.success).toHaveBeenCalledWith(
                'Importação e lançamentos excluídos. Você já pode importar o arquivo de novo.',
            )
        })

        it('deve usar o aviso simples quando a importação excluída não tinha lançamentos', async () => {
            mockDeleteMutate.mockImplementation((_id: string, options: { onSuccess: () => void }) => options.onSuccess())
            const user = await openDialog(1)

            await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Excluir importação' }))

            expect(toast.success).toHaveBeenCalledWith('Importação excluída com sucesso.')
        })

        it('deve avisar o erro e fechar o diálogo quando a exclusão falha', async () => {
            mockDeleteMutate.mockImplementation((_id: string, options: { onError: () => void }) => options.onError())
            const user = await openDialog(0)

            await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Excluir importação' }))

            expect(toast.error).toHaveBeenCalledWith('Erro ao excluir a importação.')
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
        })
    })

    it('deve limpar arquivo selecionado ao clicar em X', async () => {
        renderPage()
        const user = userEvent.setup()

        const input = document.getElementById('ofx-input') as HTMLInputElement
        const file = new File(['ofx content'], 'extrato.ofx', { type: 'application/octet-stream' })

        await user.upload(input, file)

        await waitFor(() => {
            expect(screen.getByText('extrato.ofx')).toBeInTheDocument()
        })

        const clearButton = screen.getAllByRole('button').find(btn =>
            btn.querySelector('svg') && !btn.textContent?.includes('Enviar')
            && !btn.textContent?.includes('Atualizar')
        )
        await user.click(clearButton!)

        await waitFor(() => {
            expect(screen.queryByRole('button', { name: /enviar/i })).not.toBeInTheDocument()
        })
    })
})