import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Pembuat file PDF multi-halaman ringan (murni standar PDF 1.4 tanpa library berat)
 * agar fitur Flipbook & Unduh PDF dapat langsung diuji secara nyata.
 */
function escapePdfText(str) {
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function buildMultiPagePdf(pages) {
  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length;
  };

  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontItalicId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique >>');

  const pageIds = [];
  const pagesPlaceholderId = addObj(''); // diisi setelah semua halaman selesai

  for (let i = 0; i < pages.length; i++) {
    const p = pages[i];
    const lines = [];

    // Latar halaman krem hangat (#FFFBF5 -> 1.0 0.984 0.96)
    lines.push('1.0 0.984 0.96 rg 0 0 595 842 re f');

    // Header blok warna (Oranye Rompi / Hijau Daun)
    const [r, g, b] = p.headerColor || [0.976, 0.451, 0.086];
    lines.push(`${r} ${g} ${b} rg 0 680 595 162 re f`);

    // Pita Kuning Stabilo ala Rompi KKN
    lines.push('0.98 0.80 0.08 rg 0 670 595 10 re f');

    // Nomor halaman & lencana atas
    lines.push('BT /F1 11 Tf 0.1 0.1 0.1 rg 44 805 Td (' + escapePdfText(p.badge || 'PADUKUHAN TEGALSARI - PURWOSARI') + ') Tj ET');
    lines.push('BT /F1 24 Tf 0.07 0.09 0.15 rg 44 760 Td (' + escapePdfText(p.title) + ') Tj ET');
    if (p.subtitle) {
      lines.push('BT /F2 13 Tf 0.12 0.16 0.22 rg 44 732 Td (' + escapePdfText(p.subtitle) + ') Tj ET');
    }

    // Kotak ilustrasi dekoratif di tengah atas
    lines.push('0.99 0.93 0.83 rg 44 510 507 130 re f');
    lines.push('0.976 0.451 0.086 RG 2 w 44 510 507 130 re S');
    // Bukit hijau dekoratif di dalam kotak
    lines.push('0.13 0.77 0.37 rg 46 512 503 48 re f');
    lines.push('0.08 0.50 0.24 rg 46 512 503 26 re f');
    lines.push('0.98 0.80 0.08 rg 475 595 24 24 re f');
    lines.push('BT /F3 12 Tf 0.35 0.20 0.06 rg 64 590 Td (' + escapePdfText(p.boxCaption || 'Dokumentasi Visual & Edukasi Padukuhan Tegalsari') + ') Tj ET');

    // Isi paragraf / poin-poin
    let y = 470;
    for (const block of p.blocks || []) {
      if (block.heading) {
        lines.push(`BT /F1 14 Tf 0.76 0.25 0.05 rg 44 ${y} Td (${escapePdfText(block.heading)}) Tj ET`);
        y -= 22;
      }
      for (const line of block.lines || []) {
        lines.push(`BT /F2 11.5 Tf 0.12 0.16 0.22 rg 44 ${y} Td (${escapePdfText(line)}) Tj ET`);
        y -= 18;
      }
      y -= 12;
    }

    // Footer halaman
    lines.push('0.90 0.85 0.78 RG 1 w 44 58 507 0 re S');
    lines.push(`BT /F2 10 Tf 0.35 0.38 0.42 rg 44 38 Td (${escapePdfText('Padukuhan Tegalsari, Purwosari  |  Halaman ' + (i + 1) + ' dari ' + pages.length)}) Tj ET`);

    const streamData = lines.join('\n');
    const contentId = addObj(`<< /Length ${Buffer.byteLength(streamData, 'utf-8')} >>\nstream\n${streamData}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesPlaceholderId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontBoldId} 0 R /F2 ${fontRegularId} 0 R /F3 ${fontItalicId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objects[pagesPlaceholderId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
  const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesPlaceholderId} 0 R >>`);

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(pdf, 'utf-8'));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = Buffer.byteLength(pdf, 'utf-8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf-8');
}

async function main() {
  const outDir = path.resolve('public/uploads/publikasi');
  await fs.mkdir(outDir, { recursive: true });

  const photomagazine = buildMultiPagePdf([
    {
      badge: 'PHOTOMAGAZINE EDISI 2026 - SAMPUL DEPAN',
      title: 'PESONA PAGI TEGALSARI',
      subtitle: 'Potret Alam, Anggrek, Kebun TOGA, & Kehangatan Warga Purwosari',
      boxCaption: 'Kabut tipis menyelimuti lereng hijau Padukuhan Tegalsari saat matahari terbit.',
      blocks: [
        {
          heading: 'Tentang Photomagazine Ini',
          lines: [
            'Majalah foto digital ini merekam kehidupan sehari-hari dan kekayaan hayati',
            'Padukuhan Tegalsari: mulai dari embun pagi di daun anggrek bulan, aktivitas',
            'burung liar di tajuk pepohonan, hingga senyum hangat warga merawat kebun.'
          ]
        },
        {
          heading: 'Cara Membaca di Website',
          lines: [
            '- Geser atau klik tombol Halaman Berikutnya pada mode Flipbook interaktif.',
            '- Gunakan tombol Layar Penuh untuk tampilan majalah dua halaman di laptop.',
            '- Klik Unduh PDF bila ingin menyimpan dan membaca secara luring (offline).'
          ]
        }
      ]
    },
    {
      badge: 'BAB 1 - LANSKAP & BIRDWATCHING',
      title: 'Harmoni Kicau Burung Pagi',
      subtitle: 'Koridor Hijau Bebas Perburuan di Perbukitan Tegalsari',
      headerColor: [0.95, 0.52, 0.12],
      boxCaption: 'Pengamatan burung liar pukul 06.00 WIB di jalur setapak Bukit Tegalsari.',
      blocks: [
        {
          heading: 'Surga Kecil Pengamat Burung',
          lines: [
            'Pepohonan tua dan kebun campuran warga menjadi ruang hidup yang aman bagi',
            'burung Cekakak Jawa, Madu Sriganti, Cipoh Kacat, hingga Kutilang.',
            'Kesepakatan warga melarang perburuan membuat burung-burung tetap lestari.'
          ]
        },
        {
          heading: 'Waktu & Etika Pengamatan',
          lines: [
            '1. Datang pada pagi hari pukul 05.30 - 08.30 WIB dengan pakaian warna alami.',
            '2. Jaga ketenangan suara dan jarak aman agar tidak mengganggu sarang.',
            '3. Hubungi pemandu lokal Pokdarwis untuk titik pengamatan terbaik.'
          ]
        }
      ]
    },
    {
      badge: 'BAB 2 - KEBUN TOGA & QR TAGGING',
      title: 'Jejak Ilmu di Setiap Rimpang',
      subtitle: 'Belajar Tanaman Obat Keluarga Langsung dari Kebunnya',
      headerColor: [0.15, 0.68, 0.32],
      boxCaption: 'Papan QR Code di Bedeng A menghubungkan tanaman fisik ke katalog digital.',
      blocks: [
        {
          heading: 'Laboratorium Alam Terbuka',
          lines: [
            'Jahe merah, kunyit, temulawak, kumis kucing, sambiloto, dan serai wangi',
            'ditata rapi dalam bedeng-bedeng edukatif yang dikelola bersama KWT.',
            'Cukup pindai QR Code pada label tanaman untuk membaca nama ilmiah & khasiat.'
          ]
        },
        {
          heading: 'Rujukan Kesehatan Kredibel',
          lines: [
            'Seluruh informasi manfaat dan pengolahan mengacu pada Formularium Ramuan',
            'Obat Tradisional Indonesia (FROTI) Kementerian Kesehatan RI.'
          ]
        }
      ]
    },
    {
      badge: 'BAB 3 - KONSERVASI ANGGREK',
      title: 'Anggunnya Puspa Lereng Bukit',
      subtitle: 'Anggrek Bulan & Anggrek Merpati di Pekarangan Warga',
      headerColor: [0.976, 0.451, 0.086],
      boxCaption: 'Mekarnya kelopak putih Anggrek Bulan (Phalaenopsis amabilis) di Rumah Teduh.',
      blocks: [
        {
          heading: 'Merawat Tanpa Merusak Alam',
          lines: [
            'Udara lembap perbukitan Purwosari sangat cocok bagi pertumbuhan anggrek.',
            'Warga memperbanyak koleksi anggrek di rumah teduh dan batang pohon halaman',
            'sebagai daya tarik estetika sekaligus edukasi pelestarian flora lokal.'
          ]
        }
      ]
    },
    {
      badge: 'BAB 4 - HASIL BUMI & AGROWISATA',
      title: 'Manisnya Hasil Bumi Tegalsari',
      subtitle: 'Salak Segar, Pisang Kebun, Kopi, & Teh Rakyat',
      headerColor: [0.15, 0.68, 0.32],
      boxCaption: 'Tandan salak matang pohon siap dipetik langsung bersama petani warga.',
      blocks: [
        {
          heading: 'Dari Kebun Langsung ke Tangan Tamu',
          lines: [
            'Tanah subur Tegalsari menghasilkan salak yang renyah dan manis segar,',
            'beragam jenis pisang kebun, serta tanaman teh dan kopi perbukitan.',
            'Tamu dapat membeli hasil panen segar langsung saat berkunjung ke kebun.'
          ]
        }
      ]
    },
    {
      badge: 'PENUTUP - HOMESTAY & KONTAK',
      title: 'Menginap Serasa Pulang ke Desa',
      subtitle: 'Sambutan Hangat Warga Padukuhan Tegalsari',
      headerColor: [0.976, 0.451, 0.086],
      boxCaption: 'Teras homestay warga dengan suguhan wedang jahe merah hangat di pagi hari.',
      blocks: [
        {
          heading: 'Kunjungi Padukuhan Tegalsari',
          lines: [
            'Alamat : Padukuhan Tegalsari, Kalurahan Purwosari',
            'Website: https://tegalsari.my.id',
            'Kontak : Hubungi tombol WhatsApp pada halaman Wisata atau Homestay.'
          ]
        },
        {
          heading: 'Kredit Penyusun',
          lines: [
            'Disusun bersama oleh Warga Padukuhan Tegalsari, Pokdarwis, KWT,',
            'Karang Taruna, dan Tim KKN Padukuhan Tegalsari Tahun 2026.'
          ]
        }
      ]
    }
  ]);

  const guidebook = buildMultiPagePdf([
    {
      badge: 'GUIDEBOOK WISATA RESMI 2026',
      title: 'PANDUAN WISATA TEGALSARI',
      subtitle: 'Rute, Daya Tarik, Denah TOGA, Homestay, & Tips Berkunjung',
      boxCaption: 'Panduan resmi bagi wisatawan keluarga, pelajar studi lapangan, & peneliti.',
      blocks: [
        {
          heading: 'Selamat Datang di Padukuhan Tegalsari',
          lines: [
            'Buku panduan saku ini membantu Anda merencanakan kunjungan terbaik ke',
            'Padukuhan Tegalsari, Kalurahan Purwosari: wisata edukasi TOGA, konservasi',
            'anggrek, birdwatching, petik salak, hingga menginap di homestay warga.'
          ]
        }
      ]
    },
    {
      badge: 'HALAMAN 2 - EMPAT WISATA UNGGULAN',
      title: 'Destinasi Utama Tegalsari',
      subtitle: 'Edukasi Tanaman, Alam Liar, & Agrowisata Warga',
      headerColor: [0.15, 0.68, 0.32],
      blocks: [
        {
          heading: '1. Taman Edukasi TOGA Berlabel QR',
          lines: ['Buka 07.30-17.00 WIB. Pindai QR tiap bedeng untuk info khasiat ilmiah.']
        },
        {
          heading: '2. Jalur Birdwatching Bukit Tegalsari',
          lines: ['Terbaik pukul 05.30-08.30 WIB. Bawa binokular & kenakan pakaian warna alami.']
        },
        {
          heading: '3. Rumah Teduh & Koleksi Anggrek',
          lines: ['Mengenal anggrek bulan, anggrek merpati, dan teknik perawatan epifit.']
        },
        {
          heading: '4. Agrowisata Petik Salak Kebun Warga',
          lines: ['Belajar penyerbukan salak dan memetik buah matang langsung dari pohon.']
        }
      ]
    },
    {
      badge: 'HALAMAN 3 - PANDUAN QR & DENAH TOGA',
      title: 'Cara Memakai QR Kebun TOGA',
      subtitle: 'Belajar Mandiri dengan Ponsel di Lapangan',
      blocks: [
        {
          heading: '3 Langkah Mudah di Kebun',
          lines: [
            '1. Arahkan kamera HP atau pemindai QR ke papan kode (mis. TOGA-001).',
            '2. Buka tautan tegalsari.my.id/t/TOGA-001 yang muncul di layar.',
            '3. Baca manfaat, peringatan medis, dan klik posisi tanaman pada Denah.'
          ]
        },
        {
          heading: 'Bila Sinyal Sedang Lemah',
          lines: [
            'Halaman tanaman dirancang super ringan (< 300 KB) sehingga tetap cepat',
            'terbuka meski sinyal seluler di area kebun terbatas.'
          ]
        }
      ]
    },
    {
      badge: 'HALAMAN 4 - HOMESTAY & HASIL BUMI',
      title: 'Menginap & Buah Tangan Kebun',
      subtitle: 'Pemesanan Mudah Langsung ke WhatsApp Warga',
      headerColor: [0.15, 0.68, 0.32],
      blocks: [
        {
          heading: 'Pilihan Homestay Warga',
          lines: [
            '- Homestay Joglo Asri Pak Suryo (3 kamar, dekat Kebun TOGA)',
            '- Homestay Teras Anggrek Bu Ratna (2 kamar, pekarangan anggrek)',
            '- Homestay Bukit Pagi Pak Darma (2 kamar, dekat jalur birdwatching)'
          ]
        },
        {
          heading: 'Hasil Bumi Segar Musiman',
          lines: [
            'Tanyakan ketersediaan buah salak segar, pisang kebun, bibit TOGA, atau',
            'suguhan wedang rimpang langsung kepada pengelola saat berkunjung.'
          ]
        }
      ]
    },
    {
      badge: 'HALAMAN 5 - DAFTAR PERLENGKAPAN',
      title: 'Tips & Etika Berkunjung',
      subtitle: 'Menjaga Kenyamanan Warga & Kelestarian Alam',
      blocks: [
        {
          heading: 'Perlengkapan yang Disarankan',
          lines: [
            '- Sepatu jalan atau sandal gunung anti-selip.',
            '- Topi, botol minum isi ulang (tumbler), dan ponsel terisi penuh.',
            '- Teropong binokular / kamera bagi pengamat burung.'
          ]
        },
        {
          heading: 'Etika Wisata Desa',
          lines: [
            '- Tidak memetik bunga anggrek atau tanaman obat tanpa izin pemandu.',
            '- Dilarang mengganggu burung liar dan membuang sampah sembarangan.',
            '- Hormati waktu istirahat dan adat kesopanan warga padukuhan.'
          ]
        }
      ]
    },
    {
      badge: 'HALAMAN 6 - INFORMASI KONTAK',
      title: 'Hubungi Pengelola Tegalsari',
      subtitle: 'Reservasi Kunjungan Sekolah, Komunitas, & Keluarga',
      blocks: [
        {
          heading: 'Kanal Resmi Padukuhan Tegalsari',
          lines: [
            'Website Resmi : https://tegalsari.my.id',
            'Peta Interaktif: https://tegalsari.my.id/peta',
            'Pemesanan WA  : Klik tombol Hubungi via WhatsApp di website.'
          ]
        }
      ]
    }
  ]);

  const leaflet = buildMultiPagePdf([
    {
      badge: 'LEAFLET EDUKASI KESEHATAN KELUARGA',
      title: 'MENGENAL TOGA TEGALSARI',
      subtitle: 'Panduan Ringkas Pemanfaatan Tanaman Obat Keluarga Secara Aman',
      headerColor: [0.15, 0.68, 0.32],
      blocks: [
        {
          heading: 'Disclaimer Penting',
          lines: [
            'Informasi dalam leaflet ini bersifat edukatif mengacu pada FROTI Kemenkes',
            'RI (2017) dan bukan pengganti pemeriksaan maupun nasihat tenaga medis.'
          ]
        },
        {
          heading: 'Bedeng A - Kelompok Rimpang',
          lines: [
            '1. Jahe Merah (TOGA-001): Menghangatkan badan & meredakan mual ringan.',
            '2. Kunyit (TOGA-002): Memelihara pencernaan & nyeri haid ringan.',
            '3. Temulawak (TOGA-003): Memelihara fungsi hati & nafsu makan.'
          ]
        }
      ]
    },
    {
      badge: 'LEAFLET TOGA - HALAMAN 2',
      title: 'Kelompok Daun & Aromatik',
      subtitle: 'Kumis Kucing, Sambiloto, dan Serai Wangi',
      blocks: [
        {
          heading: 'Bedeng B & Bedeng C',
          lines: [
            '4. Kumis Kucing (TOGA-004): Peluruh air seni (diuretik ringan).',
            '5. Sambiloto (TOGA-005): Membantu menjaga daya tahan tubuh.',
            '6. Serai Wangi (TOGA-006): Aromatik pengusir nyamuk & rendaman kaki.'
          ]
        },
        {
          heading: 'Prinsip Pengolahan Higienis',
          lines: [
            '- Cuci bersih bahan segar dengan air mengalir.',
            '- Gunakan panci stainless steel, kaca, atau tanah liat (hindari aluminium).',
            '- Perhatikan kontraindikasi bagi ibu hamil dan penderita penyakit kronis.'
          ]
        }
      ]
    }
  ]);

  await fs.writeFile(path.join(outDir, 'photomagazine-pesona-tegalsari-2026.pdf'), photomagazine);
  await fs.writeFile(path.join(outDir, 'guidebook-wisata-tegalsari-2026.pdf'), guidebook);
  await fs.writeFile(path.join(outDir, 'leaflet-toga-tegalsari-2026.pdf'), leaflet);
  console.log('Sample PDFs generated successfully!');
}

main();
