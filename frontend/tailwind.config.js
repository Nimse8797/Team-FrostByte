/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Instrument Sans', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        display: ['Space Grotesk', 'Instrument Sans', 'system-ui', 'sans-serif'],
        mono: ['Space Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        fog: {
          dense: '#8A1B1E',
          moderate: '#854D0E',
          light: '#A16207',
          clear: '#1E4D3B',
          unknown: '#56615F',
        },
      },
    },
  },
  plugins: [],
}
