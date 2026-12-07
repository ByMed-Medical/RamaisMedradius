const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'ramais.json'), 'utf8').replace(/^\uFEFF/, ''));
const publicData = data.map(({ local, setor, subsetor, ramal, colaborador }) => ({ local, setor, subsetor, ramal, colaborador }));
fs.writeFileSync(path.join(root, 'assets/js/ramais-local.js'), '/* Gerado por atualizar-ramais-local.cjs a partir de ramais.json. */\nwindow.RAMAIS_LOCAL = ' + JSON.stringify(publicData) + ';\n');
console.log(`${publicData.length} ramais preparados para abertura local.`);
