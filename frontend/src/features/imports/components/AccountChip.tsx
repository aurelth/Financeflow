interface Props {
  name: string
  // Cor cadastrada na conta; sem ela, usa a cor da marca
  color?: string | null
}

/**
 * Nome da conta no histórico de importações, na cor que o usuário deu a ela:
 * dá para achar "Itaú" ou "Mercado Pago" de relance numa lista de extratos parecidos.
 */
export default function AccountChip({ name, color }: Props) {
  const tint = color || 'var(--ff-brand)'

  return (
    <span
      data-testid="account-chip"
      className="inline-flex max-w-full items-center gap-1.5 rounded-full text-xs"
      style={{
        padding:    '1px 9px 1px 7px',
        fontWeight: 600,
        color:      'var(--ff-text-primary)',
        background: `color-mix(in srgb, ${tint} 16%, transparent)`,
      }}
    >
      <span
        aria-hidden
        className="flex-shrink-0 rounded-full"
        style={{ width: 8, height: 8, background: tint }}
      />
      <span className="truncate">{name}</span>
    </span>
  )
}
