import { useState } from 'react'
import { cn } from '@/lib/utils'

// Iniciais para quando não há foto (ou ela não carrega): até duas letras do nome
export function getInitials(name?: string | null): string {
  const letters = (name ?? '')
    .split(' ')
    .filter(Boolean)
    .map(part => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
  return letters || 'U'
}

export function getAvatarSrc(avatarUrl?: string | null): string | null {
  if (!avatarUrl) return null
  return `${import.meta.env.VITE_API_URL ?? ''}/uploads/avatars/${avatarUrl}`
}

interface UserAvatarProps {
  name?: string | null
  avatarUrl?: string | null
  // Tamanho e fonte vêm de quem usa (ex.: "w-8 h-8 text-xs")
  className?: string
  // soft = fundo suave (cabeçalho); solid = fundo da marca (menu lateral)
  variant?: 'soft' | 'solid'
}

// Foto do usuário; sem foto (ou se a imagem falhar) mostra as iniciais
export default function UserAvatar({ name, avatarUrl, className, variant = 'soft' }: UserAvatarProps) {
  const src = getAvatarSrc(avatarUrl)
  // Guarda qual endereço falhou: uma foto nova (outro endereço) tenta carregar de novo
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  const showPhoto = !!src && failedSrc !== src

  return (
    <div
      className={cn(
        'rounded-full overflow-hidden flex items-center justify-center font-semibold flex-shrink-0',
        className
      )}
      style={{
        background: showPhoto
          ? 'transparent'
          : variant === 'solid' ? 'var(--ff-brand)' : 'var(--ff-brand-soft)',
        color: variant === 'solid' ? 'var(--ff-on-brand)' : 'var(--ff-brand-ink)',
        border: '1px solid var(--ff-border)',
      }}
    >
      {showPhoto ? (
        <img
          src={src}
          alt={name ?? ''}
          className="w-full h-full object-cover"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        getInitials(name)
      )}
    </div>
  )
}
