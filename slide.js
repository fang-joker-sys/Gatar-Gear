// Slide barang: ketuk foto/nama barang di katalog untuk membuka tampilan besar,
// lalu geser kiri/kanan (atau tombol panah / keyboard) untuk pindah ke barang berikutnya.
// Dipakai index.html (katalog lengkap) dan katalog.html (katalog harga). Isi slide = salinan kartu di #grid,
// jadi tombol (Keranjang, Tanya stok, Request) tetap bekerja lewat event yang dipasang di document.
(function () {
  const grid = document.getElementById('grid');
  if (!grid) return;
  const st = document.createElement('style');
  st.textContent = `
.item .img,.item .nama{cursor:zoom-in}
.sl{position:fixed;inset:0;z-index:50;background:rgba(8,8,10,.94);display:flex;flex-direction:column;opacity:0;transition:opacity .18s}
.sl[hidden]{display:none}
.sl.buka{opacity:1}
.sl-atas{display:flex;align-items:center;gap:10px;padding:10px 14px;color:#e4e4e7;font-size:14px}
.sl-atas .no{font-weight:700;font-variant-numeric:tabular-nums}
.sl-atas .hint{color:#a1a1aa;font-size:12.5px}
.sl-atas button{margin-left:auto;width:40px;height:40px;border-radius:50%;border:1px solid #3f3f46;background:#18181b;color:#fff;font-size:22px;line-height:1;cursor:pointer;display:grid;place-items:center;padding:0}
.sl-trek{flex:1;display:flex;overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;will-change:scroll-position;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior:contain}
.sl-trek::-webkit-scrollbar{display:none}
.sl-s{flex:0 0 100%;scroll-snap-align:center;scroll-snap-stop:always;content-visibility:auto;contain-intrinsic-size:100vw 80vh;display:flex;justify-content:center;align-items:flex-start;padding:4px 16px 20px;overflow-y:auto}
.sl-s .item{width:100%;max-width:430px;margin:auto 0;box-shadow:0 20px 50px rgba(0,0,0,.6)}
.sl-s .item .img,.sl-s .item .nama{cursor:default}
.sl-s .nama{font-size:18px}
.sl-s .harga{font-size:22px}
.sl-nav{position:absolute;top:50%;translate:0 -50%;width:46px;height:46px;border-radius:50%;border:1px solid #3f3f46;background:rgba(24,24,27,.85);color:#fff;font-size:24px;cursor:pointer;display:grid;place-items:center;padding:0;z-index:2}
.sl-nav:disabled{opacity:.25;cursor:default}
.sl-kiri{left:14px}.sl-kanan{right:14px}
@media (max-width:640px){.sl-nav{display:none}}
@media (min-width:641px){.sl-s .item{max-width:460px}}
body.sl-on{overflow:hidden}`;
  document.head.appendChild(st);

  const el = document.createElement('div');
  el.className = 'sl'; el.hidden = true;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Lihat barang');
  el.innerHTML = '<div class="sl-atas"><span class="no"></span><span class="hint">Geser untuk barang lain</span><button type="button" class="sl-tutup" aria-label="Tutup">×</button></div>' +
    '<div class="sl-trek"></div><button type="button" class="sl-nav sl-kiri" aria-label="Barang sebelumnya">‹</button><button type="button" class="sl-nav sl-kanan" aria-label="Barang berikutnya">›</button>';
  document.body.appendChild(el);
  const trek = el.querySelector('.sl-trek'), no = el.querySelector('.no');
  let kini = 0, jumlah = 0, adaRiwayat = false;

  const kartu = () => [...grid.querySelectorAll(':scope > .item')];
  const kunci = a => a ? (a.querySelector('.id')?.textContent || '') + '|' + (a.querySelector('.nama')?.textContent || '') : '';
  function isi() {
    const ks = kartu(); jumlah = ks.length;
    trek.innerHTML = '';
    ks.forEach(a => { const s = document.createElement('div'); s.className = 'sl-s'; s.appendChild(a.cloneNode(true)); trek.appendChild(s); });
    trek.querySelectorAll('img').forEach(im => { im.loading = 'lazy'; im.decoding = 'async'; });
  }
  function tandai() {
    no.textContent = jumlah ? (kini + 1) + ' / ' + jumlah : '';
    el.querySelector('.sl-kiri').disabled = kini <= 0;
    el.querySelector('.sl-kanan').disabled = kini >= jumlah - 1;
  }
  function ke(i, halus) {
    kini = Math.max(0, Math.min(jumlah - 1, i));
    trek.scrollTo({left: kini * trek.clientWidth, behavior: halus ? 'smooth' : 'auto'});
    tandai();
  }
  function buka(i) {
    isi(); el.hidden = false; document.body.classList.add('sl-on');
    requestAnimationFrame(() => { ke(i, false); el.classList.add('buka'); });
    if (!adaRiwayat) { history.pushState({slide: 1}, ''); adaRiwayat = true; }
    el.querySelector('.sl-tutup').focus({preventScroll: true});
  }
  function tutup(dariRiwayat) {
    if (el.hidden) return;
    el.classList.remove('buka'); el.hidden = true; document.body.classList.remove('sl-on');
    // gulir katalog ke barang terakhir yang dilihat
    const a = kartu()[kini]; if (a) a.scrollIntoView({block: 'center'});
    trek.innerHTML = '';
    if (adaRiwayat) { adaRiwayat = false; if (!dariRiwayat) history.back(); }
  }
  window.ggSlideTutup = () => tutup();

  grid.addEventListener('click', e => {
    if (e.target.closest('button,a,input,select,label')) return;
    const t = e.target.closest('.item .img, .item .nama'); if (!t) return;
    const i = kartu().indexOf(t.closest('.item'));
    if (i >= 0) buka(i);
  });
  el.querySelector('.sl-tutup').addEventListener('click', () => tutup());
  el.querySelector('.sl-kiri').addEventListener('click', () => ke(kini - 1, true));
  el.querySelector('.sl-kanan').addEventListener('click', () => ke(kini + 1, true));
  let tunda;
  trek.addEventListener('scroll', () => {
    clearTimeout(tunda);
    tunda = setTimeout(() => { const i = Math.round(trek.scrollLeft / Math.max(1, trek.clientWidth)); if (i !== kini) { kini = i; tandai(); } }, 60);
  }, {passive: true});
  // ketuk latar gelap di luar kartu = tutup
  trek.addEventListener('click', e => { if (e.target.classList.contains('sl-s')) tutup(); });
  // link ke bagian halaman (Request, Pesan, dll.) dari dalam slide: tutup slide dulu
  el.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (a) { const h = a.getAttribute('href'); tutup(); setTimeout(() => { location.hash = h; }, 50); e.preventDefault(); }
  });
  document.addEventListener('keydown', e => {
    if (el.hidden || document.querySelector('dialog[open]')) return;
    if (e.key === 'ArrowRight') { ke(kini + 1, true); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { ke(kini - 1, true); e.preventDefault(); }
    else if (e.key === 'Escape') tutup();
  });
  window.addEventListener('popstate', () => { if (adaRiwayat) { adaRiwayat = false; tutup(true); } });
  window.addEventListener('resize', () => { if (!el.hidden) ke(kini, false); });
  // Katalog diperbarui (data baru tiap 30–60 detik, keranjang berubah): perbarui isi slide, tetap di barang yang sama
  new MutationObserver(() => {
    if (el.hidden) return;
    clearTimeout(isi.t);
    isi.t = setTimeout(() => {
      const k = kunci(trek.children[kini] && trek.children[kini].querySelector('.item'));
      isi();
      const j = kartu().findIndex(a => kunci(a) === k);
      ke(j >= 0 ? j : kini, false);
    }, 80);
  }).observe(grid, {childList: true, subtree: true, characterData: true});
})();

// ===== Geser antar jenis barang: daftar barang mengikuti jari, lepas = pindah menu (Semua → Oli → Gear → …) =====
(function () {
  const grid = document.getElementById('grid'), chips = document.getElementById('chips');
  if (!grid || !chips) return;
  const st = document.createElement('style');
  st.textContent = `
#grid{touch-action:pan-y pinch-zoom}
main{overflow-x:clip}
.jn-toast{position:fixed;left:50%;top:45%;translate:-50% -50%;z-index:40;background:rgba(10,10,11,.88);color:#fff;border:1px solid #3f3f46;border-radius:14px;padding:10px 18px;font-size:15px;font-weight:700;pointer-events:none;opacity:0;transition:opacity .2s;display:flex;align-items:center;gap:10px;white-space:nowrap}
.jn-toast small{font-weight:500;color:#a1a1aa}
.jn-toast.on{opacity:1}`;
  document.head.appendChild(st);
  const toast = document.createElement('div'); toast.className = 'jn-toast'; document.body.appendChild(toast);
  const gerakMinim = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const daftarChip = () => [...chips.querySelectorAll('.chip')];
  const posisi = () => daftarChip().findIndex(c => c.getAttribute('aria-pressed') === 'true');
  let x0 = 0, y0 = 0, kunci = '', dx = 0, sibuk = false, jejak = [], frame = 0;
  const geser = (x, o) => { grid.style.transform = x ? 'translate3d(' + x + 'px,0,0)' : ''; grid.style.opacity = o == null ? '' : o; };
  grid.addEventListener('touchstart', e => {
    if (sibuk || e.touches.length !== 1) { kunci = 'batal'; return; }
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; kunci = ''; jejak = [[Date.now(), x0]];
  }, {passive: true});
  grid.addEventListener('touchmove', e => {
    if (kunci === 'batal' || kunci === 'v' || e.touches.length !== 1) return;
    const x = e.touches[0].clientX, y = e.touches[0].clientY;
    if (!kunci) {
      const ax = Math.abs(x - x0), ay = Math.abs(y - y0);
      if (ax < 8 && ay < 8) return;
      kunci = ax > ay * 1.2 ? 'h' : 'v';
      if (kunci === 'v') return;
      grid.style.willChange = 'transform';
    }
    dx = x - x0;
    jejak.push([Date.now(), x]); if (jejak.length > 6) jejak.shift();
    const i = posisi(), n = daftarChip().length, mentok = (dx > 0 && i <= 0) || (dx < 0 && i >= n - 1);
    const tampil = mentok ? dx * 0.25 : dx; // di menu pertama/terakhir: terasa tertahan
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => geser(tampil, 1 - Math.min(Math.abs(tampil) / innerWidth, 1) * 0.35));
  }, {passive: true});
  const akhir = () => {
    if (kunci !== 'h') { kunci = ''; return; }
    kunci = ''; cancelAnimationFrame(frame);
    const w = innerWidth, a = jejak[0], b = jejak[jejak.length - 1];
    const v = b && a && b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) : 0; // px/ms
    const arah = dx < 0 ? 1 : -1, i = posisi(), n = daftarChip().length, j = i + arah;
    const jadi = j >= 0 && j < n && (Math.abs(dx) > w * 0.25 || (Math.abs(v) > 0.45 && Math.sign(v) === Math.sign(dx) && Math.abs(dx) > 30));
    if (jadi) pindah(arah, true); else pulih();
  };
  grid.addEventListener('touchend', akhir, {passive: true});
  grid.addEventListener('touchcancel', akhir, {passive: true});
  function animasi(dari, ke, ms, ease) {
    const [x1, o1] = dari, [x2, o2] = ke;
    const an = grid.animate([{transform: 'translate3d(' + x1 + 'px,0,0)', opacity: o1}, {transform: 'translate3d(' + x2 + 'px,0,0)', opacity: o2}], {duration: gerakMinim ? 0 : ms, easing: ease, fill: 'forwards'});
    return an.finished.catch(() => {}).then(() => an);
  }
  function sekarang() { const m = new DOMMatrixReadOnly(getComputedStyle(grid).transform); return [m.m41, parseFloat(getComputedStyle(grid).opacity) || 1]; }
  async function pulih() {
    sibuk = true;
    const d = sekarang(); geser(0); const an = await animasi(d, [0, 1], 260, 'cubic-bezier(.2,.9,.3,1.15)');
    an.cancel(); grid.style.willChange = ''; sibuk = false;
  }
  async function pindah(arah, dariJari) {
    const cs = daftarChip(), i = posisi(), j = i + arah;
    if (j < 0 || j >= cs.length || sibuk) { if (dariJari) pulih(); return; }
    sibuk = true; grid.style.willChange = 'transform';
    const w = innerWidth;
    // 1) daftar lama meluncur keluar searah jari
    const d = dariJari ? sekarang() : [0, 1]; geser(0);
    let an = await animasi(d, [-arah * w * 0.6, 0], dariJari ? 170 : 150, 'cubic-bezier(.4,0,1,1)');
    // 2) ganti jenis (render ulang), kembali ke awal daftar
    cs[j].click();
    const baru = chips.querySelectorAll('.chip')[j];
    if (baru) baru.scrollIntoView({inline: 'center', block: 'nearest', behavior: 'smooth'});
    const alat = document.querySelector('.tools'), atasAlat = alat ? alat.getBoundingClientRect().height + (parseFloat(getComputedStyle(alat).top) || 0) : 0;
    const y = grid.getBoundingClientRect().top + scrollY - atasAlat - 10;
    if (scrollY > y) scrollTo({top: Math.max(0, y), behavior: 'auto'});
    an.cancel();
    // 3) daftar baru masuk dari sisi seberang
    await new Promise(r => requestAnimationFrame(r));
    an = await animasi([arah * w * 0.35, 0], [0, 1], 300, 'cubic-bezier(.15,.85,.3,1)');
    an.cancel(); geser(0); grid.style.willChange = ''; sibuk = false;
    if (baru) {
      const nama = baru.childNodes[0].textContent.trim(), n = baru.querySelector('span') ? baru.querySelector('span').textContent : '';
      toast.innerHTML = ''; toast.append(nama); const sm = document.createElement('small'); sm.textContent = n + ' barang'; toast.appendChild(sm);
      toast.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => toast.classList.remove('on'), 900);
    }
  }
  window.ggPindahJenis = arah => pindah(arah, false);
})();
