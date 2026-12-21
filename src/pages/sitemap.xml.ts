import pengaturan from '../data/pengaturan.json';
import wisataList from '../data/wisata.json';
import homestayList from '../data/homestay.json';
import tanamanList from '../data/tanaman.json';
import beritaList from '../data/berita.json';
import publikasiList from '../data/publikasi.json';
import halamanBebasList from '../data/halaman_bebas.json';

export async function GET() {
  const base = String(pengaturan.domain_qr || 'https://tegalsari.my.id').replace(/\/$/, '');
  const staticRoutes = [
    '/',
    '/profil',
    '/wisata',
    '/homestay',
    '/tanaman',
    '/peta',
    '/hasil-bumi',
    '/berita',
    '/galeri',
    '/publikasi',
    '/program'
  ];

  const dynamicRoutes = [
    ...wisataList.map((w) => `/wisata/${w.slug}`),
    ...homestayList.map((h) => `/homestay/${h.slug}`),
    ...tanamanList.map((t) => `/tanaman/${t.slug}`),
    ...beritaList.filter((b) => !b.draf).map((b) => `/berita/${b.slug}`),
    ...publikasiList.map((p) => `/publikasi/${p.slug}`),
    ...halamanBebasList.filter((hb) => hb.aktif !== false).map((hb) => `/p/${hb.slug}`)
  ];

  const allUrls = [...staticRoutes, ...dynamicRoutes];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls.map((u) => `  <url><loc>${base}${u}</loc></url>`).join('\n')}
</urlset>`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' }
  });
}
