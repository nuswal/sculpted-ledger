// Regenerate css/app.css:  npx tailwindcss@3.4.19 -c tools/tailwind.config.js -i tools/input.css -o css/app.css --minify
module.exports = {
  content: ['./*.html', './js/*.js'],
  darkMode: 'class',
  theme: { extend: {
    colors: {
      'primary':'#9c3e00','primary-dim':'#893600','primary-container':'#ff7a30',
      'on-primary':'#fff0ea','on-primary-container':'#401500',
      'secondary':'#b41b00','secondary-dim':'#9e1700',
      'on-secondary':'#ffefec','secondary-container':'#ffc4b8',
      'background':'#f2f7fe','surface':'#f2f7fe',
      'surface-bright':'#f2f7fe','surface-dim':'#ccd5df',
      'surface-container-lowest':'#ffffff','surface-container-low':'#ebf1f9',
      'surface-container':'#e2e9f1','surface-container-high':'#dce3ec',
      'surface-container-highest':'#d6dee7',
      'on-surface':'#2a2f35','on-surface-variant':'#565c62',
      'outline':'#72777e','outline-variant':'#a8aeb4',
      'error':'#b31b25','on-error':'#ffefee','error-container':'#fb5151',
      'tertiary':'#565d5f','on-tertiary':'#edf4f6',
    },
    fontFamily: { headline: ['Manrope'], body: ['Inter'], label: ['Inter'] },
  } },
  plugins: [require('@tailwindcss/forms')],
};
