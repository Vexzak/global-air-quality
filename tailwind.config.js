const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'] },
      colors: {
        page: token('page'),
        surface: token('surface'),
        surface2: token('surface-2'),
        line: token('line'),
        strong: token('line-strong'),
        fg: token('fg'),
        fg2: token('fg-2'),
        fg3: token('fg-3'),
        accent: token('accent'),
        link: token('ring'),
        'accent-hover': token('accent-hover'),
        'on-accent': token('on-accent'),
        good: token('good'),
        bad: token('bad'),
        warn: token('warn'),
      },
      boxShadow: { card: '0 1px 2px rgb(0 0 0 / 0.04)', pop: '0 8px 24px rgb(0 0 0 / 0.18)' },
    },
  },
  plugins: [],
};
