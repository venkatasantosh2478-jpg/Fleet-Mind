export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.tsx'],
  theme: {
    extend: {
      colors: {
        fm: {
          page: '#F0FDF4',
          green: '#15803D',
          greenHover: '#166534',
          light: '#BBF7D0',
          heading: '#14532D',
          text: '#1F4D35',
          mute: '#3B6E52',
          warn: '#D97706',
          err: '#DC2626',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
};
