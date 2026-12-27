// The colours are CSS variables, and Tailwind can't make those see-through by itself:
// `bg-accent/15` got no rule at all. So they're mixed here. `bg-accent` stays as it is.
const mix = (name, under) => ({ opacityValue }) => {
  const plain = `var(--color-${name})`;
  const share = parseFloat(opacityValue) * (String(opacityValue).endsWith('%') ? 1 : 100);
  if (Number.isNaN(share)) return plain;
  return share === 0 ? 'transparent' : `color-mix(in srgb, ${plain} ${Number(share.toFixed(2))}%, ${under})`;
};
const color = (name) => mix(name, 'transparent');
// A soft background has a base of its own (--tint-base) instead of whatever is behind it,
// so that text of the same colour keeps 4.5:1 on it: `bg-success/15 text-success`.
const tint = (name) => mix(name, 'var(--tint-base)');

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    screens: {
      xs: '375px',
      sm: '480px',
      md: '640px',
      lg: '768px',
      xl: '1024px',
      '2xl': '1280px',
      '3xl': '1440px',
      '4xl': '1920px',
    },
    extend: {
      colors: {
        bg: color('bg'),
        surface: color('surface'),
        text: color('text'),
        muted: color('muted'),
        accent: color('accent'),
        'accent-hover': color('accent-hover'),
        'accent-text': color('accent-text'),
        secondary: color('secondary'),
        highlight: color('highlight'),
        border: color('border'),
        'border-strong': color('border-strong'),
        'on-accent': color('on-accent'),
        // Fixed pair for surfaces that sit over footage, where the
        // theme tokens flip but the context is always dark.
        bone: '#EDE8DC',
        ink:  '#191713',
        success: color('success'),
        error: color('error'),
        warning: color('warning'),
        info: color('info'),
      },
      backgroundColor: {
        muted: tint('muted'),
        accent: tint('accent'),
        'accent-hover': tint('accent-hover'),
        'accent-text': tint('accent-text'),
        success: tint('success'),
        error: tint('error'),
        warning: tint('warning'),
        info: tint('info'),
      },
      fontFamily: {
        display: ['"Clash Display"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      // Apple's type discipline: tracking and leading are size-specific.
      // The bigger the type, the tighter both get (large letters read as too
      // far apart); body sits near zero; small text opens up slightly.
      fontSize: {
        hero:    ['clamp(2.5rem, 8vw, 4rem)',      { lineHeight: '1.02', letterSpacing: '-0.03em' }],
        display: ['clamp(3rem, 10vw, 5.5rem)',     { lineHeight: '1',    letterSpacing: '-0.03em' }],
        h1:      ['clamp(2rem, 6vw, 3rem)',        { lineHeight: '1.05', letterSpacing: '-0.025em' }],
        h2:      ['clamp(1.6rem, 5vw, 2.25rem)',   { lineHeight: '1.1',  letterSpacing: '-0.02em' }],
        h3:      ['clamp(1.25rem, 3vw, 1.5rem)',   { lineHeight: '1.2',  letterSpacing: '-0.012em' }],
        body:    ['1rem',                          { lineHeight: '1.55' }],
        small:   ['0.875rem',                      { lineHeight: '1.45', letterSpacing: '0.004em' }],
        eyebrow: ['0.75rem',                       { letterSpacing: '0.14em' }],
      },
      borderRadius: {
        sm:   'var(--radius-sm)',
        md:   'var(--radius-md)',
        lg:   'var(--radius-lg)',
        xl:   'var(--radius-xl)',
        pill: 'var(--radius-pill)',
      },
      boxShadow: {
        sm:       'var(--shadow-sm)',
        md:       'var(--shadow-md)',
        lg:       'var(--shadow-lg)',
        float:    'var(--shadow-float)',
        soft:     '0 4px 24px -8px rgba(26,26,26,0.10)',
        elevated: '0 12px 40px -16px rgba(26,26,26,0.20)',
      },
      maxWidth: {
        site: '1400px',
      },
    },
  },
  plugins: [],
};
