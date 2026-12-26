// Aplikasi Panel Admin Warga Padukuhan Tegalsari (Teduh, Ramah Lansia, Tanpa Koding)

const state = {
  mode: 'local',
  activeTab: 'ringkasan',
  data: {},
  editingIndex: -1,
  subTabWisata: 'wisata',
  subTabLanjutan: 'halaman_bebas',
  ghConfig: {
    owner: 'Graftez',
    repo: 'website-proker-kkn',
    branch: 'main',
    token: ''
  }
};

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || ('item-' + Date.now());
}

function normalizeWa(raw) {
  let d = String(raw || '').replace(/[^0-9]/g, '');
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  return d;
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg, isError = false) {
  const box = document.getElementById('admin-toast');
  if (!box) return;
  box.textContent = msg;
  box.className = `fixed bottom-5 right-5 z-50 px-5 py-3.5 rounded-2xl font-semibold text-sm shadow-xl border transition-all ${
    isError
      ? 'bg-red-700 text-white border-red-900'
      : 'bg-slate-900 text-emerald-200 border-emerald-700'
  }`;
  box.classList.remove('hidden');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => box.classList.add('hidden'), 4000);
}

async function compressImageToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung browser.'));
      img.onload = () => {
        const MAX_W = 1920;
        let w = img.width;
        let h = img.height;
        if (w > MAX_W) {
          h = Math.round((h * MAX_W) / w);
          w = MAX_W;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);

        let quality = 0.84;
        let dataUrl = canvas.toDataURL('image/webp', quality);
        while (dataUrl.length * 0.75 > 500 * 1024 && quality > 0.45) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL('image/webp', quality);
        }
        const approxKb = Math.round((dataUrl.length * 0.75) / 1024);
        const baseName = file.name.replace(/\.[^.]+$/, '') + '.webp';
        resolve({ dataUrl, filename: baseName, approxKb, origKb: Math.round(file.size / 1024) });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas.'));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

async function uploadMediaFile(file, folder = 'foto') {
  let payloadName = file.name;
  let base64Data = '';
  let infoMsg = '';

  if (folder === 'foto' && file.type.startsWith('image/') && !file.type.includes('svg')) {
    const comp = await compressImageToBase64(file);
    payloadName = comp.filename;
    base64Data = comp.dataUrl;
    infoMsg = `Foto dikompresi otomatis (${comp.origKb} KB → ${comp.approxKb} KB WebP)`;
  } else {
    if (file.size > 20 * 1024 * 1024) {
      throw new Error('Ukuran berkas melebihi 20 MB. Untuk PDF besar, kompres dulu atau tempel link Google Drive.');
    }
    base64Data = await fileToBase64(file);
    infoMsg = `Berkas ${file.name} berhasil diunggah!`;
  }

  if (state.mode === 'local') {
    const res = await fetch('/__admin_api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename: payloadName, folder, base64: base64Data })
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'Gagal mengunggah berkas.');
    showToast('✓ ' + infoMsg);
    return json.url;
  }

  if (!state.ghConfig.token || !state.ghConfig.owner || !state.ghConfig.repo) {
    throw new Error('Atur koneksi Repository GitHub terlebih dahulu di menu Pengaturan untuk menyimpan secara online.');
  }
  const safeName = `${Date.now()}-${payloadName.toLowerCase().replace(/[^a-z0-9._-]/g, '-')}`;
  const ghPath = `public/uploads/${folder}/${safeName}`;
  const cleanB64 = String(base64Data).replace(/^data:[^;]+;base64,/, '');
  const apiUrl = `https://api.github.com/repos/${state.ghConfig.owner}/${state.ghConfig.repo}/contents/${ghPath}`;
  const ghRes = await fetch(apiUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${state.ghConfig.token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      message: `admin: unggah ${safeName}`,
      content: cleanB64,
      branch: state.ghConfig.branch || 'main'
    })
  });
  if (!ghRes.ok) throw new Error('Gagal mengunggah ke GitHub. Periksa izin token GitHub.');
  showToast('✓ ' + infoMsg + ' (Tersimpan di GitHub)');
  return `/uploads/${folder}/${safeName}`;
}

async function saveCollection(collection, newData) {
  state.data[collection] = newData;

  if (state.mode === 'local') {
    const res = await fetch('/__admin_api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ collection, data: newData })
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'Gagal menyimpan perubahan.');
    showToast('✓ Tersimpan! Perubahan langsung aktif di website.');
    return;
  }

  if (!state.ghConfig.token || !state.ghConfig.owner || !state.ghConfig.repo) {
    showToast('Mode pratinjau: Hubungkan GitHub di menu Pengaturan agar tersimpan permanen online.', true);
    return;
  }

  const ghPath = `src/data/${collection}.json`;
  const apiUrl = `https://api.github.com/repos/${state.ghConfig.owner}/${state.ghConfig.repo}/contents/${ghPath}`;
  let sha = undefined;
  const getRes = await fetch(`${apiUrl}?ref=${state.ghConfig.branch || 'main'}`, {
    headers: { Authorization: `Bearer ${state.ghConfig.token}` }
  });
  if (getRes.ok) {
    const existing = await getRes.json();
    sha = existing.sha;
  }

  const jsonStr = JSON.stringify(newData, null, 2) + '\n';
  const b64 = btoa(unescape(encodeURIComponent(jsonStr)));
  const putRes = await fetch(apiUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${state.ghConfig.token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      message: `admin: perbarui data ${collection}`,
      content: b64,
      sha,
      branch: state.ghConfig.branch || 'main'
    })
  });
  if (!putRes.ok) throw new Error('Gagal menyimpan ke GitHub.');
  showToast('✓ Tersimpan ke GitHub! Website online akan diperbarui dalam ±1 menit.');
}

const DAFTAR_PADUKUHAN = [
  'Tegalsari',
  'Sabrang Kidul',
  'Tegalsari & Sabrang Kidul',
  'Purwosari',
  'Prangkokan',
  'Patihombo',
  'Wonosari',
  'Gedong',
  'Ngroto',
  'Ngaglik',
  'Karangrejo',
  'Kedungtawang',
  'Ponces',
  'Penggung',
  'Nogosari'
];

function generateNextQrCode(kategori) {
  const prefix = kategori === 'Anggrek' ? 'ANG' : kategori === 'Burung' ? 'BRG' : 'TOGA';
  const usedNumbers = [];
  for (const t of state.data.tanaman || []) {
    for (const l of t.lokasi_tanam || []) {
      const m = String(l.kode_label || '').toUpperCase().match(new RegExp(`^${prefix}-(\\d+)$`));
      if (m) usedNumbers.push(parseInt(m[1], 10));
    }
  }
  const nextNum = usedNumbers.length > 0 ? Math.max(...usedNumbers) + 1 : 1;
  return `${prefix}-${String(nextNum).padStart(3, '0')}`;
}

function renderApp() {
  document.querySelectorAll('.admin-nav-btn').forEach((btn) => {
    const tab = btn.getAttribute('data-tab');
    if (tab === state.activeTab) {
      btn.className = 'admin-nav-btn w-full text-left px-4 py-2.5 rounded-2xl font-bold text-sm bg-primary text-white shadow-md flex items-center gap-2.5 transition';
    } else {
      btn.className = 'admin-nav-btn w-full text-left px-4 py-2.5 rounded-2xl font-semibold text-sm text-slate-700 hover:bg-white/90 hover:text-primary-dark flex items-center gap-2.5 transition';
    }
  });

  const container = document.getElementById('admin-main-content');
  if (!container) return;

  switch (state.activeTab) {
    case 'ringkasan':
      renderRingkasan(container);
      break;
    case 'tanaman':
      renderTanaman(container);
      break;
    case 'webgis':
      renderWebGis(container);
      break;
    case 'berita':
      renderBerita(container);
      break;
    case 'wisata':
      renderWisataHomestay(container);
      break;
    case 'hasil_bumi':
      renderHasilBumi(container);
      break;
    case 'galeri':
      renderGaleri(container);
      break;
    case 'publikasi':
      renderPublikasi(container);
      break;
    case 'lanjutan':
      renderLanjutan(container);
      break;
    case 'pengaturan':
      renderPengaturan(container);
      break;
  }
}

// 1. TAB RINGKASAN
function renderRingkasan(el) {
  const tanaman = state.data.tanaman || [];
  const berita = state.data.berita || [];
  const wisata = state.data.wisata || [];
  const homestay = state.data.homestay || [];
  const publikasi = state.data.publikasi || [];
  const webgisUrl = state.data.pengaturan?.webgis?.url || 'https://tianova97-web.github.io/latihan-webgis-pohon/';

  el.innerHTML = `
    <div class="space-y-6">
      <!-- Banner Sambutan Pengelola Bergaya Editorial @geloragirimulyo -->
      <div class="relative rounded-[30px] overflow-hidden p-6 sm:p-8 shadow-glass text-white">
        <img src="/images/gelora/sawah-bukit-menoreh.jpg" alt="" aria-hidden="true" class="absolute inset-0 w-full h-full object-cover" />
        <div class="absolute inset-0" style="background: linear-gradient(135deg, rgba(64, 134, 178, 0.82) 0%, rgba(33, 87, 70, 0.88) 100%);"></div>
        <img src="/images/gelora/lambang-ugm.png" alt="" aria-hidden="true" class="pointer-events-none select-none absolute -right-10 -bottom-12 w-60 opacity-[0.09] invert" />

        <div class="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div class="flex items-start sm:items-center gap-4">
            <div class="w-16 h-16 sm:w-20 sm:h-20 rounded-full glass-orb p-2.5 shrink-0 flex items-center justify-center">
              <img src="/images/gelora/logo-gelora-transparan.png" alt="Gelora Girimulyo" class="w-full h-full object-contain drop-shadow" />
            </div>
            <div>
              <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-pill text-slate-900 text-xs font-extrabold">
                ${state.mode === 'local' ? '🟢 Mode Komputer Lokal Aktif (Langsung Tersimpan)' : '🌐 Mode Online Terhubung GitHub'}
              </span>
              <h2 class="swash-hero text-2xl sm:text-4xl mt-2 leading-snug">
                Selamat Datang, Pengelola!
              </h2>
              <p class="text-sm text-sky-50/95 mt-1 max-w-2xl leading-relaxed">
                Kelola berita warga, wisata, homestay, hasil bumi, halaman rujukan tanaman untuk QR, serta tautan peta WebGIS QGIS rekan Anda dari satu ruang kerja.
              </p>
            </div>
          </div>
          <div class="flex flex-wrap gap-2 shrink-0">
            <a href="/" target="_blank" class="btn-outline !text-slate-900 text-xs">↗ Lihat Tampilan Pengunjung</a>
          </div>
        </div>
      </div>

      <!-- Kartu Statistik Konten dalam Kartu Kaca -->
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <button type="button" data-goto="tanaman" class="goto-btn glass-card p-4 rounded-[22px] hover:-translate-y-1 transition text-left">
          <div class="flex items-center gap-1.5 text-xs font-bold text-slate-600">
            <span class="w-2 h-2 rounded-full bg-primary"></span><span>Buku Saku 3 Bab</span>
          </div>
          <div class="font-heading font-extrabold text-2xl text-primary-dark mt-1.5">${tanaman.length} Spesies</div>
        </button>
        <button type="button" data-goto="berita" class="goto-btn glass-card p-4 rounded-[22px] hover:-translate-y-1 transition text-left">
          <div class="flex items-center gap-1.5 text-xs font-bold text-slate-600">
            <span class="w-2 h-2 rounded-full bg-gelora-maroon"></span><span>Berita Warga</span>
          </div>
          <div class="font-heading font-extrabold text-2xl text-primary-dark mt-1.5">${berita.length} Artikel</div>
        </button>
        <button type="button" data-goto="wisata" class="goto-btn glass-card p-4 rounded-[22px] hover:-translate-y-1 transition text-left">
          <div class="flex items-center gap-1.5 text-xs font-bold text-slate-600">
            <span class="w-2 h-2 rounded-full bg-gelora-sky"></span><span>Objek Wisata</span>
          </div>
          <div class="font-heading font-extrabold text-2xl text-primary-dark mt-1.5">${wisata.length} Lokasi</div>
        </button>
        <button type="button" data-goto="wisata" class="goto-btn glass-card p-4 rounded-[22px] hover:-translate-y-1 transition text-left">
          <div class="flex items-center gap-1.5 text-xs font-bold text-slate-600">
            <span class="w-2 h-2 rounded-full bg-gelora-gold"></span><span>Homestay Warga</span>
          </div>
          <div class="font-heading font-extrabold text-2xl text-primary-dark mt-1.5">${homestay.length} Rumah</div>
        </button>
        <button type="button" data-goto="publikasi" class="goto-btn glass-card p-4 rounded-[22px] hover:-translate-y-1 transition text-left col-span-2 sm:col-span-1">
          <div class="flex items-center gap-1.5 text-xs font-bold text-slate-600">
            <span class="w-2 h-2 rounded-full bg-gelora-moss"></span><span>Publikasi PDF</span>
          </div>
          <div class="font-heading font-extrabold text-2xl text-primary-dark mt-1.5">${publikasi.length} Buku</div>
        </button>
      </div>

      <!-- Pintasan Koordinasi Tim KKN -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div class="glass-card rounded-[26px] p-6 space-y-3">
          <div class="text-xs font-extrabold uppercase tracking-wider text-gelora-maroon">✦ Integrasi Peta WebGIS Rekan</div>
          <div class="swash-section text-2xl text-primary-dark">Peta Digital QGIS</div>
          <p class="text-xs text-slate-600 break-all">Tautan aktif: <code class="bg-white/80 px-2 py-0.5 rounded border border-slate-200">${esc(webgisUrl)}</code></p>
          <div class="pt-1 flex flex-wrap gap-2">
            <button type="button" data-goto="webgis" class="goto-btn btn-primary !min-h-[38px] !px-4 !py-1.5 text-xs">Ubah Link WebGIS</button>
            <a href="/peta" target="_blank" class="btn-outline !min-h-[38px] !px-4 !py-1.5 text-xs">Lihat Halaman Peta ↗</a>
          </div>
        </div>

        <div class="glass-card rounded-[26px] p-6 space-y-3">
          <div class="text-xs font-extrabold uppercase tracking-wider text-primary">✦ Koordinasi Tim Pembuat QR</div>
          <div class="swash-section text-2xl text-primary-dark">Salin &amp; Ekspor Link Tanaman</div>
          <p class="text-xs text-slate-600 leading-relaxed">Setiap tanaman memiliki alamat halaman siap pakai yang dapat disalin atau diunduh ke tabel Excel (.CSV) untuk rekan pembuat QR.</p>
          <div class="pt-1">
            <button type="button" data-goto="tanaman" class="goto-btn btn-primary !min-h-[38px] !px-4 !py-1.5 text-xs">Buka Daftar Link Tanaman →</button>
          </div>
        </div>
      </div>
    </div>
  `;

  el.querySelectorAll('.goto-btn').forEach((b) => {
    b.addEventListener('click', () => {
      state.activeTab = b.getAttribute('data-goto');
      state.editingIndex = -1;
      renderApp();
    });
  });
}

// 2. TAB TANAMAN & LINK RUJUKAN UNTUK PEMBUAT QR
function renderTanaman(el) {
  const list = state.data.tanaman || [];
  const baseDomain = String(state.data.pengaturan?.domain_qr || window.location.origin).replace(/\/$/, '');

  if (state.editingIndex === -1) {
    el.innerHTML = `
      <div class="space-y-5">
        <div class="glass-card rounded-[28px] p-6 space-y-4">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 class="swash-section text-2xl sm:text-3xl text-primary-dark">📗 Buku Saku Tegalsari &amp; Link QR (TOGA, Anggrek, Burung)</h2>
              <p class="text-sm text-slate-600 mt-1">
                Kelola ketiga bab Buku Saku Padukuhan Tegalsari: <strong>Bab 1: TOGA (Tanaman Berkhasiat)</strong>, <strong>Bab 2: Anggrek</strong>, dan <strong>Bab 3: Burung</strong>. Setiap entri memiliki link siap pakai untuk pindai QR.
              </p>
            </div>
            <div class="flex flex-wrap gap-2">
              <button id="btn-export-qr-csv" type="button" class="btn-outline text-xs">
                📊 Unduh Daftar Link QR (.CSV)
              </button>
              <button id="btn-new-tanaman" type="button" class="btn-primary text-xs">
                + Tambah Isi Buku Saku
              </button>
            </div>
          </div>

          <div class="p-3.5 rounded-xl bg-primary-soft/70 border border-emerald-200 text-xs text-slate-700">
            💡 <strong>Catatan koordinasi dengan rekan pembuat QR:</strong> Rekan Anda bebas mengarahkan QR langsung ke alamat halaman (mis. <code>${esc(baseDomain)}/tanaman/jahe-merah</code>) <strong>atau</strong> alamat pendek berkode (mis. <code>${esc(baseDomain)}/t/TOGA-001</code>). Keduanya sudah aktif dan menuju halaman yang sama.
          </div>
        </div>

        <div class="space-y-3">
          ${list.map((t, idx) => {
            const kode = t.lokasi_tanam?.[0]?.kode_label || '';
            const directUrl = `${baseDomain}/tanaman/${t.slug}`;
            const shortUrl = kode ? `${baseDomain}/t/${kode}` : directUrl;
            return `
              <div class="editorial-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div class="flex gap-3.5 items-center min-w-0">
                  <img src="${esc(t.foto_utama)}" alt="${esc(t.nama_lokal)}" class="w-16 h-16 rounded-xl object-cover border border-stone-200 shrink-0" />
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="px-2.5 py-0.5 rounded-full bg-primary-soft text-primary-dark text-xs font-bold">${esc(t.kategori)}</span>
                      ${kode ? `<span class="font-mono text-xs font-semibold text-slate-500">Kode: ${esc(kode)}</span>` : ''}
                    </div>
                    <h3 class="font-heading font-bold text-base text-slate-900 truncate mt-0.5">${esc(t.nama_lokal)} <span class="italic font-normal text-slate-500 text-sm">(${esc(t.nama_ilmiah)})</span></h3>
                    <div class="text-xs text-slate-500 truncate mt-0.5">Link QR: <code>${esc(directUrl)}</code></div>
                  </div>
                </div>
                <div class="flex flex-wrap gap-2 shrink-0">
                  <button type="button" data-copy="${esc(directUrl)}" class="copy-link-btn px-3 py-2 rounded-xl bg-stone-100 hover:bg-primary-soft text-slate-800 font-semibold text-xs">
                    📋 Salin Link
                  </button>
                  <button type="button" data-edit="${idx}" class="edit-tanaman-btn px-3.5 py-2 rounded-xl bg-primary-soft hover:bg-primary text-primary-dark hover:text-white font-bold text-xs transition">
                    Edit Isi
                  </button>
                  <a href="/tanaman/${esc(t.slug)}" target="_blank" class="px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 font-semibold text-xs">
                    Lihat ↗
                  </a>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    document.getElementById('btn-new-tanaman')?.addEventListener('click', () => {
      state.editingIndex = -2;
      renderApp();
    });
    el.querySelectorAll('.edit-tanaman-btn').forEach((b) => {
      b.addEventListener('click', () => {
        state.editingIndex = parseInt(b.getAttribute('data-edit'), 10);
        renderApp();
      });
    });
    el.querySelectorAll('.copy-link-btn').forEach((b) => {
      b.addEventListener('click', () => {
        const url = b.getAttribute('data-copy');
        navigator.clipboard.writeText(url).then(() => {
          showToast('✓ Tautan halaman tanaman berhasil disalin: ' + url);
        });
      });
    });
    document.getElementById('btn-export-qr-csv')?.addEventListener('click', () => {
      const rows = [['Kode_Opsional', 'Nama_Lokal', 'Nama_Ilmiah', 'Kategori', 'Area_Lokasi', 'Link_Halaman_Utama', 'Link_Pendek_Kode']];
      list.forEach((t) => {
        const kd = t.lokasi_tanam?.[0]?.kode_label || '';
        const area = t.lokasi_tanam?.[0]?.nama_area || '';
        rows.push([
          kd,
          t.nama_lokal,
          t.nama_ilmiah,
          t.kategori,
          area,
          `${baseDomain}/tanaman/${t.slug}`,
          kd ? `${baseDomain}/t/${kd}` : ''
        ]);
      });
      const csvContent = rows.map((r) => r.map((v) => `"${String(v || '').replace(/"/g, '""')}"`).join(',')).join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'daftar-link-qr-tanaman-tegalsari.csv';
      a.click();
      URL.revokeObjectURL(url);
      showToast('✓ Tabel CSV daftar link tanaman berhasil diunduh (bisa dibuka di Excel / Google Sheets).');
    });
    return;
  }

  const isNew = state.editingIndex === -2;
  const item = isNew
    ? {
        slug: '',
        padukuhan: 'Tegalsari',
        nama_lokal: '',
        nama_lain: [],
        nama_ilmiah: '',
        famili: '',
        kategori: 'TOGA',
        foto_utama: '/images/gelora/crop-kanopi-hutan.jpg',
        manfaat_utama: '',
        deskripsi: '',
        bagian_dimanfaatkan: ['Rimpang segar'],
        manfaat: '',
        cara_pengolahan: '',
        peringatan: '',
        sumber_rujukan: ['Kementerian Kesehatan RI (2017), Formularium Ramuan Obat Tradisional Indonesia (FROTI).'],
        info_musim: '',
        lokasi_tanam: [
          {
            kode_label: generateNextQrCode('TOGA'),
            area_slug: 'kebun-toga-utama',
            zona_kode: 'bedeng-a',
            nama_area: 'Kebun TOGA Padukuhan Tegalsari',
            posisi_x: 50,
            posisi_y: 50,
            jumlah: 10,
            aktif: true,
            catatan: ''
          }
        ]
      }
    : JSON.parse(JSON.stringify(list[state.editingIndex]));

  const lok = item.lokasi_tanam?.[0] || {
    kode_label: generateNextQrCode(item.kategori),
    nama_area: 'Kebun Padukuhan Tegalsari',
    aktif: true
  };

  el.innerHTML = `
    <form id="form-tanaman" class="glass-card rounded-[28px] p-6 sm:p-8 space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-200">
        <h2 class="font-heading font-bold text-xl text-slate-900">
          ${isNew ? '🌱 Tambah Halaman Rujukan Tanaman Baru' : `✏️ Edit Tanaman: ${esc(item.nama_lokal)}`}
        </h2>
        <button type="button" id="cancel-tanaman" class="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 font-semibold text-xs">
          ← Kembali ke Daftar
        </button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Nama Lokal Spesies (TOGA / Anggrek / Burung) *</label>
          <input id="t-nama" type="text" required value="${esc(item.nama_lokal)}" placeholder="Contoh: Kencur / Raja-Udang Meninting" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Bab Buku Saku *</label>
          <select id="t-kat" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm bg-white font-semibold">
            ${['TOGA', 'Anggrek', 'Burung'].map((k) => `<option value="${k}" ${item.kategori === k ? 'selected' : ''}>Bab ${k === 'TOGA' ? '1: TOGA (Tanaman Berkhasiat)' : k === 'Anggrek' ? '2: Anggrek' : '3: Burung'}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Nama Ilmiah (Latin) *</label>
          <input id="t-ilmiah" type="text" required value="${esc(item.nama_ilmiah)}" placeholder="Contoh: Kaempferia galanga L." class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm italic" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Famili</label>
          <input id="t-famili" type="text" value="${esc(item.famili)}" placeholder="Contoh: Zingiberaceae" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Nama Lain / Daerah (pisahkan koma)</label>
          <input id="t-namalain" type="text" value="${esc((item.nama_lain || []).join(', '))}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Keterangan Area Tanam &amp; Kode Tagging (Opsional, sesuai kesepakatan tim QR)</label>
          <div class="flex gap-2">
            <input id="t-kode" type="text" value="${esc(lok.kode_label)}" placeholder="Kode (mis. TOGA-007)" class="w-32 px-3 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner font-mono text-xs" />
            <input id="t-area" type="text" value="${esc(lok.nama_area)}" placeholder="Lokasi (mis. Kebun TOGA Warga)" class="flex-1 px-3 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
          </div>
        </div>
      </div>

      <div class="p-4 rounded-2xl bg-white/75 border border-white shadow-sm flex flex-col sm:flex-row items-center gap-4">
        <img id="t-foto-prev" src="${esc(item.foto_utama)}" alt="Pratinjau" class="w-24 h-24 rounded-2xl object-cover border border-stone-200" />
        <div class="space-y-2 flex-1">
          <label class="block text-xs font-bold text-slate-800">Foto Tanaman (otomatis dikompresi ke WebP ringan ≤ 500 KB)</label>
          <input id="t-foto-file" type="file" accept="image/*" class="text-xs" />
          <input id="t-foto-url" type="text" value="${esc(item.foto_utama)}" class="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs bg-white" />
        </div>
      </div>

      <div class="space-y-4">
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Manfaat / Keunggulan Singkat (tampil paling atas saat QR dipindai) *</label>
          <input id="t-manfaat-utama" type="text" required value="${esc(item.manfaat_utama)}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Deskripsi Tanaman *</label>
          <textarea id="t-deskripsi" rows="3" required class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm">${esc(item.deskripsi)}</textarea>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Bagian yang Dimanfaatkan (pisahkan koma)</label>
            <input id="t-bagian" type="text" value="${esc((item.bagian_dimanfaatkan || []).join(', '))}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Info Musim Panen / Mekar</label>
            <input id="t-musim" type="text" value="${esc(item.info_musim || '')}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
          </div>
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Penjelasan Manfaat Lengkap</label>
          <textarea id="t-manfaat" rows="2" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm">${esc(item.manfaat)}</textarea>
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Cara Pengolahan Sederhana / Perawatan</label>
          <textarea id="t-olah" rows="2" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm">${esc(item.cara_pengolahan)}</textarea>
        </div>
        <div>
          <label class="block text-xs font-bold text-amber-900 mb-1">⚠️ Peringatan / Hal yang Perlu Diperhatikan</label>
          <textarea id="t-peringatan" rows="2" class="w-full px-3.5 py-2.5 rounded-xl border border-amber-200 bg-amber-50/40 text-sm">${esc(item.peringatan)}</textarea>
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">📚 Sumber Rujukan Resmi (satu per baris)</label>
          <textarea id="t-rujukan" rows="2" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm">${esc((item.sumber_rujukan || []).join('\n'))}</textarea>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3 pt-2">
        ${!isNew ? `<button type="button" id="del-tanaman" class="px-4 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-800 font-bold text-xs">Hapus Tanaman</button>` : '<div></div>'}
        <button type="submit" class="btn-primary text-sm">💾 Simpan Halaman Tanaman</button>
      </div>
    </form>
  `;

  document.getElementById('cancel-tanaman')?.addEventListener('click', () => { state.editingIndex = -1; renderApp(); });
  document.getElementById('t-foto-file')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadMediaFile(file, 'foto');
      document.getElementById('t-foto-url').value = url;
      document.getElementById('t-foto-prev').src = url;
    } catch (err) { showToast(err.message, true); }
  });

  document.getElementById('del-tanaman')?.addEventListener('click', async () => {
    if (!confirm('Yakin ingin menghapus halaman tanaman ini?')) return;
    const next = [...list];
    next.splice(state.editingIndex, 1);
    await saveCollection('tanaman', next);
    state.editingIndex = -1;
    renderApp();
  });

  document.getElementById('form-tanaman')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const kat = document.getElementById('t-kat').value;
    const namaLokal = document.getElementById('t-nama').value.trim();
    const namaIlmiah = document.getElementById('t-ilmiah').value.trim();
    const rujukanArr = document.getElementById('t-rujukan').value.split('\n').map((s) => s.trim()).filter(Boolean);
    const kodeVal = document.getElementById('t-kode').value.toUpperCase().trim() || generateNextQrCode(kat);

    const updatedLocations = [
      {
        ...(item.lokasi_tanam?.[0] || {}),
        kode_label: kodeVal,
        nama_area: document.getElementById('t-area').value.trim() || 'Padukuhan Tegalsari',
        aktif: true
      }
    ];

    const newObj = {
      ...item,
      slug: item.slug || slugify(namaLokal),
      padukuhan: item.padukuhan || 'Tegalsari',
      nama_lokal: namaLokal,
      nama_lain: document.getElementById('t-namalain').value.split(',').map((s) => s.trim()).filter(Boolean),
      nama_ilmiah: namaIlmiah,
      famili: document.getElementById('t-famili').value.trim(),
      kategori: kat,
      foto_utama: document.getElementById('t-foto-url').value.trim() || '/images/gelora/crop-kanopi-hutan.jpg',
      galeri: [document.getElementById('t-foto-url').value.trim() || '/images/gelora/crop-kanopi-hutan.jpg'],
      manfaat_utama: document.getElementById('t-manfaat-utama').value.trim(),
      deskripsi: document.getElementById('t-deskripsi').value.trim(),
      bagian_dimanfaatkan: document.getElementById('t-bagian').value.split(',').map((s) => s.trim()).filter(Boolean),
      manfaat: document.getElementById('t-manfaat').value.trim(),
      cara_pengolahan: document.getElementById('t-olah').value.trim(),
      peringatan: document.getElementById('t-peringatan').value.trim(),
      sumber_rujukan: rujukanArr,
      info_musim: document.getElementById('t-musim').value.trim(),
      lokasi_tanam: updatedLocations
    };

    const next = [...list];
    if (isNew) next.push(newObj);
    else next[state.editingIndex] = newObj;

    await saveCollection('tanaman', next);
    state.editingIndex = -1;
    renderApp();
  });
}

// 3. TAB KHUSUS PETA INTERAKTIF WEBGIS (QGIS REKAN)
function renderWebGis(el) {
  const peng = JSON.parse(JSON.stringify(state.data.pengaturan || {}));
  const wg = peng.webgis || {
    url: 'https://tianova97-web.github.io/latihan-webgis-pohon/',
    judul: 'Peta Interaktif WebGIS Padukuhan Tegalsari',
    penyusun: 'Tim Pemetaan QGIS KKN Tegalsari',
    status: 'Dalam tahap pemutakhiran data lapangan',
    deskripsi: ''
  };

  el.innerHTML = `
    <form id="form-webgis" class="glass-card rounded-[28px] p-6 sm:p-8 space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-200">
        <div>
          <h2 class="swash-section text-2xl sm:text-3xl text-primary-dark">🗺️ Integrasi Peta Interaktif WebGIS (QGIS)</h2>
          <p class="text-sm text-slate-600 mt-1">
            Tempelkan tautan WebGIS buatan rekan Anda di bawah ini. Setiap kali rekan Anda memperbarui peta QGIS di GitHub miliknya, peta di halaman <code>/peta</code> otomatis ikut terbarui!
          </p>
        </div>
        <a href="/peta" target="_blank" class="btn-outline text-xs">↗ Lihat Halaman Peta</a>
      </div>

      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">Alamat URL Peta WebGIS (QGIS / GitHub Pages) *</label>
        <input id="wg-url" type="url" required value="${esc(wg.url)}" placeholder="https://tianova97-web.github.io/latihan-webgis-pohon/" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm font-mono" />
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Judul Halaman Peta</label>
          <input id="wg-judul" type="text" value="${esc(wg.judul)}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Keterangan Status Pengerjaan</label>
          <input id="wg-status" type="text" value="${esc(wg.status || '')}" placeholder="Mis: Selesai / Sedang pemutakhiran data" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
        </div>
      </div>

      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">Kredit Penyusun Peta</label>
        <input id="wg-penyusun" type="text" value="${esc(wg.penyusun || '')}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
      </div>

      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">Penjelasan Singkat di Atas Peta</label>
        <textarea id="wg-desk" rows="3" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm">${esc(wg.deskripsi)}</textarea>
      </div>

      <div class="rounded-2xl overflow-hidden border border-stone-300 h-72 bg-stone-100">
        <iframe src="${esc(wg.url)}" title="Pratinjau WebGIS" class="w-full h-full border-0" loading="lazy"></iframe>
      </div>

      <div class="flex justify-end">
        <button type="submit" class="btn-primary text-sm">💾 Simpan Pengaturan Peta WebGIS</button>
      </div>
    </form>
  `;

  document.getElementById('form-webgis')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    peng.webgis = {
      url: document.getElementById('wg-url').value.trim(),
      judul: document.getElementById('wg-judul').value.trim(),
      status: document.getElementById('wg-status').value.trim(),
      penyusun: document.getElementById('wg-penyusun').value.trim(),
      deskripsi: document.getElementById('wg-desk').value.trim()
    };
    await saveCollection('pengaturan', peng);
    renderApp();
  });
}

// 4. TAB BERITA KEGIATAN
function renderBerita(el) {
  const list = state.data.berita || [];

  if (state.editingIndex === -1) {
    el.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="swash-section text-2xl sm:text-3xl text-primary-dark">📰 Kelola Berita Kegiatan Warga</h2>
            <p class="text-sm text-slate-600">Tulis kabar kegiatan, panen, atau pengumuman padukuhan.</p>
          </div>
          <button id="btn-new-berita" type="button" class="btn-primary text-xs">+ Tulis Berita Baru</button>
        </div>

        <div class="space-y-3">
          ${list.map((b, idx) => `
            <div class="editorial-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div class="flex items-center gap-3.5 min-w-0">
                <img src="${esc(b.foto_sampul)}" alt="${esc(b.judul)}" class="w-20 h-16 rounded-xl object-cover shrink-0 border border-stone-200" />
                <div class="min-w-0">
                  <div class="flex items-center gap-2 text-xs font-bold">
                    <span class="px-2.5 py-0.5 rounded-full ${b.draf ? 'bg-amber-100 text-amber-900' : 'bg-primary-soft text-primary-dark'}">
                      ${b.draf ? '📝 Draf' : '✓ Terbit'}
                    </span>
                    <span class="text-primary">${esc(b.kategori)}</span>
                    <span class="text-slate-500">${esc(b.tanggal)}</span>
                  </div>
                  <h3 class="font-heading font-bold text-base text-slate-900 truncate mt-1">${esc(b.judul)}</h3>
                </div>
              </div>
              <div class="flex gap-2 shrink-0">
                <button type="button" data-edit="${idx}" class="edit-berita-btn px-3.5 py-2 rounded-xl bg-primary-soft text-primary-dark hover:bg-primary hover:text-white font-bold text-xs transition">Edit</button>
                ${!b.draf ? `<a href="/berita/${esc(b.slug)}" target="_blank" class="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 font-semibold text-xs">Lihat ↗</a>` : ''}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    document.getElementById('btn-new-berita')?.addEventListener('click', () => { state.editingIndex = -2; renderApp(); });
    el.querySelectorAll('.edit-berita-btn').forEach((b) => {
      b.addEventListener('click', () => { state.editingIndex = parseInt(b.getAttribute('data-edit'), 10); renderApp(); });
    });
    return;
  }

  const isNew = state.editingIndex === -2;
  const today = new Date().toISOString().slice(0, 10);
  const item = isNew
    ? { slug: '', padukuhan: 'Tegalsari', judul: '', tanggal: today, penulis: 'Admin Padukuhan Tegalsari', kategori: 'Kegiatan Warga', foto_sampul: '/images/gelora/menoreh.jpg', ringkasan: '', isi: '', draf: false }
    : JSON.parse(JSON.stringify(list[state.editingIndex]));

  el.innerHTML = `
    <form id="form-berita" class="glass-card rounded-[28px] p-6 sm:p-8 space-y-5">
      <div class="flex items-center justify-between pb-4 border-b border-stone-200">
        <h2 class="font-heading font-bold text-xl text-slate-900">${isNew ? '✍️ Tulis Berita Baru' : '✏️ Edit Berita'}</h2>
        <button type="button" id="cancel-berita" class="px-4 py-2 rounded-xl bg-stone-100 font-semibold text-xs">← Kembali</button>
      </div>
      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">Judul Berita *</label>
        <input id="b-judul" type="text" required value="${esc(item.judul)}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm font-semibold" />
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Tanggal *</label>
          <input id="b-tanggal" type="date" required value="${esc(item.tanggal)}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Kategori</label>
          <select id="b-kat" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm bg-white font-semibold">
            ${['Kegiatan Warga', 'Pertanian', 'Pengumuman', 'KKN'].map((k) => `<option value="${k}" ${item.kategori === k ? 'selected' : ''}>${k}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Penulis</label>
          <input id="b-penulis" type="text" value="${esc(item.penulis)}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
        </div>
      </div>
      <div class="p-4 rounded-2xl bg-white/75 border border-white shadow-sm flex flex-col sm:flex-row items-center gap-4">
        <img id="b-foto-prev" src="${esc(item.foto_sampul)}" alt="Sampul" class="w-28 h-20 rounded-xl object-cover border border-stone-200" />
        <div class="space-y-1.5 flex-1">
          <label class="block text-xs font-bold text-slate-800">Foto Sampul Berita (kompresi otomatis ≤ 500 KB)</label>
          <input id="b-foto-file" type="file" accept="image/*" class="text-xs" />
          <input id="b-foto-url" type="text" value="${esc(item.foto_sampul)}" class="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs bg-white" />
        </div>
      </div>
      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">Ringkasan Singkat *</label>
        <textarea id="b-ringkasan" rows="2" required class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm">${esc(item.ringkasan)}</textarea>
      </div>
      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">Isi Lengkap Berita *</label>
        <textarea id="b-isi" rows="8" required class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm leading-relaxed">${esc(item.isi)}</textarea>
      </div>
      <label class="inline-flex items-center gap-2.5 p-3.5 rounded-2xl bg-stone-50 border border-stone-200 cursor-pointer text-sm font-semibold">
        <input id="b-draf" type="checkbox" ${item.draf ? 'checked' : ''} class="w-4 h-4 accent-emerald-700" />
        <span>Simpan sebagai <strong>Draf</strong> dulu (belum ditampilkan ke publik)</span>
      </label>
      <div class="flex justify-between pt-2">
        ${!isNew ? `<button type="button" id="del-berita" class="px-4 py-2.5 rounded-xl bg-red-50 text-red-800 font-bold text-xs">Hapus Berita</button>` : '<div></div>'}
        <button type="submit" class="btn-primary text-sm">💾 Simpan Berita</button>
      </div>
    </form>
  `;

  document.getElementById('cancel-berita')?.addEventListener('click', () => { state.editingIndex = -1; renderApp(); });
  document.getElementById('b-foto-file')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadMediaFile(file, 'foto');
      document.getElementById('b-foto-url').value = url;
      document.getElementById('b-foto-prev').src = url;
    } catch (err) { showToast(err.message, true); }
  });
  document.getElementById('del-berita')?.addEventListener('click', async () => {
    if (!confirm('Yakin ingin menghapus berita ini?')) return;
    const next = [...list];
    next.splice(state.editingIndex, 1);
    await saveCollection('berita', next);
    state.editingIndex = -1;
    renderApp();
  });
  document.getElementById('form-berita')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const judul = document.getElementById('b-judul').value.trim();
    const newObj = {
      ...item,
      slug: item.slug || slugify(judul),
      judul,
      tanggal: document.getElementById('b-tanggal').value,
      kategori: document.getElementById('b-kat').value,
      penulis: document.getElementById('b-penulis').value.trim() || 'Admin Tegalsari',
      foto_sampul: document.getElementById('b-foto-url').value.trim() || '/images/gelora/menoreh.jpg',
      ringkasan: document.getElementById('b-ringkasan').value.trim(),
      isi: document.getElementById('b-isi').value.trim(),
      draf: document.getElementById('b-draf').checked
    };
    const next = [...list];
    if (isNew) next.unshift(newObj);
    else next[state.editingIndex] = newObj;
    await saveCollection('berita', next);
    state.editingIndex = -1;
    renderApp();
  });
}

// 5. TAB WISATA, PRICELIST PAKET, & HOMESTAY
function renderWisataHomestay(el) {
  if (state.subTabWisata === 'paket') {
    const paketList = JSON.parse(JSON.stringify(state.data.paket_wisata || []));
    el.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap gap-2">
            <button type="button" id="sub-wisata" class="px-4 py-2.5 rounded-xl font-bold text-sm bg-white border border-stone-300">
              🏞️ Objek Wisata (${(state.data.wisata || []).length})
            </button>
            <button type="button" id="sub-paket" class="px-4 py-2.5 rounded-xl font-bold text-sm bg-primary text-white">
              🎟️ Pricelist Paket (${paketList.length})
            </button>
            <button type="button" id="sub-homestay" class="px-4 py-2.5 rounded-xl font-bold text-sm bg-white border border-stone-300">
              🏡 Homestay Warga (${(state.data.homestay || []).length})
            </button>
          </div>
          <button id="btn-add-paket" type="button" class="btn-primary text-xs">+ Tambah Baris Paket</button>
        </div>

        <div class="glass-card rounded-[28px] p-6 space-y-4">
          <div>
            <h2 class="swash-section text-2xl text-primary-dark">🎟️ Tabel Pricelist Paket Wisata (Rujukan Jadesta)</h2>
            <p class="text-xs text-slate-600 mt-1">Sesuaikan nama paket, wilayah padukuhan, dan harga mulai kapan saja setelah diverifikasi bersama pengelola warga.</p>
          </div>

          <div id="paket-rows" class="space-y-3">
            ${paketList.map((pk, idx) => `
              <div class="p-4 rounded-2xl bg-white/85 border border-slate-200 space-y-2.5">
                <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <input type="text" data-pidx="${idx}" data-pf="nama_paket" value="${esc(pk.nama_paket)}" placeholder="Nama Paket" class="pk-inp sm:col-span-5 px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white" />
                  <input type="text" data-pidx="${idx}" data-pf="wilayah" value="${esc(pk.wilayah)}" placeholder="Wilayah (mis. Padukuhan Tegalsari)" class="pk-inp sm:col-span-3 px-3 py-2 rounded-xl border border-stone-300 text-xs bg-white" />
                  <input type="number" data-pidx="${idx}" data-pf="harga_mulai" value="${pk.harga_mulai || 0}" placeholder="Harga (Rp)" class="pk-inp sm:col-span-2 px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white" />
                  <input type="text" data-pidx="${idx}" data-pf="satuan" value="${esc(pk.satuan || 'per orang')}" placeholder="Satuan" class="pk-inp sm:col-span-2 px-3 py-2 rounded-xl border border-stone-300 text-xs bg-white" />
                </div>
                <div class="flex items-center gap-2">
                  <input type="text" data-pidx="${idx}" data-pf="keterangan" value="${esc(pk.keterangan || '')}" placeholder="Keterangan singkat paket..." class="pk-inp flex-1 px-3 py-1.5 rounded-xl border border-stone-300 text-xs bg-white" />
                  <button type="button" data-pdel="${idx}" class="pk-del px-3 py-1.5 rounded-xl bg-red-50 text-red-800 text-xs font-bold shrink-0">Hapus</button>
                </div>
              </div>
            `).join('')}
          </div>

          <div class="flex justify-end pt-2">
            <button id="btn-save-paket" type="button" class="btn-primary text-sm">💾 Simpan Tabel Pricelist</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('sub-wisata')?.addEventListener('click', () => { state.subTabWisata = 'wisata'; renderApp(); });
    document.getElementById('sub-homestay')?.addEventListener('click', () => { state.subTabWisata = 'homestay'; renderApp(); });
    document.getElementById('btn-add-paket')?.addEventListener('click', async () => {
      paketList.push({ nama_paket: 'Paket Wisata Baru', wilayah: 'Tegalsari & Sabrang Kidul', harga_mulai: 50000, satuan: 'per orang', keterangan: '' });
      await saveCollection('paket_wisata', paketList);
      renderApp();
    });
    el.querySelectorAll('.pk-del').forEach((b) => {
      b.addEventListener('click', async () => {
        paketList.splice(parseInt(b.getAttribute('data-pdel'), 10), 1);
        await saveCollection('paket_wisata', paketList);
        renderApp();
      });
    });
    document.getElementById('btn-save-paket')?.addEventListener('click', async () => {
      el.querySelectorAll('.pk-inp').forEach((inp) => {
        const i = parseInt(inp.getAttribute('data-pidx'), 10);
        const f = inp.getAttribute('data-pf');
        if (paketList[i] && f) {
          paketList[i][f] = f === 'harga_mulai' ? Number(inp.value || 0) : inp.value.trim();
        }
      });
      await saveCollection('paket_wisata', paketList);
    });
    return;
  }

  const isWisata = state.subTabWisata === 'wisata';
  const colName = isWisata ? 'wisata' : 'homestay';
  const list = state.data[colName] || [];

  if (state.editingIndex === -1) {
    el.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap gap-2">
            <button type="button" id="sub-wisata" class="px-4 py-2.5 rounded-xl font-bold text-sm ${isWisata ? 'bg-primary text-white' : 'bg-white border border-stone-300'}">
              🏞️ Objek Wisata (${(state.data.wisata || []).length})
            </button>
            <button type="button" id="sub-paket" class="px-4 py-2.5 rounded-xl font-bold text-sm bg-white border border-stone-300">
              🎟️ Pricelist Paket (${(state.data.paket_wisata || []).length})
            </button>
            <button type="button" id="sub-homestay" class="px-4 py-2.5 rounded-xl font-bold text-sm ${!isWisata ? 'bg-primary text-white' : 'bg-white border border-stone-300'}">
              🏡 Homestay Warga (${(state.data.homestay || []).length})
            </button>
          </div>
          <button id="btn-new-wh" type="button" class="btn-primary text-xs">
            + Tambah ${isWisata ? 'Wisata' : 'Homestay'} Baru
          </button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${list.map((it, idx) => `
            <div class="editorial-card rounded-2xl p-4 flex items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <img src="${esc(it.foto_sampul)}" class="w-16 h-16 rounded-xl object-cover shrink-0 border border-stone-200" />
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="px-2 py-0.5 rounded bg-stone-100 text-slate-700 text-[11px] font-bold">📍 ${esc(it.padukuhan || 'Tegalsari')}</span>
                    ${it.unggulan ? '<span class="px-2 py-0.5 rounded bg-primary-soft text-primary-dark text-[11px] font-bold">Unggulan</span>' : ''}
                  </div>
                  <h3 class="font-heading font-bold text-base text-slate-900 truncate mt-0.5">${esc(it.nama)}</h3>
                  <p class="text-xs text-slate-500 truncate">${isWisata ? esc(it.kategori + ' · ' + it.harga) : esc((Number(it.harga_per_malam) > 0 ? 'Rp ' + Number(it.harga_per_malam).toLocaleString('id-ID') + '/malam · ' : 'Tanpa info harga · ') + (it.nama_pemilik || ''))}</p>
                </div>
              </div>
              <button type="button" data-edit="${idx}" class="edit-wh-btn px-3.5 py-2 rounded-xl bg-primary-soft text-primary-dark hover:bg-primary hover:text-white font-bold text-xs shrink-0 transition">Edit</button>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    document.getElementById('sub-wisata')?.addEventListener('click', () => { state.subTabWisata = 'wisata'; renderApp(); });
    document.getElementById('sub-paket')?.addEventListener('click', () => { state.subTabWisata = 'paket'; renderApp(); });
    document.getElementById('sub-homestay')?.addEventListener('click', () => { state.subTabWisata = 'homestay'; renderApp(); });
    document.getElementById('btn-new-wh')?.addEventListener('click', () => { state.editingIndex = -2; renderApp(); });
    el.querySelectorAll('.edit-wh-btn').forEach((b) => {
      b.addEventListener('click', () => { state.editingIndex = parseInt(b.getAttribute('data-edit'), 10); renderApp(); });
    });
    return;
  }

  const isNew = state.editingIndex === -2;
  const item = isNew
    ? (isWisata
        ? { slug: '', padukuhan: 'Tegalsari', nama: '', kategori: 'Alam', unggulan: true, ringkasan: '', deskripsi: '', foto_sampul: '/images/gelora/crop-puncak-kabut.jpg', galeri: [], jam_operasional: '08.00 – 16.30 WIB', harga: 'Gratis / Hubungi pengelola', fasilitas: ['Parkir', 'Pemandu Warga'], waktu_terbaik: 'Pagi hari', tips: '', link_maps: '', whatsapp_pengelola: '6281234567890', nama_pengelola: 'Pokdarwis Tegalsari' }
        : { slug: '', padukuhan: 'Tegalsari', nama: '', nama_pemilik: '', unggulan: true, harga_per_malam: 150000, satuan_harga: 'per kamar / malam', jumlah_kamar: 2, kapasitas: 4, ringkasan: '', deskripsi: '', foto_sampul: '/images/gelora/crop-dusun-lereng.jpg', galeri: [], fasilitas: ['Kamar Bersih', 'Air Hangat', 'Parkir'], aturan_rumah: ['Menjaga ketenangan malam hari'], link_maps: '', whatsapp_pemilik: '6281234567890' })
    : JSON.parse(JSON.stringify(list[state.editingIndex]));

  el.innerHTML = `
    <form id="form-wh" class="glass-card rounded-[28px] p-6 sm:p-8 space-y-5">
      <div class="flex items-center justify-between pb-4 border-b border-stone-200">
        <h2 class="font-heading font-bold text-xl text-slate-900">${isNew ? '+ Tambah' : '✏️ Edit'} ${isWisata ? 'Objek Wisata' : 'Homestay Warga'}</h2>
        <button type="button" id="cancel-wh" class="px-4 py-2 rounded-xl bg-stone-100 font-semibold text-xs">← Kembali</button>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Nama ${isWisata ? 'Wisata' : 'Homestay'} *</label>
          <input id="wh-nama" type="text" required value="${esc(item.nama)}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Wilayah Padukuhan (se-Purwosari)</label>
          <select id="wh-dukuh" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm bg-white font-semibold">
            ${DAFTAR_PADUKUHAN.map((d) => `<option value="${d}" ${(item.padukuhan || 'Tegalsari') === d ? 'selected' : ''}>${d}</option>`).join('')}
          </select>
        </div>
        ${isWisata ? `
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Kategori Wisata</label>
            <select id="wh-kat" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm bg-white font-semibold">
              ${['Edukasi', 'Alam', 'Agro', 'Budaya'].map((k) => `<option value="${k}" ${item.kategori === k ? 'selected' : ''}>${k}</option>`).join('')}
            </select>
          </div>
        ` : `
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Nama Pemilik / Pengelola *</label>
            <input id="wh-pemilik" type="text" required value="${esc(item.nama_pemilik)}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
          </div>
        `}
      </div>

      ${isWisata ? `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Jam Operasional</label>
            <input id="wh-jam" type="text" value="${esc(item.jam_operasional)}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Harga / Info Tiket</label>
            <input id="wh-harga-teks" type="text" value="${esc(item.harga)}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
          </div>
        </div>
      ` : `
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Harga per Malam (Rp · Isi 0 jika disembunyikan)</label>
            <input id="wh-harga-num" type="number" value="${item.harga_per_malam || 0}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Jumlah Kamar</label>
            <input id="wh-kamar" type="number" value="${item.jumlah_kamar}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Kapasitas Tamu</label>
            <input id="wh-kap" type="number" value="${item.kapasitas}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
          </div>
        </div>
      `}

      <div class="p-4 rounded-2xl bg-white/75 border border-white shadow-sm flex items-center gap-4">
        <img id="wh-foto-prev" src="${esc(item.foto_sampul)}" class="w-24 h-20 rounded-xl object-cover border border-stone-200" />
        <div class="space-y-1.5 flex-1">
          <label class="block text-xs font-bold text-slate-800">Foto Sampul (otomatis dikompresi ke WebP)</label>
          <input id="wh-foto-file" type="file" accept="image/*" class="text-xs" />
          <input id="wh-foto-url" type="text" value="${esc(item.foto_sampul)}" class="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs bg-white" />
        </div>
      </div>

      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">Ringkasan Singkat *</label>
        <textarea id="wh-ringkasan" rows="2" required class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm">${esc(item.ringkasan)}</textarea>
      </div>
      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">Deskripsi Lengkap *</label>
        <textarea id="wh-deskripsi" rows="4" required class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm">${esc(item.deskripsi)}</textarea>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Daftar Fasilitas (pisahkan koma)</label>
          <input id="wh-fasilitas" type="text" value="${esc((item.fasilitas || []).join(', '))}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Nomor WhatsApp (otomatis diformat ke 628xxx) *</label>
          <input id="wh-wa" type="text" required value="${esc(isWisata ? item.whatsapp_pengelola : item.whatsapp_pemilik)}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm font-mono" />
        </div>
      </div>

      ${isWisata ? `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Tips Berkunjung</label>
            <input id="wh-tips" type="text" value="${esc(item.tips || '')}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Link Google Maps</label>
            <input id="wh-maps" type="text" value="${esc(item.link_maps || '')}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
          </div>
        </div>
      ` : `
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Aturan Rumah (satu per baris)</label>
          <textarea id="wh-aturan" rows="3" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm">${esc((item.aturan_rumah || []).join('\n'))}</textarea>
        </div>
      `}

      <label class="inline-flex items-center gap-2.5 p-3 rounded-xl bg-stone-50 border border-stone-200 cursor-pointer text-sm font-semibold">
        <input id="wh-unggulan" type="checkbox" ${item.unggulan ? 'checked' : ''} class="w-4 h-4 accent-emerald-700" />
        <span>Tampilkan sebagai Unggulan di Beranda</span>
      </label>

      <div class="flex justify-between pt-2">
        ${!isNew ? `<button type="button" id="del-wh" class="px-4 py-2.5 rounded-xl bg-red-50 text-red-800 font-bold text-xs">Hapus</button>` : '<div></div>'}
        <button type="submit" class="btn-primary text-sm">💾 Simpan Data</button>
      </div>
    </form>
  `;

  document.getElementById('cancel-wh')?.addEventListener('click', () => { state.editingIndex = -1; renderApp(); });
  document.getElementById('wh-foto-file')?.addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const u = await uploadMediaFile(f, 'foto');
      document.getElementById('wh-foto-url').value = u;
      document.getElementById('wh-foto-prev').src = u;
    } catch (err) { showToast(err.message, true); }
  });
  document.getElementById('del-wh')?.addEventListener('click', async () => {
    if (!confirm('Hapus item ini?')) return;
    const next = [...list];
    next.splice(state.editingIndex, 1);
    await saveCollection(colName, next);
    state.editingIndex = -1;
    renderApp();
  });
  document.getElementById('form-wh')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nama = document.getElementById('wh-nama').value.trim();
    const foto = document.getElementById('wh-foto-url').value.trim();
    const wa = normalizeWa(document.getElementById('wh-wa').value);
    const base = {
      ...item,
      slug: item.slug || slugify(nama),
      padukuhan: document.getElementById('wh-dukuh')?.value || item.padukuhan || 'Tegalsari',
      nama,
      foto_sampul: foto,
      galeri: item.galeri?.length ? [foto, ...item.galeri.slice(1)] : [foto],
      ringkasan: document.getElementById('wh-ringkasan').value.trim(),
      deskripsi: document.getElementById('wh-deskripsi').value.trim(),
      fasilitas: document.getElementById('wh-fasilitas').value.split(',').map((s) => s.trim()).filter(Boolean),
      unggulan: document.getElementById('wh-unggulan').checked
    };
    if (isWisata) {
      base.kategori = document.getElementById('wh-kat').value;
      base.jam_operasional = document.getElementById('wh-jam').value.trim();
      base.harga = document.getElementById('wh-harga-teks').value.trim();
      base.tips = document.getElementById('wh-tips').value.trim();
      base.link_maps = document.getElementById('wh-maps').value.trim();
      base.whatsapp_pengelola = wa;
    } else {
      base.nama_pemilik = document.getElementById('wh-pemilik').value.trim();
      base.harga_per_malam = Number(document.getElementById('wh-harga-num').value || 0);
      base.jumlah_kamar = Number(document.getElementById('wh-kamar').value || 1);
      base.kapasitas = Number(document.getElementById('wh-kap').value || 2);
      base.aturan_rumah = document.getElementById('wh-aturan').value.split('\n').map((s) => s.trim()).filter(Boolean);
      base.whatsapp_pemilik = wa;
    }
    const next = [...list];
    if (isNew) next.push(base);
    else next[state.editingIndex] = base;
    await saveCollection(colName, next);
    state.editingIndex = -1;
    renderApp();
  });
}

// 6. TAB HASIL BUMI
function renderHasilBumi(el) {
  const list = state.data.hasil_bumi || [];
  if (state.editingIndex === -1) {
    el.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="swash-section text-2xl sm:text-3xl text-primary-dark">🧺 Hasil Bumi, Tanaman Lokal, &amp; Suguhan Warga</h2>
            <p class="text-sm text-slate-600">Promosikan hasil kebun warga (salak, pisang, teh, kopi, bibit tanaman, atau suguhan kunjungan).</p>
          </div>
          <button id="btn-new-hb" type="button" class="btn-primary text-xs">+ Tambah Hasil Bumi</button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${list.map((h, idx) => `
            <div class="editorial-card rounded-2xl p-4 flex items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <img src="${esc(h.foto)}" class="w-16 h-16 rounded-xl object-cover shrink-0 border border-stone-200" />
                <div class="min-w-0">
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${h.aktif !== false ? 'bg-primary-soft text-primary-dark' : 'bg-stone-200 text-slate-600'}">
                    ${h.aktif !== false ? 'Tampil' : 'Disembunyikan'} · ${esc(h.kategori)}
                  </span>
                  <h3 class="font-heading font-bold text-base text-slate-900 truncate mt-0.5">${esc(h.nama)}</h3>
                  <p class="text-xs text-slate-500 truncate">${esc(h.musim_panen)}</p>
                </div>
              </div>
              <button type="button" data-edit="${idx}" class="edit-hb-btn px-3.5 py-2 rounded-xl bg-primary-soft text-primary-dark hover:bg-primary hover:text-white font-bold text-xs shrink-0 transition">Edit</button>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    document.getElementById('btn-new-hb')?.addEventListener('click', () => { state.editingIndex = -2; renderApp(); });
    el.querySelectorAll('.edit-hb-btn').forEach((b) => {
      b.addEventListener('click', () => { state.editingIndex = parseInt(b.getAttribute('data-edit'), 10); renderApp(); });
    });
    return;
  }

  const isNew = state.editingIndex === -2;
  const item = isNew
    ? { slug: '', padukuhan: 'Tegalsari', nama: '', kategori: 'Hasil Bumi & Kebun', aktif: true, status_ketersediaan: 'Tersedia musiman di kebun warga', musim_panen: 'Sepanjang tahun', foto: '/images/gelora/crop-lembah-hijau.jpg', ringkasan: '', deskripsi: '', tautan_tanaman: '', whatsapp_kontak: '6281234567890', nama_kontak: 'Pokdarwis Tegalsari' }
    : JSON.parse(JSON.stringify(list[state.editingIndex]));

  el.innerHTML = `
    <form id="form-hb" class="glass-card rounded-[28px] p-6 sm:p-8 space-y-4">
      <div class="flex items-center justify-between pb-3 border-b border-stone-200">
        <h2 class="font-heading font-bold text-xl text-slate-900">${isNew ? '+ Tambah Hasil Bumi' : '✏️ Edit Hasil Bumi'}</h2>
        <button type="button" id="cancel-hb" class="px-4 py-2 rounded-xl bg-stone-100 font-semibold text-xs">← Kembali</button>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Nama Hasil Bumi / Tanaman *</label>
          <input id="hb-nama" type="text" required value="${esc(item.nama)}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Kelompok</label>
          <select id="hb-kat" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm bg-white font-semibold">
            ${['Produk Unggulan Jadesta', 'Kuliner & Oleh-Oleh', 'Herbal & TOGA', 'Hasil Bumi & Kebun', 'Tanaman Lokal', 'Olahan Warga'].map((k) => `<option value="${k}" ${item.kategori === k ? 'selected' : ''}>${k}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Musim Panen / Ketersediaan</label>
          <input id="hb-musim" type="text" value="${esc(item.musim_panen)}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Keterangan Skala / Status</label>
          <input id="hb-status" type="text" value="${esc(item.status_ketersediaan)}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
        </div>
      </div>
      <div class="p-4 rounded-2xl bg-white/75 border border-white shadow-sm flex items-center gap-4">
        <img id="hb-foto-prev" src="${esc(item.foto)}" class="w-20 h-16 rounded-xl object-cover" />
        <div class="flex-1 space-y-1">
          <input id="hb-foto-file" type="file" accept="image/*" class="text-xs" />
          <input id="hb-foto-url" type="text" value="${esc(item.foto)}" class="w-full px-3 py-1 rounded border border-stone-300 text-xs bg-white" />
        </div>
      </div>
      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">Ringkasan *</label>
        <input id="hb-ringkasan" type="text" required value="${esc(item.ringkasan)}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
      </div>
      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">Deskripsi Lengkap *</label>
        <textarea id="hb-deskripsi" rows="3" required class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm">${esc(item.deskripsi)}</textarea>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Nomor WhatsApp Kontak</label>
          <input id="hb-wa" type="text" value="${esc(item.whatsapp_kontak)}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm font-mono" />
        </div>
        <div class="flex items-end">
          <label class="inline-flex items-center gap-2 p-3 rounded-xl bg-primary-soft border border-emerald-200 cursor-pointer text-xs font-bold">
            <input id="hb-aktif" type="checkbox" ${item.aktif !== false ? 'checked' : ''} class="w-4 h-4 accent-emerald-700" />
            <span>Tampilkan di Halaman Pengunjung</span>
          </label>
        </div>
      </div>
      <div class="flex justify-between pt-2">
        ${!isNew ? `<button type="button" id="del-hb" class="px-4 py-2 rounded-xl bg-red-50 text-red-800 font-bold text-xs">Hapus</button>` : '<div></div>'}
        <button type="submit" class="btn-primary text-sm">💾 Simpan</button>
      </div>
    </form>
  `;
  document.getElementById('cancel-hb')?.addEventListener('click', () => { state.editingIndex = -1; renderApp(); });
  document.getElementById('hb-foto-file')?.addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const u = await uploadMediaFile(f, 'foto');
      document.getElementById('hb-foto-url').value = u;
      document.getElementById('hb-foto-prev').src = u;
    } catch (err) { showToast(err.message, true); }
  });
  document.getElementById('del-hb')?.addEventListener('click', async () => {
    if (!confirm('Hapus item ini?')) return;
    const next = [...list];
    next.splice(state.editingIndex, 1);
    await saveCollection('hasil_bumi', next);
    state.editingIndex = -1;
    renderApp();
  });
  document.getElementById('form-hb')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nama = document.getElementById('hb-nama').value.trim();
    const obj = {
      ...item,
      slug: item.slug || slugify(nama),
      nama,
      kategori: document.getElementById('hb-kat').value,
      musim_panen: document.getElementById('hb-musim').value.trim(),
      status_ketersediaan: document.getElementById('hb-status').value.trim(),
      foto: document.getElementById('hb-foto-url').value.trim(),
      ringkasan: document.getElementById('hb-ringkasan').value.trim(),
      deskripsi: document.getElementById('hb-deskripsi').value.trim(),
      whatsapp_kontak: normalizeWa(document.getElementById('hb-wa').value),
      aktif: document.getElementById('hb-aktif').checked
    };
    const next = [...list];
    if (isNew) next.push(obj);
    else next[state.editingIndex] = obj;
    await saveCollection('hasil_bumi', next);
    state.editingIndex = -1;
    renderApp();
  });
}

// 7. TAB GALERI FOTO
function renderGaleri(el) {
  const galeri = state.data.galeri || { foto: [], video_youtube: [] };
  const fotos = galeri.foto || [];

  el.innerHTML = `
    <div class="space-y-6">
      <div class="glass-card rounded-[28px] p-6 space-y-4">
        <h2 class="swash-section text-2xl sm:text-3xl text-primary-dark">🖼️ Galeri Foto (Bisa Unggah Banyak Sekaligus)</h2>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Album / Kategori</label>
            <select id="g-kat" class="w-full px-3 py-2 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm bg-white font-semibold">
              <option value="Wisata">Wisata</option>
              <option value="Alam">Alam</option>
              <option value="Kegiatan">Kegiatan Warga</option>
              <option value="Homestay">Homestay</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Kredit Fotografer</label>
            <input id="g-kredit" type="text" value="Dokumentasi Warga Tegalsari" class="w-full px-3 py-2 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Pilih Foto</label>
            <input id="g-multi-files" type="file" accept="image/*" multiple class="text-xs pt-1.5" />
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        ${fotos.map((f, idx) => `
          <div class="editorial-card rounded-2xl p-3.5 space-y-2">
            <img src="${esc(f.file)}" alt="${esc(f.alt || f.judul)}" class="w-full h-36 object-cover rounded-xl" />
            <input type="text" data-idx="${idx}" data-field="judul" value="${esc(f.judul)}" placeholder="Judul foto" class="gal-inp w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs font-semibold" />
            <div class="flex items-center justify-between pt-1">
              <span class="text-xs font-bold text-primary">${esc(f.kategori)}</span>
              <button type="button" data-del="${idx}" class="del-gal-btn text-xs font-semibold text-red-700 hover:underline">Hapus</button>
            </div>
          </div>
        `).join('')}
      </div>

      <div class="flex justify-end">
        <button id="save-galeri-btn" type="button" class="btn-primary text-sm">💾 Simpan Perubahan Galeri</button>
      </div>
    </div>
  `;

  document.getElementById('g-multi-files')?.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const kat = document.getElementById('g-kat').value;
    const kredit = document.getElementById('g-kredit').value.trim();
    const nextFotos = [...fotos];
    for (const file of files) {
      try {
        const url = await uploadMediaFile(file, 'foto');
        const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
        nextFotos.unshift({
          id: 'gal-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
          judul: cleanTitle,
          kategori: kat,
          file: url,
          alt: cleanTitle,
          fotografer: kredit,
          tanggal: new Date().toISOString().slice(0, 10)
        });
      } catch (err) { showToast(err.message, true); }
    }
    await saveCollection('galeri', { ...galeri, foto: nextFotos });
    renderApp();
  });

  el.querySelectorAll('.del-gal-btn').forEach((b) => {
    b.addEventListener('click', async () => {
      const idx = parseInt(b.getAttribute('data-del'), 10);
      const nextFotos = [...fotos];
      nextFotos.splice(idx, 1);
      await saveCollection('galeri', { ...galeri, foto: nextFotos });
      renderApp();
    });
  });

  document.getElementById('save-galeri-btn')?.addEventListener('click', async () => {
    const nextFotos = JSON.parse(JSON.stringify(fotos));
    el.querySelectorAll('.gal-inp').forEach((inp) => {
      const i = parseInt(inp.getAttribute('data-idx'), 10);
      const fld = inp.getAttribute('data-field');
      if (nextFotos[i] && fld) nextFotos[i][fld] = inp.value.trim();
    });
    await saveCollection('galeri', { ...galeri, foto: nextFotos });
  });
}

// 8. TAB PUBLIKASI & FLIPBOOK
function renderPublikasi(el) {
  const list = state.data.publikasi || [];
  if (state.editingIndex === -1) {
    el.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="swash-section text-2xl sm:text-3xl text-primary-dark">📖 Publikasi Digital (Guidebook &amp; Photomagazine)</h2>
            <p class="text-sm text-slate-600">Cukup unggah 1 berkas PDF — otomatis tampil sebagai majalah Flipbook interaktif.</p>
          </div>
          <button id="btn-new-pub" type="button" class="btn-primary text-xs">+ Unggah Publikasi Baru</button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${list.map((p, idx) => `
            <div class="editorial-card rounded-2xl p-4 flex items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <img src="${esc(p.sampul)}" class="w-14 h-20 rounded-xl object-cover border border-stone-200 shrink-0" />
                <div class="min-w-0">
                  <span class="px-2 py-0.5 rounded bg-primary-soft text-primary-dark text-[11px] font-bold">${esc(p.jenis)} ${p.flipbook ? '· Flipbook' : ''}</span>
                  <h3 class="font-heading font-bold text-base text-slate-900 truncate mt-1">${esc(p.judul)}</h3>
                  <p class="text-xs text-slate-500">${p.tahun} · ${p.jumlah_halaman} hal · ${esc(p.ukuran_berkas)}</p>
                </div>
              </div>
              <div class="flex flex-col gap-1.5 shrink-0">
                <button type="button" data-edit="${idx}" class="edit-pub-btn px-3.5 py-1.5 rounded-xl bg-primary-soft text-primary-dark font-bold text-xs">Edit</button>
                <a href="/publikasi/${esc(p.slug)}" target="_blank" class="px-3.5 py-1.5 rounded-xl bg-stone-100 font-semibold text-xs text-center">Buka ↗</a>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    document.getElementById('btn-new-pub')?.addEventListener('click', () => { state.editingIndex = -2; renderApp(); });
    el.querySelectorAll('.edit-pub-btn').forEach((b) => {
      b.addEventListener('click', () => { state.editingIndex = parseInt(b.getAttribute('data-edit'), 10); renderApp(); });
    });
    return;
  }

  const isNew = state.editingIndex === -2;
  const item = isNew
    ? { slug: '', judul: '', jenis: 'Photomagazine', tahun: 2026, penyusun: 'Tim KKN & Warga Tegalsari', kredit_foto: 'Dokumentasi Tegalsari', jumlah_halaman: 6, ukuran_berkas: '500 KB', sampul: '/images/cards/publikasi-cover.svg', file_pdf: '', flipbook: true, ringkasan: '' }
    : JSON.parse(JSON.stringify(list[state.editingIndex]));

  el.innerHTML = `
    <form id="form-pub" class="glass-card rounded-[28px] p-6 sm:p-8 space-y-4">
      <div class="flex items-center justify-between pb-3 border-b border-stone-200">
        <h2 class="font-heading font-bold text-xl text-slate-900">${isNew ? '+ Unggah Publikasi Baru' : '✏️ Edit Publikasi'}</h2>
        <button type="button" id="cancel-pub" class="px-4 py-2 rounded-xl bg-stone-100 font-semibold text-xs">← Kembali</button>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div class="sm:col-span-2">
          <label class="block text-xs font-bold text-slate-700 mb-1">Judul Publikasi *</label>
          <input id="p-judul" type="text" required value="${esc(item.judul)}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Jenis</label>
          <select id="p-jenis" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm bg-white font-semibold">
            ${['Buku Saku', 'Guidebook', 'Photomagazine', 'Leaflet', 'Laporan'].map((j) => `<option value="${j}" ${item.jenis === j ? 'selected' : ''}>${j}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Tahun</label>
          <input id="p-tahun" type="number" value="${item.tahun}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Jumlah Halaman</label>
          <input id="p-hal" type="number" value="${item.jumlah_halaman}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Ukuran Berkas</label>
          <input id="p-ukuran" type="text" value="${esc(item.ukuran_berkas)}" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
        </div>
      </div>
      <div class="p-4 rounded-2xl bg-white/75 border border-white shadow-sm space-y-2">
        <label class="block text-xs font-bold text-slate-800">📄 Unggah Berkas PDF (≤ 15 MB)</label>
        <input id="p-pdf-file" type="file" accept="application/pdf" class="text-xs" />
        <input id="p-pdf-url" type="text" required value="${esc(item.file_pdf)}" class="w-full px-3 py-2 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-xs bg-white" />
      </div>
      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">Deskripsi Publikasi *</label>
        <textarea id="p-ringkasan" rows="3" required class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm">${esc(item.ringkasan)}</textarea>
      </div>
      <label class="inline-flex items-center gap-2.5 p-3 rounded-xl bg-primary-soft border border-emerald-200 cursor-pointer text-sm font-semibold">
        <input id="p-flip" type="checkbox" ${item.flipbook ? 'checked' : ''} class="w-4 h-4 accent-emerald-700" />
        <span>📖 Aktifkan Pembaca Majalah Flipbook Interaktif</span>
      </label>
      <div class="flex justify-between pt-2">
        ${!isNew ? `<button type="button" id="del-pub" class="px-4 py-2 rounded-xl bg-red-50 text-red-800 font-bold text-xs">Hapus</button>` : '<div></div>'}
        <button type="submit" class="btn-primary text-sm">💾 Simpan Publikasi</button>
      </div>
    </form>
  `;

  document.getElementById('cancel-pub')?.addEventListener('click', () => { state.editingIndex = -1; renderApp(); });
  document.getElementById('p-pdf-file')?.addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const u = await uploadMediaFile(f, 'publikasi');
      document.getElementById('p-pdf-url').value = u;
      const mb = f.size / (1024 * 1024);
      document.getElementById('p-ukuran').value = mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.round(f.size / 1024)} KB`;
    } catch (err) { showToast(err.message, true); }
  });
  document.getElementById('del-pub')?.addEventListener('click', async () => {
    if (!confirm('Hapus publikasi ini?')) return;
    const next = [...list];
    next.splice(state.editingIndex, 1);
    await saveCollection('publikasi', next);
    state.editingIndex = -1;
    renderApp();
  });
  document.getElementById('form-pub')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const judul = document.getElementById('p-judul').value.trim();
    const obj = {
      ...item,
      slug: item.slug || slugify(judul),
      judul,
      jenis: document.getElementById('p-jenis').value,
      tahun: Number(document.getElementById('p-tahun').value || 2026),
      jumlah_halaman: Number(document.getElementById('p-hal').value || 1),
      ukuran_berkas: document.getElementById('p-ukuran').value.trim(),
      file_pdf: document.getElementById('p-pdf-url').value.trim(),
      ringkasan: document.getElementById('p-ringkasan').value.trim(),
      flipbook: document.getElementById('p-flip').checked
    };
    const next = [...list];
    if (isNew) next.unshift(obj);
    else next[state.editingIndex] = obj;
    await saveCollection('publikasi', next);
    state.editingIndex = -1;
    renderApp();
  });
}

// 9. TAB HALAMAN BEBAS & MENU
function renderLanjutan(el) {
  const sub = state.subTabLanjutan;
  const navBar = `
    <div class="flex flex-wrap gap-2 mb-5">
      <button type="button" data-sub="halaman_bebas" class="sub-lanjutan-btn px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm ${sub === 'halaman_bebas' ? 'bg-primary text-white' : 'bg-white border border-stone-300'}">
        🧩 Halaman Bebas Tanpa Koding
      </button>
      <button type="button" data-sub="menu" class="sub-lanjutan-btn px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm ${sub === 'menu' ? 'bg-primary text-white' : 'bg-white border border-stone-300'}">
        🧭 Atur Menu Navigasi
      </button>
    </div>
  `;

  if (sub === 'halaman_bebas') {
    const pages = state.data.halaman_bebas || [];
    if (state.editingIndex === -1) {
      el.innerHTML = navBar + `
        <div class="glass-card rounded-[28px] p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="font-heading font-bold text-xl text-slate-900">Halaman Bebas (Untuk Program Baru Tanpa Merombak Kode)</h2>
              <p class="text-xs text-slate-600">Susun halaman baru dari blok teks, foto, kutipan, dan tombol WhatsApp.</p>
            </div>
            <button id="new-hb-page" type="button" class="btn-primary text-xs">+ Buat Halaman Baru</button>
          </div>
          <div class="space-y-3">
            ${pages.map((p, idx) => `
              <div class="p-4 rounded-2xl border border-stone-200 bg-stone-50/60 flex items-center justify-between gap-3">
                <div>
                  <span class="px-2 py-0.5 rounded text-[11px] font-bold ${p.aktif !== false ? 'bg-primary-soft text-primary-dark' : 'bg-stone-200 text-slate-600'}">${p.aktif !== false ? 'Aktif' : 'Nonaktif'}</span>
                  <h3 class="font-heading font-bold text-base text-slate-900 mt-1">${esc(p.judul)}</h3>
                  <p class="text-xs text-slate-500">Alamat: /p/${esc(p.slug)}</p>
                </div>
                <div class="flex gap-2">
                  <button type="button" data-edit="${idx}" class="edit-hbp-btn px-3 py-1.5 rounded-xl bg-primary-soft text-primary-dark font-bold text-xs">Edit</button>
                  <a href="/p/${esc(p.slug)}" target="_blank" class="px-3 py-1.5 rounded-xl bg-white border border-stone-300 font-semibold text-xs">Lihat ↗</a>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } else {
      const isNew = state.editingIndex === -2;
      const pageObj = isNew
        ? { slug: '', judul: '', subjudul: '', aktif: true, tampil_di_menu: true, induk_menu: 'jelajah', blok_konten: [{ tipe: 'teks', judul: 'Pengantar', isi: '' }] }
        : JSON.parse(JSON.stringify(pages[state.editingIndex]));

      el.innerHTML = navBar + `
        <div class="glass-card rounded-[28px] p-6 space-y-5">
          <div class="flex items-center justify-between pb-3 border-b border-stone-200">
            <h2 class="font-heading font-bold text-xl text-slate-900">${isNew ? '+ Buat Halaman Baru' : '✏️ Susun Blok Halaman'}</h2>
            <button id="cancel-hbp" type="button" class="px-3.5 py-2 rounded-xl bg-stone-100 font-semibold text-xs">← Kembali</button>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Judul Halaman *</label>
              <input id="hbp-judul" type="text" value="${esc(pageObj.judul)}" class="w-full px-3.5 py-2 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Subjudul Singkat</label>
              <input id="hbp-sub" type="text" value="${esc(pageObj.subjudul || '')}" class="w-full px-3.5 py-2 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-4 text-xs font-semibold">
            <label class="inline-flex items-center gap-2">
              <input id="hbp-aktif" type="checkbox" ${pageObj.aktif !== false ? 'checked' : ''} class="w-4 h-4 accent-emerald-700" />
              <span>Halaman Aktif</span>
            </label>
            <label class="inline-flex items-center gap-2">
              <input id="hbp-menu" type="checkbox" ${pageObj.tampil_di_menu ? 'checked' : ''} class="w-4 h-4 accent-emerald-700" />
              <span>Tampilkan di Menu Navigasi:</span>
            </label>
            <select id="hbp-induk" class="px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white">
              <option value="jelajah" ${pageObj.induk_menu === 'jelajah' ? 'selected' : ''}>Di bawah Menu Jelajah</option>
              <option value="kabar" ${pageObj.induk_menu === 'kabar' ? 'selected' : ''}>Di bawah Menu Kabar</option>
              <option value="utama" ${pageObj.induk_menu === 'utama' ? 'selected' : ''}>Sebagai Menu Utama</option>
            </select>
          </div>

          <div id="blok-list-holder" class="space-y-3"></div>

          <div class="flex flex-wrap gap-2 pt-2 border-t border-stone-100">
            <button type="button" data-add-blok="teks" class="add-blok-btn px-3 py-2 rounded-xl bg-primary-soft text-primary-dark font-bold text-xs">+ Blok Teks</button>
            <button type="button" data-add-blok="gambar" class="add-blok-btn px-3 py-2 rounded-xl bg-primary-soft text-primary-dark font-bold text-xs">+ Blok Gambar</button>
            <button type="button" data-add-blok="kutipan" class="add-blok-btn px-3 py-2 rounded-xl bg-primary-soft text-primary-dark font-bold text-xs">+ Blok Kutipan</button>
            <button type="button" data-add-blok="tombol" class="add-blok-btn px-3 py-2 rounded-xl bg-primary-soft text-primary-dark font-bold text-xs">+ Tombol WhatsApp</button>
          </div>

          <div class="flex justify-between pt-3">
            ${!isNew ? `<button id="del-hbp" type="button" class="px-4 py-2 rounded-xl bg-red-50 text-red-800 font-bold text-xs">Hapus Halaman</button>` : '<div></div>'}
            <button id="save-hbp" type="button" class="btn-primary text-sm">💾 Simpan Halaman</button>
          </div>
        </div>
      `;

      const renderBloks = () => {
        const holder = document.getElementById('blok-list-holder');
        if (!holder) return;
        holder.innerHTML = (pageObj.blok_konten || []).map((b, bi) => `
          <div class="p-4 rounded-2xl bg-white/75 border border-white shadow-sm space-y-2">
            <div class="flex items-center justify-between text-xs font-bold text-primary-dark">
              <span>Blok #${bi + 1} · ${b.tipe.toUpperCase()}</span>
              <button type="button" data-rm="${bi}" class="rm-blok px-2 py-0.5 rounded bg-red-50 text-red-800">Hapus</button>
            </div>
            ${b.tipe === 'teks' ? `
              <input type="text" data-bi="${bi}" data-bf="judul" value="${esc(b.judul || '')}" placeholder="Subjudul bagian" class="blok-inp w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs font-bold bg-white" />
              <textarea rows="3" data-bi="${bi}" data-bf="isi" placeholder="Isi teks paragraf..." class="blok-inp w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs bg-white">${esc(b.isi || '')}</textarea>
            ` : ''}
            ${b.tipe === 'kutipan' ? `
              <input type="text" data-bi="${bi}" data-bf="isi" value="${esc(b.isi || '')}" placeholder="Kalimat kutipan" class="blok-inp w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs bg-white" />
              <input type="text" data-bi="${bi}" data-bf="sumber" value="${esc(b.sumber || '')}" placeholder="Sumber kutipan" class="blok-inp w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs bg-white" />
            ` : ''}
            ${b.tipe === 'gambar' ? `
              <input type="text" data-bi="${bi}" data-bf="url" value="${esc(b.url || '/images/hero-tegalsari.svg')}" placeholder="URL gambar" class="blok-inp w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs bg-white" />
              <input type="text" data-bi="${bi}" data-bf="keterangan" value="${esc(b.keterangan || '')}" placeholder="Keterangan foto" class="blok-inp w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs bg-white" />
            ` : ''}
            ${b.tipe === 'tombol' ? `
              <input type="text" data-bi="${bi}" data-bf="label" value="${esc(b.label || 'Hubungi via WhatsApp')}" class="blok-inp w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs bg-white font-bold" />
              <input type="text" data-bi="${bi}" data-bf="url" value="${esc(b.url || 'https://wa.me/6281234567890')}" class="blok-inp w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs bg-white" />
            ` : ''}
          </div>
        `).join('');

        holder.querySelectorAll('.blok-inp').forEach((inp) => {
          inp.addEventListener('input', () => {
            const bi = parseInt(inp.getAttribute('data-bi'), 10);
            const bf = inp.getAttribute('data-bf');
            pageObj.blok_konten[bi][bf] = inp.value;
          });
        });
        holder.querySelectorAll('.rm-blok').forEach((btn) => {
          btn.addEventListener('click', () => {
            pageObj.blok_konten.splice(parseInt(btn.getAttribute('data-rm'), 10), 1);
            renderBloks();
          });
        });
      };

      setTimeout(() => {
        renderBloks();
        document.querySelectorAll('.add-blok-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const t = btn.getAttribute('data-add-blok');
            pageObj.blok_konten.push(t === 'tombol' ? { tipe: 'tombol', label: 'Hubungi via WhatsApp', url: 'https://wa.me/6281234567890', gaya: 'wa' } : { tipe: t, judul: '', isi: '' });
            renderBloks();
          });
        });
        document.getElementById('cancel-hbp')?.addEventListener('click', () => { state.editingIndex = -1; renderApp(); });
        document.getElementById('del-hbp')?.addEventListener('click', async () => {
          if (!confirm('Hapus halaman ini?')) return;
          const next = [...pages];
          next.splice(state.editingIndex, 1);
          await saveCollection('halaman_bebas', next);
          state.editingIndex = -1;
          renderApp();
        });
        document.getElementById('save-hbp')?.addEventListener('click', async () => {
          const j = document.getElementById('hbp-judul').value.trim();
          if (!j) { showToast('Judul halaman wajib diisi.', true); return; }
          pageObj.judul = j;
          pageObj.slug = pageObj.slug || slugify(j);
          pageObj.subjudul = document.getElementById('hbp-sub').value.trim();
          pageObj.aktif = document.getElementById('hbp-aktif').checked;
          pageObj.tampil_di_menu = document.getElementById('hbp-menu').checked;
          pageObj.induk_menu = document.getElementById('hbp-induk').value;
          const next = [...pages];
          if (isNew) next.push(pageObj);
          else next[state.editingIndex] = pageObj;
          await saveCollection('halaman_bebas', next);
          state.editingIndex = -1;
          renderApp();
        });
      }, 0);
    }

    document.getElementById('new-hb-page')?.addEventListener('click', () => { state.editingIndex = -2; renderApp(); });
    el.querySelectorAll('.edit-hbp-btn').forEach((b) => {
      b.addEventListener('click', () => { state.editingIndex = parseInt(b.getAttribute('data-edit'), 10); renderApp(); });
    });
  } else {
    const menus = JSON.parse(JSON.stringify(state.data.menu || []));
    el.innerHTML = navBar + `
      <div class="glass-card rounded-[28px] p-6 space-y-4">
        <h2 class="font-heading font-bold text-xl text-slate-900">🧭 Atur Tampilan &amp; Urutan Menu Navigasi</h2>
        <div class="space-y-3">
          ${menus.map((m, idx) => `
            <div class="p-4 rounded-2xl bg-white/75 border border-white shadow-sm flex flex-wrap items-center justify-between gap-3">
              <div class="flex items-center gap-3">
                <input type="checkbox" data-midx="${idx}" class="menu-chk w-4 h-4 accent-emerald-700" ${m.aktif !== false ? 'checked' : ''} />
                <input type="text" data-midx="${idx}" value="${esc(m.label)}" class="menu-lbl px-3 py-1.5 rounded-lg border border-stone-300 text-sm font-bold bg-white w-44" />
                <span class="text-xs text-slate-500">${esc(m.tautan)}</span>
              </div>
              <div class="flex items-center gap-2 text-xs">
                <span>Urutan:</span>
                <input type="number" data-midx="${idx}" value="${m.urutan || idx + 1}" class="menu-ord w-16 px-2 py-1 rounded-lg border border-stone-300 bg-white font-bold" />
              </div>
            </div>
          `).join('')}
        </div>
        <div class="flex justify-end">
          <button id="save-menu-btn" type="button" class="btn-primary text-sm">💾 Simpan Susunan Menu</button>
        </div>
      </div>
    `;
    document.getElementById('save-menu-btn')?.addEventListener('click', async () => {
      el.querySelectorAll('.menu-chk').forEach((c) => { menus[c.getAttribute('data-midx')].aktif = c.checked; });
      el.querySelectorAll('.menu-lbl').forEach((c) => { menus[c.getAttribute('data-midx')].label = c.value.trim(); });
      el.querySelectorAll('.menu-ord').forEach((c) => { menus[c.getAttribute('data-midx')].urutan = Number(c.value || 1); });
      menus.sort((a, b) => a.urutan - b.urutan);
      await saveCollection('menu', menus);
    });
  }

  el.querySelectorAll('.sub-lanjutan-btn').forEach((b) => {
    b.addEventListener('click', () => {
      state.subTabLanjutan = b.getAttribute('data-sub');
      state.editingIndex = -1;
      renderApp();
    });
  });
}

// 10. TAB PROFIL & PENGATURAN SITUS
function renderPengaturan(el) {
  const peng = JSON.parse(JSON.stringify(state.data.pengaturan || {}));
  const prof = JSON.parse(JSON.stringify(state.data.profil || {}));
  const w = peng.warna_kustom || {};

  el.innerHTML = `
    <div class="space-y-6">
      <form id="form-pengaturan" class="glass-card rounded-[28px] p-6 sm:p-8 space-y-5">
        <h2 class="swash-section text-2xl sm:text-3xl text-primary-dark">⚙️ Pengaturan Situs, Profil Wilayah, &amp; Warna</h2>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Nama Situs / Wilayah</label>
            <input id="s-nama" type="text" value="${esc(peng.nama_situs)}" class="w-full px-3.5 py-2 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm font-bold" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Subjudul Kalurahan/Desa</label>
            <input id="s-sub" type="text" value="${esc(peng.subjudul_wilayah)}" class="w-full px-3.5 py-2 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
          </div>
          <div class="sm:col-span-2">
            <label class="block text-xs font-bold text-slate-700 mb-1">Tagline Beranda</label>
            <input id="s-tag" type="text" value="${esc(peng.tagline)}" class="w-full px-3.5 py-2 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
          </div>
          <div class="sm:col-span-2">
            <label class="block text-xs font-bold text-slate-700 mb-1">Sambutan Singkat Beranda</label>
            <textarea id="s-sambutan" rows="3" class="w-full px-3.5 py-2 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm">${esc(peng.sambutan_isi)}</textarea>
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">WhatsApp Utama Pengelola (628xxx)</label>
            <input id="s-wa" type="text" value="${esc(peng.whatsapp_utama)}" class="w-full px-3.5 py-2 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm font-mono" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Alamat Domain Website (untuk tautan QR)</label>
            <input id="s-domain" type="text" value="${esc(peng.domain_qr)}" class="w-full px-3.5 py-2 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm font-mono" />
          </div>
          <div class="sm:col-span-2">
            <label class="block text-xs font-bold text-slate-700 mb-1">Alamat Lengkap di Footer</label>
            <input id="s-alamat" type="text" value="${esc(peng.alamat)}" class="w-full px-3.5 py-2 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm" />
          </div>
        </div>

        <div class="p-4 rounded-2xl bg-white/75 border border-white space-y-3">
          <div class="text-xs font-extrabold uppercase text-primary-dark">🎨 Pilihan Tema Warna Website</div>
          <div class="flex flex-wrap gap-2">
            <button type="button" data-preset="gelora" class="preset-color-btn px-4 py-2 rounded-full bg-primary text-white font-bold text-xs shadow-sm">
              ✨ Identitas Gelora Girimulyo (Biru Langit &amp; Lumut Menoreh — Utama)
            </button>
            <button type="button" data-preset="hijau-teduh" class="preset-color-btn px-4 py-2 rounded-full bg-emerald-800 text-white font-semibold text-xs">
              🌿 Hijau Daun Teduh
            </button>
            <button type="button" data-preset="biru-tenang" class="preset-color-btn px-4 py-2 rounded-full bg-teal-800 text-white font-semibold text-xs">
              💧 Hijau Toska Pegunungan
            </button>
          </div>
          <input id="c-prim" type="hidden" value="${esc(w.primary || '#215746')}" />
          <input id="c-dark" type="hidden" value="${esc(w.primary_dark || '#173F32')}" />
          <input id="c-sec" type="hidden" value="${esc(w.secondary || '#767551')}" />
        </div>

        <div class="pt-4 border-t border-stone-200 space-y-4">
          <h3 class="font-heading font-bold text-lg text-slate-900">📜 Sejarah &amp; Data Wilayah</h3>
          <textarea id="pr-sejarah" rows="4" class="w-full px-3.5 py-2 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-sm">${esc(prof.sejarah)}</textarea>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1">Luas Wilayah</label>
              <input id="pr-luas" type="text" value="${esc(prof.data_wilayah?.luas_wilayah)}" class="w-full px-3 py-2 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-xs" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1">Jumlah KK</label>
              <input id="pr-kk" type="number" value="${prof.data_wilayah?.jumlah_kk || 0}" class="w-full px-3 py-2 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-xs" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1">Penduduk</label>
              <input id="pr-jiwa" type="number" value="${prof.data_wilayah?.jumlah_penduduk || 0}" class="w-full px-3 py-2 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-xs" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1">Jumlah RT</label>
              <input id="pr-rt" type="number" value="${prof.data_wilayah?.jumlah_rt || 0}" class="w-full px-3 py-2 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner text-xs" />
            </div>
          </div>
        </div>

        <div class="flex justify-end">
          <button type="submit" class="btn-primary text-sm">💾 Simpan Pengaturan &amp; Profil</button>
        </div>
      </form>

      <!-- Cadangan Data & Sinkronisasi GitHub Gratis -->
      <div class="glass-card rounded-[28px] p-6 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="font-heading font-bold text-lg text-slate-900">☁️ Penyimpanan Online Gratis (GitHub) &amp; Cadangan Data</h3>
            <p class="text-xs text-slate-600">Saat sudah di-online-kan gratis ke Cloudflare Pages / Vercel, masukkan koneksi Repository GitHub di bawah agar setiap perubahan di Panel Admin langsung tersimpan permanen secara gratis.</p>
          </div>
          <button id="btn-export-backup" type="button" class="btn-outline text-xs">⬇️ Unduh Cadangan Data (.json)</button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <input id="gh-owner" type="text" placeholder="Username GitHub (mis. padukuhan-tegalsari)" value="${esc(state.ghConfig.owner)}" class="px-3 py-2 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner" />
          <input id="gh-repo" type="text" placeholder="Nama Repo (mis. website-tegalsari)" value="${esc(state.ghConfig.repo)}" class="px-3 py-2 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner" />
          <input id="gh-token" type="password" placeholder="Token Akses GitHub" value="${esc(state.ghConfig.token)}" class="px-3 py-2 rounded-2xl border border-slate-200/90 bg-white/95 shadow-inner" />
        </div>
        <button id="save-gh-cfg" type="button" class="px-4 py-2 rounded-xl bg-slate-800 text-white font-semibold text-xs">Simpan Koneksi GitHub di Perangkat Ini</button>
      </div>
    </div>
  `;

  el.querySelectorAll('.preset-color-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = btn.getAttribute('data-preset');
      if (p === 'gelora') {
        document.getElementById('c-prim').value = '#215746';
        document.getElementById('c-dark').value = '#173F32';
        document.getElementById('c-sec').value = '#767551';
      } else if (p === 'hijau-teduh') {
        document.getElementById('c-prim').value = '#1F6343';
        document.getElementById('c-dark').value = '#164A31';
        document.getElementById('c-sec').value = '#2D6A4F';
      } else {
        document.getElementById('c-prim').value = '#115E59';
        document.getElementById('c-dark').value = '#134E4A';
        document.getElementById('c-sec').value = '#0F766E';
      }
      showToast('Tema dipilih — klik "Simpan Pengaturan" untuk menerapkan.');
    });
  });

  document.getElementById('form-pengaturan')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    peng.nama_situs = document.getElementById('s-nama').value.trim();
    peng.subjudul_wilayah = document.getElementById('s-sub').value.trim();
    peng.tagline = document.getElementById('s-tag').value.trim();
    peng.sambutan_isi = document.getElementById('s-sambutan').value.trim();
    peng.whatsapp_utama = normalizeWa(document.getElementById('s-wa').value);
    peng.domain_qr = document.getElementById('s-domain').value.trim();
    peng.alamat = document.getElementById('s-alamat').value.trim();
    peng.warna_kustom = {
      ...w,
      primary: document.getElementById('c-prim').value,
      primary_dark: document.getElementById('c-dark').value,
      secondary: document.getElementById('c-sec').value,
      accent: '#E7F0EA',
      bg: '#F7F9F7',
      text: '#1E293B'
    };

    prof.sejarah = document.getElementById('pr-sejarah').value.trim();
    prof.data_wilayah = {
      ...prof.data_wilayah,
      luas_wilayah: document.getElementById('pr-luas').value.trim(),
      jumlah_kk: Number(document.getElementById('pr-kk').value || 0),
      jumlah_penduduk: Number(document.getElementById('pr-jiwa').value || 0),
      jumlah_rt: Number(document.getElementById('pr-rt').value || 0)
    };

    await saveCollection('pengaturan', peng);
    await saveCollection('profil', prof);
  });

  document.getElementById('btn-export-backup')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cadangan-website-tegalsari-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById('save-gh-cfg')?.addEventListener('click', () => {
    state.ghConfig = {
      owner: document.getElementById('gh-owner').value.trim(),
      repo: document.getElementById('gh-repo').value.trim(),
      branch: 'main',
      token: document.getElementById('gh-token').value.trim()
    };
    localStorage.setItem('tegalsari_gh_cfg', JSON.stringify(state.ghConfig));
    showToast('✓ Koneksi GitHub disimpan di perangkat ini.');
  });
}

export async function initAdminPanel(initialSnapshot) {
  state.data = initialSnapshot;
  try {
    const savedGh = JSON.parse(localStorage.getItem('tegalsari_gh_cfg') || 'null');
    if (savedGh) state.ghConfig = savedGh;
  } catch {}

  try {
    const st = await fetch('/__admin_api/status');
    if (st.ok) {
      state.mode = 'local';
      const allRes = await fetch('/__admin_api/all');
      if (allRes.ok) {
        const allJson = await allRes.json();
        if (allJson.ok) state.data = allJson.data;
      }
    } else {
      state.mode = 'github';
    }
  } catch {
    state.mode = 'github';
  }

  const loginScreen = document.getElementById('admin-login-screen');
  const dashboardScreen = document.getElementById('admin-dashboard-screen');
  const expectedPin = state.data.pengaturan?.pin_admin_demo || 'tegalsari2026';

  function enterDashboard() {
    sessionStorage.setItem('tegalsari_admin_logged', '1');
    loginScreen?.classList.add('hidden');
    dashboardScreen?.classList.remove('hidden');
    renderApp();
  }

  if (sessionStorage.getItem('tegalsari_admin_logged') === '1') {
    enterDashboard();
  }

  document.getElementById('admin-login-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = document.getElementById('admin-pin-input').value.trim();
    if (val === expectedPin) enterDashboard();
    else showToast('Kata sandi belum sesuai.', true);
  });

  document.getElementById('btn-demo-instant')?.addEventListener('click', enterDashboard);

  document.getElementById('btn-admin-logout')?.addEventListener('click', () => {
    sessionStorage.removeItem('tegalsari_admin_logged');
    dashboardScreen?.classList.add('hidden');
    loginScreen?.classList.remove('hidden');
  });

  document.querySelectorAll('.admin-nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.getAttribute('data-tab') || 'ringkasan';
      state.editingIndex = -1;
      renderApp();
    });
  });
}
