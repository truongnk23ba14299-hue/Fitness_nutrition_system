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
        sans: ['"Be Vietnam Pro"', 'Barlow', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Barlow Condensed"', 'Barlow', 'system-ui', 'sans-serif'],
      },
      // Thang cỡ chữ toàn app (sửa ở đây là áp dụng cho mọi màn hình).
      // Mặc định Tailwind: xs 12 · sm 14 · base 16 · lg 18 · xl 20 · 2xl 24px
      // Be Vietnam Pro vốn to & rộng, nên chỉ nhích nhẹ chữ nhỏ; từ base trở lên giữ mặc định.
      fontSize: {
        xs: ['0.8125rem', { lineHeight: '1.125rem' }],  // 13px
        sm: ['0.9375rem', { lineHeight: '1.375rem' }],  // 15px
      },
      // Chữ xám phụ đậm hơn cho dễ đọc trên nền sáng (chỉ áp dụng cho màu chữ, không đổi viền/nền).
      // Mặc định: zinc-400 #a1a1aa, zinc-500 #71717a. Vùng nền tối được xử lý riêng trong index.css.
      textColor: {
        zinc: {
          400: '#82828c',
          500: '#5a5a63',
        },
      },
      // Nền xám nhạt ngả ấm cho hợp màu cam thương hiệu (chỉ áp dụng cho màu nền).
      // Mặc định: zinc-50 #fafafa, zinc-100 #f4f4f5.
      backgroundColor: {
        zinc: {
          50: '#F7F5F2',
          100: '#EFECE8',
        },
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
        // Zoom chậm cho ảnh hero (Ken Burns)
        'slow-zoom': {
          '0%': { transform: 'scale(1)' },
          '100%': { transform: 'scale(1.08)' },
        },
      },
      animation: {
        shimmer: 'shimmer 1.4s linear infinite',
        'slow-zoom': 'slow-zoom 20s ease-in-out infinite alternate',
      },
    },
  },
  plugins: [],
}
