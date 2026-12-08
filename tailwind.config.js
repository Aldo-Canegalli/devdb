/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ['class'],
  content: ['./app/**/*.{js,ts,jsx,tsx}', './components/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        devdb: { background: '#0A0F1F', panel: '#151E32', mint: '#01c38e', muted: '#94A3B8' },
      },
      borderRadius: { xl: '0.8rem' },
    },
  },
  plugins: [],
}
