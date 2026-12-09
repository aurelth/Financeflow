import { createRef } from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import ImportPreviewTable, {
  type ImportPreviewTableHandle,
} from '@/features/imports/components/ImportPreviewTable'
import type { BankImportTransactionDto } from '@/features/imports/types/imports.types'
import { TransactionType, type Category } from '@/features/categories/types/category.types'
import { chooseOption } from '../selectOption'

vi.mock('react-i18next', async () => (await import('../ptBRI18nMock')).ptBRI18nMock)

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn(), info: vi.fn() },
}))

const SUB_CONDOMINIO = 'cat-casa|sub-condominio'
const SUB_ALUGUEL = 'cat-casa|sub-aluguel'

function category(
  id: string,
  name: string,
  type: TransactionType,
  subcategories: Category['subcategories'] = [],
): Category {
  return {
    id,
    name,
    icon: 'tag',
    color: '#6366f1',
    type,
    isDefault: false,
    isActive: true,
    isOwner: true,
    isGoalCategory: false,
    subcategories,
  }
}

const categories: Category[] = [
  category('cat-casa', 'Casa', TransactionType.Expense, [
    { id: 'sub-aluguel', name: 'Aluguel', isActive: true },
    { id: 'sub-condominio', name: 'Condomínio', isActive: true },
    { id: 'sub-antiga', name: 'Reforma antiga', isActive: false },
  ]),
  category('cat-carro', 'Carro', TransactionType.Expense, [
    { id: 'sub-combustivel', name: 'Combustível', isActive: true },
  ]),
  category('cat-outros', 'Outros', TransactionType.Expense),
  category('cat-salario', 'Salário', TransactionType.Income, [
    { id: 'sub-bonus', name: 'Bônus', isActive: true },
  ]),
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

function imobiliaria(id: string, overrides: Partial<BankImportTransactionDto> = {}) {
  return makeRow({
    id,
    description: 'PIX ENVIADO - IMOBILIARIA SOL',
    merchantKey: 'imobiliaria sol',
    ...overrides,
  })
}

function renderTable(transactions: BankImportTransactionDto[], list: Category[] = categories) {
  const ref = createRef<ImportPreviewTableHandle>()
  render(<ImportPreviewTable ref={ref} transactions={transactions} categories={list} />)
  return { ref }
}

const combo = (description: string) =>
  screen.getByRole('combobox', { name: `Categoria de ${description}` })

describe('ImportPreviewTable — subcategorias', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    nextId = 1
  })

  describe('lista de opções', () => {
    it('deve listar as subcategorias ativas logo abaixo da sua categoria, recuadas', async () => {
      const user = userEvent.setup()
      renderTable([imobiliaria('a')])

      await user.click(combo('PIX ENVIADO - IMOBILIARIA SOL'))
      const options = within(await screen.findByRole('listbox')).getAllByRole('option')

      expect(options.map(o => o.textContent?.trim())).toEqual([
        'Sem categoria',
        'Casa',
        'Aluguel',
        'Condomínio',
        'Carro',
        'Combustível',
        'Outros',
      ])
      expect(options.map(o => within(o).queryByTestId('select-option-indent') !== null)).toEqual([
        false, false, true, true, false, true, false,
      ])
    })

    it('não deve listar subcategoria inativa', async () => {
      const user = userEvent.setup()
      renderTable([imobiliaria('a')])

      await user.click(combo('PIX ENVIADO - IMOBILIARIA SOL'))

      expect(within(await screen.findByRole('listbox')).queryByText('Reforma antiga')).not.toBeInTheDocument()
    })

    it('não deve listar subcategorias de receita numa despesa', async () => {
      const user = userEvent.setup()
      renderTable([imobiliaria('a')])

      await user.click(combo('PIX ENVIADO - IMOBILIARIA SOL'))

      expect(within(await screen.findByRole('listbox')).queryByText('Bônus')).not.toBeInTheDocument()
    })

    it('deve listar as subcategorias de receita numa entrada', async () => {
      const user = userEvent.setup()
      renderTable([makeRow({ id: 'a', description: 'SALARIO EMPRESA', type: 'Income' })])

      await user.click(combo('SALARIO EMPRESA'))
      const options = within(await screen.findByRole('listbox')).getAllByRole('option')

      expect(options.map(o => o.textContent?.trim())).toEqual(['Sem categoria', 'Salário', 'Bônus'])
    })
  })

  describe('escolha manual', () => {
    it('deve mostrar "Categoria › Subcategoria" no campo e enviar os dois ids', async () => {
      const user = userEvent.setup()
      const { ref } = renderTable([imobiliaria('a')])

      await chooseOption(user, combo('PIX ENVIADO - IMOBILIARIA SOL'), SUB_CONDOMINIO)

      expect(combo('PIX ENVIADO - IMOBILIARIA SOL')).toHaveTextContent('Casa › Condomínio')
      expect(ref.current!.getTransactions()).toEqual([
        { id: 'a', isSelected: true, categoryId: 'cat-casa', subcategoryId: 'sub-condominio', type: 'Expense' },
      ])
    })

    it('deve permitir escolher só a categoria, sem enviar subcategoria', async () => {
      const user = userEvent.setup()
      const { ref } = renderTable([imobiliaria('a')])

      await chooseOption(user, combo('PIX ENVIADO - IMOBILIARIA SOL'), 'cat-casa')

      expect(combo('PIX ENVIADO - IMOBILIARIA SOL')).toHaveTextContent(/^Casa$/)
      const [item] = ref.current!.getTransactions()
      expect(item.categoryId).toBe('cat-casa')
      expect(item).not.toHaveProperty('subcategoryId')
    })

    it('deve trocar a subcategoria dentro da mesma categoria', async () => {
      const user = userEvent.setup()
      const { ref } = renderTable([imobiliaria('a')])

      await chooseOption(user, combo('PIX ENVIADO - IMOBILIARIA SOL'), SUB_ALUGUEL)
      await chooseOption(user, combo('PIX ENVIADO - IMOBILIARIA SOL'), SUB_CONDOMINIO)

      expect(combo('PIX ENVIADO - IMOBILIARIA SOL')).toHaveTextContent('Casa › Condomínio')
      expect(ref.current!.getTransactions()[0]).toMatchObject({
        categoryId: 'cat-casa',
        subcategoryId: 'sub-condominio',
      })
    })

    it('deve largar a subcategoria ao voltar para só a categoria', async () => {
      const user = userEvent.setup()
      const { ref } = renderTable([imobiliaria('a')])

      await chooseOption(user, combo('PIX ENVIADO - IMOBILIARIA SOL'), SUB_ALUGUEL)
      await chooseOption(user, combo('PIX ENVIADO - IMOBILIARIA SOL'), 'cat-casa')

      expect(ref.current!.getTransactions()[0]).not.toHaveProperty('subcategoryId')
    })

    it('deve largar a subcategoria ao trocar para outra categoria', async () => {
      const user = userEvent.setup()
      const { ref } = renderTable([imobiliaria('a')])

      await chooseOption(user, combo('PIX ENVIADO - IMOBILIARIA SOL'), SUB_ALUGUEL)
      await chooseOption(user, combo('PIX ENVIADO - IMOBILIARIA SOL'), 'cat-outros')

      const [item] = ref.current!.getTransactions()
      expect(item.categoryId).toBe('cat-outros')
      expect(item).not.toHaveProperty('subcategoryId')
    })

    it('deve largar a subcategoria ao voltar para "Sem categoria"', async () => {
      const user = userEvent.setup()
      const { ref } = renderTable([imobiliaria('a')])

      await chooseOption(user, combo('PIX ENVIADO - IMOBILIARIA SOL'), SUB_ALUGUEL)
      await chooseOption(user, combo('PIX ENVIADO - IMOBILIARIA SOL'), '')

      expect(combo('PIX ENVIADO - IMOBILIARIA SOL')).toHaveTextContent('Sem categoria')
      expect(ref.current!.getTransactions()[0]).not.toHaveProperty('subcategoryId')
    })
  })

  describe('sugestão aprendida', () => {
    it('deve vir com categoria e subcategoria pré-selecionadas e o selo de aprendida', () => {
      const { ref } = renderTable([
        imobiliaria('a', {
          suggestedCategoryId: 'cat-casa',
          suggestedSubcategoryId: 'sub-aluguel',
          suggestionSource: 'Rule',
        }),
      ])

      expect(combo('PIX ENVIADO - IMOBILIARIA SOL')).toHaveTextContent('Casa › Aluguel')
      expect(screen.getByTestId('learned-suggestion')).toBeInTheDocument()
      expect(ref.current!.getTransactions()[0]).toMatchObject({
        categoryId: 'cat-casa',
        subcategoryId: 'sub-aluguel',
      })
    })

    it('deve cair para só a categoria quando a subcategoria aprendida não está mais disponível', () => {
      const { ref } = renderTable([
        imobiliaria('a', {
          suggestedCategoryId: 'cat-casa',
          suggestedSubcategoryId: 'sub-antiga',
          suggestionSource: 'Rule',
        }),
      ])

      expect(combo('PIX ENVIADO - IMOBILIARIA SOL')).toHaveTextContent(/^Casa$/)
      const [item] = ref.current!.getTransactions()
      expect(item.categoryId).toBe('cat-casa')
      expect(item).not.toHaveProperty('subcategoryId')
    })

    it('deve tirar o selo de aprendida ao trocar só a subcategoria', async () => {
      const user = userEvent.setup()
      renderTable([
        imobiliaria('a', {
          suggestedCategoryId: 'cat-casa',
          suggestedSubcategoryId: 'sub-aluguel',
          suggestionSource: 'Rule',
        }),
      ])

      await chooseOption(user, combo('PIX ENVIADO - IMOBILIARIA SOL'), SUB_CONDOMINIO)

      expect(screen.queryByTestId('learned-suggestion')).not.toBeInTheDocument()
    })

    it('não deve enviar subcategoria sugerida para uma linha marcada como transferência', async () => {
      const user = userEvent.setup()
      const { ref } = renderTable([
        imobiliaria('a', {
          suggestedCategoryId: 'cat-casa',
          suggestedSubcategoryId: 'sub-aluguel',
          suggestionSource: 'Rule',
        }),
      ])

      await user.click(screen.getByRole('button', { name: 'Marcar como transferência' }))

      const [item] = ref.current!.getTransactions()
      expect(item.type).toBe('Transfer')
      expect(item).not.toHaveProperty('subcategoryId')

      // Desfazer a marcação não ressuscita a subcategoria antiga
      await user.click(screen.getByRole('button', { name: 'Marcar como original' }))
      expect(combo('PIX ENVIADO - IMOBILIARIA SOL')).toHaveTextContent('Sem categoria')
    })

    it('deve descartar a subcategoria sugerida da linha que é transferência pelo nome do usuário', () => {
      const { ref } = renderTable([
        imobiliaria('a', {
          suggestedCategoryId: 'cat-casa',
          suggestedSubcategoryId: 'sub-aluguel',
          suggestionSource: 'Rule',
          isSelfTransfer: true,
        }),
      ])

      const [item] = ref.current!.getTransactions()
      expect(item.type).toBe('Transfer')
      expect(item).not.toHaveProperty('subcategoryId')
    })
  })

  describe('propagação para linhas iguais', () => {
    it('deve aplicar categoria e subcategoria às outras linhas iguais', async () => {
      const user = userEvent.setup()
      const { ref } = renderTable([imobiliaria('a'), imobiliaria('b'), imobiliaria('c')])

      await chooseOption(user, screen.getAllByRole('combobox')[0], SUB_CONDOMINIO)

      for (const combobox of screen.getAllByRole('combobox'))
        expect(combobox).toHaveTextContent('Casa › Condomínio')

      expect(
        ref.current!.getTransactions().map(t => [t.categoryId, t.subcategoryId]),
      ).toEqual([
        ['cat-casa', 'sub-condominio'],
        ['cat-casa', 'sub-condominio'],
        ['cat-casa', 'sub-condominio'],
      ])
      expect(toast.info).toHaveBeenCalledWith('Categoria aplicada também a 2 lançamentos iguais.')
    })

    it('deve propagar também quando só a subcategoria muda', async () => {
      const user = userEvent.setup()
      const aprendida = {
        suggestedCategoryId: 'cat-casa',
        suggestionSource: 'Rule' as const,
      }
      const { ref } = renderTable([
        imobiliaria('a', aprendida),
        imobiliaria('b', aprendida),
      ])

      await chooseOption(user, screen.getAllByRole('combobox')[0], SUB_ALUGUEL)

      expect(ref.current!.getTransactions().map(t => t.subcategoryId)).toEqual(['sub-aluguel', 'sub-aluguel'])
    })

    it('deve respeitar a linha que o usuário já ajustou para outra subcategoria', async () => {
      const user = userEvent.setup()
      const { ref } = renderTable([
        imobiliaria('a'),
        imobiliaria('b'),
        imobiliaria('c', { suggestedCategoryId: 'cat-casa', suggestedSubcategoryId: 'sub-aluguel' }),
      ])

      await chooseOption(user, screen.getAllByRole('combobox')[0], SUB_CONDOMINIO)

      const [a, b, c] = screen.getAllByRole('combobox')
      expect(a).toHaveTextContent('Casa › Condomínio')
      expect(b).toHaveTextContent('Casa › Condomínio')
      expect(c).toHaveTextContent('Casa › Aluguel')
      expect(ref.current!.getTransactions().map(t => t.subcategoryId)).toEqual([
        'sub-condominio',
        'sub-condominio',
        'sub-aluguel',
      ])
    })

    it('deve mover junto as linhas que tinham a mesma categoria e subcategoria de antes', async () => {
      const user = userEvent.setup()
      const antes = { suggestedCategoryId: 'cat-casa', suggestedSubcategoryId: 'sub-aluguel' }
      renderTable([imobiliaria('a', antes), imobiliaria('b', antes)])

      await chooseOption(user, screen.getAllByRole('combobox')[0], 'cat-outros')

      for (const combobox of screen.getAllByRole('combobox'))
        expect(combobox).toHaveTextContent('Outros')
    })

    it('não deve propagar a linha que ficou só com a categoria quando a outra tem subcategoria', async () => {
      const user = userEvent.setup()
      renderTable([
        imobiliaria('a', { suggestedCategoryId: 'cat-casa' }),
        imobiliaria('b', { suggestedCategoryId: 'cat-casa', suggestedSubcategoryId: 'sub-aluguel' }),
      ])

      await chooseOption(user, screen.getAllByRole('combobox')[0], 'cat-outros')

      const [a, b] = screen.getAllByRole('combobox')
      expect(a).toHaveTextContent('Outros')
      expect(b).toHaveTextContent('Casa › Aluguel')
    })
  })
})
