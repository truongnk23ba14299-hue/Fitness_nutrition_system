/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Màu thương hiệu: cam năng lượng. Chữ trên nền brand-500 dùng `text-ink` để đủ tương phản.
        brand: {
          50: '#FFF4EC',
          100: '#FFE4CF',
          200: '#FEC9A0',
          300: '#FDA56A',
          400: '#FB8A3C',
          500: '#F97316',
          600: '#EA580C',
          700: '#C2410C',
          800: '#9A3412',
          900: '#7C2D12',
          950: '#431407',
        },
        // Màu nền tối: sidebar, dải số liệu, nút tối
        ink: {
          DEFAULT: '#111418',
          800: '#1C2127',
          700: '#1F252C',
          600: '#2B323A',
        },
      },
      fontFamily: {
        sans: ['Barlow', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Barlow Condensed"', 'Barlow', 'system-ui', 'sans-serif'],
      },
      borderWidth: {
        3: '3px',
      },
      scale: {
        102: '1.02',
      },
      boxShadow: {
        '2xs': '0 1px 2px 0 rgba(17, 20, 24, 0.05)',
        'xs': '0 1px 3px 0 rgba(17, 20, 24, 0.08), 0 1px 2px -1px rgba(17, 20, 24, 0.05)',
        'card': '0 1px 2px 0 rgba(17, 20, 24, 0.04), 0 4px 12px -4px rgba(17, 20, 24, 0.06)',
        'elevated': '0 14px 30px -6px rgba(17, 20, 24, 0.14), 0 6px 12px -4px rgba(17, 20, 24, 0.06)',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-400px 0' },
          '100%': { backgroundPosition: '400px 0' },
        },
      },
      animation: {
        shimmer: 'shimmer 1.4s linear infinite',
      },
    },
  },
  plugins: [],
}
