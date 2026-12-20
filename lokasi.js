// Lokasi toko + foto toko. Dipakai bersama oleh index.html (menu Lokasi toko) dan katalog.html.
const LOKASI = {
  nama: 'Gatar Gear',
  link: 'https://maps.app.goo.gl/WdqCPUCHvSKk3oqx7',   // link Google Maps toko (untuk dibagikan)
  lat: -5.1050284, lng: 105.6593502,
  // Foto toko: upload manual ke folder toko/ di repo dengan salah satu nama ini (dicoba berurutan).
  foto: ['toko/foto-toko.jpg', 'toko/foto-toko.jpeg', 'toko/foto-toko.png', 'toko/foto-toko.webp'],
  uploadUrl: 'https://github.com/fang-joker-sys/Gatar-Gear/upload/main/toko',
};
// QRIS & foto toko yang diganti dari menu "QRIS & foto toko" di aplikasi toko.
// Link-nya ada di tab "Pengaturan" spreadsheet Gatar Gear - Product (dibaca tanpa login).
const ASET_SHEET_ID = '10BPc-57hbCEhMs1jY3Naoy1Vi1XOhqA2YHTxQHAYdag';
let asetJanji = null;
// Dibaca lewat server toko (aksi publik "aset") bila ada, supaya spreadsheet bisa dibuat privat;
// cadangannya baca tab Pengaturan langsung (hanya berhasil bila spreadsheet masih dibagikan).
function muatAset(segar) {
  if (asetJanji && !segar) return asetJanji;
  const srv = typeof window.ggServerUrl === 'function' ? window.ggServerUrl() : '';
  asetJanji = (srv ? Promise.race([
    fetch(srv, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify({action: 'aset'})})
      .then(r => r.json()).then(j => j && j.ok && j.data && typeof j.data === 'object' && !Array.isArray(j.data) ? j.data : null),
    new Promise(r => setTimeout(() => r(null), 15000)),
  ]).catch(() => null) : Promise.resolve(null)).then(v => v || asetGviz());
  return asetJanji;
}
function asetGviz() {
  return new Promise(resolve => {
    const cb = '__aset_' + Math.random().toString(36).slice(2), el = document.createElement('script');
    let selesai = false;
    const fin = v => { if (selesai) return; selesai = true; clearTimeout(t); delete window[cb]; el.remove(); resolve(v); };
    const t = setTimeout(() => fin({}), 15000);
    window[cb] = res => {
      try {
        const cols = res.table.cols.map(c => String(c.label || '').trim().toLowerCase());
        const ik = cols.indexOf('kunci'), iv = cols.indexOf('nilai');
        if (ik < 0 || iv < 0) return fin({});
        const o = {};
        (res.table.rows || []).forEach(r => { const k = r.c && r.c[ik] && r.c[ik].v, v = r.c && r.c[iv] && r.c[iv].v; if (k && v) o[String(k).trim()] = String(v).trim(); });
        fin(o);
      } catch (e) { fin({}); }
    };
    el.onerror = () => fin({});
    el.onload = () => setTimeout(() => fin({}), 0);
    el.src = 'https://docs.google.com/spreadsheets/d/' + ASET_SHEET_ID + '/gviz/tq?headers=1&tqx=responseHandler:' + cb + '&sheet=Pengaturan&_=' + Date.now();
    document.head.appendChild(el);
  });
}
// Link Google Drive -> link gambar langsung (lebar w piksel)
function asetUrl(u, w) {
  const m = String(u || '').match(/(?:\/d\/|[?&]id=)([\w-]{20,})/);
  return m ? 'https://lh3.googleusercontent.com/d/' + m[1] + '=w' + (w || 1200) : (/^https?:\/\//.test(u || '') ? u : '');
}

LOKASI.embed = 'https://maps.google.com/maps?q=' + LOKASI.lat + ',' + LOKASI.lng + '&z=17&hl=id&output=embed';
LOKASI.arah = 'https://www.google.com/maps/dir/?api=1&destination=' + LOKASI.lat + ',' + LOKASI.lng;

(function () {
  const css = `
.lok{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:14px;align-items:stretch}
.lok-peta,.lok-foto{border-radius:12px;overflow:hidden;background:#e5e7eb;min-height:280px;position:relative}
.lok-peta iframe{border:0;width:100%;height:100%;min-height:280px;display:block}
.lok-foto img{width:100%;height:100%;object-fit:cover;display:block;min-height:280px}
.lok-foto .lok-kosong{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:18px;color:#52525b;font-size:13px;background:repeating-linear-gradient(45deg,#f4f4f5 0 12px,#ececee 12px 24px)}
.lok-foto .lok-kosong b{display:block;font-size:15px;color:#1a1b1f;margin-bottom:4px}
.lok-foto .lok-kosong a{color:#ea580c;font-weight:600}
.lok-foto [hidden]{display:none!important}
.lok-cap{position:absolute;left:10px;bottom:10px;background:rgba(10,10,11,.7);color:#fff;font-size:12px;font-weight:600;padding:3px 9px;border-radius:999px}
.lok-aksi{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
.lok-aksi a,.lok-aksi button{display:inline-flex;align-items:center;gap:6px;text-decoration:none;font:inherit;font-size:14px;padding:8px 12px;border-radius:8px;border:1px solid #d4d4d8;background:#fff;color:#1a1b1f;cursor:pointer;font-weight:500}
.lok-aksi .utama{background:#f97316;border-color:#f97316;color:#111;font-weight:600}
.lok-aksi a:hover,.lok-aksi button:hover{border-color:#f97316;color:#ea580c}
.lok-aksi .utama:hover{background:#ea580c;color:#fff}
.lok-msg{font-size:13px;color:#15803d;min-height:1em;margin-top:6px}
.lok.tanpa-foto{grid-template-columns:1fr}
.lok.tanpa-foto .lok-foto{display:none}
@media (max-width:700px){.lok{grid-template-columns:1fr}.lok-peta,.lok-peta iframe,.lok-foto img{min-height:240px}.lok-foto{min-height:220px}}
@media print{.lok-aksi,.lok-msg{display:none}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
})();

// Tampilkan peta + foto toko + tombol bagikan di elemen `el`.
// opsi.admin: true = tampilkan petunjuk upload saat foto belum ada; false = sembunyikan kotak foto.
function tampilkanLokasi(el, opsi) {
  opsi = opsi || {};
  const e = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const teks = 'Lokasi toko ' + LOKASI.nama + ' (sparepart motor & elektronik): ' + LOKASI.link;
  el.innerHTML = `
    <div class="lok">
      <div class="lok-peta"><iframe src="${e(LOKASI.embed)}" title="Peta lokasi ${e(LOKASI.nama)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></div>
      <div class="lok-foto"><img alt="Foto toko ${e(LOKASI.nama)}" hidden><span class="lok-cap" hidden>Foto toko</span>
        <div class="lok-kosong" hidden><div><b>Foto toko belum ada</b>Upload foto toko lewat menu <b>QRIS &amp; foto toko</b>.<br><a href="#aset">Ganti foto toko</a></div></div>
      </div>
    </div>
    <div class="lok-aksi">
      <a class="utama" href="${e(LOKASI.arah)}" target="_blank" rel="noopener"><i data-ik="arah"></i> Petunjuk arah</a>
      <a href="${e(LOKASI.link)}" target="_blank" rel="noopener">Buka di Google Maps</a>
      <button type="button" data-lok="salin">Salin link lokasi</button>
      <a href="https://wa.me/?text=${encodeURIComponent(teks)}" target="_blank" rel="noopener">Kirim via WhatsApp</a>
      ${navigator.share ? '<button type="button" data-lok="share">Bagikan…</button>' : ''}
    </div>
    <div class="lok-msg" role="status"></div>`;
  const wrap = el.querySelector('.lok'), img = el.querySelector('.lok-foto img'), cap = el.querySelector('.lok-cap'), kosong = el.querySelector('.lok-kosong');
  let i = 0, daftar = [], sudahCari = false;
  img.referrerPolicy = 'no-referrer';
  const gagal = () => { img.remove(); if (opsi.admin) kosong.hidden = false; else wrap.classList.add('tanpa-foto'); };
  const coba = async () => {
    if (i >= daftar.length) {
      if (sudahCari) return gagal();
      // Nama file lain: cari gambar pertama di folder toko/ lewat GitHub
      sudahCari = true;
      try {
        const r = await fetch('https://api.github.com/repos/fang-joker-sys/Gatar-Gear/contents/toko');
        const isi = r.ok ? await r.json() : [];
        daftar = isi.filter(f => f.type === 'file' && /\.(jpe?g|png|webp|gif)$/i.test(f.name)).map(f => 'toko/' + f.name).sort();
        i = 0;
      } catch { daftar = []; }
      if (!daftar.length) return gagal();
    }
    const src = daftar[i++]; img.src = /^https?:/.test(src) ? src : src + '?v=' + Math.floor(Date.now() / 600000);
  };
  img.onload = () => { img.hidden = false; cap.hidden = false; };
  img.onerror = coba;
  // Urutan: foto dari menu "QRIS & foto toko" (Drive), lalu file di folder toko/ GitHub
  muatAset().then(a => { daftar = (a.foto_toko ? [asetUrl(a.foto_toko, 1400)] : []).concat(LOKASI.foto); coba(); });
  const msg = el.querySelector('.lok-msg');
  el.querySelector('.lok-aksi').addEventListener('click', async ev => {
    const b = ev.target.closest('[data-lok]'); if (!b) return;
    if (b.dataset.lok === 'salin') {
      try { await Promise.race([navigator.clipboard.writeText(LOKASI.link), new Promise((_, no) => setTimeout(() => no(new Error('lama')), 1500))]); } catch { const t = document.createElement('textarea'); t.value = LOKASI.link; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
      msg.textContent = 'Link lokasi disalin: ' + LOKASI.link;
    } else navigator.share({title: 'Lokasi ' + LOKASI.nama, text: 'Lokasi toko ' + LOKASI.nama, url: LOKASI.link}).catch(() => {});
  });
}
