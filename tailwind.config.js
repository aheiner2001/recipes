/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cream: {
          50: '#FDFBF7',
          100: '#F9F6F0',
          200: '#F1ECE1',
          300: '#E4DCcb',
          400: '#D2C5AF',
        },
        terracotta: {
          50: '#FFF5F2',
          100: '#FEE9E2',
          200: '#FCD1C2',
          300: '#F8A88E',
          400: '#F07551',
          500: '#E05A32',
          600: '#C8431C',
          700: '#A43212',
        },
        sage: {
          50: '#F4F7F4',
          100: '#E5EDE5',
          200: '#CCDBCC',
          300: '#A7C1A7',
          400: '#7E9F7E',
          500: '#5E7F5E',
          600: '#486448',
          700: '#384E38',
        },
        sunflower: {
          50: '#FFFDF0',
          100: '#FFF9D2',
          200: '#FFF1A3',
          300: '#FFE46B',
          400: '#FFD333',
          500: '#EAB308',
          600: '#CA8A04',
        },
        berry: {
          50: '#FDF2F4',
          100: '#FCE7EB',
          200: '#F9D0D8',
          300: '#F3A9B7',
          400: '#E8728A',
          500: '#D94364',
          600: '#BF2B4D',
        },
        warmgray: {
          50: '#FAF8F5',
          100: '#F2EFE9',
          200: '#E5E0D8',
          300: '#D0C9BE',
          400: '#A39B8F',
          500: '#7B7468',
          600: '#5E574D',
          700: '#433D35',
          800: '#2C2721',
          900: '#1C1916',
        }
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        'soft': '0 2px 10px -2px rgba(67, 61, 53, 0.06), 0 1px 3px -1px rgba(67, 61, 53, 0.04)',
        'card': '0 8px 24px -4px rgba(67, 61, 53, 0.08), 0 2px 6px -2px rgba(67, 61, 53, 0.04)',
        'lift': '0 14px 34px -6px rgba(67, 61, 53, 0.12), 0 4px 10px -3px rgba(67, 61, 53, 0.05)',
      }
    },
  },
  plugins: [],
}
