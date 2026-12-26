/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        eggshell: '#f4f1de',
        peach: '#e07a5f',
        indigo: '#3d405b',
        teal: '#81b29a',
        apricot: '#f2cc8f',
        cream: {
          50: '#FAF8EE',
          100: '#F4F1DE',
          200: '#EBE6CC',
          300: '#DDD5B3',
          400: '#C7BC92',
        },
        terracotta: {
          50: '#FDF3F0',
          100: '#FBE3DC',
          200: '#F6C6B8',
          300: '#EEA08A',
          400: '#E78B72',
          500: '#E07A5F',
          600: '#C96247',
          700: '#A64B34',
        },
        sage: {
          50: '#F2F7F4',
          100: '#E1EDE6',
          200: '#C4DBD0',
          300: '#A2C6B5',
          400: '#81B29A',
          500: '#659980',
          600: '#4F7A65',
          700: '#3D5F4E',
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
