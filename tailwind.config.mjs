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
        cream: 'var(--color-bg)',
        ink: 'var(--color-text)',
        muted: 'var(--color-muted)'
      },
      fontFamily: {
        heading: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif']
      },
      boxShadow: {
        warm: '0 10px 30px -10px rgba(249, 115, 22, 0.16)',
        card: '0 4px 20px -4px rgba(31, 41, 55, 0.08)'
      }
    }
  },
  plugins: []
};
