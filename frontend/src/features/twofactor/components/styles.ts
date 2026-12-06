import type { CSSProperties } from 'react'

export const inputStyle: CSSProperties = {
  width: '100%',
  background: 'var(--ff-bg-elevated)',
  border: '1px solid var(--ff-border)',
  borderRadius: '10px',
  padding: '9px 14px',
  color: 'var(--ff-text-primary)',
  fontSize: '14px',
  outline: 'none',
  transition: 'border-color 0.15s',
}

export const labelStyle: CSSProperties = {
  display: 'block',
  fontSize: '11px',
  fontWeight: 500,
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  color: 'var(--ff-text-muted)',
  marginBottom: '4px',
}

export const primaryButtonStyle: CSSProperties = {
  background: 'var(--ff-brand)',
  color: 'var(--ff-on-brand)',
}

export const secondaryButtonStyle: CSSProperties = {
  background: 'var(--ff-bg-elevated)',
  color: 'var(--ff-text-secondary)',
  border: '1px solid var(--ff-border)',
}

export const dangerButtonStyle: CSSProperties = {
  background: 'var(--ff-expense)',
  color: 'var(--ff-on-expense)',
}
