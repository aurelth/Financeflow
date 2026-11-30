/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        background:  'hsl(var(--background))',
        foreground:  'hsl(var(--foreground))',
        primary: {
          DEFAULT:    'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT:    'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT:    'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT:    'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        destructive: {
          DEFAULT:    'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        card: {
          DEFAULT:    'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        popover: {
          DEFAULT:    'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        border:  'hsl(var(--border))',
        input:   'hsl(var(--input))',
        ring:    'hsl(var(--ring))',

        // Paleta FinanceFlow
        ff: {
          base:             'var(--ff-bg-base)',
          card:             'var(--ff-bg-card)',
          elevated:         'var(--ff-bg-elevated)',
          border:           'var(--ff-border)',
          'border-subtle':  'var(--ff-border-subtle)',
          'border-strong':  'var(--ff-border-strong)',
          brand:            'var(--ff-brand)',
          'brand-hover':    'var(--ff-brand-hover)',
          'brand-soft':     'var(--ff-brand-soft)',
          'brand-ink':      'var(--ff-brand-ink)',
          'on-brand':       'var(--ff-on-brand)',
          hero:             'var(--ff-hero)',
          'on-hero':        'var(--ff-on-hero)',
          'text-primary':   'var(--ff-text-primary)',
          'text-secondary': 'var(--ff-text-secondary)',
          'text-muted':     'var(--ff-text-muted)',
          income:           'var(--ff-income)',
          expense:          'var(--ff-expense)',
          'on-expense':     'var(--ff-on-expense)',
          pending:          'var(--ff-pending)',
          scheduled:        'var(--ff-scheduled)',
          transfer:         'var(--ff-transfer)',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
    },
  },
  plugins: [],
}