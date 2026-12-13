/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'] },
      colors: {
        ink: { 950: '#0B0F19', 900: '#161C2C', 800: '#1E2538', 700: '#2A3248' },
        paper: { 50: '#F6F8FC' },
        grow: '#34D399', prod: '#4F80FF', learn: '#A78BFA', energy: '#FB923C', well: '#F472B6',
        muted: '#94A3B8',
      },
      borderRadius: { card: '22px' },
      boxShadow: {
        soft: '0 1px 2px rgba(15,23,42,.04), 0 8px 24px -12px rgba(15,23,42,.12)',
        glow: '0 10px 40px -10px rgba(79,128,255,.45)',
      },
    },
  },
  plugins: [],
};
