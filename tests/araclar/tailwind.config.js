const path = require('path'), kok = path.join(__dirname, '../..');
module.exports = {
  content: [path.join(kok, 'index.html'), path.join(kok, 'app.js')],
  theme: { extend: {
    fontFamily: { sans: ['Inter', 'sans-serif'], display: ['Outfit', 'sans-serif'] },
    colors: { brand: { 50: '#eff6ff', 100: '#dbeafe', 200: '#bfdbfe', 300: '#93c5fd', 400: '#60a5fa', 500: '#3b82f6', 600: '#2563eb', 700: '#1d4ed8', 800: '#1e40af', 900: '#1e3a8a' } }
  } }
};
