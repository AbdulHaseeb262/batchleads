/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,jsx}',
    './src/components/**/*.{js,jsx}',
    './src/app/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        cyber: {
          black: '#0a0a0a',
          dark: '#1a1a1a',
          gray: '#2a2a2a',
          pink: '#ff00ff',
          cyan: '#00ffff',
          green: '#00ff00',
          purple: '#8a2be2',
          blue: '#0080ff',
        },
        neon: {
          pink: '#ff0080',
          cyan: '#00ffff',
          green: '#39ff14',
          purple: '#bf00ff',
        }
      },
      fontFamily: {
        mono: ['Courier New', 'monospace'],
        cyber: ['Orbitron', 'monospace'],
      },
      boxShadow: {
        neon: '0 0 20px rgba(255, 0, 255, 0.5)',
        'neon-cyan': '0 0 20px rgba(0, 255, 255, 0.5)',
        'neon-green': '0 0 20px rgba(57, 255, 20, 0.5)',
      },
      animation: {
        'pulse-neon': 'pulse-neon 2s ease-in-out infinite alternate',
        'glow': 'glow 2s ease-in-out infinite alternate',
        'flicker': 'flicker 3s linear infinite',
      },
      keyframes: {
        'pulse-neon': {
          '0%': { boxShadow: '0 0 5px rgba(255, 0, 255, 0.5)' },
          '100%': { boxShadow: '0 0 20px rgba(255, 0, 255, 0.8)' },
        },
        'glow': {
          '0%': { textShadow: '0 0 5px rgba(0, 255, 255, 0.5)' },
          '100%': { textShadow: '0 0 20px rgba(0, 255, 255, 0.8)' },
        },
        'flicker': {
          '0%, 19%, 21%, 23%, 25%, 54%, 56%, 100%': { opacity: 1 },
          '20%, 24%, 55%': { opacity: 0.4 },
        }
      }
    },
  },
  plugins: [],
}
