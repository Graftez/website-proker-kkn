# Website Profil & Promosi Wisata Padukuhan Tegalsari

Proyek website statis berbasis **Astro + Tailwind CSS + Git-backed JSON CMS** untuk Padukuhan Tegalsari, Kalurahan Purwosari, mengacu pada Dokumen SRS v0.2 & Breakdown Proyek.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

* Website Pengunjung: `http://localhost:4321`
* Panel Admin Warga: `http://localhost:4321/admin`
* Studio Cetak Label QR (A4): `http://localhost:4321/admin/cetak-qr`

## Build Produksi (Cloudflare Pages / Netlify / Vercel)

```bash
npm run build
```

* Build command: `npm run build`
* Build output directory: `dist`
* Seluruh data konten tersimpan terpisah dari kode di folder `src/data/*.json` dan berkas media di `public/uploads/`.
