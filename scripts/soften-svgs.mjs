import fs from 'node:fs';
import path from 'node:path';

const cardsDir = path.resolve('public/images/cards');
const svgRules = [
  ['#F97316', '#2D6A4F'],
  ['#EA580C', '#1F6343'],
  ['#C2410C', '#1B4332'],
  ['#FACC15', '#D8F3DC'],
  ['#FEF9C3', '#EEF5F0'],
  ['#FEF3C7', '#F1F6F2'],
  ['#FFEDD5', '#EDF4F0'],
  ['#FFF7ED', '#F4F7F4'],
  ['#FFFBEB', '#F3F7F4'],
  ['#FED7AA', '#D8E8DD'],
  ['#FDBA74', '#B7E4C7'],
  ['#FEF08A', '#E9F5EC']
];

for (const f of fs.readdirSync(cardsDir)) {
  if (!f.endsWith('.svg')) continue;
  const fp = path.join(cardsDir, f);
  let txt = fs.readFileSync(fp, 'utf8');
  for (const [from, to] of svgRules) {
    txt = txt.split(from).join(to);
  }
  if (f === 'publikasi-cover.svg') {
    txt = txt.replace('fill="#111827">TEGALSARI', 'fill="#FFFFFF">TEGALSARI');
    txt = txt.replace('fill="#1F2937">Purwosari', 'fill="#E2F1E8">Purwosari');
  }
  fs.writeFileSync(fp, txt, 'utf8');
}
console.log('SVG cards updated to soothing botanical palette.');
