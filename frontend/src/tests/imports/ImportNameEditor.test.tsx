import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import ImportNameEditor from '@/features/imports/components/ImportNameEditor'
import type { BankImportDto } from '@/features/imports/types/imports.types'

vi.mock('react-i18next', async () => (await import('../ptBRI18nMock')).ptBRI18nMock)

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}))

const mockRename = vi.fn()
let mockPending = false

vi.mock('@/features/imports/api/useImports', () => ({
  useRenameImport: () => ({ mutate: mockRename, isPending: mockPending }),
}))

const DEFAULT_NAME = 'Nubank Extrato 01/10/26 - 31/10/26'

const item: BankImportDto = {
  id: 'imp-1',
  fileName: 'NU_123_01OUT2026_31OUT2026.ofx',
  status: 'Completed',
  totalRecords: 10, imported: 10, duplicates: 0, errors: 0, errorMessage: null,
  createdAt: '2026-12-09T14:00:00',
  bankName: 'Nubank',
  customName: null,
  statementStart: '2026-10-01T00:00:00',
  statementEnd: '2026-10-31T00:00:00',
}

function renderEditor(overrides: Partial<BankImportDto> = {}, displayName = DEFAULT_NAME) {
  return render(<ImportNameEditor item={{ ...item, ...overrides }} displayName={displayName} defaultName={DEFAULT_NAME} />)
}

const input = () => screen.getByLabelText('Nome da importação') as HTMLInputElement

describe('ImportNameEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockPending = false
  })

  it('deve mostrar o nome e deixar o arquivo original na dica', () => {
    renderEditor()

    const name = screen.getByText(DEFAULT_NAME)
    expect(name).toHaveAttribute('title', 'Arquivo: NU_123_01OUT2026_31OUT2026.ofx')
    expect(screen.getByRole('button', { name: 'Renomear' })).toBeInTheDocument()
  })

  it('deve abrir a edição com o nome atual selecionado', async () => {
    renderEditor()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Renomear' }))

    expect(input()).toHaveValue(DEFAULT_NAME)
    expect(input()).toHaveFocus()
    expect(input().selectionStart).toBe(0)
    expect(input().selectionEnd).toBe(DEFAULT_NAME.length)
    expect(input()).toHaveAttribute('maxlength', '120')
    expect(screen.getByText('Deixe em branco para voltar ao nome padrão.')).toBeInTheDocument()
  })

  it('deve salvar o nome digitado com Enter', async () => {
    renderEditor()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Renomear' }))
    await user.keyboard('Nubank - outubro{Enter}')

    expect(mockRename).toHaveBeenCalledWith({ id: 'imp-1', name: 'Nubank - outubro' }, expect.any(Object))
  })

  it('deve salvar pelo botão e tirar os espaços das pontas', async () => {
    renderEditor()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Renomear' }))
    await user.clear(input())
    await user.type(input(), '   Cartão Nubank  ')
    await user.click(screen.getByRole('button', { name: 'Salvar nome' }))

    expect(mockRename).toHaveBeenCalledWith({ id: 'imp-1', name: 'Cartão Nubank' }, expect.any(Object))
  })

  it('deve pedir o nome padrão quando o campo fica em branco', async () => {
    renderEditor({ customName: 'Nubank - outubro' }, 'Nubank - outubro')
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Renomear' }))
    await user.clear(input())
    await user.keyboard('{Enter}')

    expect(mockRename).toHaveBeenCalledWith({ id: 'imp-1', name: '' }, expect.any(Object))
  })

  it('deve pedir o nome padrão quando o usuário escreve o próprio nome padrão', async () => {
    renderEditor({ customName: 'Nubank - outubro' }, 'Nubank - outubro')
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Renomear' }))
    await user.clear(input())
    await user.type(input(), DEFAULT_NAME)
    await user.keyboard('{Enter}')

    expect(mockRename).toHaveBeenCalledWith({ id: 'imp-1', name: '' }, expect.any(Object))
  })

  it('não deve chamar o servidor quando nada mudou', async () => {
    renderEditor()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Renomear' }))
    await user.keyboard('{Enter}')

    expect(mockRename).not.toHaveBeenCalled()
    expect(screen.queryByLabelText('Nome da importação')).not.toBeInTheDocument()
    expect(screen.getByText(DEFAULT_NAME)).toBeInTheDocument()
  })

  it('não deve chamar o servidor quando o nome do usuário continua o mesmo', async () => {
    renderEditor({ customName: 'Nubank - outubro' }, 'Nubank - outubro')
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Renomear' }))
    await user.keyboard('{Enter}')

    expect(mockRename).not.toHaveBeenCalled()
  })

  it('deve cancelar com Esc sem salvar', async () => {
    renderEditor()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Renomear' }))
    await user.keyboard('Outro nome{Escape}')

    expect(mockRename).not.toHaveBeenCalled()
    expect(screen.getByText(DEFAULT_NAME)).toBeInTheDocument()
  })

  it('deve cancelar pelo botão X sem salvar', async () => {
    renderEditor()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Renomear' }))
    await user.keyboard('Outro nome')
    await user.click(screen.getByRole('button', { name: 'Cancelar nome' }))

    expect(mockRename).not.toHaveBeenCalled()
    expect(screen.queryByLabelText('Nome da importação')).not.toBeInTheDocument()
  })

  it('deve fechar a edição e avisar quando o servidor aceita', async () => {
    mockRename.mockImplementation((_vars, opts) => opts.onSuccess())
    renderEditor()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Renomear' }))
    await user.keyboard('Outubro{Enter}')

    expect(toast.success).toHaveBeenCalledWith('Nome atualizado.')
    expect(screen.queryByLabelText('Nome da importação')).not.toBeInTheDocument()
  })

  it('deve manter a edição aberta e avisar quando o servidor recusa', async () => {
    mockRename.mockImplementation((_vars, opts) => opts.onError())
    renderEditor()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Renomear' }))
    await user.keyboard('Outubro{Enter}')

    expect(toast.error).toHaveBeenCalledWith('Não foi possível renomear a importação. Tente novamente.')
    expect(input()).toHaveValue('Outubro')
  })

  it('deve travar o campo e os botões enquanto salva', async () => {
    mockPending = true
    renderEditor()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Renomear' }))

    expect(input()).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Salvar nome' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancelar nome' })).toBeDisabled()
  })
})
