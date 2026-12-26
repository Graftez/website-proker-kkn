import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';
import fs from 'node:fs/promises';
import path from 'node:path';

const ALLOWED_COLLECTIONS = new Set([
  'pengaturan',
  'menu',
  'profil',
  'wisata',
  'paket_wisata',
  'homestay',
  'area_denah',
  'titik_peta',
  'peta_purwosari',
  'tanaman',
  'hasil_bumi',
  'berita',
  'galeri',
  'publikasi',
  'program',
  'halaman_bebas'
]);

const ALLOWED_UPLOAD_FOLDERS = new Set(['foto', 'publikasi', 'denah']);

function readJsonBody(req, maxBytes = 26 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Ukuran berkas melebihi batas 25 MB.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf-8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(new Error('Format data JSON tidak valid.'));
      }
    });
    req.on('error', reject);
  });
}

function localAdminApiPlugin() {
  return {
    name: 'tegalsari-local-admin-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/__admin_api/')) {
          return next();
        }

        const urlObj = new URL(req.url, 'http://localhost');
        const pathname = urlObj.pathname;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');

        try {
          if (pathname === '/__admin_api/status' && req.method === 'GET') {
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, mode: 'local' }));
            return;
          }

          if (pathname === '/__admin_api/all' && req.method === 'GET') {
            const all = {};
            for (const col of ALLOWED_COLLECTIONS) {
              const filePath = path.resolve('src/data', `${col}.json`);
              const content = await fs.readFile(filePath, 'utf-8');
              all[col] = JSON.parse(content);
            }
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, data: all }));
            return;
          }

          if (pathname === '/__admin_api/data' && req.method === 'GET') {
            const col = urlObj.searchParams.get('collection') || '';
            if (!ALLOWED_COLLECTIONS.has(col)) {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: 'Koleksi tidak dikenal.' }));
              return;
            }
            const filePath = path.resolve('src/data', `${col}.json`);
            const content = await fs.readFile(filePath, 'utf-8');
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, data: JSON.parse(content) }));
            return;
          }

          if (pathname === '/__admin_api/save' && req.method === 'POST') {
            const body = await readJsonBody(req);
            const col = body.collection || '';
            if (!ALLOWED_COLLECTIONS.has(col)) {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: 'Koleksi tidak dikenal.' }));
              return;
            }
            const filePath = path.resolve('src/data', `${col}.json`);
            await fs.writeFile(filePath, JSON.stringify(body.data, null, 2) + '\n', 'utf-8');
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, message: 'Perubahan berhasil disimpan!' }));
            return;
          }

          if (pathname === '/__admin_api/upload' && req.method === 'POST') {
            const body = await readJsonBody(req);
            const folder = body.folder || 'foto';
            if (!ALLOWED_UPLOAD_FOLDERS.has(folder)) {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: 'Folder unggahan tidak diizinkan.' }));
              return;
            }
            const rawName = String(body.filename || 'berkas').toLowerCase();
            const safeName = rawName
              .replace(/[^a-z0-9._-]/g, '-')
              .replace(/-+/g, '-')
              .replace(/^-|-$/g, '');
            const stampedName = `${Date.now()}-${safeName || 'berkas'}`;
            const targetDir = path.resolve('public/uploads', folder);
            await fs.mkdir(targetDir, { recursive: true });
            const base64Clean = String(body.base64 || '').replace(/^data:[^;]+;base64,/, '');
            const buffer = Buffer.from(base64Clean, 'base64');
            await fs.writeFile(path.join(targetDir, stampedName), buffer);
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, url: `/uploads/${folder}/${stampedName}` }));
            return;
          }

          res.statusCode = 404;
          res.end(JSON.stringify({ ok: false, error: 'Endpoint tidak ditemukan.' }));
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ ok: false, error: err.message || 'Terjadi kesalahan server.' }));
        }
      });
    }
  };
}

export default defineConfig({
  site: 'https://tegalsari.my.id',
  output: 'static',
  integrations: [tailwind({ applyBaseStyles: false })],
  vite: {
    plugins: [localAdminApiPlugin()]
  }
});
