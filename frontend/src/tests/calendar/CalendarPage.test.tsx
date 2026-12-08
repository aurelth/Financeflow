import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import CalendarPage from '@/features/calendar/pages/CalendarPage'
import type { CalendarMonth } from '@/features/calendar/types/calendar.types'

vi.mock('react-i18next', async () => (await import('../ptBRI18nMock')).ptBRI18nMock)

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn(), info: vi.fn() },
}))

const totals = { toPay: 0, toReceive: 0, paid: 0, received: 0 }

const december: CalendarMonth = {
  month: 12,
  year: 2026,
  today: '2026-12-08T00:00:00',
  days: [],
  totals,
  overdue: { count: 0, expenseAmount: 0, incomeAmount: 0, entries: [] },
}

vi.mock('@/features/calendar/api/useCalendar', () => ({
  useCalendarMonth: () => ({ data: december, isLoading: false, isError: false }),
  usePayTransaction: () => ({ mutate: vi.fn(), isPending: false, variables: null }),
}))

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <CalendarPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )

describe('CalendarPage — meses e datas com inicial maiúscula', () => {
  beforeEach(() => {
    // Só a data é simulada: os timers reais continuam funcionando para o userEvent
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 8, 12, 0, 0) })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('deve mostrar o mês sozinho com a inicial maiúscula', () => {
    renderPage()

    expect(screen.getByTestId('calendar-month-label')).toHaveTextContent(/^Dezembro de 2026$/)
  })

  it('deve manter a preposição em minúscula', () => {
    renderPage()

    expect(screen.getByTestId('calendar-month-label').textContent).not.toContain(' De ')
  })

  it('deve abrir o título do dia selecionado com maiúscula, sem capitalizar o resto', () => {
    renderPage()

    // Hoje já vem selecionado ao abrir o mês corrente
    expect(screen.getByRole('heading', { level: 2, name: 'Terça-feira, 8 de dezembro' })).toBeInTheDocument()
  })

  it('deve manter a inicial maiúscula ao navegar para o mês seguinte', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole('button', { name: /próximo|seguinte/i }))

    expect(screen.getByTestId('calendar-month-label')).toHaveTextContent(/^Janeiro de 2027$/)
  })
})
