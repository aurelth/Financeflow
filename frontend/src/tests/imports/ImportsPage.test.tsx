import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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

// O CSV está escondido no app (lib/importFormats.ts). Os testes ligam a chave para cobrir a aba CSV e a desligam
// no bloco "CSV desligado", que cobre o que o usuário vê hoje.
const csvFlag = vi.hoisted(() => ({ enabled: true }))
vi.mock('@/features/imports/lib/importFormats', () => ({
    get CSV_IMPORT_ENABLED() { return csvFlag.enabled },
}))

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
const mockRenameMutate = vi.fn()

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
    useRenameImport: () => ({ mutate: mockRenameMutate, isPending: false }),
}))

// O CSV tem os próprios testes: aqui só interessa a conta que a página repassa
vi.mock('@/features/imports/components/CsvImport', () => ({
    default: ({ accountId }: { accountId?: string }) => <div data-testid="csv-import" data-account={accountId ?? ''} />,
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

        it('deve mostrar a escolha da conta antes de escolher o arquivo, mesmo com uma só conta', () => {
            renderPage()

            expect(screen.getByLabelText('A qual conta pertence este extrato?')).toBeInTheDocument()
            expect(screen.queryByRole('button', { name: /enviar/i })).not.toBeInTheDocument()
        })

        it('não deve mostrar a escolha da conta quando ainda não há nenhuma conta', () => {
            mockAccounts = []
            renderPage()

            expect(screen.queryByText('A qual conta pertence este extrato?')).not.toBeInTheDocument()
        })

        it('deve oferecer "Reconhecer automaticamente" e as contas, e começar em reconhecer', async () => {
            mockAccounts = [makeAccount(), nubank]
            renderPage()
            const user = userEvent.setup()

            await user.click(screen.getByLabelText('A qual conta pertence este extrato?'))
            const options = within(await screen.findByRole('listbox')).getAllByRole('option')

            expect(options.map(o => o.textContent?.trim())).toEqual(['Reconhecer automaticamente', 'Conta principal', 'Nubank'])
        })

        it('deve enviar a conta escolhida antes do arquivo', async () => {
            mockAccounts = [makeAccount(), nubank]
            renderPage()
            const user = userEvent.setup()

            await chooseOption(user, screen.getByLabelText('A qual conta pertence este extrato?'), 'acc-2')
            const file = await selectFile(user)
            await user.click(screen.getByRole('button', { name: /enviar/i }))

            expect(mockUploadMutate).toHaveBeenCalledWith({ file, accountId: 'acc-2' }, expect.any(Object))
        })

        it('deve enviar a conta escolhida depois do arquivo também', async () => {
            mockAccounts = [makeAccount(), nubank]
            renderPage()
            const user = userEvent.setup()

            const file = await selectFile(user)
            await chooseOption(user, screen.getByLabelText('A qual conta pertence este extrato?'), 'acc-2')
            await user.click(screen.getByRole('button', { name: /enviar/i }))

            expect(mockUploadMutate).toHaveBeenCalledWith({ file, accountId: 'acc-2' }, expect.any(Object))
        })

        it('deve valer também para o CSV, que usa a conta principal quando nada é escolhido', async () => {
            mockAccounts = [makeAccount(), nubank]
            renderPage()
            const user = userEvent.setup()

            await chooseOption(user, screen.getByLabelText('A qual conta pertence este extrato?'), 'acc-2')
            await user.click(screen.getByRole('tab', { name: 'CSV' }))

            expect(screen.getByTestId('csv-import')).toHaveAttribute('data-account', 'acc-2')
            expect(screen.getByText(/Arquivos CSV não identificam a conta/)).toBeInTheDocument()

            await chooseOption(user, screen.getByLabelText('A qual conta pertence este extrato?'), 'Conta principal')
            expect(screen.getByTestId('csv-import')).toHaveAttribute('data-account', '')
        })

        it('deve manter a conta escolhida ao trocar de formato', async () => {
            mockAccounts = [makeAccount(), nubank]
            renderPage()
            const user = userEvent.setup()

            await chooseOption(user, screen.getByLabelText('A qual conta pertence este extrato?'), 'acc-2')
            await user.click(screen.getByRole('tab', { name: 'CSV' }))
            await user.click(screen.getByRole('tab', { name: 'OFX' }))
            const file = await selectFile(user)
            await user.click(screen.getByRole('button', { name: /enviar/i }))

            expect(mockUploadMutate).toHaveBeenCalledWith({ file, accountId: 'acc-2' }, expect.any(Object))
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

            expect(screen.getByText(/5 transações ·/)).toBeInTheDocument()
            expect(screen.getByTestId('account-chip')).toHaveTextContent('Nubank')
        })

        it('deve pintar o nome da conta com a cor cadastrada nela', () => {
            mockAccounts = [makeAccount(), makeAccount({ id: 'acc-2', name: 'Nubank', color: '#8a05be', isDefault: false })]
            mockImportsList = [{ ...mockImports[0], accountId: 'acc-2', accountName: 'Nubank' }]
            renderPage()

            expect(screen.getByTestId('account-chip').firstElementChild).toHaveStyle({ background: '#8a05be' })
        })

        it('deve usar a cor da marca quando a conta da importação não está na lista', () => {
            mockImportsList = [{ ...mockImports[0], accountId: 'acc-arquivada', accountName: 'Antiga' }]
            renderPage()

            expect(screen.getByTestId('account-chip').innerHTML).toContain('var(--ff-brand)')
        })

        it('não deve mostrar o nome da conta quando a importação não tem conta', () => {
            renderPage()

            expect(screen.queryByTestId('account-chip')).not.toBeInTheDocument()
        })

        it('não deve marcar como texto colado o arquivo que o usuário escolheu', async () => {
            renderPage()
            const user = userEvent.setup()

            await selectFile(user)
            await user.click(screen.getByRole('button', { name: /enviar/i }))

            expect(mockUploadMutate.mock.calls[0][0].pasted).toBeUndefined()
        })
    })

    describe('texto colado', () => {
        const OFX_TEXT = 'OFXHEADER:100\n<OFX>\n<STMTTRN><TRNAMT>-10.00</STMTTRN>\n</OFX>'

        async function pasteAndContinue(user: ReturnType<typeof userEvent.setup>) {
            await user.click(screen.getByRole('tab', { name: 'Colar texto' }))
            fireEvent.change(screen.getByLabelText('Texto do extrato'), { target: { value: OFX_TEXT } })
            await user.click(screen.getByRole('button', { name: 'Continuar' }))
        }

        it('deve enviar o texto colado com a conta escolhida e avisar que é texto colado', async () => {
            mockAccounts = [makeAccount(), nubank]
            renderPage()
            const user = userEvent.setup()

            await chooseOption(user, screen.getByLabelText('A qual conta pertence este extrato?'), 'acc-2')
            await pasteAndContinue(user)
            await user.click(screen.getByRole('button', { name: /enviar/i }))

            const vars = mockUploadMutate.mock.calls[0][0]
            expect(vars.accountId).toBe('acc-2')
            expect(vars.pasted).toBe(true)
            expect(vars.file.name).toMatch(/^colado-\d{8}-\d{4}\.ofx$/)
        })

        const ACCOUNT_LABEL = 'A qual conta pertence este extrato?'

        async function openPasteTab(user: ReturnType<typeof userEvent.setup>) {
            await user.click(screen.getByRole('tab', { name: 'Colar texto' }))
            fireEvent.change(screen.getByLabelText('Texto do extrato'), { target: { value: OFX_TEXT } })
        }

        it('não deve oferecer "Reconhecer automaticamente" na aba Colar texto e deve pedir a conta', async () => {
            mockAccounts = [makeAccount(), nubank]
            renderPage()
            const user = userEvent.setup()

            await user.click(screen.getByRole('tab', { name: 'Colar texto' }))

            const select = screen.getByLabelText(ACCOUNT_LABEL)
            expect(select).toHaveTextContent('Escolha a conta')
            expect(screen.getByText('Texto colado não é reconhecido automaticamente: escolha a conta de destino.')).toBeInTheDocument()

            await user.click(select)
            const options = within(await screen.findByRole('listbox')).getAllByRole('option')
            expect(options.map(o => o.textContent?.trim())).toEqual(['Conta principal', 'Nubank'])
        })

        it('deve manter o Continuar desabilitado até escolher a conta e enviar o texto para ela', async () => {
            mockAccounts = [makeAccount(), nubank]
            renderPage()
            const user = userEvent.setup()

            await openPasteTab(user)

            expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled()
            expect(screen.getByRole('status')).toHaveTextContent('Escolha a conta de destino acima para continuar.')

            await chooseOption(user, screen.getByLabelText(ACCOUNT_LABEL), 'acc-2')

            expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled()
            expect(screen.getByRole('status')).toHaveTextContent('Formato detectado: OFX')

            await user.click(screen.getByRole('button', { name: 'Continuar' }))
            await user.click(screen.getByRole('button', { name: /enviar/i }))

            const vars = mockUploadMutate.mock.calls[0][0]
            expect(vars.accountId).toBe('acc-2')
            expect(vars.pasted).toBe(true)
        })

        it('deve usar a única conta quando só existe uma, sem pedir a escolha', async () => {
            mockAccounts = [makeAccount()]
            renderPage()
            const user = userEvent.setup()

            await openPasteTab(user)

            expect(screen.getByLabelText(ACCOUNT_LABEL)).toHaveTextContent('Conta principal')
            expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled()

            await user.click(screen.getByRole('button', { name: 'Continuar' }))
            await user.click(screen.getByRole('button', { name: /enviar/i }))

            const vars = mockUploadMutate.mock.calls[0][0]
            expect(vars.accountId).toBe('acc-1')
            expect(vars.pasted).toBe(true)
        })

        it('deve deixar continuar quando ainda não há nenhuma conta cadastrada', async () => {
            mockAccounts = []
            renderPage()
            const user = userEvent.setup()

            await openPasteTab(user)
            await user.click(screen.getByRole('button', { name: 'Continuar' }))
            await user.click(screen.getByRole('button', { name: /enviar/i }))

            const vars = mockUploadMutate.mock.calls[0][0]
            expect(vars.accountId).toBeUndefined()
            expect(vars.pasted).toBe(true)
        })

        it('deve manter a escolha obrigatória enquanto o texto colado espera para ser enviado', async () => {
            mockAccounts = [makeAccount(), nubank]
            renderPage()
            const user = userEvent.setup()

            await openPasteTab(user)
            await chooseOption(user, screen.getByLabelText(ACCOUNT_LABEL), 'acc-2')
            await user.click(screen.getByRole('button', { name: 'Continuar' }))

            const select = screen.getByLabelText(ACCOUNT_LABEL)
            expect(select).toHaveTextContent('Nubank')
            await user.click(select)
            const options = within(await screen.findByRole('listbox')).getAllByRole('option')
            expect(options.map(o => o.textContent?.trim())).toEqual(['Conta principal', 'Nubank'])
        })

        it('deve voltar a oferecer "Reconhecer automaticamente" ao sair do texto colado para a aba OFX', async () => {
            mockAccounts = [makeAccount(), nubank]
            renderPage()
            const user = userEvent.setup()

            await user.click(screen.getByRole('tab', { name: 'Colar texto' }))
            await user.click(screen.getByRole('tab', { name: 'OFX' }))

            await user.click(screen.getByLabelText(ACCOUNT_LABEL))
            const options = within(await screen.findByRole('listbox')).getAllByRole('option')
            expect(options.map(o => o.textContent?.trim())).toEqual(['Reconhecer automaticamente', 'Conta principal', 'Nubank'])
        })

        it('deve voltar a enviar como arquivo comum depois de trocar o texto colado por um arquivo', async () => {
            renderPage()
            const user = userEvent.setup()

            await pasteAndContinue(user)
            await user.click(screen.getByRole('button', { name: 'Remover arquivo' }))
            const file = new File(['ofx content'], 'extrato.ofx', { type: 'application/octet-stream' })
            await user.upload(document.getElementById('ofx-input') as HTMLInputElement, file)
            await user.click(screen.getByRole('button', { name: /enviar/i }))

            expect(mockUploadMutate.mock.calls[0][0].file).toBe(file)
            expect(mockUploadMutate.mock.calls[0][0].pasted).toBeUndefined()
        })
    })

    describe('CSV desligado', () => {
        const CSV_TEXT = 'Data;Descrição;Valor\n01/12/2026;MERCADO;-10,00'

        beforeEach(() => { csvFlag.enabled = false })
        afterEach(() => { csvFlag.enabled = true })

        it('não deve oferecer a aba CSV, só OFX e texto colado', () => {
            renderPage()

            expect(screen.getAllByRole('tab').map(tab => tab.textContent)).toEqual(['OFX', 'Colar texto'])
            expect(screen.queryByRole('tab', { name: 'CSV' })).not.toBeInTheDocument()
        })

        it('deve falar só de OFX no subtítulo da página', () => {
            renderPage()

            expect(screen.getByText('Importe extratos bancários em OFX')).toBeInTheDocument()
            expect(screen.queryByText(/OFX ou CSV/)).not.toBeInTheDocument()
        })

        it('deve manter o envio de OFX funcionando', async () => {
            renderPage()
            const user = userEvent.setup()

            const file = new File(['ofx content'], 'extrato.ofx', { type: 'application/octet-stream' })
            await user.upload(document.getElementById('ofx-input') as HTMLInputElement, file)
            await user.click(screen.getByRole('button', { name: /enviar/i }))

            expect(mockUploadMutate).toHaveBeenCalledWith({ file }, expect.any(Object))
        })

        it('deve reconhecer um CSV colado mas avisar que ele não está disponível e não deixar continuar', async () => {
            renderPage()
            const user = userEvent.setup()

            await user.click(screen.getByRole('tab', { name: 'Colar texto' }))
            fireEvent.change(screen.getByLabelText('Texto do extrato'), { target: { value: CSV_TEXT } })

            expect(screen.getByRole('status')).toHaveTextContent('A importação por CSV não está disponível por enquanto')
            expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled()
        })

        it('deve pedir só OFX quando o texto colado não é reconhecido', async () => {
            renderPage()
            const user = userEvent.setup()

            await user.click(screen.getByRole('tab', { name: 'Colar texto' }))
            fireEvent.change(screen.getByLabelText('Texto do extrato'), { target: { value: 'qualquer coisa' } })

            expect(screen.getByRole('status')).toHaveTextContent('Não reconhecemos OFX neste texto.')
            expect(screen.getByPlaceholderText('Cole aqui o conteúdo OFX...')).toBeInTheDocument()
        })
    })

    describe('CSV ligado', () => {
        it('deve voltar a oferecer a aba CSV e aceitar CSV colado', async () => {
            renderPage()
            const user = userEvent.setup()

            expect(screen.getAllByRole('tab').map(tab => tab.textContent)).toEqual(['OFX', 'CSV', 'Colar texto'])

            await user.click(screen.getByRole('tab', { name: 'Colar texto' }))
            fireEvent.change(screen.getByLabelText('Texto do extrato'), { target: { value: 'Data;Valor\n01/12/2026;-10,00' } })

            expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled()
        })
    })

    describe('erro no envio', () => {
        const selectAndSend = async () => {
            renderPage()
            const user = userEvent.setup()
            const input = document.getElementById('ofx-input') as HTMLInputElement
            await user.upload(input, new File(['ofx content'], 'extrato.ofx', { type: 'application/octet-stream' }))
            await user.click(screen.getByRole('button', { name: /enviar/i }))
        }

        it('deve mostrar o motivo que a API informou', async () => {
            const message = 'Este arquivo pertence à conta "Itaú". Selecione essa conta para importar.'
            mockUploadMutate.mockImplementation((_vars, options) =>
                options.onError({ response: { data: { message } } }))

            await selectAndSend()

            expect(toast.error).toHaveBeenCalledWith(message)
            expect(mockNavigate).not.toHaveBeenCalled()
        })

        it('deve mostrar o texto puro devolvido pelo controller', async () => {
            mockUploadMutate.mockImplementation((_vars, options) =>
                options.onError({ response: { data: 'Apenas arquivos .ofx são suportados.' } }))

            await selectAndSend()

            expect(toast.error).toHaveBeenCalledWith('Apenas arquivos .ofx são suportados.')
        })

        it('deve usar o aviso genérico quando a API não explica o erro', async () => {
            mockUploadMutate.mockImplementation((_vars, options) => options.onError(new Error('Network Error')))

            await selectAndSend()

            expect(toast.error).toHaveBeenCalledWith('Não foi possível enviar o arquivo. Tente novamente em instantes.')
        })

        it('deve mostrar o aviso em português no erro do servidor, não a mensagem genérica em inglês', async () => {
            mockUploadMutate.mockImplementation((_vars, options) =>
                options.onError({
                    response: {
                        status: 500,
                        data: { status: 500, message: 'An internal error occurred. Please try again.' },
                    },
                }))

            await selectAndSend()

            expect(toast.error).toHaveBeenCalledWith('Não foi possível enviar o arquivo. Tente novamente em instantes.')
        })

        it('deve mostrar o motivo de um OFX ilegível (422)', async () => {
            const message = 'Não foi possível ler este arquivo OFX. Confira se ele é um extrato exportado pelo banco, sem alterações.'
            mockUploadMutate.mockImplementation((_vars, options) =>
                options.onError({ response: { status: 422, data: { status: 422, message } } }))

            await selectAndSend()

            expect(toast.error).toHaveBeenCalledWith(message)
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

    describe('nome da importação no histórico', () => {
        const withBank = {
            ...mockImports[0],
            fileName: 'colado-20261209-1521.ofx',
            bankName: 'Nubank',
            statementStart: '2026-10-01T00:00:00',
            statementEnd: '2026-10-31T00:00:00',
        }

        it('deve mostrar "Banco Extrato período" quando o arquivo informa o banco e o período', () => {
            mockImportsList = [withBank]
            renderPage()

            expect(screen.getByText('Nubank Extrato 01/10/26 - 31/10/26')).toBeInTheDocument()
            expect(screen.queryByText('colado-20261209-1521.ofx')).not.toBeInTheDocument()
        })

        it('deve mostrar só "Extrato período" quando o arquivo não informa o banco', () => {
            mockImportsList = [{ ...withBank, bankName: null }]
            renderPage()

            expect(screen.getByText('Extrato 01/10/26 - 31/10/26')).toBeInTheDocument()
        })

        it('deve manter o nome do arquivo quando não há banco nem período', () => {
            renderPage()

            expect(screen.getByText('extrato-janeiro.ofx')).toBeInTheDocument()
        })

        it('deve preferir o nome que o usuário deu', () => {
            mockImportsList = [{ ...withBank, customName: 'Nubank - outubro' }]
            renderPage()

            expect(screen.getByText('Nubank - outubro')).toBeInTheDocument()
            expect(screen.queryByText('Nubank Extrato 01/10/26 - 31/10/26')).not.toBeInTheDocument()
        })

        it('deve oferecer o lápis de renomear em cada linha do histórico', () => {
            renderPage()

            expect(screen.getAllByRole('button', { name: 'Renomear' })).toHaveLength(2)
        })
    })

    describe('botão Atualizar', () => {
        it('deve reler a lista de importações', async () => {
            renderPage()
            const user = userEvent.setup()

            await user.click(screen.getByRole('button', { name: 'Atualizar' }))

            expect(mockRefetch).toHaveBeenCalledTimes(1)
        })

        it('deve mostrar que está atualizando e ficar desabilitado até terminar', async () => {
            renderPage()
            const user = userEvent.setup()

            await user.click(screen.getByRole('button', { name: 'Atualizar' }))

            const busy = screen.getByRole('button', { name: 'Atualizando...' })
            expect(busy).toBeDisabled()
            expect(busy).toHaveAttribute('aria-busy', 'true')
            expect(busy.querySelector('svg')).toHaveClass('animate-spin')

            await waitFor(() => expect(screen.getByRole('button', { name: 'Atualizar' })).toBeEnabled(), { timeout: 3000 })
            expect(screen.getByRole('button', { name: 'Atualizar' }).querySelector('svg')).not.toHaveClass('animate-spin')
        })

        it('deve ignorar cliques repetidos enquanto atualiza', async () => {
            renderPage()
            const user = userEvent.setup()

            await user.click(screen.getByRole('button', { name: 'Atualizar' }))
            await user.click(screen.getByRole('button', { name: 'Atualizando...' }))

            expect(mockRefetch).toHaveBeenCalledTimes(1)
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

        await user.click(screen.getByRole('button', { name: 'Remover arquivo' }))

        await waitFor(() => {
            expect(screen.queryByRole('button', { name: /enviar/i })).not.toBeInTheDocument()
        })
    })
})