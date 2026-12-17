/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        paytm: {
          navy: '#002970',
          dark: '#001B4A',
          cyan: '#00BAF2',
          sky: '#E6F8FE',
          mint: '#059669',
        },
      },
    },
  },
  plugins: [],
};
