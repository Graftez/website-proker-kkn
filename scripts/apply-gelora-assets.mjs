import fs from 'node:fs';

// 1. Update wisata.json dengan foto lanskap asli Girimulyo / Menoreh
const wisata = JSON.parse(fs.readFileSync('src/data/wisata.json', 'utf8'));
const wisataFotos = [
  '/images/gelora/crop-kanopi-hutan.jpg',
  '/images/gelora/crop-puncak-kabut.jpg',
  '/images/gelora/sawah-bukit-menoreh.jpg',
  '/images/gelora/crop-lembah-hijau.jpg'
];
wisata.forEach((w, i) => {
  w.foto_sampul = wisataFotos[i % wisataFotos.length];
  w.galeri = [
    wisataFotos[i % wisataFotos.length],
    '/images/gelora/menoreh.jpg',
    '/images/gelora/persawahan-kulonprogo.jpg'
  ];
});
fs.writeFileSync('src/data/wisata.json', JSON.stringify(wisata, null, 2) + '\n');

// 2. Update homestay.json
const homestay = JSON.parse(fs.readFileSync('src/data/homestay.json', 'utf8'));
const hsFotos = [
  '/images/gelora/crop-dusun-lereng.jpg',
  '/images/gelora/crop-jalan-sawah.jpg',
  '/images/gelora/crop-puncak-kabut.jpg'
];
homestay.forEach((h, i) => {
  h.foto_sampul = hsFotos[i % hsFotos.length];
  h.galeri = [hsFotos[i % hsFotos.length], '/images/gelora/sawah-bukit-menoreh.jpg'];
});
fs.writeFileSync('src/data/homestay.json', JSON.stringify(homestay, null, 2) + '\n');

// 3. Update berita.json
const berita = JSON.parse(fs.readFileSync('src/data/berita.json', 'utf8'));
const brFotos = [
  '/images/gelora/crop-kanopi-hutan.jpg',
  '/images/gelora/persawahan-kulonprogo.jpg',
  '/images/gelora/menoreh.jpg',
  '/images/gelora/sawah-bukit-menoreh.jpg'
];
berita.forEach((b, i) => {
  b.foto_sampul = brFotos[i % brFotos.length];
});
fs.writeFileSync('src/data/berita.json', JSON.stringify(berita, null, 2) + '\n');

// 4. Update hasil_bumi.json
const hb = JSON.parse(fs.readFileSync('src/data/hasil_bumi.json', 'utf8'));
const hbFotos = [
  '/images/gelora/crop-lembah-hijau.jpg',
  '/images/gelora/crop-jalan-sawah.jpg',
  '/images/gelora/crop-kanopi-hutan.jpg',
  '/images/gelora/sawah-bukit-menoreh.jpg',
  '/images/gelora/crop-puncak-kabut.jpg',
  '/images/gelora/crop-dusun-lereng.jpg'
];
hb.forEach((item, i) => {
  item.foto = hbFotos[i % hbFotos.length];
});
fs.writeFileSync('src/data/hasil_bumi.json', JSON.stringify(hb, null, 2) + '\n');

// 5. Update tanaman.json agar kartu katalog memakai latar foto alam asli Girimulyo
const tanaman = JSON.parse(fs.readFileSync('src/data/tanaman.json', 'utf8'));
const tFotos = [
  '/images/gelora/crop-kanopi-hutan.jpg',
  '/images/gelora/crop-lembah-hijau.jpg',
  '/images/gelora/sawah-bukit-menoreh.jpg',
  '/images/gelora/crop-puncak-kabut.jpg'
];
tanaman.forEach((t, i) => {
  t.foto_utama = tFotos[i % tFotos.length];
  t.galeri = [tFotos[i % tFotos.length]];
});
fs.writeFileSync('src/data/tanaman.json', JSON.stringify(tanaman, null, 2) + '\n');

// 6. Update program.json
const prog = JSON.parse(fs.readFileSync('src/data/program.json', 'utf8'));
prog.forEach((p, i) => {
  p.sampul = i === 0 ? '/images/gelora/menoreh.jpg' : '/images/gelora/persawahan-kulonprogo.jpg';
});
fs.writeFileSync('src/data/program.json', JSON.stringify(prog, null, 2) + '\n');

// 7. Update galeri.json dengan foto-foto asli kawasan Kulon Progo & Perbukitan Menoreh
const galeri = {
  foto: [
    {
      id: 'gal-1',
      judul: 'Kabut Pagi di Gugusan Perbukitan Menoreh, Girimulyo',
      kategori: 'Alam',
      file: '/images/gelora/menoreh.jpg',
      alt: 'Gugusan Perbukitan Menoreh berselimut kabut biru di Girimulyo Kulon Progo',
      fotografer: 'Dokumentasi KKN-PPM UGM Gelora Girimulyo',
      tanggal: '2026-12-20'
    },
    {
      id: 'gal-2',
      judul: 'Bentang Persawahan & Perbukitan Kulon Progo',
      kategori: 'Alam',
      file: '/images/gelora/persawahan-kulonprogo.jpg',
      alt: 'Bentang persawahan hijau dengan latar Perbukitan Menoreh dan langit biru berawan',
      fotografer: 'Dokumentasi KKN-PPM UGM Gelora Girimulyo',
      tanggal: '2026-12-20'
    },
    {
      id: 'gal-3',
      judul: 'Keteduhan Lembah Hijau di Kaki Bukit Menoreh',
      kategori: 'Alam',
      file: '/images/gelora/sawah-bukit-menoreh.jpg',
      alt: 'Hamparan hijau di kaki perbukitan Menoreh Kecamatan Girimulyo',
      fotografer: 'Dokumentasi KKN-PPM UGM Gelora Girimulyo',
      tanggal: '2026-12-20'
    },
    {
      id: 'gal-4',
      judul: 'Kanopi Hutan Rakyat & Habitat Burung Liar Girimulyo',
      kategori: 'Wisata',
      file: '/images/gelora/crop-kanopi-hutan.jpg',
      alt: 'Kanopi pepohonan hijau lebat habitat burung liar di perbukitan Girimulyo',
      fotografer: 'Dokumentasi KKN-PPM UGM Gelora Girimulyo',
      tanggal: '2026-12-20'
    },
    {
      id: 'gal-5',
      judul: 'Suasana Permukiman Asri di Lereng Perbukitan',
      kategori: 'Homestay',
      file: '/images/gelora/crop-dusun-lereng.jpg',
      alt: 'Rumah-rumah warga asri di kaki bukit hijau Kulon Progo',
      fotografer: 'Dokumentasi KKN-PPM UGM Gelora Girimulyo',
      tanggal: '2026-12-20'
    },
    {
      id: 'gal-6',
      judul: 'Jalur Pedesaan Menuju Kawasan Agrowisata Warga',
      kategori: 'Kegiatan',
      file: '/images/gelora/crop-jalan-sawah.jpg',
      alt: 'Jalan pedesaan membelah hamparan hijau menuju lereng bukit',
      fotografer: 'Dokumentasi KKN-PPM UGM Gelora Girimulyo',
      tanggal: '2026-12-20'
    }
  ],
  video_youtube: []
};
fs.writeFileSync('src/data/galeri.json', JSON.stringify(galeri, null, 2) + '\n');
console.log('Successfully applied real Gelora Girimulyo photo assets to all JSON files.');
