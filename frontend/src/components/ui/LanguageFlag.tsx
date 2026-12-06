// Bandeiras em SVG: o Windows não desenha os emojis de bandeira (aparece só "BR", "US"...),
// então o desenho vai junto com o app e fica igual em qualquer sistema.
export type FlagLanguage = 'pt-BR' | 'en-US' | 'es-ES' | 'fr-FR'

const US_STARS = [0, 1, 2, 3].flatMap(col =>
  [0, 1, 2].map(row => ({ x: 1.4 + col * 2.4, y: 1.4 + row * 2.9 }))
)

function FlagArt({ lang }: { lang: FlagLanguage }) {
  switch (lang) {
    case 'pt-BR':
      return (
        <>
          <rect width="24" height="18" fill="#009C3B" />
          <polygon points="12,2 22,9 12,16 2,9" fill="#FFDF00" />
          <circle cx="12" cy="9" r="3.6" fill="#002776" />
        </>
      )
    case 'en-US':
      return (
        <>
          <rect width="24" height="18" fill="#FFFFFF" />
          {[0, 2, 4, 6, 8, 10, 12].map(i => (
            <rect key={i} y={(i * 18) / 13} width="24" height={18 / 13} fill="#B22234" />
          ))}
          <rect width="10.8" height={(7 * 18) / 13} fill="#3C3B6E" />
          {US_STARS.map((s, i) => (
            <circle key={i} cx={s.x + 0.4} cy={s.y + 0.2} r="0.5" fill="#FFFFFF" />
          ))}
        </>
      )
    case 'es-ES':
      return (
        <>
          <rect width="24" height="18" fill="#AA151B" />
          <rect y="4.5" width="24" height="9" fill="#F1BF00" />
        </>
      )
    case 'fr-FR':
      return (
        <>
          <rect width="8" height="18" fill="#0055A4" />
          <rect x="8" width="8" height="18" fill="#FFFFFF" />
          <rect x="16" width="8" height="18" fill="#EF4135" />
        </>
      )
  }
}

export default function LanguageFlag({ lang, className }: { lang: FlagLanguage; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 18"
      width="24"
      height="18"
      aria-hidden="true"
      focusable="false"
      className={className}
      style={{
        borderRadius: 3,
        overflow: 'hidden',
        flexShrink: 0,
        boxShadow: '0 0 0 1px color-mix(in srgb, var(--ff-text-primary) 18%, transparent)',
      }}
    >
      <FlagArt lang={lang} />
    </svg>
  )
}
