/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: {
          50: '#FDFBF8',
          100: '#FAF6F0',
          200: '#F3ECE1',
          300: '#E8DDD0',
          400: '#D4C3AE',
        },
        espresso: {
          950: '#160D08',
          900: '#24150E',
          800: '#382217',
          700: '#513121',
          600: '#6E442D',
        },
        caramel: {
          500: '#C86428',
          600: '#B0521C',
          400: '#DE7F44',
          100: '#FCECE2',
        },
        forest: {
          900: '#152A20',
          800: '#1D3A2B',
          700: '#28503B',
          500: '#2E7D4F',
          100: '#E5F2EA',
        },
      },
      fontFamily: {
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 6px 24px -8px rgba(36, 21, 14, 0.08), 0 1px 3px rgba(36, 21, 14, 0.04)',
        cardHover: '0 14px 36px -10px rgba(36, 21, 14, 0.14), 0 2px 6px rgba(36, 21, 14, 0.06)',
        nav: '0 -6px 28px rgba(36, 21, 14, 0.08)',
        fab: '0 10px 24px -4px rgba(200, 100, 40, 0.45)',
      },
      borderRadius: {
        '4xl': '2rem',
      },
    },
  },
  plugins: [],
};
