import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'

/**
 * Escolhe uma opção do <Select> personalizado (equivalente ao `user.selectOptions` do select nativo).
 * `option` casa com o texto da opção ou com o seu valor (data-value).
 */
export async function chooseOption(user: UserEvent, trigger: HTMLElement, option: string | RegExp) {
  await user.click(trigger)
  const listbox = await screen.findByRole('listbox')
  const options = within(listbox).getAllByRole('option')
  const match = options.find(o =>
    typeof option === 'string'
      ? o.getAttribute('data-value') === option || o.textContent?.trim() === option
      : option.test(o.textContent ?? ''),
  )
  if (!match) throw new Error(`Opção "${String(option)}" não encontrada no Select`)
  await user.click(match)
}
