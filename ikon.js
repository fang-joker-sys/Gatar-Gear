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

// Ikon UI sederhana & monokrom (garis, mengikuti warna teks) pengganti emoji.
// Pakai di HTML: <i data-ik="cart"></i> — bentuknya diatur lewat CSS mask di bawah.
const IKON_UI = {
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 2-1.5L22 7H6"/>',
  catat: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  unduh: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  unggah: '<path d="M12 15V3M7 8l5-5 5 5M5 21h14"/>',
  info: '<path d="M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1z"/><path d="M16.5 9a4 4 0 0 1 0 6M19.5 6a8 8 0 0 1 0 12"/>',
  cari: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.8 7L3 21l2-6A8 8 0 1 1 21 12z"/>',
  telp: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  rumah: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/>',
  gagal: '<circle cx="12" cy="12" r="9"/><path d="M15 9l-6 6M9 9l6 6"/>',
  jam: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  paket: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  awas: '<path d="M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  tag: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  lampu: '<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2z"/>',
  tas: '<path d="M6 7h12l1 14H5z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/>',
  arah: '<path d="M3 11l18-8-8 18-2-8z"/>',
  jempol: '<path d="M7 10v11"/><path d="M14 5.9L13 10h5.8a2 2 0 0 1 1.9 2.6l-2.3 7A2 2 0 0 1 16.5 21H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h2.8a2 2 0 0 0 1.8-1.1L11 3a2.6 2.6 0 0 1 3 2.9z"/>',
  bagi: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>',
};
(() => {
  const url = p => 'url("data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`) + '")';
  const st = document.createElement('style');
  st.textContent = 'i[data-ik]{display:inline-block;width:1.1em;height:1.1em;vertical-align:-.18em;background:currentColor;-webkit-mask:var(--ik) center/contain no-repeat;mask:var(--ik) center/contain no-repeat;flex:none;font-style:normal}'
    + Object.entries(IKON_UI).map(([k, p]) => `i[data-ik="${k}"]{--ik:${url(p)}}`).join('');
  document.head.appendChild(st);
})();

// ===== Label poin barang (kolom "Best Seller" di spreadsheet) =====
// 0–5 = poin bintang; poin 5 = label jempol oranye di katalog; 6 = peringkat Best Seller (di atas poin 5).
const POIN_BEST = 6;
const poinBarang = r => { const n = Number(r && r.best); return isFinite(n) ? Math.max(0, Math.min(POIN_BEST, Math.round(n))) : 0; };
function labelPoin(r) {
  const p = poinBarang(r);
  if (p >= POIN_BEST) return '<span class="lp-best" title="Best Seller"><i data-ik="jempol"></i>Best Seller</span>';
  if (p >= 5) return '<span class="lp-jempol" title="Rekomendasi toko (poin 5)" aria-label="Rekomendasi toko"><i data-ik="jempol"></i></span>';
  return '';
}
(() => {
  const st = document.createElement('style');
  st.textContent = '.lp-jempol{position:absolute;right:8px;top:8px;width:34px;height:34px;border-radius:50%;background:#f97316;color:#fff;display:grid;place-items:center;box-shadow:0 3px 10px rgba(0,0,0,.3);border:2px solid #fff;z-index:1}'
    + '.lp-jempol i[data-ik]{width:18px;height:18px}'
    + '.lp-best{position:absolute;right:8px;top:8px;display:inline-flex;align-items:center;gap:5px;padding:4px 10px 4px 7px;border-radius:999px;background:linear-gradient(135deg,#fb923c,#ea580c);color:#fff;font-size:11.5px;font-weight:800;letter-spacing:.02em;text-transform:uppercase;box-shadow:0 3px 10px rgba(0,0,0,.3);border:2px solid #fff;z-index:1}'
    + '.lp-best i[data-ik]{width:15px;height:15px}'
    + '.img .lp-jempol~.motor+.contoh,.img .lp-best~.motor+.contoh{top:50px}';
  document.head.appendChild(st);
})();

// Gambar label poin untuk PDF (PNG dari kanvas, tampilan sama dengan label di katalog)
const _lpPdf = {}, _lpSiap = {};
function gambarLabelPoin(p) {
  const jenis = p >= POIN_BEST ? 'best' : p >= 5 ? 'jempol' : '';
  if (!jenis) return Promise.resolve(null);
  if (_lpPdf[jenis]) return _lpPdf[jenis];
  return _lpPdf[jenis] = new Promise(ok => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' + IKON_UI.jempol + '</svg>';
    const im = new Image();
    im.onload = () => {
      const cv = document.createElement('canvas'), c = cv.getContext('2d');
      if (jenis === 'jempol') {
        cv.width = cv.height = 120;
        c.fillStyle = '#fff'; c.beginPath(); c.arc(60, 60, 60, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#f97316'; c.beginPath(); c.arc(60, 60, 52, 0, Math.PI * 2); c.fill();
        c.drawImage(im, 31, 29, 58, 58);
      } else {
        cv.width = 440; cv.height = 104;
        const r = 52, jalur = (pad) => { c.beginPath(); c.moveTo(r, pad); c.lineTo(440 - r, pad); c.arc(440 - r, 52, 52 - pad, -Math.PI / 2, Math.PI / 2); c.lineTo(r, 104 - pad); c.arc(r, 52, 52 - pad, Math.PI / 2, Math.PI * 1.5); c.closePath(); };
        c.fillStyle = '#fff'; jalur(0); c.fill();
        const g = c.createLinearGradient(0, 0, 440, 104); g.addColorStop(0, '#fb923c'); g.addColorStop(1, '#ea580c');
        c.fillStyle = g; jalur(7); c.fill();
        c.drawImage(im, 26, 22, 60, 60);
        c.fillStyle = '#fff'; c.font = '800 46px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif'; c.textBaseline = 'middle';
        c.fillText('BEST SELLER', 96, 55, 320);
      }
      ok(_lpSiap[jenis] = {data: cv.toDataURL('image/png'), w: cv.width, h: cv.height});
    };
    im.onerror = () => { delete _lpPdf[jenis]; ok(null); };
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}
// Tempel label poin di pojok kanan atas foto barang pada PDF (jsPDF). Mengembalikan tinggi label (mm).
// (panggil gambarLabelPoin(5) dan gambarLabelPoin(POIN_BEST) lebih dulu supaya gambarnya sudah siap)
function labelPoinPdf(doc, r, x, y, IMG) {
  const p = poinBarang(r), g = _lpSiap[p >= POIN_BEST ? 'best' : p >= 5 ? 'jempol' : ''];
  if (!g) return 0;
  const w = p >= POIN_BEST ? Math.min(IMG * 0.62, 22) : Math.min(IMG * 0.2, 7.5), h = w * g.h / g.w;
  doc.addImage(g.data, 'PNG', x + IMG - 1.6 - w, y + 1.6, w, h, 'lp-' + (p >= POIN_BEST ? 'best' : 'jempol'), 'FAST');
  return h + 1.6;
}
