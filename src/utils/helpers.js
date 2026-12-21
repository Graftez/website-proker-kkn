export function formatRupiah(angka) {
  const num = Number(angka || 0);
  return 'Rp ' + num.toLocaleString('id-ID');
}

export function formatTanggal(isoDate) {
  if (!isoDate) return '';
  const bulan = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return `${d.getDate()} ${bulan[d.getMonth()]} ${d.getFullYear()}`;
}

export function normalizeWa(raw) {
  let digits = String(raw || '').replace(/[^0-9]/g, '');
  if (digits.startsWith('0')) {
    digits = '62' + digits.slice(1);
  } else if (digits.startsWith('8')) {
    digits = '62' + digits;
  }
  return digits || '6281234567890';
}

export function waLink(nomor, pesan = '') {
  const clean = normalizeWa(nomor);
  const query = pesan ? `?text=${encodeURIComponent(pesan)}` : '';
  return `https://wa.me/${clean}${query}`;
}

export function getAllLabelEntries(tanamanList) {
  const entries = [];
  for (const t of tanamanList || []) {
    for (const lok of t.lokasi_tanam || []) {
      if (!lok.kode_label) continue;
      entries.push({
        kode_label: String(lok.kode_label).toUpperCase().trim(),
        lokasi: lok,
        tanaman: t
      });
    }
  }
  return entries;
}
