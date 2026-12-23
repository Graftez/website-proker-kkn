import fs from 'node:fs';

let code = fs.readFileSync('src/scripts/admin-app.js', 'utf8');

const replacements = [
  ['bg-white rounded-2xl p-6 sm:p-8 border border-stone-200', 'glass-card rounded-[28px] p-6 sm:p-8'],
  ['bg-white rounded-2xl p-6 border border-stone-200', 'glass-card rounded-[28px] p-6'],
  ['bg-white rounded-2xl p-4 border border-stone-200', 'editorial-card rounded-2xl p-4'],
  ['bg-white rounded-2xl p-3.5 border border-stone-200', 'editorial-card rounded-2xl p-3.5'],
  ['font-heading font-extrabold text-2xl text-slate-900', 'swash-section text-2xl sm:text-3xl text-primary-dark'],
  ['p-4 rounded-2xl bg-stone-50 border border-stone-200', 'p-4 rounded-2xl bg-white/75 border border-white shadow-sm'],
  ['rounded-xl border border-stone-300', 'rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner'],
  ['/images/cards/tanaman-rimpang.svg', '/images/gelora/crop-kanopi-hutan.jpg'],
  ['/images/cards/berita-warga.svg', '/images/gelora/menoreh.jpg'],
  ['/images/cards/wisata-toga.svg', '/images/gelora/crop-puncak-kabut.jpg'],
  ['/images/cards/homestay-joglo.svg', '/images/gelora/crop-dusun-lereng.jpg'],
  ['/images/cards/hasil-bumi.svg', '/images/gelora/crop-lembah-hijau.jpg']
];

for (const [from, to] of replacements) {
  code = code.split(from).join(to);
}

fs.writeFileSync('src/scripts/admin-app.js', code, 'utf8');
console.log('Polished all Admin tabs and forms to Gelora Girimulyo glassmorphism.');
