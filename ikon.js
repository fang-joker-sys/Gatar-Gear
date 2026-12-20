// Dipakai bersama oleh index.html (menu Foto barang) dan katalog.html.
// Ikon per jenis barang (dipakai kalau belum ada foto)
const IKON = {
  oli: '<path d="M22 14h14l4 6v34a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4V20z"/><path d="M26 8h8v6h-8z"/><path d="M40 22l8-4 4 6-12 6"/><path d="M24 34h12M24 42h12"/>',
  gear: '<circle cx="32" cy="32" r="9"/><path d="M32 6v8M32 50v8M6 32h8M50 32h8M13.6 13.6l5.7 5.7M44.7 44.7l5.7 5.7M13.6 50.4l5.7-5.7M44.7 19.3l5.7-5.7"/><circle cx="32" cy="32" r="18"/>',
  accu: '<rect x="8" y="18" width="48" height="34" rx="4"/><path d="M16 12h8v6h-8zM40 12h8v6h-8z"/><path d="M17 32h8M21 28v8M39 32h8"/>',
  sparepart: '<path d="M40 8a12 12 0 0 0-11 16L10 43a5 5 0 0 0 7 7l19-19a12 12 0 0 0 16-11l-7 7-7-2-2-7z"/>',
  ban: '<circle cx="32" cy="32" r="24"/><circle cx="32" cy="32" r="12"/><circle cx="32" cy="32" r="3"/><path d="M32 8v6M32 50v6M8 32h6M50 32h6M15 15l4 4M45 45l4 4M15 49l4-4M45 19l4-4"/>',
  pilox: '<rect x="20" y="20" width="22" height="38" rx="4"/><path d="M24 20v-6h14v6M28 14V8h6"/><path d="M40 10l6-2M40 6l6-4M40 14l6 2"/><path d="M20 32h22"/>',
  lampu: '<path d="M32 6a16 16 0 0 0-9 29c2 2 3 4 3 7v4h12v-4c0-3 1-5 3-7A16 16 0 0 0 32 6z"/><path d="M26 52h12M28 58h8"/>',
  kabel: '<path d="M10 50c10 0 10-14 22-14s12-14 22-14"/><rect x="44" y="12" width="12" height="14" rx="2"/><path d="M48 6v6M52 6v6"/><circle cx="10" cy="50" r="4"/>',
  saklar: '<rect x="14" y="8" width="36" height="48" rx="5"/><rect x="24" y="20" width="16" height="24" rx="3"/><path d="M24 32h16"/>',
  fitting: '<path d="M22 8h20v10H22z"/><path d="M20 18h24l-4 16H24z"/><path d="M26 34h12v10a6 6 0 0 1-12 0z"/><path d="M27 40h10"/>',
  mcb: '<rect x="18" y="6" width="28" height="52" rx="3"/><rect x="26" y="22" width="12" height="18" rx="2"/><path d="M26 30h12M32 6v8M32 50v8"/>',
  tambahan: '<rect x="10" y="22" width="44" height="26" rx="5"/><circle cx="24" cy="35" r="4"/><circle cx="40" cy="35" r="4"/><path d="M20 14v8M44 14v8"/>',
  lain: '<path d="M8 20l24-12 24 12v24L32 56 8 44z"/><path d="M8 20l24 12 24-12M32 32v24"/>',
};
const ikonJenis = j => {
  const k = String(j || '').toLowerCase();
  const key = Object.keys(IKON).find(x => k.includes(x)) || (k.includes('aki') ? 'accu' : 'lain');
  return `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IKON[key]}</svg>`;
};

// Link foto: link Google Drive diubah ke link gambar langsung
function urlGambar(u) {
  u = String(u || '').trim();
  if (!/^https:\/\//i.test(u)) return '';
  // File dari situs ini sendiri (alamat lama github.io / gatargear.web.id) dimuat dari asal yang sama:
  // alamat github.io dialihkan (redirect) ke gatargear.web.id dan pengalihan itu memblokir pembuatan PDF.
  const lokal = u.match(/^https:\/\/(?:fang-joker-sys\.github\.io\/Gatar-Gear|(?:www\.)?gatargear\.web\.id)\/([^?#]+)/i);
  if (lokal) return new URL(lokal[1], location.href).href;
  const m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/);
  return m ? 'https://lh3.googleusercontent.com/d/' + m[1] + '=w600' : u;
}

// Foto contoh (ilustrasi sementara di folder foto-contoh/), bukan foto barang asli toko
const fotoContoh = u => /\/foto-contoh\//.test(String(u || ''));

// Barang tanpa foto (misalnya barang baru) otomatis memakai foto contoh sesuai jenis/namanya.
const FOTO_CONTOH = ['oli', 'gear', 'accu', 'ban', 'pilox', 'lampu', 'kabel', 'saklar', 'fitting', 'mcb', 'tambahan', 'karburator', 'busi', 'kampas', 'klaker', 'sparepart'];
function fotoContohUntuk(jenis, nama) {
  const j = String(jenis || '').toLowerCase().trim(), n = String(nama || '').toLowerCase();
  const url = k => new URL('foto-contoh/' + k + '.jpg', location.href).href;
  const dariNama = () => ['karburator', 'busi', 'kampas', 'klaker', 'bearing', 'oli', 'gear', 'accu', 'aki', 'ban', 'pilox', 'lampu', 'kabel', 'saklar', 'fitting', 'mcb', 'stop kontak', 'steker', 'isolasi'].find(k => n.includes(k));
  if (j === 'sparepart') { const k = dariNama(); return url(['karburator', 'busi', 'kampas', 'klaker'].includes(k) ? k : k === 'bearing' ? 'klaker' : 'sparepart'); }
  if (j === 'aki') return url('accu');
  if (FOTO_CONTOH.includes(j)) return url(j);
  const k = dariNama();
  if (!k) return '';
  return url({aki: 'accu', bearing: 'klaker', 'stop kontak': 'tambahan', steker: 'tambahan', isolasi: 'tambahan'}[k] || k);
}
// Foto yang ditampilkan untuk barang: foto dari kolom Gambar, kalau kosong foto contoh.
const gambarBarang = r => urlGambar(r.gambar) || fotoContohUntuk(r.jenis, r.nama);

// Label motor untuk foto contoh gear: foto contohnya sama untuk semua gear, jadi
// tipe motor (diambil dari nama barang) ditempel di atas ilustrasi supaya jelas.
// "Gear Paket Supra X Std - Hiromoto" -> {motor: 'Supra X Std', tipe: 'Gear paket', merk: 'Hiromoto'}
function labelMotor(r) {
  const j = String(r.jenis || '').toLowerCase(), nama = String(r.nama || '').trim();
  if (!(j === 'gear' || /^gear\b/i.test(nama)) || !fotoContoh(gambarBarang(r))) return null;
  const m = nama.match(/^gear\s*(set|paket|depan|belakang)?\s*(.*)$/i);
  if (!m) return null;
  const [motor, ...sisa] = m[2].split(/\s+-\s+/);
  if (!motor.trim()) return null;
  const tipe = m[1] ? 'Gear ' + m[1].toLowerCase() : 'Gear';
  return {motor: motor.trim(), tipe, merk: sisa.join(' - ').trim()};
}
