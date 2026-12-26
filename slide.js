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
.sl-trek{flex:1;display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior:contain}
.sl-trek::-webkit-scrollbar{display:none}
.sl-s{flex:0 0 100%;scroll-snap-align:center;scroll-snap-stop:always;display:flex;justify-content:center;align-items:flex-start;padding:4px 16px 20px;overflow-y:auto}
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
    trek.querySelectorAll('img').forEach(im => { im.loading = 'lazy'; });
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

// ===== Geser antar jenis barang: geser layar katalog ke kiri/kanan = pindah menu (Semua → Oli → Gear → …) =====
(function () {
  const grid = document.getElementById('grid'), chips = document.getElementById('chips');
  if (!grid || !chips) return;
  const st = document.createElement('style');
  st.textContent = `
@keyframes jnKanan{from{opacity:0;transform:translateX(40px)}to{opacity:1;transform:none}}
@keyframes jnKiri{from{opacity:0;transform:translateX(-40px)}to{opacity:1;transform:none}}
#grid.jn-kanan{animation:jnKanan .28s ease-out}
#grid.jn-kiri{animation:jnKiri .28s ease-out}
.jn-toast{position:fixed;left:50%;top:45%;translate:-50% -50%;z-index:40;background:rgba(10,10,11,.88);color:#fff;border:1px solid #3f3f46;border-radius:14px;padding:10px 18px;font-size:15px;font-weight:700;pointer-events:none;opacity:0;transition:opacity .2s;display:flex;align-items:center;gap:10px;white-space:nowrap}
.jn-toast small{font-weight:500;color:#a1a1aa}
.jn-toast.on{opacity:1}
@media (prefers-reduced-motion:reduce){#grid.jn-kanan,#grid.jn-kiri{animation:none}}`;
  document.head.appendChild(st);
  const toast = document.createElement('div'); toast.className = 'jn-toast'; document.body.appendChild(toast);
  let x0 = null, y0 = 0, t0 = 0, aktif = false;
  grid.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) { x0 = null; return; }
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); aktif = true;
  }, {passive: true});
  grid.addEventListener('touchmove', e => {
    if (!aktif || x0 === null) return;
    const dy = Math.abs(e.touches[0].clientY - y0), dx = Math.abs(e.touches[0].clientX - x0);
    if (dy > 30 && dy > dx) aktif = false; // gulir ke atas/bawah: bukan geser menu
  }, {passive: true});
  grid.addEventListener('touchend', e => {
    if (!aktif || x0 === null) return;
    aktif = false;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8 || Date.now() - t0 > 800) return;
    pindah(dx < 0 ? 1 : -1);
  }, {passive: true});
  function pindah(arah) {
    const cs = [...chips.querySelectorAll('.chip')];
    const i = cs.findIndex(c => c.getAttribute('aria-pressed') === 'true');
    const j = i + arah;
    if (j < 0 || j >= cs.length) return; // sudah di menu pertama/terakhir
    cs[j].click();
    const baru = chips.querySelectorAll('.chip')[j];
    if (baru) baru.scrollIntoView({inline: 'center', block: 'nearest', behavior: 'smooth'});
    grid.classList.remove('jn-kanan', 'jn-kiri'); void grid.offsetWidth; grid.classList.add(arah > 0 ? 'jn-kanan' : 'jn-kiri');
    // kembali ke awal daftar (bilah cari & menu tetap terlihat)
    const alat = document.querySelector('.tools'), atasAlat = alat ? alat.getBoundingClientRect().height + (parseFloat(getComputedStyle(alat).top) || 0) : 0;
    const y = grid.getBoundingClientRect().top + scrollY - atasAlat - 10;
    if (scrollY > y) scrollTo({top: Math.max(0, y), behavior: 'auto'});
    if (baru) {
      const nama = baru.childNodes[0].textContent.trim(), n = baru.querySelector('span') ? baru.querySelector('span').textContent : '';
      toast.innerHTML = ''; toast.append(nama); const sm = document.createElement('small'); sm.textContent = n + ' barang'; toast.appendChild(sm);
      toast.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => toast.classList.remove('on'), 900);
    }
  }
  window.ggPindahJenis = pindah;
})();
