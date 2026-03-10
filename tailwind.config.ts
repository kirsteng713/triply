import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // navy is now the primary purple — all existing `navy` classes auto-update
        navy: {
          DEFAULT: '#947FCC',
          dark: '#7B5CB8',
          light: '#B09FD8',
        },
        teal: {
          DEFAULT: '#377890',
          dark: '#2A5E72',
          light: '#4A95B0',
        },
        orange: {
          DEFAULT: '#CF633A',
          dark: '#B54E2B',
          light: '#E07A55',
        },
        lavender: {
          DEFAULT: '#F6D6FF',
          dark: '#E0A8FF',
        },
        deep: {
          DEFAULT: '#23002E',
          light: '#3D1A4B',
        },
      },
      animation: {
        shake: 'shake 0.4s ease-in-out',
        'slide-in': 'slideIn 0.3s ease-out',
        'bounce-dot': 'bounceDot 1.2s ease-in-out infinite',
      },
      keyframes: {
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '20%': { transform: 'translateX(-4px)' },
          '40%': { transform: 'translateX(4px)' },
          '60%': { transform: 'translateX(-4px)' },
          '80%': { transform: 'translateX(4px)' },
        },
        slideIn: {
          '0%': { transform: 'translateY(12px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        bounceDot: {
          '0%, 80%, 100%': { transform: 'translateY(0)', opacity: '0.4' },
          '40%': { transform: 'translateY(-8px)', opacity: '1' },
        },
      },
    },
  },
  plugins: [],
}
export default config
