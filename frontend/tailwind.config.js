export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#101a2a',
        paper: '#f6f5f1',
        muted: '#667085',
        danger: '#d94b4b',
        mint: '#dff3ea',
      },
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      boxShadow: { card: '0 20px 60px rgba(16, 26, 42, .08)' },
    },
  },
  plugins: [],
}
