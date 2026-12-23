/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: 'var(--color-primary)',
          dark: 'var(--color-primary-dark)',
          deep: 'var(--color-primary-deep)',
          soft: 'var(--color-primary-soft)'
        },
        secondary: {
          DEFAULT: 'var(--color-secondary)',
          dark: 'var(--color-secondary-dark)',
          soft: 'var(--color-secondary-soft)'
        },
        accent: {
          DEFAULT: 'var(--color-accent)',
          soft: 'var(--color-accent-soft)'
        },
        gelora: {
          maroon: '#8C1C38',
          sage: '#90AE94',
          moss: '#767551',
          gold: '#DFAF5D',
          sky: '#79B8DE',
          deepblue: '#1E4663'
        },
        cream: 'var(--color-bg)',
        ink: 'var(--color-text)',
        muted: 'var(--color-muted)'
      },
      fontFamily: {
        display: ['"Berkshire Swash"', '"Playfair Display"', 'Georgia', 'serif'],
        heading: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', '"Inter"', 'system-ui', '-apple-system', 'sans-serif']
      },
      boxShadow: {
        warm: '0 18px 42px -12px rgba(26, 66, 51, 0.18)',
        card: '0 12px 34px -10px rgba(24, 58, 74, 0.10)',
        glass: '0 20px 48px -12px rgba(18, 48, 66, 0.18)'
      }
    }
  },
  plugins: []
};
