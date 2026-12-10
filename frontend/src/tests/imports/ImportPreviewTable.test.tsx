import { createRef } from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import ImportPreviewTable, {
  type ImportPreviewSummary,
  type ImportPreviewTableHandle,
} from '@/features/imports/components/ImportPreviewTable'
import type { BankImportTransactionDto } from '@/features/imports/types/imports.types'
import { TransactionType, type Category } from '@/features/categories/types/category.types'
import { chooseOption } from '../selectOption'

vi.mock('react-i18next', async () => (await import('../ptBRI18nMock')).ptBRI18nMock)

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn(), info: vi.fn() },
}))

const TRANSFER_CATEGORY_ID = '00000000-0000-0000-0000-000000000001'
const EMPTY_GUID = '00000000-0000-0000-0000-000000000000'

function category(id: string, name: string, type: TransactionType): Category {
  return {
    id,
    name,
    icon: 'tag',
    color: '#6366f1',
    type,
    isDefault: true,
    isActive: true,
    isOwner: false,
    isGoalCategory: false,
    subcategories: [],
  }
}

const categories: Category[] = [
  category('cat-food', 'Alimentação', TransactionType.Expense),
  category('cat-transport', 'Transporte', TransactionType.Expense),
  category('cat-other', 'Outros', TransactionType.Expense),
  category('cat-salary', 'Salário', TransactionType.Income),
]

let nextId = 1

function makeRow(overrides: Partial<BankImportTransactionDto> = {}): BankImportTransactionDto {
  const id = overrides.id ?? `row-${nextId++}`
  return {
    id,
    externalId: id,
    date: '2026-12-05T00:00:00',
    amount: 100,
    description: 'COMPRA QUALQUER',
    type: 'Expense',
    suggestedCategoryId: null,
    isDuplicate: false,
    isSelected: true,
    merchantKey: null,
    ...overrides,
  }
}

// Várias transferências para o mesmo destinatário, como no extrato real
function primeAxis(id: string, overrides: Partial<BankImportTransactionDto> = {}) {
  return makeRow({
    id,
    description: 'PIX ENVIADO - PRIME AXIS',
    merchantKey: 'prime axis',
    ...overrides,
  })
}

function renderTable(transactions: BankImportTransactionDto[]) {
  const ref = createRef<ImportPreviewTableHandle>()
  const onSummaryChange = vi.fn()

  render(
    <ImportPreviewTable
      ref={ref}
      transactions={transactions}
      categories={categories}
      onSummaryChange={onSummaryChange}
    />,
  )

  return { ref, onSummaryChange }
}

const combo = (description: string) =>
  screen.getByRole('combobox', { name: `Categoria de ${description}` })

const lastSummary = (onSummaryChange: ReturnType<typeof vi.fn>) => {
  const calls = onSummaryChange.mock.calls
  return calls[calls.length - 1][0] as ImportPreviewSummary
}

describe('ImportPreviewTable — transferência marcada pela setinha', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    nextId = 1
  })

  it('deve mostrar "Transferência" no combobox ao marcar a linha como transferência', async () => {
    const user = userEvent.setup()
    renderTable([primeAxis('a')])

    expect(combo('PIX ENVIADO - PRIME AXIS')).toHaveTextContent('Sem categoria')

    await user.click(screen.getByRole('button', { name: 'Marcar como transferência' }))

    expect(combo('PIX ENVIADO - PRIME AXIS')).toHaveTextContent('Transferência')
    expect(combo('PIX ENVIADO - PRIME AXIS')).not.toHaveTextContent('Sem categoria')
  })

  it('não deve pedir categoria para a linha marcada como transferência', async () => {
    const user = userEvent.setup()
    const { onSummaryChange } = renderTable([primeAxis('a')])

    expect(lastSummary(onSummaryChange).missingCategory).toBe(1)

    await user.click(screen.getByRole('button', { name: 'Marcar como transferência' }))

    await waitFor(() => expect(lastSummary(onSummaryChange).missingCategory).toBe(0))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('deve enviar a linha marcada como transferência sem categoria', async () => {
    const user = userEvent.setup()
    const { ref } = renderTable([primeAxis('a')])

    await user.click(screen.getByRole('button', { name: 'Marcar como transferência' }))

    expect(ref.current!.getTransactions()).toEqual([
      expect.objectContaining({ id: 'a', type: 'Transfer', categoryId: EMPTY_GUID }),
    ])
  })

  it('deve oferecer as categorias do tipo original e desfazer a marcação ao escolher uma', async () => {
    const user = userEvent.setup()
    const { ref } = renderTable([primeAxis('a')])

    await user.click(screen.getByRole('button', { name: 'Marcar como transferência' }))
    await chooseOption(user, combo('PIX ENVIADO - PRIME AXIS'), 'cat-food')

    expect(combo('PIX ENVIADO - PRIME AXIS')).toHaveTextContent('Alimentação')
    // A setinha volta a oferecer "marcar como transferência": a marcação foi desfeita
    expect(screen.getByRole('button', { name: 'Marcar como transferência' })).toBeInTheDocument()
    expect(ref.current!.getTransactions()).toEqual([
      expect.objectContaining({ id: 'a', type: 'Expense', categoryId: 'cat-food' }),
    ])
  })

  it('não deve listar categorias de receita para uma despesa marcada como transferência', async () => {
    const user = userEvent.setup()
    renderTable([primeAxis('a')])

    await user.click(screen.getByRole('button', { name: 'Marcar como transferência' }))
    await user.click(combo('PIX ENVIADO - PRIME AXIS'))

    const options = within(await screen.findByRole('listbox')).getAllByRole('option')
    const labels = options.map(o => o.textContent?.trim())

    expect(labels).toContain('Transferência')
    expect(labels).toContain('Alimentação')
    expect(labels).not.toContain('Salário')
    expect(options.find(o => o.getAttribute('data-value') === TRANSFER_CATEGORY_ID)).toBeDefined()
  })

  it('deve voltar a "Sem categoria" ao desmarcar a transferência', async () => {
    const user = userEvent.setup()
    renderTable([primeAxis('a')])

    await user.click(screen.getByRole('button', { name: 'Marcar como transferência' }))
    await user.click(screen.getByRole('button', { name: 'Marcar como original' }))

    expect(combo('PIX ENVIADO - PRIME AXIS')).toHaveTextContent('Sem categoria')
  })
})

describe('ImportPreviewTable — propagação da categoria para linhas iguais', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    nextId = 1
  })

  it('deve aplicar a categoria escolhida às outras linhas iguais sem categoria', async () => {
    const user = userEvent.setup()
    const { ref, onSummaryChange } = renderTable([
      primeAxis('a'),
      primeAxis('b'),
      primeAxis('c'),
    ])

    expect(lastSummary(onSummaryChange).missingCategory).toBe(3)

    await chooseOption(user, screen.getAllByRole('combobox')[0], 'cat-other')

    for (const combobox of screen.getAllByRole('combobox'))
      expect(combobox).toHaveTextContent('Outros')

    expect(ref.current!.getTransactions().map(t => t.categoryId)).toEqual(['cat-other', 'cat-other', 'cat-other'])
    await waitFor(() => expect(lastSummary(onSummaryChange).missingCategory).toBe(0))
  })

  it('deve avisar quantas linhas receberam a categoria', async () => {
    const user = userEvent.setup()
    renderTable([primeAxis('a'), primeAxis('b'), primeAxis('c')])

    await chooseOption(user, screen.getAllByRole('combobox')[0], 'cat-other')

    expect(toast.info).toHaveBeenCalledTimes(1)
    expect(toast.info).toHaveBeenCalledWith('Categoria aplicada também a 2 lançamentos iguais.')
  })

  it('deve usar o singular quando só mais uma linha recebe a categoria', async () => {
    const user = userEvent.setup()
    renderTable([primeAxis('a'), primeAxis('b')])

    await chooseOption(user, screen.getAllByRole('combobox')[0], 'cat-other')

    expect(toast.info).toHaveBeenCalledWith('Categoria aplicada também a 1 lançamento igual.')
  })

  it('não deve avisar nada quando não há outra linha igual', async () => {
    const user = userEvent.setup()
    renderTable([primeAxis('a'), makeRow({ id: 'b', description: 'MERCADO CENTRAL', merchantKey: 'mercado central' })])

    await chooseOption(user, combo('PIX ENVIADO - PRIME AXIS'), 'cat-other')

    expect(toast.info).not.toHaveBeenCalled()
    expect(combo('MERCADO CENTRAL')).toHaveTextContent('Sem categoria')
  })

  it('não deve propagar para estabelecimentos diferentes', async () => {
    const user = userEvent.setup()
    renderTable([
      primeAxis('a'),
      makeRow({ id: 'b', description: 'PIX ENVIADO - OUTRA PESSOA', merchantKey: 'outra pessoa' }),
    ])

    await chooseOption(user, combo('PIX ENVIADO - PRIME AXIS'), 'cat-other')

    expect(combo('PIX ENVIADO - OUTRA PESSOA')).toHaveTextContent('Sem categoria')
  })

  it('não deve propagar quando a descrição não identifica ninguém (sem chave)', async () => {
    const user = userEvent.setup()
    renderTable([
      makeRow({ id: 'a', description: 'PIX ENVIADO', merchantKey: null }),
      makeRow({ id: 'b', description: 'PIX ENVIADO', merchantKey: null }),
    ])

    await chooseOption(user, screen.getAllByRole('combobox')[0], 'cat-other')

    expect(screen.getAllByRole('combobox')[0]).toHaveTextContent('Outros')
    expect(screen.getAllByRole('combobox')[1]).toHaveTextContent('Sem categoria')
    expect(toast.info).not.toHaveBeenCalled()
  })

  it('não deve propagar entre entrada e saída do mesmo estabelecimento', async () => {
    const user = userEvent.setup()
    renderTable([
      primeAxis('a'),
      primeAxis('b', { description: 'PIX RECEBIDO - PRIME AXIS', type: 'Income' }),
    ])

    await chooseOption(user, combo('PIX ENVIADO - PRIME AXIS'), 'cat-other')

    expect(combo('PIX RECEBIDO - PRIME AXIS')).toHaveTextContent('Sem categoria')
  })

  it('deve respeitar a linha que o usuário já ajustou para outra categoria', async () => {
    const user = userEvent.setup()
    renderTable([
      primeAxis('a'),
      // Já tem uma categoria diferente da que "a" tinha (nenhuma): é uma decisão que não deve ser sobrescrita
      primeAxis('b', { suggestedCategoryId: 'cat-transport' }),
      primeAxis('c'),
    ])

    await chooseOption(user, screen.getAllByRole('combobox')[0], 'cat-other')

    const [a, b, c] = screen.getAllByRole('combobox')
    expect(a).toHaveTextContent('Outros')
    expect(b).toHaveTextContent('Transporte')
    expect(c).toHaveTextContent('Outros')
    expect(toast.info).toHaveBeenCalledWith('Categoria aplicada também a 1 lançamento igual.')
  })

  it('deve mover junto as linhas que acompanharam a escolha anterior', async () => {
    const user = userEvent.setup()
    renderTable([primeAxis('a'), primeAxis('b'), primeAxis('c')])

    await chooseOption(user, screen.getAllByRole('combobox')[0], 'cat-food')
    await chooseOption(user, screen.getAllByRole('combobox')[0], 'cat-transport')

    for (const combobox of screen.getAllByRole('combobox'))
      expect(combobox).toHaveTextContent('Transporte')
  })

  it('deve trocar também a sugestão do sistema que a linha tinha antes', async () => {
    const user = userEvent.setup()
    renderTable([
      primeAxis('a', { suggestedCategoryId: 'cat-food', suggestionSource: 'Keyword' }),
      primeAxis('b', { suggestedCategoryId: 'cat-food', suggestionSource: 'Keyword' }),
      primeAxis('c', { suggestedCategoryId: 'cat-transport', suggestionSource: 'Rule' }),
    ])

    await chooseOption(user, screen.getAllByRole('combobox')[0], 'cat-other')

    const [a, b, c] = screen.getAllByRole('combobox')
    expect(a).toHaveTextContent('Outros')
    expect(b).toHaveTextContent('Outros')
    // Sugestão diferente da que a linha tinha: não é "igual" a ela, fica como está
    expect(c).toHaveTextContent('Transporte')
  })

  it('deve tirar o selo de sugestão aprendida das linhas que receberam a escolha do usuário', async () => {
    const user = userEvent.setup()
    renderTable([
      primeAxis('a', { suggestedCategoryId: 'cat-food', suggestionSource: 'Rule' }),
      primeAxis('b', { suggestedCategoryId: 'cat-food', suggestionSource: 'Rule' }),
    ])

    expect(screen.getAllByTestId('learned-suggestion')).toHaveLength(2)

    await chooseOption(user, screen.getAllByRole('combobox')[0], 'cat-other')

    expect(screen.queryAllByTestId('learned-suggestion')).toHaveLength(0)
  })

  it('não deve propagar quando o usuário volta para "Sem categoria"', async () => {
    const user = userEvent.setup()
    renderTable([
      primeAxis('a', { suggestedCategoryId: 'cat-food' }),
      primeAxis('b', { suggestedCategoryId: 'cat-food' }),
    ])

    await chooseOption(user, screen.getAllByRole('combobox')[0], 'Sem categoria')

    expect(screen.getAllByRole('combobox')[0]).toHaveTextContent('Sem categoria')
    expect(screen.getAllByRole('combobox')[1]).toHaveTextContent('Alimentação')
    expect(toast.info).not.toHaveBeenCalled()
  })

  it('não deve mexer em linha duplicada nem em linha marcada como transferência', async () => {
    const user = userEvent.setup()
    renderTable([
      primeAxis('a'),
      primeAxis('b', { isDuplicate: true, isSelected: false }),
      primeAxis('c'),
    ])

    // "c" vira transferência pela setinha (a duplicada não tem setinha)
    const toggles = screen.getAllByRole('button', { name: 'Marcar como transferência' })
    await user.click(toggles[toggles.length - 1])

    await chooseOption(user, screen.getAllByRole('combobox')[0], 'cat-other')

    // As duplicadas ficam recolhidas até serem revisadas
    await user.click(screen.getByRole('button', { name: /revisar/i }))

    const row = (id: string) => screen.getByTestId(`import-row-${id}`)
    expect(within(row('a')).getByRole('combobox')).toHaveTextContent('Outros')
    expect(within(row('b')).getByRole('combobox')).toHaveTextContent('Sem categoria')
    expect(within(row('c')).getByRole('combobox')).toHaveTextContent('Transferência')
    expect(toast.info).not.toHaveBeenCalled()
  })

  it('deve propagar a partir de uma linha que estava marcada como transferência', async () => {
    const user = userEvent.setup()
    const { ref } = renderTable([primeAxis('a'), primeAxis('b')])

    await user.click(screen.getAllByRole('button', { name: 'Marcar como transferência' })[0])
    await chooseOption(user, screen.getAllByRole('combobox')[0], 'cat-food')

    const [a, b] = screen.getAllByRole('combobox')
    expect(a).toHaveTextContent('Alimentação')
    expect(b).toHaveTextContent('Alimentação')
    expect(ref.current!.getTransactions()).toEqual([
      expect.objectContaining({ id: 'a', type: 'Expense', categoryId: 'cat-food' }),
      expect.objectContaining({ id: 'b', type: 'Expense', categoryId: 'cat-food' }),
    ])
  })

  it('deve propagar também para linhas desmarcadas do mesmo arquivo', async () => {
    const user = userEvent.setup()
    const { ref } = renderTable([primeAxis('a'), primeAxis('b', { isSelected: false })])

    await chooseOption(user, screen.getAllByRole('combobox')[0], 'cat-other')
    await user.click(screen.getByRole('checkbox', { name: 'Selecionar PIX ENVIADO - PRIME AXIS', checked: false }))

    expect(ref.current!.getTransactions().map(t => t.categoryId)).toEqual(['cat-other', 'cat-other'])
  })
})

describe('ImportPreviewTable — mudar a categoria só desta linha', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    nextId = 1
  })

  const applyBox = () => screen.findByRole('checkbox', { name: /aplicar também/i })

  // Escolhe uma opção do menu que já está aberto (a caixinha do rodapé é mexida antes)
  async function pickFromOpenMenu(user: ReturnType<typeof userEvent.setup>, value: string) {
    const option = within(await screen.findByRole('listbox'))
      .getAllByRole('option')
      .find(o => o.getAttribute('data-value') === value)
    if (!option) throw new Error(`Opção "${value}" não encontrada`)
    await user.click(option)
  }

  it('deve oferecer a caixinha marcada, com a quantidade de linhas iguais', async () => {
    const user = userEvent.setup()
    renderTable([primeAxis('a'), primeAxis('b'), primeAxis('c')])

    await user.click(screen.getAllByRole('combobox')[0])

    const box = await applyBox()
    expect(box).toBeChecked()
    expect(screen.getByTestId('select-footer')).toHaveTextContent('Aplicar também aos 2 lançamentos iguais')
  })

  it('deve usar o singular quando só há mais uma linha igual', async () => {
    const user = userEvent.setup()
    renderTable([primeAxis('a'), primeAxis('b')])

    await user.click(screen.getAllByRole('combobox')[0])

    expect(await screen.findByTestId('select-footer')).toHaveTextContent('Aplicar também a 1 lançamento igual')
  })

  it('não deve oferecer a caixinha quando não há outra linha igual', async () => {
    const user = userEvent.setup()
    renderTable([primeAxis('a'), makeRow({ id: 'b', description: 'MERCADO CENTRAL', merchantKey: 'mercado central' })])

    await user.click(combo('PIX ENVIADO - PRIME AXIS'))
    await screen.findByRole('listbox')

    expect(screen.queryByTestId('select-footer')).not.toBeInTheDocument()
  })

  it('não deve oferecer a caixinha quando a descrição não identifica ninguém', async () => {
    const user = userEvent.setup()
    renderTable([
      makeRow({ id: 'a', description: 'PIX ENVIADO', merchantKey: null }),
      makeRow({ id: 'b', description: 'PIX ENVIADO', merchantKey: null }),
    ])

    await user.click(screen.getAllByRole('combobox')[0])
    await screen.findByRole('listbox')

    expect(screen.queryByTestId('select-footer')).not.toBeInTheDocument()
  })

  it('não deve contar quem o usuário já ajustou para outra categoria', async () => {
    const user = userEvent.setup()
    renderTable([
      primeAxis('a'),
      primeAxis('b', { suggestedCategoryId: 'cat-transport' }),
      primeAxis('c'),
    ])

    await user.click(screen.getAllByRole('combobox')[0])

    expect(await screen.findByTestId('select-footer')).toHaveTextContent('Aplicar também a 1 lançamento igual')
  })

  it('deve mudar só a linha escolhida quando a caixinha está desmarcada', async () => {
    const user = userEvent.setup()
    const { ref } = renderTable([primeAxis('a'), primeAxis('b'), primeAxis('c')])

    await user.click(screen.getAllByRole('combobox')[0])
    await user.click(await applyBox())
    await pickFromOpenMenu(user, 'cat-other')

    const [a, b, c] = screen.getAllByRole('combobox')
    expect(a).toHaveTextContent('Outros')
    expect(b).toHaveTextContent('Sem categoria')
    expect(c).toHaveTextContent('Sem categoria')
    expect(ref.current!.getTransactions().map(t => t.categoryId)).toEqual(['cat-other', EMPTY_GUID, EMPTY_GUID])
    expect(toast.info).toHaveBeenCalledTimes(1)
    expect(toast.info).toHaveBeenCalledWith('Categoria alterada só neste lançamento.')
  })

  it('deve continuar aplicando às iguais quando a caixinha fica marcada', async () => {
    const user = userEvent.setup()
    renderTable([primeAxis('a'), primeAxis('b'), primeAxis('c')])

    await user.click(screen.getAllByRole('combobox')[0])
    await applyBox()
    await pickFromOpenMenu(user, 'cat-other')

    for (const combobox of screen.getAllByRole('combobox'))
      expect(combobox).toHaveTextContent('Outros')
    expect(toast.info).toHaveBeenCalledWith('Categoria aplicada também a 2 lançamentos iguais.')
  })

  it('deve explicar que só esta linha muda enquanto a caixinha está desmarcada', async () => {
    const user = userEvent.setup()
    renderTable([primeAxis('a'), primeAxis('b')])

    await user.click(screen.getAllByRole('combobox')[0])
    expect(screen.queryByText('Só este lançamento será alterado.')).not.toBeInTheDocument()

    await user.click(await applyBox())
    expect(screen.getByText('Só este lançamento será alterado.')).toBeInTheDocument()

    await user.click(await applyBox())
    expect(screen.queryByText('Só este lançamento será alterado.')).not.toBeInTheDocument()
  })

  it('deve voltar a marcar a caixinha na próxima vez que o menu abrir', async () => {
    const user = userEvent.setup()
    renderTable([primeAxis('a'), primeAxis('b')])

    await user.click(screen.getAllByRole('combobox')[0])
    await user.click(await applyBox())
    expect(await applyBox()).not.toBeChecked()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())

    await user.click(screen.getAllByRole('combobox')[1])

    expect(await applyBox()).toBeChecked()
  })

  it('não deve avisar nada quando a caixinha está desmarcada e a escolha não muda a categoria', async () => {
    const user = userEvent.setup()
    renderTable([
      primeAxis('a', { suggestedCategoryId: 'cat-food' }),
      primeAxis('b', { suggestedCategoryId: 'cat-food' }),
    ])

    await user.click(screen.getAllByRole('combobox')[0])
    await user.click(await applyBox())
    await pickFromOpenMenu(user, 'cat-food')

    expect(toast.info).not.toHaveBeenCalled()
  })

  it('deve respeitar a linha ajustada só nela quando outra linha igual muda depois', async () => {
    const user = userEvent.setup()
    renderTable([primeAxis('a'), primeAxis('b'), primeAxis('c')])

    // "b" muda sozinha para Outros
    await user.click(screen.getAllByRole('combobox')[1])
    await user.click(await applyBox())
    await pickFromOpenMenu(user, 'cat-other')

    // "a" muda com a caixinha marcada: só "c", que ainda tinha a categoria de "a", acompanha
    await chooseOption(user, screen.getAllByRole('combobox')[0], 'cat-transport')

    const [a, b, c] = screen.getAllByRole('combobox')
    expect(a).toHaveTextContent('Transporte')
    expect(b).toHaveTextContent('Outros')
    expect(c).toHaveTextContent('Transporte')
    expect(toast.info).toHaveBeenLastCalledWith('Categoria aplicada também a 1 lançamento igual.')
  })

  it('deve deixar mudar só uma linha mesmo depois de as iguais terem acompanhado', async () => {
    const user = userEvent.setup()
    const { ref } = renderTable([primeAxis('a'), primeAxis('b'), primeAxis('c')])

    await chooseOption(user, screen.getAllByRole('combobox')[0], 'cat-food')

    // Todas estão em Alimentação; "b" volta sozinha para Outros sem puxar nem desfazer as outras
    await user.click(screen.getAllByRole('combobox')[1])
    await user.click(await applyBox())
    await pickFromOpenMenu(user, 'cat-other')

    expect(ref.current!.getTransactions().map(t => t.categoryId)).toEqual(['cat-food', 'cat-other', 'cat-food'])
  })
})

describe('ImportPreviewTable — compras estornadas', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    nextId = 1
  })

  const purchase = () =>
    makeRow({
      id: 'purchase',
      date: '2026-12-01T00:00:00',
      amount: 80.89,
      description: 'COMPRA DÉBITO - IFD*DVINO EMPORIO',
      type: 'Expense',
      reversal: {
        role: 'Original',
        otherId: 'refund',
        date: '2026-12-03T00:00:00',
        amount: 80.89,
        description: 'ESTORNO DE COMPRA DÉBITO - IFD D',
      },
    })

  const refund = () =>
    makeRow({
      id: 'refund',
      date: '2026-12-03T00:00:00',
      amount: 80.89,
      description: 'ESTORNO DE COMPRA DÉBITO - IFD D',
      type: 'Income',
      reversal: {
        role: 'Reversal',
        otherId: 'purchase',
        date: '2026-12-01T00:00:00',
        amount: 80.89,
        description: 'COMPRA DÉBITO - IFD*DVINO EMPORIO',
      },
    })

  it('deve separar compra e estorno em uma seção própria', () => {
    renderTable([makeRow({ id: 'plain', description: 'MERCADO CENTRAL' }), purchase(), refund()])

    expect(screen.getByText(/Compras estornadas \(2\)/)).toBeInTheDocument()

    // As linhas comuns vêm primeiro; a seção de estornos fica por último, com a compra antes do estorno
    const rows = screen.getAllByTestId(/^import-row-/).map(r => r.getAttribute('data-testid'))
    expect(rows).toEqual(['import-row-plain', 'import-row-purchase', 'import-row-refund'])
  })

  it('deve começar com a compra e o estorno desmarcados', () => {
    renderTable([purchase(), refund()])

    expect(screen.getByRole('checkbox', { name: 'Selecionar COMPRA DÉBITO - IFD*DVINO EMPORIO' })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Selecionar ESTORNO DE COMPRA DÉBITO - IFD D' })).not.toBeChecked()
  })

  it('deve explicar em cada linha com quem ela se anula', () => {
    renderTable([purchase(), refund()])

    expect(screen.getByTestId('reversal-note-purchase')).toHaveTextContent('Estornada em 03/12/2026')
    expect(screen.getByTestId('reversal-note-refund')).toHaveTextContent(
      'Estorno de: COMPRA DÉBITO - IFD*DVINO EMPORIO',
    )
  })

  it('deve mostrar a compra antes do estorno', () => {
    renderTable([refund(), purchase()])

    const rows = screen.getAllByTestId(/^import-row-/).map(r => r.getAttribute('data-testid'))
    expect(rows).toEqual(['import-row-purchase', 'import-row-refund'])
  })

  it('não deve exigir categoria enquanto compra e estorno estão desmarcados', () => {
    const { onSummaryChange } = renderTable([purchase(), refund()])

    expect(lastSummary(onSummaryChange)).toMatchObject({ selected: 0, missingCategory: 0 })
  })

  it('não deve marcar compra e estorno em "Selecionar todas"', async () => {
    const user = userEvent.setup()
    const { ref } = renderTable([makeRow({ id: 'plain', description: 'MERCADO CENTRAL' }), purchase(), refund()])

    const selectAll = screen.getByRole('checkbox', { name: 'Selecionar todas' })
    await user.click(selectAll) // desmarca todas
    await user.click(selectAll) // marca todas de novo

    expect(ref.current!.getSelected()).toEqual(['plain'])
  })

  it('deve permitir importar a compra mesmo assim, marcando a linha à mão', async () => {
    const user = userEvent.setup()
    const { ref } = renderTable([purchase(), refund()])

    await user.click(screen.getByRole('checkbox', { name: 'Selecionar COMPRA DÉBITO - IFD*DVINO EMPORIO' }))

    expect(ref.current!.getSelected()).toEqual(['purchase'])
  })
})

describe('ImportPreviewTable — transferência pelo nome do próprio usuário', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    nextId = 1
  })

  const selfRow = (id: string, overrides: Partial<BankImportTransactionDto> = {}) =>
    makeRow({
      id,
      description: 'PIX ENVIADO AUREL HESS',
      merchantKey: 'aurel hess',
      isSelfTransfer: true,
      ...overrides,
    })

  it('deve vir marcada como transferência, com "Transferência" no combobox e o aviso do motivo', () => {
    renderTable([selfRow('a')])

    expect(combo('PIX ENVIADO AUREL HESS')).toHaveTextContent('Transferência')
    expect(screen.getByTestId('self-transfer-note-a')).toHaveTextContent('a descrição tem o seu nome')
  })

  it('deve descartar a categoria sugerida da linha marcada', () => {
    renderTable([selfRow('a', { suggestedCategoryId: 'cat-food', suggestedCategoryName: 'Alimentação', suggestionSource: 'Keyword' })])

    expect(combo('PIX ENVIADO AUREL HESS')).toHaveTextContent('Transferência')
    expect(combo('PIX ENVIADO AUREL HESS')).not.toHaveTextContent('Alimentação')
  })

  it('não deve exigir categoria da linha marcada', async () => {
    const { onSummaryChange } = renderTable([selfRow('a')])

    await waitFor(() => expect(lastSummary(onSummaryChange).missingCategory).toBe(0))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('deve enviar a linha como transferência, sem categoria', () => {
    const { ref } = renderTable([selfRow('a')])

    expect(ref.current!.getTransactions()).toEqual([
      expect.objectContaining({ id: 'a', type: 'Transfer', categoryId: EMPTY_GUID }),
    ])
  })

  it('deve enviar a receita do próprio usuário também como transferência', () => {
    const { ref } = renderTable([
      selfRow('in', { type: 'Income', description: 'PIX RECEBIDO AUREL HESS', merchantKey: 'aurel hess' }),
    ])

    expect(ref.current!.getTransactions()).toEqual([
      expect.objectContaining({ id: 'in', type: 'Transfer', categoryId: EMPTY_GUID }),
    ])
  })

  it('deve permitir desfazer pela setinha, voltando ao tipo original e sem o aviso', async () => {
    const user = userEvent.setup()
    const { ref, onSummaryChange } = renderTable([selfRow('a')])

    await user.click(screen.getByRole('button', { name: 'Marcar como original' }))

    expect(combo('PIX ENVIADO AUREL HESS')).toHaveTextContent('Sem categoria')
    expect(screen.queryByTestId('self-transfer-note-a')).not.toBeInTheDocument()
    expect(ref.current!.getTransactions()).toEqual([
      expect.objectContaining({ id: 'a', type: 'Expense' }),
    ])
    await waitFor(() => expect(lastSummary(onSummaryChange).missingCategory).toBe(1))
  })

  it('deve permitir trocar a categoria, o que desfaz a marcação', async () => {
    const user = userEvent.setup()
    const { ref } = renderTable([selfRow('a')])

    await chooseOption(user, combo('PIX ENVIADO AUREL HESS'), 'Alimentação')

    expect(screen.queryByTestId('self-transfer-note-a')).not.toBeInTheDocument()
    expect(ref.current!.getTransactions()).toEqual([
      expect.objectContaining({ id: 'a', type: 'Expense', categoryId: 'cat-food' }),
    ])
  })

  it('não deve marcar sozinha a linha que tem um par de transferência para decidir', () => {
    renderTable([
      selfRow('a', {
        transferMatch: {
          transactionId: 'other-account-tx',
          accountId: 'acc-2',
          accountName: 'Conta B',
          date: '2026-12-05T00:00:00',
          amount: 100,
          description: 'PIX RECEBIDO AUREL HESS',
          score: 70,
          status: 'Suggested',
          willConvert: true,
        },
      }),
    ])

    expect(screen.queryByTestId('self-transfer-note-a')).not.toBeInTheDocument()
    expect(combo('PIX ENVIADO AUREL HESS')).not.toHaveTextContent('Transferência')
  })

  it('não deve afetar as outras linhas do arquivo', () => {
    const { ref } = renderTable([selfRow('a'), primeAxis('b')])

    expect(combo('PIX ENVIADO - PRIME AXIS')).toHaveTextContent('Sem categoria')
    expect(screen.queryByTestId('self-transfer-note-b')).not.toBeInTheDocument()
    expect(ref.current!.getTransactions().find(t => t.id === 'b')).toEqual(
      expect.objectContaining({ type: 'Expense', categoryId: EMPTY_GUID }),
    )
  })

  it('não deve propagar para a linha marcada a categoria escolhida em outra linha com a mesma chave', async () => {
    const user = userEvent.setup()
    const { ref } = renderTable([
      selfRow('a'),
      makeRow({ id: 'b', description: 'PIX ENVIADO AUREL HESS 2', merchantKey: 'aurel hess' }),
    ])

    await chooseOption(user, combo('PIX ENVIADO AUREL HESS 2'), 'Alimentação')

    expect(combo('PIX ENVIADO AUREL HESS')).toHaveTextContent('Transferência')
    expect(ref.current!.getTransactions().find(t => t.id === 'a')).toEqual(
      expect.objectContaining({ type: 'Transfer', categoryId: EMPTY_GUID }),
    )
  })
})
