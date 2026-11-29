export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: { canvas: '#0B0D12', surface: '#121620', card: '#1A2030', line: '#2A3248', brand: '#8B5CF6', magenta: '#EC4899' },
      backgroundImage: { 'brand-gradient': 'linear-gradient(90deg,#8B5CF6,#EC4899)' },
    },
  },
  plugins: [],
};
