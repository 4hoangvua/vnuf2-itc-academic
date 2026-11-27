/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './frontend/index.html',
    './frontend/views/**/*.html',
    './frontend/modules/**/*.js'
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        serif: ['"Newsreader"', 'Georgia', 'Cambria', 'serif'],
        mono: ['"JetBrains Mono"', 'monospace']
      },
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        subtle: 'var(--bg-subtle)',
        elevated: 'var(--bg-elevated)',
        ink: {
          DEFAULT: 'var(--text-primary)',
          muted: 'var(--text-secondary)',
          faint: 'var(--text-faint)'
        },
        hairline: 'var(--border-subtle)',
        'border-strong': 'var(--border-strong)',
        accent: {
          DEFAULT: 'var(--accent-base)',
          hover: 'var(--accent-hover)',
          fg: 'var(--accent-fg)',
          soft: 'var(--accent-soft)'
        },
        ok: {
          DEFAULT: 'var(--status-ok-text)',
          soft: 'var(--status-ok-bg)'
        },
        warn: {
          DEFAULT: 'var(--status-warn-text)',
          soft: 'var(--status-warn-bg)'
        },
        err: {
          DEFAULT: 'var(--status-err-text)',
          soft: 'var(--status-err-bg)'
        }
      }
    }
  },
  plugins: []
};
