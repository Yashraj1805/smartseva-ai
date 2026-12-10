/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#eef2f8',
          100: '#d9e2f0',
          200: '#b3c5e1',
          300: '#8ca8d1',
          400: '#5f85bb',
          500: '#3d66a3',
          600: '#2d4f84',
          700: '#213b63',
          800: '#152747',
          900: '#0b1830',
          950: '#060f1d',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Noto Sans Devanagari', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
