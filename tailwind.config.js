/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        snow: '#F2FDFF',
        primary: '#4C8DAE',
        secondary: '#E8F4F8',
        accent: '#4C8DAE',
        textDark: '#2D3748',
        textLight: '#718096',
        bgLight: '#F2FDFF',
        bgCard: '#FFFFFF',
        borderSoft: '#D4E5EB',
        softBlue: '#E8F4F8',
        lightBlue: '#B8D8E8',
        deepBlue: '#2C5A7C',
        warmYellow: '#FFE4B5',
        softOrange: '#FFA07A',
      },
      fontFamily: {
        sans: ['PingFang SC', 'Microsoft YaHei', 'sans-serif'],
      },
      animation: {
        'bounce-gentle': 'bounce-gentle 1.5s ease-in-out infinite',
        'fade-in': 'fadeIn 0.6s ease-out',
        'slide-up': 'slideUp 0.5s ease-out',
        'pulse-soft': 'pulseSoft 2s ease-in-out infinite',
      },
      keyframes: {
        'bounce-gentle': {
          '0%, 100%': { transform: 'translateX(-50%) translateY(0)' },
          '50%': { transform: 'translateX(-50%) translateY(-6px)' },
        },
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(30px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '0.6' },
          '50%': { opacity: '1' },
        },
      },
      boxShadow: {
        'soft': '0 4px 12px rgba(0,0,0,0.08)',
        'card': '0 8px 24px rgba(0,0,0,0.1)',
        'hover': '0 12px 32px rgba(0,0,0,0.12)',
      },
    },
  },
  plugins: [],
};
