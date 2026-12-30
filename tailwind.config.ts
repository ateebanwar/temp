import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/app/**/*.{ts,tsx}',
    './src/components/**/*.{ts,tsx}',
    './src/shared/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['var(--font-display)', 'Cormorant Garamond', 'Georgia', 'serif'],
        script: ['var(--font-script)', 'Great Vibes', 'cursive'],
        urdu: ['var(--font-urdu-stack)'],
      },
    },
  },
  plugins: [],
};

export default config;
