/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // Neutral on purpose. Colour belongs to the Dragons and to what a score means.
      colors: {
        ink: '#17191E',
        muted: '#5C6370',
        line: '#E1E4E9',
        surface: '#F5F6F8',
        marigold: '#F5B41C'
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'system-ui', 'sans-serif']
      }
    }
  },
  plugins: []
}
