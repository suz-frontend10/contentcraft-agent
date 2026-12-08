/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canvas: '#FAFAF7',
        surface: '#FFFFFF',
        muted: '#F1F3EF',
        line: '#E2E6E1',
        ink: {
          DEFAULT: '#202522',
          secondary: '#68716B',
        },
        brand: {
          DEFAULT: '#365B4D',
          hover: '#29483C',
          subtle: '#E7EDE8',
        },
        semantic: {
          success: '#39734F',
          warning: '#A66B24',
          error: '#B54747',
        },
        dark: {
          950: '#09090B',
          900: '#111114',
          850: '#18181B',
          800: '#27272A',
          700: '#3F3F46',
          600: '#52525B',
        },
        accent: {
          DEFAULT: '#365B4D',
          hover: '#29483C',
          subtle: '#E7EDE8',
          border: '#C8D6CD',
        },
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      boxShadow: {
        subtle: '0 1px 2px 0 rgba(32, 37, 34, 0.04)',
        card: '0 1px 3px 0 rgba(32, 37, 34, 0.05), 0 1px 2px -1px rgba(32, 37, 34, 0.03)',
        'card-hover': '0 6px 18px -4px rgba(32, 37, 34, 0.08), 0 2px 6px -2px rgba(32, 37, 34, 0.04)',
      },
    },
  },
  plugins: [],
};
