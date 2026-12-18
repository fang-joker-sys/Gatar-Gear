// Tombol "Ke atas": muncul setelah halaman digulir, kembali ke atas dengan halus.
// Dipakai index.html dan katalog.html.
(function () {
  const st = document.createElement('style');
  st.textContent = `
.ke-atas{position:fixed;right:16px;bottom:16px;z-index:7;display:flex;align-items:center;gap:6px;padding:10px 14px;border-radius:999px;border:1px solid #3f3f46;background:rgba(20,20,22,.92);color:#fff;font:inherit;font-size:14px;font-weight:700;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.45);opacity:0;transform:translateY(12px);pointer-events:none;transition:opacity .2s,transform .2s,bottom .2s}
.ke-atas.tampil{opacity:1;transform:none;pointer-events:auto}
.ke-atas:hover{background:#f97316;border-color:#f97316;color:#111}
.ke-atas .pan{font-size:16px;line-height:1}
@media (max-width:600px){.ke-atas{right:12px;bottom:12px;padding:11px 13px}.ke-atas .teks{display:none}}
@media print{.ke-atas{display:none!important}}`;
  document.head.appendChild(st);
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'ke-atas'; b.setAttribute('aria-label', 'Kembali ke atas');
  b.innerHTML = '<span class="pan">↑</span><span class="teks">Ke atas</span>';
  b.addEventListener('click', () => window.scrollTo({top: 0, behavior: 'smooth'}));
  document.body.appendChild(b);
  const atur = () => {
    b.classList.toggle('tampil', window.scrollY > 400);
    // Jangan menutupi tombol keranjang mengambang di katalog
    const kr = document.getElementById('krFloat');
    const naik = kr && !kr.hidden ? kr.getBoundingClientRect() : null;
    b.style.bottom = naik && naik.height ? (window.innerHeight - naik.top + 10) + 'px' : '';
  };
  addEventListener('scroll', atur, {passive: true});
  addEventListener('resize', atur);
  setInterval(atur, 1000); // ikuti perubahan tombol keranjang
  atur();
})();
