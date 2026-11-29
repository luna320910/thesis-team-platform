/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // 品牌紫
        brand: {
          DEFAULT: '#7C5CFC',
          dark: '#5B3FD6',
          light: '#9D8BFF',
        },
        // 页面底色
        surface: '#F5F6FA',
        // 三层区分色
        ability: '#4C8DFF',
        interest: '#FF9F43',
        collab: '#7C5CFC',
        // 文字
        ink: '#1F2430',
        sub: '#6B7280',
        line: '#E5E7EB',
        grid: '#EEF0F4',
        // 语义色
        warn: '#F59E0B',
        ok: '#2ECC8B',
      },
      borderRadius: {
        card: '12px',
      },
      boxShadow: {
        card: '0 1px 3px rgba(31,36,48,0.05), 0 6px 18px rgba(31,36,48,0.04)',
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          'PingFang SC',
          'Microsoft YaHei',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
}
