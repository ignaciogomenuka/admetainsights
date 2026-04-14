/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Outfit', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      colors: {
        surface: {
          base:    '#09090b',
          sidebar: '#0f0f11',
          elevated:'#1a1a1e',
          card:    '#18181b',
          border:  '#27272a'
        },
        brand: {
          DEFAULT: '#2563eb',
          hover:   '#1d4ed8',
          muted:   '#1e3a8a',
        }
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(0,0,0,0.4), 0 1px 2px -1px rgba(0,0,0,0.4)',
        elevated: '0 4px 6px -1px rgba(0,0,0,0.5), 0 2px 4px -2px rgba(0,0,0,0.5)',
        modal: '0 20px 40px -8px rgba(0,0,0,0.7)',
      },
      typography: {
        invert: {
          css: {
            '--tw-prose-body':        '#cbd5e1',
            '--tw-prose-headings':    '#f1f5f9',
            '--tw-prose-bold':        '#f1f5f9',
            '--tw-prose-code':        '#93c5fd',
            '--tw-prose-pre-bg':      '#18181b',
            '--tw-prose-bullets':     '#2563eb',
            '--tw-prose-hr':          '#27272a',
            '--tw-prose-th-borders':  '#27272a',
            '--tw-prose-td-borders':  '#27272a',
            '--tw-prose-quotes':      '#94a3b8',
            '--tw-prose-quote-borders': '#2563eb',
          }
        }
      }
    }
  },
  plugins: [
    require('@tailwindcss/typography')
  ]
};
