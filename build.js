// Puts calc.js inside page.html, so index.html works as a single file anywhere.
const fs = require('fs');
fs.writeFileSync('index.html', fs.readFileSync('page.html', 'utf8').replace('/*CALC*/', () => fs.readFileSync('calc.js', 'utf8')));
