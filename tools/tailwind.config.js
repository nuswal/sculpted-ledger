// Regenerate css/app.css:  npx tailwindcss@3.4.19 -c tools/tailwind.config.js -i tools/input.css -o css/app.css --minify
const v = (c, a) => a
  ? `rgb(var(--c-${c}) / calc(var(--a-${a}) * <alpha-value>))`
  : `rgb(var(--c-${c}) / <alpha-value>)`;

module.exports = {
  content: ['./*.html', './js/*.js'],
  darkMode: 'class',
  theme: { extend: {
    colors: {
      // Tokens resolve to CSS variables in css/theme.css (light + dark)
      'primary': v('accent'), 'primary-dim': v('accent-2'), 'primary-container': v('accent'),
      'on-primary': v('on-accent'), 'on-primary-container': v('on-accent'),
      'secondary': v('accent-2'), 'secondary-dim': v('accent-2'), 'on-secondary': v('on-accent'), 'secondary-container': v('accent'),
      'background': v('bg', 'bg'), 'surface': v('bg', 'bg'), 'surface-bright': v('bg', 'bg'),
      'surface-dim': v('glass', 'dim'),
      'surface-container-lowest': v('glass', 'glass'), 'surface-container-low': v('glass', 'low'),
      'surface-container': v('glass', 'mid'), 'surface-container-high': v('glass', 'high'),
      'surface-container-highest': v('glass', 'dim'),
      'on-surface': v('ink'), 'on-surface-variant': v('ink-2'),
      'outline': v('line'), 'outline-variant': v('line-2'),
      'error': v('neg'), 'on-error': v('on-accent'), 'error-container': v('neg'),
      'tertiary': v('ink-2'), 'on-tertiary': v('bg'),
      'pos': v('pos'), 'neg': v('neg'),
    },
    fontFamily: { headline: ['-apple-system', 'BlinkMacSystemFont', 'SF Pro Display', 'Segoe UI Variable Display', 'Inter', 'sans-serif'], body: ['-apple-system', 'BlinkMacSystemFont', 'SF Pro Text', 'Segoe UI Variable Text', 'Inter', 'sans-serif'] },
  } },
  plugins: [require('@tailwindcss/forms')],
};
