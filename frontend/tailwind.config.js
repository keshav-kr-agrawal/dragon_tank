/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#1E1433', // text, and the room
        table: '#3D2A63', // the edge the Dragons sit behind
        lilac: '#CFC4E6', // quiet text on ink
        marigold: '#FFC321' // the student: their words, their actions, their score
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        display: ['"Anek Latin"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif']
      }
    }
  },
  plugins: []
}
