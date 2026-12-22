// Pesan online di katalog: keranjang, estimasi ongkir, pembayaran, kirim pesanan lewat WhatsApp.
// Dipakai index.html (katalog lengkap di halaman utama) (butuh: items, rp, esc, $, tersedia, KONTAK, noWa, LOKASI, render).

// ===== Pengaturan pembayaran =====
const PEMBAYARAN = {
  // QRIS: upload gambar QRIS ke folder pembayaran/ di repo (nama file bebas, mis. qris.jpg)
  qris: ['pembayaran/qris.jpg', 'pembayaran/qris.jpeg', 'pembayaran/qris.png', 'pembayaran/qris.webp'],
  qrisFolder: 'pembayaran',
  uploadUrl: 'https://github.com/fang-joker-sys/Gatar-Gear/upload/main/pembayaran',
  rekening: [
    {kode: 'bri', bank: 'BRI', no: '734501008826532', an: 'Shanti Andriyani'},
    {kode: 'mandiri', bank: 'Mandiri', no: '1140027703472', an: 'Fadhil Syafiq'},
  ],
};

// ===== Estimasi ongkir =====
// Perkiraan kasar dari tarif umum kurir (JNE/J&T/SiCepat reguler) asal Lampung dan tarif ojek online.
// Bukan tarif resmi: ongkir pasti dikonfirmasi penjual.
const ONGKIR = {
  lokal: {minimal: 10000, kmMinimal: 4, perKm: 2500, maksKm: 40, faktorJalan: 1.35},
  // [nama zona, tarif per kg terendah, tertinggi, estimasi hari]
  zona: [
    ['Bandar Lampung / Lampung Selatan', 8000, 12000, '1–2'],
    ['Lampung (kabupaten/kota lain)', 10000, 16000, '2–3'],
    ['DKI Jakarta / Banten', 14000, 20000, '2–3'],
    ['Jawa Barat', 16000, 24000, '2–4'],
    ['Sumatera Selatan / Bengkulu / Jambi', 16000, 26000, '2–4'],
    ['Jawa Tengah / DI Yogyakarta', 20000, 30000, '3–5'],
    ['Jawa Timur', 22000, 32000, '3–5'],
    ['Sumbar / Riau / Kepri / Bangka Belitung', 24000, 38000, '3–5'],
    ['Sumatera Utara / Aceh', 30000, 45000, '3–6'],
    ['Bali / NTB', 32000, 48000, '3–6'],
    ['Kalimantan', 38000, 65000, '3–7'],
    ['NTT', 45000, 70000, '4–7'],
    ['Sulawesi', 45000, 80000, '4–8'],
    ['Maluku / Maluku Utara', 70000, 110000, '5–10'],
    ['Papua', 90000, 160000, '6–14'],
  ],
};

// Perkiraan berat (kg) per barang dari nama/jenis
function beratBarang(r) {
  const t = (r.nama + ' ' + r.jenis).toLowerCase();
  let m = t.match(/(\d+(?:[.,]\d+)?)\s*(?:l|lt|ltr|liter)\b/);
  if (m) return parseFloat(m[1].replace(',', '.')) * 0.9 + 0.15;
  m = t.match(/(\d+)\s*ml\b/);
  if (m) return parseInt(m[1], 10) / 1000 * 0.9 + 0.1;
  const aturan = [
    [/\b(accu|aki)\b/, 2.5], [/ban dalam/, 0.35], [/\bban\b/, 1.6], [/gear set|gir set|paket|rantai/, 1.4], [/\b(gear|gir)\b/, 0.6],
    [/pilox|pilok|semprot|aerosol/, 0.4], [/\boli\b/, 1], [/kabel/, 1], [/kampas|filter/, 0.3], [/mcb/, 0.2],
    [/lampu|bohlam|led/, 0.15], [/saklar|fitting|stop ?kontak|steker|colokan/, 0.15], [/busi/, 0.08],
  ];
  for (const [re, kg] of aturan) if (re.test(t)) return kg;
  return 0.5;
}
// Barang yang biasanya ditolak ekspedisi reguler
function batasEkspedisi(r) {
  const t = (r.nama + ' ' + r.jenis).toLowerCase();
  if (/pilox|pilok|semprot|aerosol/.test(t)) return 'cat semprot (aerosol)';
  if (/\b(accu|aki)\b/.test(t)) return 'aki';
  return '';
}

// ===== Tampilan =====
(function () {
  const css = `
#pesan [hidden]{display:none!important}
#pesan:not([data-tahap=keranjang]) [data-langkah~=keranjang]:not([data-langkah~=bayar]),#pesan:not([data-tahap=checkout]) [data-langkah~=checkout],#pesan:not([data-tahap=bayar]) [data-langkah=bayar],#pesan[data-tahap=checkout] #konfirmasi{display:none!important}
.psn-alur{list-style:none;display:flex;gap:6px;margin:0 0 12px;padding:0;flex-wrap:wrap;counter-reset:alur}
.psn-alur li{counter-increment:alur;display:flex;align-items:center;gap:7px;font-size:13px;color:var(--muted);padding:5px 12px 5px 6px;border-radius:999px;border:1px solid var(--line);background:var(--panel)}
.psn-alur li::before{content:counter(alur);display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;background:var(--panel-2);font-size:11px;font-weight:800}
#pesan[data-tahap=keranjang] [data-alur=keranjang],#pesan[data-tahap=checkout] [data-alur=checkout],#pesan[data-tahap=bayar] [data-alur=bayar]{color:#fff;border-color:var(--accent)}
#pesan[data-tahap=keranjang] [data-alur=keranjang]::before,#pesan[data-tahap=checkout] [data-alur=checkout]::before,#pesan[data-tahap=bayar] [data-alur=bayar]::before{background:var(--accent);color:#111}
#pesan[data-tahap=checkout] [data-alur=keranjang]::before,#pesan[data-tahap=bayar] [data-alur=keranjang]::before,#pesan[data-tahap=bayar] [data-alur=checkout]::before{content:'✓';background:#16a34a;color:#fff}
.psn-alur li[hidden]{display:none}
.psn-bayar{max-width:900px;display:grid;gap:12px}
.pb-kepala{display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap;justify-content:space-between}
.pb-kepala b{font-size:17px;color:#fff}
.pb-no{font-family:ui-monospace,Consolas,monospace;font-size:13px;color:var(--muted)}
.pb-waktu{font-size:13px;font-weight:700;padding:6px 10px;border-radius:9px;background:#2b2410;border:1px solid #57461a;color:#fcd34d;font-variant-numeric:tabular-nums}
.pb-waktu.habis{background:#2a1212;border-color:#7f1d1d;color:#fca5a5}
.pb-isi{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,300px);gap:16px;align-items:start}
.pb-qr{background:#fff;border-radius:12px;padding:14px}
.pb-qr img{width:100%;max-width:260px;display:block;margin:0 auto}
.pb-tf{display:grid;gap:8px}
.pb-bukti{border:1px solid #166534;background:#0f2417;border-radius:12px;padding:12px;display:grid;gap:8px}
.pb-bukti .jdl{display:flex;align-items:center;gap:6px;font-size:15px}
.pb-pilih{display:flex;align-items:center;justify-content:center;gap:8px;border:1.5px dashed #4ade80;border-radius:10px;padding:12px;font-weight:700;color:#bbf7d0;cursor:pointer;text-align:center}
.pb-pilih input{position:absolute;width:1px;height:1px;opacity:0}
.pb-pilih:focus-within{outline:2px solid #4ade80;outline-offset:2px}
.pb-prev img{max-width:160px;max-height:200px;border-radius:8px;border:1px solid var(--line);display:block}
.pb-prev{display:flex;gap:10px;align-items:center;font-size:13px;color:var(--muted)}
.pb-pulih{font-size:13px;color:#fdba74;background:#2b1a0e;border:1px solid #7c2d12;border-radius:10px;padding:8px 12px}
.pb-aksi a.wa-lain{background:transparent;border-color:#16a34a;color:#86efac}
#konfRingkas{display:none;font-size:14px;line-height:1.6;background:var(--panel-2);border:1px solid var(--line);border-radius:10px;padding:10px 12px}
#konfRingkas button{margin-left:6px;padding:4px 10px;border-radius:8px;border:1px solid var(--line);background:transparent;color:var(--text);font-weight:600;cursor:pointer;font-size:12.5px}
#bayarForm.ringkas #konfRingkas{display:block}
#bayarForm.ringkas > label:not(.bukti-lbl){display:none}
.pb-nom{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-radius:10px;background:var(--panel-2);border:1px solid var(--line)}
.pb-nom b{font-size:20px;color:#fdba74;font-variant-numeric:tabular-nums}
.pb-nom button,.pb-aksi button,.pb-aksi a{padding:8px 12px;border-radius:9px;font-size:13px;font-weight:700;cursor:pointer;text-decoration:none;border:1px solid var(--line);background:var(--panel-2);color:var(--text)}
.pb-aksi{display:flex;gap:8px;flex-wrap:wrap}
.pb-aksi .utama{background:#16a34a;border-color:#16a34a;color:#fff}
.ringkas .potong span{color:#86efac}
.vc{display:grid;gap:6px}
.vc-baris{display:flex;gap:8px}
.vc-baris input{flex:1;min-width:0;padding:9px 11px;border-radius:9px;border:1px solid var(--line);background:var(--panel-2);color:var(--text);text-transform:uppercase;font:inherit;font-size:14px}
.vc-baris button{padding:9px 14px;border-radius:9px;border:1px solid var(--line);background:var(--panel-2);color:var(--text);font-weight:700;cursor:pointer}
.vc .ok{color:#86efac}.vc .gagal{color:#fca5a5}
.pb-kode{display:grid;gap:4px;padding:10px 12px;border-radius:10px;border:1px dashed #f97316;background:#2a1a0e}
.pb-kode .bar{display:flex;align-items:center;justify-content:space-between;gap:8px}
.pb-kode small{color:var(--muted);font-size:12px}
.pb-kode .bar b{font-size:19px;letter-spacing:.06em;color:#fff;font-family:ui-monospace,Menlo,Consolas,monospace}
.pb-kode button{padding:7px 11px;border-radius:9px;font-size:13px;font-weight:700;cursor:pointer;border:1px solid var(--line);background:var(--panel-2);color:var(--text)}
.st-box{margin-top:10px;border-radius:12px;padding:12px 14px;font-size:14px;line-height:1.5;border:1px solid var(--line);background:var(--panel-2);color:var(--text)}
.st-box b{color:#fff}
.st-box.ok{background:#10291a;border-color:#1f7a43}.st-box.ok b{color:#86efac}
.st-box.tunggu{background:#2b2410;border-color:#57461a}
.st-box.gagal{background:#2a1212;border-color:#7f1d1d}.st-box.gagal b{color:#fca5a5}
.st-box .st-aksi,#pbWaNote .st-aksi{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.st-box .st-aksi button,#pbWaNote .st-aksi button{padding:9px 14px;border-radius:10px;font-size:14px;font-weight:700;cursor:pointer;border:1px solid var(--line);background:none;color:var(--text)}
.st-box .st-aksi .utama{background:#16a34a;border-color:#16a34a;color:#fff}
.st-box .st-kecil{font-size:12px;color:var(--muted);margin-top:6px}
.kr-maks{font-size:11.5px;color:var(--muted);margin-top:4px;text-align:right}
.kr-grosir{font-size:11.5px;color:#86efac;margin-top:4px;text-align:right}
.kr-grosir.saran{color:#fdba74}
.kn s{color:var(--muted);font-weight:500;font-size:12px;margin-right:4px}
.grosir-lbl{display:flex;align-items:center;gap:5px;font-size:12px;font-weight:700;color:#15803d;margin-top:2px}
.grosir-lbl i[data-ik]{width:13px;height:13px}
.pb-tingkat{color:#86efac;font-size:12px}
.st-box .st-info{margin-top:8px;padding:8px 10px;border-radius:8px;background:rgba(255,255,255,.06);font-size:13px;line-height:1.45}
.wa-bukti{display:inline-flex;align-items:center;gap:6px;padding:9px 14px;border-radius:10px;font-size:14px;font-weight:700;text-decoration:none;background:#25d366;color:#0b2e13!important;border:1px solid #25d366}
.wa-bukti:hover{filter:brightness(1.08)}
.pb-aksi a.wa-bukti{padding:8px 12px;font-size:13px;border-radius:9px;background:#25d366;border-color:#25d366;color:#0b2e13}
.psn-selesai .ps-aksi a.wa-bukti{background:#25d366;color:#0b2e13;border-color:#25d366}
.pb-cek{font-size:14px;color:#fcd34d;background:#2b2410;border:1px solid #57461a;border-radius:10px;padding:12px;line-height:1.5}
@media (max-width:700px){.pb-isi{grid-template-columns:1fr}}
.kirim-wa.btn-checkout{background:var(--accent);color:#111}
.kirim-wa.btn-checkout:hover{background:var(--accent-strong);color:#fff}
.co-kembali{width:100%;padding:9px;border-radius:10px;border:1px solid var(--line);background:none;color:var(--muted);font-size:13px;cursor:pointer}
.co-kembali:hover{color:#fff;border-color:var(--accent)}
.co-barang{display:grid;gap:4px;font-size:13px;color:var(--muted);max-height:180px;overflow:auto;border-bottom:1px solid var(--line);padding-bottom:8px}
.co-barang div{display:flex;justify-content:space-between;gap:10px}
.co-barang span:last-child{font-variant-numeric:tabular-nums;color:#fff;white-space:nowrap}
.co-barang a{color:var(--accent);font-size:12px}
.psn-selesai{max-width:1200px;margin:12px auto 0;padding:0 16px;scroll-margin-top:80px}
.psn-selesai .ps-in{display:flex;gap:14px;align-items:flex-start;background:#10291a;border:1px solid #1f7a43;border-radius:14px;padding:16px}
.psn-selesai .ps-ikon{font-size:28px;line-height:1}
.psn-selesai b{font-size:16px;color:#fff}
.psn-selesai p{margin:6px 0 0;font-size:14px;color:#cbd5c9;line-height:1.5}
.psn-selesai a{color:#86efac}
.psn-selesai .ps-aksi{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.psn-selesai .ps-aksi a,.psn-selesai .ps-aksi button{padding:7px 12px;border-radius:9px;font-size:13px;font-weight:700;cursor:pointer;text-decoration:none;border:1px solid #1f7a43;background:none;color:#86efac}
.psn-selesai .ps-aksi .utama{background:#16a34a;color:#fff;border-color:#16a34a}
.kr-add{margin-top:4px;width:100%;padding:8px 10px;border-radius:9px;border:0;background:var(--accent);color:#111;font-weight:700;font-size:13px;cursor:pointer}
.kr-add:hover{background:var(--accent-strong);color:#fff}
.kr-step{margin-top:4px;display:flex;align-items:center;border:1px solid var(--accent);border-radius:9px;overflow:hidden}
.kr-step button{flex:none;width:36px;padding:7px 0;border:0;border-radius:0;background:#fff7ed;color:var(--accent-strong);font-weight:800;cursor:pointer}
.kr-step span{flex:1;text-align:center;font-size:13px;font-weight:700;color:var(--ink)}
.psn{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:16px;align-items:start}
.psn-box{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:16px;display:grid;gap:12px}
.psn-box h3{margin:0;font-size:15px;display:flex;align-items:center;gap:8px}
.psn-box h3 .no{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--accent);color:#111;font-size:12px}
.psn-kanan{display:grid;gap:16px;position:sticky;top:76px}
.kr-list{display:grid;gap:8px}
.kr-it{display:grid;grid-template-columns:46px minmax(0,1fr) auto;gap:10px;align-items:center;background:var(--panel-2);border-radius:10px;padding:8px}
.kr-it img,.kr-it .ik{width:46px;height:46px;border-radius:8px;object-fit:cover;background:#fff;display:grid;place-items:center}
.kr-it .ik svg{width:60%;height:60%;color:var(--accent)}
.kr-it .nm{font-size:14px;font-weight:600;line-height:1.25}
.kr-it .sub{font-size:12px;color:var(--muted)}
.kr-it .kn{display:grid;justify-items:end;gap:4px}
.kr-it .kn b{font-size:14px;font-variant-numeric:tabular-nums}
.kr-q{display:flex;align-items:center;gap:2px}
.kr-q button{width:28px;height:28px;padding:0;border-radius:7px;font-weight:800;cursor:pointer}
.kr-q input{width:44px;text-align:center;padding:4px;height:28px}
.kr-hapus{background:none;border:0;color:#fca5a5;font-size:12px;cursor:pointer;padding:2px}
.kr-kosong{color:var(--muted);font-size:14px;padding:14px;text-align:center;border:1px dashed var(--line);border-radius:10px}
.psn-f{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.psn-f label{display:grid;gap:5px;font-size:13px;color:var(--muted)}
.psn-f .lebar{grid-column:1/-1}
.psn-f textarea{font:inherit;padding:9px 12px;border-radius:10px;border:1px solid var(--line);background:var(--panel-2);color:#fff;resize:vertical}
.opsi{display:grid;gap:8px}
.opsi label{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--panel-2);cursor:pointer;font-size:14px}
.opsi label:has(input:checked){border-color:var(--accent);background:#2a1d12}
.opsi label.mati{opacity:.5;cursor:not-allowed}
.opsi input{accent-color:var(--accent);width:17px;height:17px;margin-top:1px;flex:none}
.opsi small{display:block;color:var(--muted);font-size:12px;margin-top:2px}
.ongkir-det{display:grid;gap:8px;padding:12px;border-radius:10px;background:#141518;border:1px solid var(--line);font-size:13px}
.ongkir-det .baris{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.ongkir-det .baris input{width:110px}
.ongkir-det .baris select{flex:1 1 220px}
.ongkir-det button{cursor:pointer}
.estimasi{font-size:15px;font-weight:700;color:#fdba74}
.catatan{font-size:12px;color:var(--muted);line-height:1.45}
.peringatan{font-size:12px;color:#fcd34d;background:#2b2410;border:1px solid #57461a;border-radius:8px;padding:8px 10px}
.bayar-det{display:grid;gap:8px;font-size:13px}
.rek{display:flex;align-items:center;gap:10px;justify-content:space-between;background:#fff;color:var(--ink);border-radius:10px;padding:10px 12px}
.rek b{font-size:16px;letter-spacing:.5px;font-variant-numeric:tabular-nums}
.rek small{display:block;color:var(--ink-muted);font-size:12px}
.rek button{padding:6px 10px;font-size:12px;border-radius:8px;background:#fff;color:var(--ink);border:1px solid #d4d4d8;cursor:pointer;flex:none}
.rek button:hover{border-color:var(--accent);color:var(--accent-strong)}
.qris{background:#fff;border-radius:12px;padding:10px;text-align:center;color:var(--ink)}
.qris img{width:100%;max-width:280px;display:block;margin:auto;border-radius:6px}
.qd{display:grid;gap:6px;justify-items:center}
.qd-nama{font-weight:800;font-size:15px;color:#1a1b1f}
.qd img{width:100%;max-width:260px;image-rendering:pixelated;display:block}
.qd-lbl{font-size:12px;color:#6b6f78;margin-top:2px}
.qd-nom{font-size:24px;font-weight:800;color:#ea580c;font-variant-numeric:tabular-nums;line-height:1}
.qd-ket{color:#52525b!important;text-align:center}
.qd-unduh{margin-top:4px;padding:9px 16px;border-radius:9px;border:0;background:#111214;color:#fff;font-weight:700;font-size:13px;cursor:pointer}
.qd-unduh:hover{background:var(--accent-strong)}
.qris-kosong{background:repeating-linear-gradient(45deg,#f4f4f5 0 12px,#ececee 12px 24px);color:#52525b;border-radius:12px;padding:22px 14px;text-align:center;font-size:13px}
.qris-kosong b{display:block;color:#1a1b1f;font-size:15px;margin-bottom:4px}
.ringkas{display:grid;gap:6px;font-size:14px}
.ringkas div{display:flex;justify-content:space-between;gap:10px}
.ringkas span:last-child{font-variant-numeric:tabular-nums;text-align:right}
.ringkas .total{border-top:1px solid var(--line);padding-top:8px;margin-top:2px;font-weight:800;font-size:17px;color:#fff}
.ringkas .total span:last-child{color:#fdba74}
.kirim-wa{width:100%;padding:12px;border-radius:10px;border:0;background:#16a34a;color:#fff;font-weight:800;font-size:15px;cursor:pointer}
.kirim-wa:hover{background:#15803d}
.kirim-wa:disabled{opacity:.5;cursor:not-allowed}
.psn-msg{font-size:13px;color:#86efac;min-height:1em}
.psn-msg.err{color:#fca5a5}
.konf{margin-top:16px;max-width:900px;scroll-margin-top:80px}
.konf-prev img{max-height:220px;max-width:100%;border-radius:8px;display:block}
.konf-prev:empty{display:none}
.kr-float{position:fixed;right:16px;bottom:16px;z-index:6;display:flex;align-items:center;gap:10px;padding:11px 16px;border-radius:999px;background:var(--accent);color:#111;font-weight:800;text-decoration:none;box-shadow:0 10px 30px rgba(0,0,0,.5);font-size:14px}
.kr-float:hover{background:var(--accent-strong);color:#fff}
.kr-float[hidden]{display:none}
#btnPesan .jml{display:inline-grid;place-items:center;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:var(--accent);color:#111;font-size:11px;margin-left:5px}
@media (max-width:860px){.psn{grid-template-columns:1fr}.psn-kanan{position:static}}
@media (max-width:600px){.psn-f{grid-template-columns:1fr}.kr-float{left:12px;right:12px;bottom:12px;justify-content:center}}
@media print{.kr-add,.kr-step,.kr-float,#pesan,.psn-selesai{display:none!important}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
})();

// ===== Data keranjang =====
const KR_KEY = 'gatar-gear-keranjang-v1', PB_KEY = 'gatar-gear-pembeli-v1';
const kunciBarang = r => (r.id || '') + '|' + r.nama;
let keranjang = (() => { try { return JSON.parse(localStorage.getItem(KR_KEY)) || {}; } catch { return {}; } })();
const pesan = {kirim: 'ambil', km: '', zona: '', bayar: '', lat: null, lng: null, voucher: ''};
// status mode server (lihat bagian "Mode server" di bawah)
const srv = {opsi: null, hasil: null, err: '', memuat: false, kunci: '', urut: 0, tunda: 0, pesanan: null, timer: 0};
const stPesan = {no: '', wa: '', wadah: '', html: '', timer: 0, sampai: 0, jalan: false};
const STATUS_AKHIR = ['Lunas', 'Kedaluwarsa', 'Ditolak', 'Batal'];
const modeServer = () => !!(SERVER && srv.opsi);
const simpanKr = () => { try { localStorage.setItem(KR_KEY, JSON.stringify(keranjang)); } catch {} };
const cariBarang = k => items.find(r => kunciBarang(r) === k);
const hargaOk = r => !(r.jual === '' || r.jual == null || isNaN(Number(r.jual)));
// Stok belum dicatat (kolom Stok kosong): maksimal 3 per pesanan sampai stok diisi toko.
const MAKS_TANPA_STOK = 3;
const stokTakTercatat = r => r.stok === '' || r.stok == null || isNaN(Number(r.stok));
const stokMaks = r => stokTakTercatat(r) ? MAKS_TANPA_STOK : Math.max(0, Number(r.stok));
// Harga lusin / grosir: % per barang dari server (r.grosir = {l, g}, sudah lolos pengaman margin toko).
// Angka di keranjang hanya perkiraan; harga pasti dihitung ulang server saat checkout.
const opsiGrosir = () => srv.opsi && srv.opsi.grosir;
function hargaBaris(r, q) {
  const asli = Number(r.jual) * q, G = opsiGrosir(), d = r.grosir;
  const t = G && d ? (q >= G.grosirMin && d.g ? ['Grosir', d.g] : q >= G.lusinMin && d.l ? ['Lusin', d.l] : null) : null;
  if (!t) return {asli, jumlah: asli, potong: 0};
  const potong = Math.floor(asli * t[1] / 100 / 100) * 100;
  return {asli, jumlah: asli - potong, potong, tingkat: t[0], persen: t[1]};
}
// Label di kartu barang: "Lusin 12+ −5% · Grosir 36+ −10%" (hanya tingkat yang bisa dibeli dengan stok sekarang)
function labelGrosir(r) {
  const G = opsiGrosir(), d = r.grosir;
  if (!G || !d || !hargaOk(r)) return '';
  const maks = stokMaks(r), b = [];
  if (d.l && maks >= G.lusinMin) b.push('Lusin ' + G.lusinMin + '+ −' + String(d.l).replace('.', ',') + '%');
  if (d.g && d.g !== d.l && maks >= G.grosirMin) b.push('Grosir ' + G.grosirMin + '+ −' + String(d.g).replace('.', ',') + '%');
  return b.length ? '<div class="grosir-lbl"><i data-ik="tag"></i> ' + b.join(' · ') + '</div>' : '';
}
const persenTeks = p => String(p).replace('.', ',') + '%';
// Promo hari tertentu (mis. Jumat Berkah) dari server: {nama, namaHari, persen, minBelanja, maks, hariIni}
const opsiPromoHari = () => srv.opsi && srv.opsi.hariPromo;
function teksPromoHari(P) {
  return 'potongan hingga ' + persenTeks(P.persen) + (P.minBelanja ? ' untuk belanja ≥ ' + rp(P.minBelanja) : '') + (P.maks > 0 ? ' (maks. ' + rp(P.maks) + ')' : '');
}
// Pengumuman promo & harga grosir di running text katalog (paling depan)
function runteksPromo() {
  const P = opsiPromoHari(), G = opsiGrosir(), isi = [];
  if (P) isi.push(P.hariIni ? '<i data-ik="tag"></i> <b>Hari ini ' + esc(P.nama) + '!</b> ' + esc(teksPromoHari(P)) + ' untuk pesanan online.'
    : '<i data-ik="tag"></i> <b>' + esc(P.nama) + '</b> setiap ' + esc(P.namaHari.join(', ')) + ': ' + esc(teksPromoHari(P)) + '.');
  if (G) isi.push('<i data-ik="paket"></i> <b>Beli banyak lebih hemat</b> — harga lusin (' + G.lusinMin + '+ pcs) hingga −' + persenTeks(G.lusinPersen) + ', grosir (' + G.grosirMin + '+ pcs) hingga −' + persenTeks(G.grosirPersen) + '.');
  document.querySelectorAll('.runteks .isi').forEach(el => {
    el.querySelectorAll('[data-promo]').forEach(x => x.remove());
    el.insertAdjacentHTML('afterbegin', isi.map(t => '<span data-promo>' + t + '</span>').join(''));
  });
  // kecepatan running text tetap (±40 px/detik) walau teksnya bertambah
  const jalan = document.querySelector('.runteks .jalan'), satu = jalan && jalan.querySelector('.isi');
  if (satu) jalan.style.animationDuration = Math.max(20, Math.round(satu.offsetWidth / 40)) + 's';
}
// Saran di keranjang: "Tambah 4 lagi → harga lusin −5%"
function saranGrosir(r, q) {
  const G = opsiGrosir(), d = r.grosir;
  if (!G || !d) return '';
  const maks = stokMaks(r), cur = hargaBaris(r, q).persen || 0;
  const t = q < G.lusinMin && d.l ? [G.lusinMin, 'lusin', d.l] : q < G.grosirMin && d.g > cur ? [G.grosirMin, 'grosir', d.g] : null;
  if (!t || t[0] > maks || t[0] - q > Math.max(6, t[0] / 2)) return '';
  return '<div class="kr-grosir saran">+' + (t[0] - q) + ' lagi → harga ' + t[1] + ' −' + String(t[2]).replace('.', ',') + '%</div>';
}
function isiKeranjang() {
  return Object.entries(keranjang).map(([k, q]) => ({k, q, r: cariBarang(k)})).filter(x => x.r || !items.length);
}
function aturJumlah(k, q) {
  const r = cariBarang(k);
  q = Math.floor(Number(q) || 0);
  if (r) q = Math.min(q, stokMaks(r));
  if (q > 0) keranjang[k] = q; else delete keranjang[k];
  simpanKr(); render(); renderPesan();
}

// Tombol di kartu barang (dipanggil render() katalog)
function tombolKeranjang(r, ok) {
  if (!ok || !hargaOk(r)) return '';
  const k = kunciBarang(r), q = keranjang[k] || 0;
  if (!q) return `<button type="button" class="kr-add" data-kr-add="${esc(k)}">+ Keranjang</button>`;
  return `<div class="kr-step"><button type="button" data-kr-q="${esc(k)}" data-d="-1" aria-label="Kurangi">−</button><span>${q} di keranjang</span><button type="button" data-kr-q="${esc(k)}" data-d="1" aria-label="Tambah"${q >= stokMaks(r) ? ' disabled' : ''}>+</button></div>`;
}

// ===== Ongkir =====
const bulat = (n, ke) => Math.round(n / ke) * ke;
function hitungOngkir(daftar) {
  const berat = daftar.reduce((s, x) => s + beratBarang(x.r) * x.q, 0);
  const terbatas = [...new Set(daftar.map(x => batasEkspedisi(x.r)).filter(Boolean))];
  if (pesan.kirim === 'ambil') return {min: 0, max: 0, ket: 'Ambil di toko', berat, terbatas};
  if (pesan.kirim === 'lokal') {
    const km = parseFloat(String(pesan.km).replace(',', '.'));
    if (!(km > 0)) return {kosong: 'Isi jarak atau ketuk "Pakai lokasi saya" untuk menghitung ongkir.', berat, terbatas};
    const L = ONGKIR.lokal;
    if (km > L.maksKm) return {kosong: 'Jarak ±' + Math.round(km) + ' km terlalu jauh untuk kurir lokal (maks. ' + L.maksKm + ' km). Pilih Ekspedisi.', berat, terbatas};
    const dasar = L.minimal + Math.max(0, Math.ceil(km) - L.kmMinimal) * L.perKm;
    return {min: bulat(dasar * 0.9, 1000), max: bulat(dasar * 1.15, 1000), ket: 'Kurir lokal ±' + (Math.round(km * 10) / 10).toLocaleString('id-ID') + ' km', berat, terbatas};
  }
  const z = ONGKIR.zona[pesan.zona];
  if (!z) return {kosong: 'Pilih provinsi/daerah tujuan untuk menghitung ongkir.', berat, terbatas};
  const kg = Math.max(1, Math.ceil(berat * 1.1 - 0.3));
  return {min: bulat(kg * z[1], 500), max: bulat(kg * z[2], 500), ket: 'Ekspedisi reguler ke ' + z[0] + ' (±' + kg + ' kg, ' + z[3] + ' hari)', kg, berat, terbatas};
}
const rentang = o => o.min === o.max ? rp(o.min) : rp(o.min) + ' – ' + rp(o.max);
// Link Google Maps titik lokasi pembeli (hanya kurir lokal + tombol "Pakai lokasi saya")
const lokasiPembeli = () => pesan.kirim === 'lokal' && pesan.lat != null && pesan.lng != null ? pesan.lat.toFixed(6) + ',' + pesan.lng.toFixed(6) : '';
const linkMaps = q => q ? 'https://maps.google.com/?q=' + q : '';
function jarakKm(lat, lng) {
  const R = 6371, d = x => x * Math.PI / 180;
  const a = Math.sin(d(lat - LOKASI.lat) / 2) ** 2 + Math.cos(d(LOKASI.lat)) * Math.cos(d(lat)) * Math.sin(d(lng - LOKASI.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a)) * ONGKIR.lokal.faktorJalan;
}

// ===== Render bagian pesan =====
function renderPesan() {
  const daftar = isiKeranjang(), jml = daftar.reduce((s, x) => s + x.q, 0);
  const subtotal = daftar.reduce((s, x) => s + (x.r ? hargaBaris(x.r, x.q).jumlah : 0), 0);
  $('krList').innerHTML = daftar.length ? daftar.map(({k, q, r}) => {
    if (!r) return '';
    const img = gambarBarang(r), hb = hargaBaris(r, q);
    return `<div class="kr-it">
      ${img ? `<img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="ik">${ikonJenis(r.jenis)}</span>`}
      <div><div class="nm">${esc(r.nama)}</div><div class="sub">${r.id ? esc(r.id) + ' · ' : ''}${rp(r.jual)}</div>
        <button type="button" class="kr-hapus" data-kr-del="${esc(k)}">Hapus</button></div>
      <div class="kn">${hb.potong ? '<s>' + rp(hb.asli) + '</s>' : ''}<b>${rp(hb.jumlah)}</b>
        <div class="kr-q"><button type="button" data-kr-q="${esc(k)}" data-d="-1" aria-label="Kurangi">−</button><input type="number" min="0" max="${stokMaks(r)}" value="${q}" data-kr-in="${esc(k)}" aria-label="Jumlah ${esc(r.nama)}"><button type="button" data-kr-q="${esc(k)}" data-d="1" aria-label="Tambah"${q >= stokMaks(r) ? ' disabled' : ''}>+</button></div>${stokTakTercatat(r) && q >= MAKS_TANPA_STOK ? `<div class="kr-maks">Maks. ${MAKS_TANPA_STOK} per pesanan</div>` : ''}${hb.potong ? `<div class="kr-grosir">Harga ${hb.tingkat.toLowerCase()} −${String(hb.persen).replace('.', ',')}% · hemat ${rp(hb.potong)}</div>` : saranGrosir(r, q)}</div>
    </div>`;
  }).join('') : '<div class="kr-kosong">Keranjang masih kosong. Tekan <b>+ Keranjang</b> pada barang di katalog.</div>';

  // detail pengiriman
  $('ongLokal').hidden = pesan.kirim !== 'lokal';
  $('ongEksp').hidden = pesan.kirim !== 'ekspedisi';
  const o = hitungOngkir(daftar.filter(x => x.r));
  let ket = '';
  if (pesan.kirim === 'ambil') ket = '<div class="estimasi">Gratis</div><div class="catatan">Ambil langsung di toko (lihat <a href="#lokasi">Lokasi toko</a>).</div>';
  else if (o.kosong) ket = '<div class="catatan">' + esc(o.kosong) + '</div>';
  else ket = '<div class="estimasi">Estimasi ongkir: ' + rentang(o) + '</div><div class="catatan">' + esc(o.ket) + (daftar.length ? ' · perkiraan berat ±' + (Math.round(o.berat * 10) / 10).toLocaleString('id-ID') + ' kg' : '') + '.</div>';
  if (pesan.kirim === 'ekspedisi' && o.terbatas.length) ket += '<div class="peringatan"><i data-ik="awas"></i> Keranjang berisi ' + esc(o.terbatas.join(' dan ')) + ', yang biasanya tidak diterima ekspedisi reguler. Penjual akan mengonfirmasi, atau pilih Kurir lokal / Ambil di toko.</div>';
  ket += '<div class="catatan">Ongkir di atas hanya <b>perkiraan</b>. <b>Ongkir resmi akan diberitahukan oleh penjual saat konfirmasi pesanan.</b></div>';
  $('ongHasil').innerHTML = ket;

  // pembayaran
  const tunai = document.querySelector('#bayarOpsi [value=tunai]');
  tunai.disabled = pesan.kirim !== 'ambil'; tunai.closest('label').classList.toggle('mati', tunai.disabled);
  if (tunai.disabled && pesan.bayar === 'tunai') { pesan.bayar = ''; tunai.checked = false; }
  $('bayarQris').hidden = pesan.bayar !== 'qris';
  if (pesan.bayar === 'qris') perbaruiQris();
  $('bayarTf').hidden = !/^(bri|mandiri)$/.test(pesan.bayar);
  document.querySelectorAll('#bayarTf .rek').forEach(el => { el.style.outline = el.dataset.rek === pesan.bayar ? '2px solid var(--accent)' : ''; });

  // ringkasan
  const adaOngkir = !o.kosong;
  $('ringkas').innerHTML = `<div><span>Subtotal (${jml} barang)</span><span>${rp(subtotal)}</span></div>
    <div><span>Ongkir (estimasi)</span><span>${adaOngkir ? rentang(o) : '–'}</span></div>
    <div class="total"><span>Estimasi total</span><span>${adaOngkir ? rentang({min: subtotal + o.min, max: subtotal + o.max}) : rp(subtotal) + ' + ongkir'}</span></div>`;
  $('psnKirim').disabled = !daftar.length;
  const g = modeServer() && srv.opsi.gratis;
  const ph = modeServer() && opsiPromoHari();
  $('krRingkas').innerHTML = `<div><span>Jumlah barang</span><span>${jml}</span></div><div class="total"><span>Subtotal</span><span>${rp(subtotal)}</span></div><div class="catatan" style="display:block">Ongkir${ph && ph.hariIni ? ' &amp; potongan ' + esc(ph.nama) : ''} dihitung saat checkout.</div>` +
    (ph && ph.hariIni && jml ? `<div class="catatan" style="display:block;color:${subtotal >= ph.minBelanja ? '#86efac' : '#fdba74'}"><i data-ik="tag"></i> ${subtotal >= ph.minBelanja ? 'Hari ini ' + esc(ph.nama) + ': ' + esc(teksPromoHari(ph)) + '.' : 'Belanja ' + rp(ph.minBelanja - subtotal) + ' lagi untuk ' + esc(ph.nama) + ' (' + esc(teksPromoHari(ph)) + ').'}</div>` : '') +
    (g && jml ? `<div class="catatan" style="display:block;color:${subtotal >= g.minBelanja ? '#86efac' : '#fdba74'}">${subtotal >= g.minBelanja ? '<i data-ik="tag"></i> Belanja ≥ ' + rp(g.minBelanja) + ': dapat potongan ongkir hingga ' + rp(g.maksPotongan) + ' saat dikirim.' : '<i data-ik="lampu"></i> ' + esc(teksGratis(g, g.minBelanja - subtotal))}</div>` : '');
  $('btnCheckout').disabled = !daftar.some(x => x.r);
  $('coBarang').innerHTML = daftar.filter(x => x.r).map(x => { const hb = hargaBaris(x.r, x.q); return `<div><span>${esc(x.r.nama)} × ${x.q}${hb.potong ? ' <span class="pb-tingkat">(' + hb.tingkat.toLowerCase() + ' −' + String(hb.persen).replace('.', ',') + '%)</span>' : ''}</span><span>${rp(hb.jumlah)}</span></div>`; }).join('') + '<a href="#pesan" data-ke-keranjang>Ubah keranjang</a>';
  if (tahapPesan === 'checkout' && !daftar.some(x => x.r)) aturTahap('keranjang');
  if (modeServer()) renderServer(daftar, jml);
  // tombol header & mengambang
  $('btnPesan').innerHTML = '<i data-ik="cart"></i> Pesan' + (jml ? '<span class="jml">' + jml + '</span>' : '');
  $('krFloat').innerHTML = '<i data-ik="cart"></i> ' + jml + ' barang · ' + rp(subtotal) + ' <span style="font-weight:600">— ' + (tahapPesan === 'checkout' ? 'Lanjut checkout' : 'Checkout') + '</span>';
  $('krFloat').hidden = !jml || pesanTerlihat;
}

// ===== Pesan WhatsApp =====
const METODE_SERVER = {qris: 'QRIS', bri: 'BRI', mandiri: 'Mandiri', tunai: 'Tunai'};
const LAST_KEY = 'gatar-gear-pesanan-terakhir-v1';
function nomorPesanan() {
  const d = new Date(), p2 = n => String(n).padStart(2, '0');
  const acak = Math.random().toString(36).slice(2, 5).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
  return 'GG-' + p2(d.getDate()) + p2(d.getMonth() + 1) + '-' + p2(d.getHours()) + p2(d.getMinutes()) + '-' + acak;
}
const linkKonfirmasi = () => location.href.split('#')[0] + '#konfirmasi';
function teksPesanan(no) {
  const f = $('psnForm'), daftar = isiKeranjang().filter(x => x.r);
  const subtotal = daftar.reduce((s, x) => s + Number(x.r.jual) * x.q, 0);
  const o = hitungOngkir(daftar);
  const bayar = {qris: 'QRIS' + (qrisInfo ? ' (nominal di QR ' + rp(nominalQris().nominal) + ')' : ''), tunai: 'Tunai saat ambil di toko'};
  PEMBAYARAN.rekening.forEach(r => { bayar[r.kode] = 'Transfer ' + r.bank + ' ' + r.no + ' a.n. ' + r.an; });
  const baris = [
    '*PESANAN BARU - Gatar Gear (Fadhil Motor)*',
    'No. pesanan: ' + no,
    '',
    '*Pemesan*',
    'Nama: ' + f.nama.value.trim(),
    'No. WA: ' + f.wa.value.trim(),
    '',
    '*Barang*',
    ...daftar.map((x, i) => (i + 1) + '. ' + x.r.nama + (x.r.id ? ' (' + x.r.id + ')' : '') + ' x ' + x.q + ' = ' + rp(Number(x.r.jual) * x.q)),
    'Subtotal: ' + rp(subtotal),
    '',
    '*Pengiriman*',
    pesan.kirim === 'ambil' ? 'Ambil di toko' : (o.kosong ? (pesan.kirim === 'lokal' ? 'Kurir lokal' : 'Ekspedisi reguler') + ' (ongkir belum dihitung)' : o.ket + ' - estimasi ongkir ' + rentang(o)),
    ...(pesan.kirim !== 'ambil' ? ['Alamat: ' + f.alamat.value.trim()] : []),
    ...(lokasiPembeli() ? ['Lokasi (Maps): ' + linkMaps(lokasiPembeli())] : []),
    '',
    '*Pembayaran*: ' + (bayar[pesan.bayar] || '-'),
    ...(f.catatan.value.trim() ? ['Catatan: ' + f.catatan.value.trim()] : []),
    '',
    '*Estimasi total*: ' + (o.kosong ? rp(subtotal) + ' + ongkir' : rentang({min: subtotal + o.min, max: subtotal + o.max})),
    'Mohon konfirmasi ketersediaan barang, ongkir resmi, dan total pembayarannya. Terima kasih.',
    ...(SERVER && pesan.bayar !== 'tunai' ? ['', 'Setelah bayar, bukti pembayaran saya kirim lewat: ' + linkKonfirmasi()] : []),
  ];
  return baris.join('\n');
}
function cekForm() {
  const f = $('psnForm');
  if (!isiKeranjang().some(x => x.r)) return 'Keranjang masih kosong.';
  if (f.nama.value.trim().length < 2) return 'Isi nama pemesan.';
  if (f.wa.value.replace(/\D/g, '').length < 9) return 'Isi nomor WhatsApp yang benar.';
  if (pesan.kirim !== 'ambil' && f.alamat.value.trim().length < 8) return 'Isi alamat pengiriman lengkap.';
  if (!pesan.bayar) return 'Pilih metode pembayaran.';
  return '';
}

// ===== QRIS (gambar diupload menyusul) =====
function muatQris() {
  const box = $('qrisBox');
  let i = 0, daftar = [], sudahCari = false;
  const img = new Image();
  img.alt = 'QRIS Gatar Gear'; img.referrerPolicy = 'no-referrer';
  const kosong = () => {
    if (qrisInfo) return tampilQris();
    box.innerHTML = '<div class="qris-kosong"><b>QRIS segera tersedia</b>Sementara gunakan transfer bank, atau minta QRIS ke penjual lewat WhatsApp.</div>';
    const opsi = document.querySelector('#bayarOpsi [value=qris]');
    opsi.closest('label').querySelector('small').textContent = 'Segera tersedia. Sementara QRIS bisa diminta ke penjual lewat WhatsApp.';
  };
  const coba = async () => {
    if (i >= daftar.length) {
      if (sudahCari) return kosong();
      sudahCari = true;
      try {
        const r = await fetch('https://api.github.com/repos/fang-joker-sys/Gatar-Gear/contents/' + PEMBAYARAN.qrisFolder);
        const isi = r.ok ? await r.json() : [];
        daftar = isi.filter(f => f.type === 'file' && /\.(jpe?g|png|webp|gif)$/i.test(f.name)).map(f => PEMBAYARAN.qrisFolder + '/' + f.name).sort();
        i = 0;
      } catch { daftar = []; }
      if (!daftar.length) return kosong();
    }
    const src = daftar[i++]; img.src = /^https?:/.test(src) ? src : src + '?v=' + Math.floor(Date.now() / 600000);
  };
  img.onerror = coba;
  img.onload = () => {
    qrisStatisUrl = img.src;
    if (srv.pesanan) renderBayar();
    if (qrisInfo) return tampilQris();
    box.innerHTML = '<div class="qris"></div>'; box.firstChild.appendChild(img);
    box.firstChild.insertAdjacentHTML('beforeend', '<div class="catatan" style="color:#52525b;margin-top:6px">Scan dengan aplikasi bank / e-wallet, lalu ketik nominal <b id="qrisNomStatis"></b>.</div><button type="button" class="qd-unduh" data-unduh-qris-statis><i data-ik="unduh"></i> Unduh QRIS</button>');
    perbaruiQris();
  };
  // Urutan: QRIS dari menu "QRIS & foto toko" (Drive), lalu file di folder pembayaran/ GitHub
  muatAset().then(a => {
    daftar = (a.qris ? [asetUrl(a.qris, 1000)] : []).concat(PEMBAYARAN.qris); coba();
    ambilInfoQris(a).then(info => { if (info) { qrisInfo = info; tampilQris(); renderPesan(); renderBayar(); } }).catch(() => {});
  });
}

// ===== QRIS dinamis: nominal otomatis sesuai checkout =====
let qrisInfo = null, qrisStatisUrl = '', qrisNominalTampil = -1, noCheckout = '', qrisTerakhir = null;
const QRIS_KEY = 'gatar-gear-qris-v1';
function muatSkrip(src) {
  return new Promise((ok, gagal) => { const el = document.createElement('script'); el.src = src; el.onload = ok; el.onerror = () => gagal(new Error('gagal memuat ' + src)); document.head.appendChild(el); });
}
function muatGambarQ(src, cors) {
  return new Promise((ok, gagal) => {
    const im = new Image(); if (cors) im.crossOrigin = 'anonymous';
    const t = setTimeout(() => gagal(new Error('timeout')), 15000);
    im.onload = () => { clearTimeout(t); ok(im); }; im.onerror = () => { clearTimeout(t); gagal(new Error('gagal')); };
    im.referrerPolicy = 'no-referrer'; im.src = src;
  });
}
// Baca isi QRIS statis toko (sekali, lalu disimpan di perangkat)
async function ambilInfoQris(a) {
  if (typeof QRIS === 'undefined') return null;
  const kunci = a.qris || 'github';
  try { const c = JSON.parse(localStorage.getItem(QRIS_KEY)); if (c && c.kunci === kunci) { const i = QRIS.cek(c.payload); if (i) { await muatSkrip('vendor/qrcode.min.js?v=1'); return i; } } } catch {}
  await Promise.all([muatSkrip('vendor/jsQR.min.js?v=1'), muatSkrip('vendor/qrcode.min.js?v=1')]);
  const kandidat = [], id = a.qris && (String(a.qris).match(/(?:\/d\/|[?&]id=)([\w-]{20,})/) || [])[1];
  if (SERVER && id) kandidat.push(async () => {
    const j = await (await fetch(SERVER, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify({action: 'foto', id})})).json();
    if (!j.ok) throw new Error(j.error);
    return muatGambarQ('data:' + j.data.mime + ';base64,' + j.data.data, false);
  });
  if (a.qris) kandidat.push(() => muatGambarQ(asetUrl(a.qris, 1200), true));
  if (!a.qris) PEMBAYARAN.qris.forEach(src => kandidat.push(() => muatGambarQ(src, false)));
  for (const k of kandidat) {
    try {
      const info = QRIS.bacaGambar(await k());
      if (info) { try { localStorage.setItem(QRIS_KEY, JSON.stringify({kunci, payload: info.payload})); } catch {} return info; }
    } catch {}
  }
  return null;
}
function nominalQris() {
  const daftar = isiKeranjang().filter(x => x.r), o = hitungOngkir(daftar);
  const subtotal = daftar.reduce((s, x) => s + Number(x.r.jual) * x.q, 0);
  if (pesan.kirim === 'ambil') return {nominal: subtotal, ket: 'Sesuai total belanja (ambil di toko).'};
  if (o.kosong) return {nominal: subtotal, ket: 'Belum termasuk ongkir. Isi jarak / daerah tujuan dulu supaya ongkir ikut masuk ke nominal QRIS.'};
  return {nominal: subtotal + o.min, ket: 'Barang ' + rp(subtotal) + ' + ongkir ' + rp(o.min) + ' (perkiraan). Kalau ongkir resmi berbeda, penjual akan mengabari selisihnya.'};
}
function tampilQris() {
  const box = $('qrisBox'); if (!qrisInfo || !box) return;
  document.querySelector('#bayarOpsi [value=qris]').closest('label').querySelector('small').textContent = 'Scan dengan aplikasi bank / e-wallet apa saja. Nominal terisi otomatis.';
  box.innerHTML = `<div class="qris qd"><div class="qd-nama">${esc(qrisInfo.nama || 'Gatar Gear')}</div><img id="qrisImg" alt="QRIS dengan nominal"><div class="qd-lbl">Total bayar (terisi otomatis saat di-scan)</div><div class="qd-nom" id="qrisNom"></div><div class="catatan qd-ket" id="qrisKet"></div><button type="button" class="qd-unduh" data-unduh-qris><i data-ik="unduh"></i> Unduh QRIS</button></div>`;
  qrisNominalTampil = -1; perbaruiQris();
}
function perbaruiQris() {
  const n = nominalQris();
  if (!qrisInfo) { const el = $('qrisNomStatis'); if (el) el.textContent = rp(n.nominal); return; }
  if (!$('qrisImg')) return;
  $('qrisKet').textContent = n.ket;
  if (n.nominal === qrisNominalTampil) return;
  qrisNominalTampil = n.nominal;
  $('qrisNom').textContent = rp(n.nominal);
  try { $('qrisImg').src = QRIS.gambarQr(QRIS.denganNominal(qrisInfo, n.nominal), 520).toDataURL('image/png'); } catch {}
}
function unduhQris(info, nominal, no) {
  const cv = QRIS.kartu(info, nominal, {no});
  cv.toBlob(b => {
    const a = document.createElement('a'), u = URL.createObjectURL(b);
    a.href = u; a.download = 'QRIS-Gatar-Gear-' + (no || 'pesanan') + '-Rp' + Math.round(nominal) + '.png';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000);
  }, 'image/png');
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-unduh-qris]') && qrisInfo) unduhQris(qrisInfo, nominalQris().nominal, noCheckout);
  if (e.target.closest('[data-unduh-qris-terakhir]') && qrisTerakhir) unduhQris(qrisTerakhir.info, qrisTerakhir.nominal, qrisTerakhir.no);
  if (e.target.closest('[data-unduh-qris-statis]') && qrisStatisUrl) {
    const a = document.createElement('a'); a.href = qrisStatisUrl; a.download = 'QRIS-Gatar-Gear.png'; a.target = '_blank'; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
  }
});

// ===== Tahap: keranjang → checkout → selesai =====
let tahapPesan = 'keranjang';
function aturTahap(t, gulir) {
  tahapPesan = t; $('pesan').dataset.tahap = t;
  if (t !== 'bayar') { clearInterval(srv.timer); srv.timer = 0; }
  if (t === 'checkout' && !noCheckout) noCheckout = nomorPesanan();
  $('psnMsg').textContent = ''; $('psnMsg').className = 'psn-msg';
  if (gulir) $('pesan').scrollIntoView({behavior: 'smooth', block: 'start'});
  aturKonf();
}
function selesaiPesan(info) {
  if (srv.pesanan && !srv.pesanan.tagihan) hapusAktif(srv.pesanan.no);
  // kosongkan keranjang & pilihan pembayaran, kembali ke katalog (link tagihan: keranjang dibiarkan)
  if (!(srv.pesanan && srv.pesanan.tagihan)) { keranjang = {}; simpanKr(); }
  srv.pesanan = null; srv.kunci = '';
  pesan.bayar = ''; pesan.voucher = ''; if ($('vcKode')) $('vcKode').value = ''; document.querySelectorAll('#bayarOpsi input').forEach(i => { i.checked = false; });
  const f = $('psnForm'); if (f) f.catatan.value = '';
  aturTahap('keranjang');
  render(); renderPesan();
  const box = $('psnSelesai');
  box.innerHTML = `<div class="ps-in"><div class="ps-ikon"><i data-ik="ok"></i></div><div style="flex:1">${info}<div class="ps-aksi" id="psAksi"></div></div></div>`;
  box.hidden = false;
  return box;
}
// Pesanan yang sedang menunggu pembayaran disimpan di perangkat, supaya halaman bayar (QRIS / rekening / waktu)
// muncul lagi kalau browser memuat ulang halaman saat pembeli pindah ke aplikasi bank / e-wallet.
const AKTIF_KEY = 'gatar-gear-pesanan-aktif-v1';
function simpanAktif() { try { const p = srv.pesanan; if (p && !p.tagihan) localStorage.setItem(AKTIF_KEY, JSON.stringify({waktu: Date.now(), p: Object.assign({}, p, {dipulihkan: false})})); } catch {} }
function hapusAktif(no) { try { const a = JSON.parse(localStorage.getItem(AKTIF_KEY)); if (a && (!no || (a.p && a.p.no === no))) localStorage.removeItem(AKTIF_KEY); } catch {} }
function pulihkanPesanan() {
  if (srv.pesanan || /^#tagihan=/.test(location.hash)) return;
  let a = null; try { a = JSON.parse(localStorage.getItem(AKTIF_KEY)); } catch {}
  if (!a || !a.p || !a.p.no || !a.p.rincian) return;
  const p = a.p;
  // terlalu lama: tidak dipulihkan (batas bayar lewat > 1 jam, atau pesanan > 24 jam)
  if (Date.now() - a.waktu > 24 * 3600000 || (p.batas && Date.now() > p.batas + 3600000)) { hapusAktif(); return; }
  srv.pesanan = Object.assign(p, {dipulihkan: true});
  aturTahap('bayar');
  renderBayar();
  clearInterval(srv.timer); if (p.batas && sisaWaktu() > 0) srv.timer = setInterval(detakWaktu, 1000);
  setTimeout(() => $('pesan').scrollIntoView({block: 'start'}), 80);
  if (!p.rincian.perluCek && p.metodeKode !== 'tunai') periksaStatus(false); // sudah lunas? langsung tampil
}
function tutupSelesai() { $('psnSelesai').hidden = true; $('psnSelesai').innerHTML = ''; }
function keKatalog() {
  const box = $('psnSelesai');
  (box.hidden ? document.querySelector('.tools') || document.body : box).scrollIntoView({behavior: 'smooth', block: 'start'});
}

// ===== Pasang =====
let pesanTerlihat = false;
(function pasangPesan() {
  $('rekList').innerHTML = PEMBAYARAN.rekening.map(r => `<div class="rek" data-rek="${r.kode}"><div><small>${esc(r.bank)}</small><b>${esc(r.no)}</b><small>a.n. ${esc(r.an)}</small></div><button type="button" data-salin="${esc(r.no)}">Salin</button></div>`).join('');
  $('bayarOpsi').insertAdjacentHTML('beforeend', PEMBAYARAN.rekening.map(r => `<label><input type="radio" name="bayar" value="${r.kode}"><span>Transfer ${esc(r.bank)}<small>${esc(r.no)} · a.n. ${esc(r.an)}</small></span></label>`).join('') +
    '<label><input type="radio" name="bayar" value="tunai"><span>Tunai di toko<small>Hanya untuk pesanan yang diambil di toko.</small></span></label>');
  $('ongZona').innerHTML = '<option value="">Pilih provinsi/daerah tujuan…</option>' + ONGKIR.zona.map((z, i) => `<option value="${i}">${esc(z[0])}</option>`).join('');
  $('psnKontak').innerHTML = KONTAK.map((k, i) => `<option value="${i}">${esc(k.nama)} (${esc(k.no)})</option>`).join('');
  // data pemesan tersimpan
  try { const pb = JSON.parse(localStorage.getItem(PB_KEY)) || {}; ['nama', 'wa', 'alamat'].forEach(n => { if (pb[n]) $('psnForm')[n].value = pb[n]; }); } catch {}
  muatQris();

  document.addEventListener('click', e => {
    const add = e.target.closest('[data-kr-add]');
    if (add) { aturJumlah(add.dataset.krAdd, 1); return; }
    const q = e.target.closest('[data-kr-q]');
    if (q) { aturJumlah(q.dataset.krQ, (keranjang[q.dataset.krQ] || 0) + Number(q.dataset.d)); return; }
    const del = e.target.closest('[data-kr-del]');
    if (del) { aturJumlah(del.dataset.krDel, 0); return; }
    const s = e.target.closest('[data-salin]');
    if (s) {
      const ok = () => { const t = s.textContent; s.textContent = 'Tersalin ✓'; setTimeout(() => { s.textContent = t; }, 1500); };
      Promise.race([navigator.clipboard ? navigator.clipboard.writeText(s.dataset.salin) : Promise.reject(), new Promise((_, rj) => setTimeout(rj, 1500))])
        .then(ok, () => { const t = document.createElement('textarea'); t.value = s.dataset.salin; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); ok(); });
    }
  });
  document.addEventListener('change', e => {
    const inp = e.target.closest('[data-kr-in]');
    if (inp) aturJumlah(inp.dataset.krIn, inp.value);
  });
  $('kirimOpsi').addEventListener('change', e => { pesan.kirim = e.target.value; $('alamatWrap').hidden = pesan.kirim === 'ambil'; renderPesan(); });
  $('bayarOpsi').addEventListener('change', e => { pesan.bayar = e.target.value; renderPesan(); });
  $('ongKm').addEventListener('input', e => { pesan.km = e.target.value; pesan.lat = pesan.lng = null; renderPesan(); });
  $('ongZona').addEventListener('change', e => { pesan.zona = e.target.value; renderPesan(); });
  $('ongGps').addEventListener('click', () => {
    const b = $('ongGps'), m = $('ongGpsMsg');
    if (!navigator.geolocation) { m.textContent = 'Perangkat tidak mendukung lokasi. Isi jarak manual.'; return; }
    b.disabled = true; m.textContent = 'Mencari lokasi…';
    navigator.geolocation.getCurrentPosition(p => {
      const km = jarakKm(p.coords.latitude, p.coords.longitude);
      pesan.lat = p.coords.latitude; pesan.lng = p.coords.longitude;
      pesan.km = (Math.round(km * 10) / 10).toString(); $('ongKm').value = pesan.km;
      m.textContent = 'Perkiraan jarak jalan dari toko ±' + pesan.km.replace('.', ',') + ' km. Titik lokasi ini ikut dikirim ke penjual supaya kurir mudah menemukan alamatmu.';
      b.disabled = false; renderPesan();
    }, () => { b.disabled = false; m.textContent = 'Lokasi tidak bisa dibaca (izin ditolak?). Isi jarak manual, mis. lihat di Google Maps.'; }, {enableHighAccuracy: true, timeout: 15000});
  });
  $('psnForm').addEventListener('input', () => {
    const f = $('psnForm');
    try { localStorage.setItem(PB_KEY, JSON.stringify({nama: f.nama.value, wa: f.wa.value, alamat: f.alamat.value})); } catch {}
    if ($('psnMsg').classList.contains('err')) { $('psnMsg').textContent = ''; $('psnMsg').className = 'psn-msg'; }
  });
  $('btnCheckout').addEventListener('click', () => { if (isiKeranjang().some(x => x.r)) { tutupSelesai(); aturTahap('checkout', true); } });
  $('btnKembali').addEventListener('click', () => aturTahap('keranjang', true));
  const pakaiVoucher = () => {
    if (pesan.voucher) { pesan.voucher = ''; $('vcKode').value = ''; }
    else { const k = $('vcKode').value.toUpperCase().replace(/[^A-Z0-9-]/g, ''); if (!k) { $('vcKode').focus(); return; } pesan.voucher = k; $('vcKode').value = k; }
    renderPesan();
  };
  $('vcPakai').addEventListener('click', pakaiVoucher);
  $('vcKode').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (!pesan.voucher) pakaiVoucher(); } });
  $('psnForm').wa.addEventListener('input', () => { if (pesan.voucher) renderPesan(); });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-ke-keranjang]')) { e.preventDefault(); aturTahap('keranjang', true); }
    if (e.target.closest('[data-tutup-selesai]')) tutupSelesai();
  });
  $('psnForm').addEventListener('submit', e => {
    e.preventDefault();
    const m = $('psnMsg'), salah = cekForm();
    if (salah) { m.className = 'psn-msg err'; m.textContent = salah; return; }
    if (modeServer()) { buatPesananServer(); return; }
    const k = KONTAK[$('psnKontak').value] || KONTAK[0], no = noCheckout || nomorPesanan();
    qrisTerakhir = pesan.bayar === 'qris' && qrisInfo ? {info: qrisInfo, nominal: nominalQris().nominal, no} : null;
    const waUrl = 'https://wa.me/' + noWa(k.no) + '?text=' + encodeURIComponent(teksPesanan(no));
    window.open(waUrl, '_blank', 'noopener');
    catatPesananServer(no);
    const metode = pesan.bayar, nama = $('psnForm').nama.value.trim();
    const namaMetode = {qris: 'QRIS'}; PEMBAYARAN.rekening.forEach(r => { namaMetode[r.kode] = 'transfer ' + r.bank; });
    const bayarTeks = metode === 'tunai' ? '<p>Pembayaran <b>tunai</b> saat mengambil barang di toko.</p>'
      : '<p>Bayar lewat <b>' + esc(namaMetode[metode] || metode) + '</b> setelah penjual mengonfirmasi total.' + (SERVER ? ' Sesudah bayar, kirim buktinya di <a href="#konfirmasi">Konfirmasi pembayaran</a> (opsional).' : ' Sesudah bayar, kirim buktinya lewat WhatsApp.') + '</p>';
    selesaiPesan(`<b>Pesanan ${esc(no)} terkirim — pembelian selesai!</b>
      <p>Terima kasih${nama ? ', ' + esc(nama) : ''}. Pesananmu dikirim ke WhatsApp <b>${esc(k.nama)}</b>. Penjual akan membalas untuk konfirmasi stok, ongkir resmi, dan total pembayaran.</p>${bayarTeks}
      <p style="font-size:12px">WhatsApp tidak terbuka atau pesan belum terkirim? Tekan tombol di bawah.</p>`);
    $('psAksi').innerHTML = `<a class="utama" href="${esc(waUrl)}" target="_blank" rel="noopener"><i data-ik="chat"></i> Buka WhatsApp lagi</a>${qrisTerakhir ? `<button type="button" data-unduh-qris-terakhir><i data-ik="unduh"></i> Unduh QRIS ${rp(qrisTerakhir.nominal)}</button>` : ''}<button type="button" data-tutup-selesai>Lanjut belanja</button>`;
    noCheckout = '';
    keKatalog();
  });
  pasangKonfirmasi();
  muatOpsiServer();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(en => { pesanTerlihat = en[0].isIntersecting; renderPesan(); }).observe($('pesan'));
  }
  renderPesan();
})();

// ===== Catat pesanan ke server toko (menu "Pemasukan online") =====
function catatPesananServer(no) {
  const f = $('psnForm'), daftar = isiKeranjang().filter(x => x.r), o = hitungOngkir(daftar);
  const subtotal = daftar.reduce((s, x) => s + Number(x.r.jual) * x.q, 0);
  const metode = METODE_SERVER[pesan.bayar] || 'Lainnya';
  const data = {
    action: 'pesanan', no, nama: f.nama.value.trim(), wa: f.wa.value.trim(), metode,
    jumlah: subtotal + (o.kosong ? 0 : o.min),
    rincian: daftar.map(x => x.r.nama + ' x' + x.q + ' = ' + rp(Number(x.r.jual) * x.q)).join('\n') +
      '\nSubtotal ' + rp(subtotal) + '\n' + (pesan.kirim === 'ambil' ? 'Ambil di toko' : (o.kosong ? 'Ongkir belum dihitung' : o.ket + ', ongkir ±' + rentang(o)) + '\nAlamat: ' + f.alamat.value.trim()),
    catatan: f.catatan.value.trim(),
  };
  try { localStorage.setItem(LAST_KEY, JSON.stringify({waktu: Date.now(), no, wa: data.wa, nama: data.nama, metode, jumlah: data.jumlah})); } catch {} aturKonf();
  isiKonfirmasi();
  if (!SERVER) return;
  fetch(SERVER, {method: 'POST', keepalive: true, headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify(data)}).catch(() => {});
}

// ===== Konfirmasi pembayaran (kirim bukti QRIS / transfer) =====
// Hanya muncul setelah checkout: di tahap bayar, lewat link #konfirmasi, atau bila perangkat ini
// punya pesanan QRIS/transfer (24 jam terakhir) yang belum selesai. Katalog utama tetap bersih.
function konfPerlu() {
  // halaman bayar pesanan sendiri sudah punya kotak unggah bukti; link tagihan memakai form konfirmasi
  if (location.hash === '#konfirmasi') return true; // dibuka lewat tautan "Konfirmasi pembayaran"
  if (tahapPesan === 'bayar') return !!(srv.pesanan && srv.pesanan.tagihan);
  let l = null; try { l = JSON.parse(localStorage.getItem(LAST_KEY)); } catch {}
  return !!(l && l.no && !l.selesai && l.metode !== 'Tunai' && l.waktu && Date.now() - l.waktu < 24 * 3600000);
}
function aturKonf() {
  const sec = $('konfirmasi'); if (!sec) return;
  const lama = sec.hidden;
  sec.hidden = !SERVER || !konfPerlu();
  if (lama && !sec.hidden) isiKonfirmasi();
}
function tandaiSelesai(no) {
  hapusAktif(no);
  try { const l = JSON.parse(localStorage.getItem(LAST_KEY)); if (l && l.no === no && !l.selesai) { l.selesai = true; localStorage.setItem(LAST_KEY, JSON.stringify(l)); } } catch {}
}
window.addEventListener('hashchange', () => {
  if (location.hash !== '#konfirmasi') return;
  aturKonf();
  const sec = $('konfirmasi'); if (sec && !sec.hidden) sec.scrollIntoView({behavior: 'smooth', block: 'start'});
});
function isiKonfirmasi() {
  const f = $('bayarForm'); if (!f) return;
  let l = null; try { l = JSON.parse(localStorage.getItem(LAST_KEY)); } catch {}
  if (!l) return;
  f.no.value = l.no;
  if (!f.wa.value) f.wa.value = l.wa;
  if (!f.nama.value) f.nama.value = l.nama || '';
  if (l.metode && l.metode !== 'Tunai' && l.metode !== 'Lainnya') f.metode.value = l.metode;
  if ((l.metode === 'QRIS' || l.pasti) && l.metode !== 'Tunai' && l.jumlah) f.jumlah.value = l.jumlah;
  // data pesanan sudah lengkap: cukup pilih foto bukti (isian lain disembunyikan, bisa dibuka "Ubah data")
  const lengkap = l.pasti && f.no.value && f.wa.value.replace(/\D/g, '').length >= 9 && f.jumlah.value;
  f.classList.toggle('ringkas', !!lengkap && !f.dataset.lengkap);
  if (lengkap) $('konfRingkas').innerHTML = 'Pesanan <b>' + esc(f.no.value) + '</b> · <b>' + rp(Number(String(f.jumlah.value).replace(/\D/g, ''))) + '</b> · ' + esc(f.metode.options[f.metode.selectedIndex].text) + '<button type="button" data-konf-ubah>Ubah data</button>';
  $('konfLast').textContent = lengkap ? '' : l.pasti ? 'Pesanan terakhir kamu: ' + l.no + ' · total bayar ' + rp(l.jumlah) + '.'
    : 'Pesanan terakhir kamu: ' + l.no + ' (estimasi ' + rp(l.jumlah) + '). Bayar sesuai total yang dikonfirmasi penjual.';
}
function kecilkanBukti(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      URL.revokeObjectURL(url);
      const sk = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight));
      const cv = document.createElement('canvas'); cv.width = Math.round(im.naturalWidth * sk); cv.height = Math.round(im.naturalHeight * sk);
      const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(im, 0, 0, cv.width, cv.height);
      resolve(cv.toDataURL('image/jpeg', 0.85));
    };
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Foto bukti tidak bisa dibuka. Coba screenshot JPG/PNG.')); };
    im.src = url;
  });
}
async function kirimBukti(data, file) {
  const url = await kecilkanBukti(file);
  const r = await fetch(SERVER, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'},
    body: JSON.stringify(Object.assign({action: 'bayar'}, data, {data: url.split(',')[1], mime: 'image/jpeg'}))});
  const j = await r.json();
  if (!j.ok) throw new Error(/Aksi tidak dikenal/.test(j.error || '') ? 'Fitur ini belum aktif di server toko. Kirim bukti lewat WhatsApp dulu ya.' : j.error);
  return j;
}
function selesaiBukti(data, j) {
  const nomor = data.no ? ' untuk pesanan <b>' + esc(data.no) + '</b>' : '';
  tutupSelesai();
  selesaiPesan(j.sudahLunas ? `<b>Pesanan ${esc(data.no)} sudah tercatat lunas — pembelian selesai!</b><p>Terima kasih sudah berbelanja di Gatar Gear.</p>`
    : `<b>Bukti pembayaran terkirim — pembelian selesai!</b><p>Bukti ${esc(data.metode)} ${rp(data.jumlah)}${nomor} sudah kami terima dan akan dicek penjual. Kamu akan dikabari lewat WhatsApp. Terima kasih!</p>`);
  $('psAksi').innerHTML = (data.no && !j.sudahLunas ? tombolWaBukti({no: data.no.toUpperCase(), total: data.jumlah, metode: data.metode, nama: data.nama}, '<i data-ik="chat"></i> Kabari penjual di WhatsApp', true) : '') + (data.no ? `<button type="button" data-cek-status="${esc(data.no)}" data-cek-wa="${esc(data.wa)}"><i data-ik="cari"></i> Cek status pembayaran</button>` : '') + '<button type="button" data-tutup-selesai>Lanjut belanja</button>';
  $('psAksi').insertAdjacentHTML('afterend', '<div id="psStatus"></div>');
  if (data.no && !j.sudahLunas) pantauStatus(data.no.toUpperCase(), data.wa, 'psStatus', true);
  keKatalog();
}
function pasangKonfirmasi() {
  const sec = $('konfirmasi');
  if (!sec) return;
  aturKonf();
  if (!SERVER) return;
  const f = $('bayarForm'), m = $('konfMsg');
  try { const pb = JSON.parse(localStorage.getItem(PB_KEY)) || {}; if (pb.wa) f.wa.value = pb.wa; if (pb.nama) f.nama.value = pb.nama; } catch {}
  isiKonfirmasi();
  f.bukti.addEventListener('change', () => {
    const file = f.bukti.files[0], pv = $('konfPrev');
    pv.innerHTML = ''; if (!file) return;
    const im = new Image(); im.src = URL.createObjectURL(file); im.alt = 'Pratinjau bukti'; pv.appendChild(im);
  });
  f.addEventListener('click', e => { if (e.target.closest('[data-konf-ubah]')) { f.dataset.lengkap = '1'; f.classList.remove('ringkas'); f.no.focus(); } });
  $('konfCek').addEventListener('click', () => {
    const no = f.no.value.trim().toUpperCase(), wa = f.wa.value.trim();
    if (!no || wa.replace(/\D/g, '').length < 9) { m.className = 'psn-msg err'; m.textContent = 'Isi no. pesanan / kode pembayaran dan nomor WhatsApp saat memesan.'; return; }
    m.textContent = ''; pantauStatus(no, wa, 'konfStatus', true);
  });
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = $('konfKirim');
    const data = {action: 'bayar', no: f.no.value.trim(), wa: f.wa.value.trim(), nama: f.nama.value.trim(), metode: f.metode.value,
      jumlah: Number(String(f.jumlah.value).replace(/\D/g, '')), catatan: f.catatan.value.trim(), hp: f.hp.value};
    if (data.wa.replace(/\D/g, '').length < 9) { m.className = 'psn-msg err'; m.textContent = 'Isi nomor WhatsApp yang dipakai saat memesan.'; return; }
    if (!data.jumlah) { m.className = 'psn-msg err'; m.textContent = 'Isi jumlah yang sudah dibayar.'; return; }
    if (!f.bukti.files[0]) { m.className = 'psn-msg err'; m.textContent = 'Lampirkan foto/screenshot bukti pembayaran.'; return; }
    btn.disabled = true; m.className = 'psn-msg'; m.textContent = 'Mengirim bukti pembayaran…';
    try {
      const j = await kirimBukti(data, f.bukti.files[0]);
      f.bukti.value = ''; $('konfPrev').innerHTML = ''; f.jumlah.value = ''; f.catatan.value = ''; m.textContent = '';
      selesaiBukti(data, j);
    } catch (err) {
      m.className = 'psn-msg err'; m.textContent = 'Gagal mengirim: ' + (err.message || err);
    } finally { btn.disabled = false; }
  });
}

// ===== Kirim bukti pembayaran lewat WhatsApp =====
// Selain unggah bukti & cek status, pembeli selalu bisa mengirim bukti langsung ke WhatsApp penjual
// (foto bukti dilampirkan sendiri di chat). Kontak = kontak yang dipilih saat checkout.
function kontakPesanan(no) {
  let l = null; try { l = JSON.parse(localStorage.getItem(LAST_KEY)); } catch {}
  const k = l && l.no === no && l.kontak ? KONTAK.find(x => noWa(x.no) === noWa(l.kontak)) : null;
  return (srv.pesanan && srv.pesanan.no === no && srv.pesanan.kontak) || k || KONTAK[0];
}
function waBukti(o, sudahUnggah) {
  const k = o.kontak || kontakPesanan(o.no);
  const teks = ['Halo Gatar Gear, saya ' + (o.nama ? o.nama + ' ' : '') + 'sudah membayar pesanan *' + o.no + '*.',
    ...(o.total ? ['Total: ' + rp(o.total)] : []), ...(o.metode ? ['Metode: ' + o.metode] : []), '',
    sudahUnggah ? 'Bukti pembayaran sudah saya unggah di katalog. Mohon dicek ya, terima kasih.' : 'Berikut saya lampirkan foto/screenshot bukti pembayarannya. Mohon dicek ya, terima kasih.'].join('\n');
  return 'https://wa.me/' + noWa(k.no) + '?text=' + encodeURIComponent(teks);
}
function tombolWaBukti(o, label, sudahUnggah) {
  return `<a class="wa-bukti" href="${esc(waBukti(o, sudahUnggah))}" target="_blank" rel="noopener">${label || '<i data-ik="unggah"></i> Kirim bukti ke WhatsApp'}</a>`;
}

// ===== Cek status pembayaran (pembeli) =====
// Memakai aksi publik "status-pesanan" (no. pesanan + nomor WA harus cocok). Halaman memeriksa
// otomatis tiap 20 detik selama 30 menit; begitu penjual menandai Lunas, pembeli bisa kembali ke menu utama.
function jamTeks(iso) { return iso ? new Date(iso).toLocaleString('id-ID', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}) : ''; }
// Tombol WhatsApp di kotak status hanya bila di sekitarnya belum ada tombol WhatsApp (cukup satu)
const waDiSini = () => stPesan.wadah === 'konfStatus';
function htmlStatus(d) {
  const no = '<b>' + esc(d.no) + '</b>', kecil = '<div class="st-kecil">Diperiksa ' + new Date().toLocaleTimeString('id-ID', {hour: '2-digit', minute: '2-digit'}) + (STATUS_AKHIR.indexOf(d.status) < 0 ? ' · diperbarui otomatis' : '') + '</div>';
  const ulang = `<button type="button" data-cek-status="${esc(d.no)}" data-cek-wa="${esc(stPesan.wa)}">↻ Cek lagi</button>`;
  const info = '<div class="st-info">Status pembayaran akan otomatis menjadi terbayar setelah dilakukan pengecekan dan konfirmasi ke penjual. Anda bisa melanjutkan atau kembali ke menu utama.</div>';
  const keMenu = '<button type="button" data-menu-utama><i data-ik="rumah"></i> Kembali ke menu utama</button>';
  if (d.status === 'Lunas' && d.refund > 0) return `<div class="st-box tunggu"><b><i data-ik="info"></i> Pesanan ${no}: ${d.refund >= d.total ? 'pembayaran dikembalikan' : 'sebagian pembayaran dikembalikan'}.</b><br>Penjual mencatat <b>refund ${rp(d.refund)}</b> dari pembayaran ${rp(d.total)}${d.refund >= d.total ? '' : '; sisa pesananmu tetap diproses'}. Penjual akan menghubungimu lewat WhatsApp untuk pengembalian dana. Mohon maaf atas ketidaknyamanannya.<div class="st-aksi"><button type="button" data-menu-utama><i data-ik="rumah"></i> Kembali ke menu utama</button></div></div>`;
  if (d.status === 'Lunas') return `<div class="st-box ok"><b><i data-ik="ok"></i> Pembayaran berhasil!</b><br>Pesanan ${no} sebesar ${rp(d.total)} sudah <b>LUNAS</b>. Terima kasih sudah berbelanja di Gatar Gear — pesananmu segera disiapkan.<div class="st-aksi"><button type="button" class="utama" data-menu-utama><i data-ik="rumah"></i> Lanjut ke menu utama</button></div></div>`;
  if (d.status === 'Menunggu verifikasi') return `<div class="st-box tunggu"><i data-ik="jam"></i> Bukti pembayaran pesanan ${no} sudah diterima dan <b>sedang dicek penjual</b>. ${info}${kecil}<div class="st-aksi">${ulang}${waDiSini() ? tombolWaBukti(d, '<i data-ik="chat"></i> Tanya penjual di WhatsApp', true) : ''}${keMenu}</div></div>`;
  if (d.status === 'Belum bayar') return `<div class="st-box tunggu"><i data-ik="jam"></i> Pembayaran pesanan ${no} (${rp(d.total)}) <b>belum diterima</b>.${d.kadaluarsa ? ' Batas bayar ' + esc(jamTeks(d.kadaluarsa)) + '.' : ''} Sudah bayar? Unggah buktinya di <a href="#konfirmasi">Konfirmasi pembayaran</a> atau kirim ke WhatsApp penjual supaya lebih cepat dicek (tidak wajib — penjual juga mengecek mutasi).${info}${kecil}<div class="st-aksi">${d.metode !== 'Tunai' && waDiSini() ? tombolWaBukti(d) : ''}${ulang}${keMenu}</div></div>`;
  if (d.status === 'Perlu dicek penjual') return `<div class="st-box tunggu"><i data-ik="paket"></i> Ongkir pesanan ${no} sedang dicek penjual. Tunggu kabar total lewat WhatsApp sebelum membayar.${kecil}<div class="st-aksi">${ulang}</div></div>`;
  const alasan = {Kedaluwarsa: 'melewati batas waktu bayar dan dibatalkan otomatis', Ditolak: 'ditolak penjual (pembayaran tidak sesuai)', Batal: 'dibatalkan'}[d.status] || ('berstatus ' + esc(d.status));
  return `<div class="st-box gagal"><b><i data-ik="gagal"></i> Pesanan ${esc(d.no)} ${alasan}.</b><br>Kalau kamu sudah terlanjur membayar, hubungi penjual lewat WhatsApp dengan menyebut kode pesanan ini.<div class="st-aksi"><button type="button" data-menu-utama><i data-ik="rumah"></i> Kembali ke menu utama</button></div></div>`;
}
function tulisStatus(html) {
  stPesan.html = html;
  const el = $(stPesan.wadah); if (el) el.innerHTML = html;
}
async function periksaStatus(tampilkanMuat) {
  if (!SERVER || !stPesan.no) return;
  const el = $(stPesan.wadah);
  if (!el) { berhentiPantau(); return; }
  if (tampilkanMuat) tulisStatus('<div class="st-box">Memeriksa status pembayaran ' + esc(stPesan.no) + '…</div>');
  try {
    const d = await panggilServer({action: 'status-pesanan', no: stPesan.no, wa: stPesan.wa});
    if (d.status === 'Belum bayar' && !tampilkanMuat && !stPesan.html) return; // pantauan diam: belum ada perubahan
    tulisStatus(htmlStatus(d));
    if (STATUS_AKHIR.indexOf(d.status) >= 0) { berhentiPantau(); tandaiSelesai(d.no); }
    if (d.status === 'Lunas' && el.closest('#psnBayar')) el.scrollIntoView({behavior: 'smooth', block: 'center'});
  } catch (e) {
    if (tampilkanMuat) tulisStatus('<div class="st-box gagal">Status belum bisa dicek: ' + esc(/Aksi tidak dikenal/.test(e.message) ? 'fitur ini belum aktif di server toko.' : e.message) + '</div>');
  }
}
function berhentiPantau() { clearInterval(stPesan.timer); stPesan.timer = 0; }
function pantauStatus(no, wa, wadah, segera) {
  if (!SERVER || !no || !wa) return;
  const sama = stPesan.no === no;
  if (!sama) stPesan.html = '';
  Object.assign(stPesan, {no, wa, wadah});
  if (sama && stPesan.timer && !segera) { const el = $(wadah); if (el && stPesan.html) el.innerHTML = stPesan.html; return; }
  berhentiPantau();
  stPesan.sampai = Date.now() + 30 * 60000;
  stPesan.timer = setInterval(() => { if (Date.now() > stPesan.sampai) return berhentiPantau(); if (!document.hidden) periksaStatus(false); }, 20000);
  if (segera) periksaStatus(true);
}
function kembaliMenuUtama() {
  berhentiPantau(); stPesan.no = ''; stPesan.html = '';
  if (srv.pesanan) selesaiPesan('');
  tutupSelesai();
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  aturKonf();
  window.scrollTo({top: 0, behavior: 'smooth'});
  if (window.ggBannerMain) ggBannerMain();
}
function kotakKode(p) {
  const tf = p.metodeKode === 'bri' || p.metodeKode === 'mandiri';
  const ket = tf ? 'Tulis kode ini di <b>berita / keterangan transfer</b>.' : p.metodeKode === 'tunai' ? 'Sebutkan kode ini saat mengambil &amp; membayar di toko.' : 'Simpan kode ini dan sebutkan saat mengirim bukti pembayaran.';
  return `<div class="pb-kode" style="margin-top:10px"><small>Kode pembayaran</small><div class="bar"><b>${esc(p.no)}</b><button type="button" data-salin="${esc(p.no)}">Salin</button></div><small>${ket}</small></div>`;
}
document.addEventListener('click', e => {
  const c = e.target.closest('[data-cek-status]');
  if (c) {
    let wadah = c.closest('#psnBayar') ? 'pbStatus' : c.closest('#konfirmasi') ? 'konfStatus' : 'psStatus';
    if (!$(wadah)) { (c.closest('.ps-aksi') || c.parentNode).insertAdjacentHTML('afterend', '<div id="' + wadah + '"></div>'); }
    pantauStatus(c.dataset.cekStatus.toUpperCase(), c.dataset.cekWa, wadah, true);
  }
  if (e.target.closest('[data-menu-utama]')) kembaliMenuUtama();
});

// ===== Mode server: ongkir & total dihitung server toko, pesanan punya batas waktu bayar =====
// Aktif kalau katalog dibuka dengan server toko yang sudah mendukung aksi "hitung" / "buat-pesanan".
// Tanpa server (atau server versi lama), alur lama (estimasi + konfirmasi penjual) tetap dipakai.
async function panggilServer(data, opsi) {
  const r = await fetch(SERVER, Object.assign({method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify(data)}, opsi || {}));
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || 'Server toko menolak permintaan.');
  return j.data;
}
async function muatOpsiServer() {
  if (!SERVER) return;
  try {
    const o = await panggilServer({action: 'ongkir-opsi'});
    if (!o || !o.ekspedisi) return;
    srv.opsi = o;
  } catch { return; } // server versi lama: tetap pakai alur lama
  // daftar daerah dari server (id zona), label kurir sesuai aturan toko
  $('ongZona').innerHTML = '<option value="">Pilih provinsi/daerah tujuan…</option>' + srv.opsi.ekspedisi.zona.map(z => `<option value="${esc(z.id)}">${esc(z.nama)}${z.hari ? ' (' + esc(z.hari) + ' hari)' : ''}</option>`).join('');
  pesan.zona = '';
  const lbl = v => document.querySelector('#kirimOpsi [value=' + v + ']');
  lbl('lokal').closest('label').querySelector('small').textContent = srv.opsi.lokal.aktif ? 'Untuk alamat di sekitar toko (maks. ' + srv.opsi.lokal.maksKm + ' km). Dihitung dari jarak.' : 'Sedang tidak tersedia.';
  lbl('ekspedisi').closest('label').querySelector('small').textContent = srv.opsi.ekspedisi.aktif ? 'Untuk luar kota. Dihitung dari daerah tujuan & perkiraan berat.' : 'Sedang tidak tersedia.';
  const menit = srv.opsi.menitBayar;
  $('psnIntro').innerHTML = 'Lengkapi data dan pilih pengiriman. <b>Ongkir dan total dihitung otomatis</b>. Setelah kamu menekan <b>Setuju &amp; buat pesanan</b>, QRIS / nomor rekening dengan nominal pasti muncul dan berlaku ' + menit + ' menit.';
  $('psnCatatan').textContent = 'Harga & ongkir dihitung ulang oleh server toko saat pesanan dibuat. Kalau ongkir tidak bisa dihitung otomatis, pesanan ditandai "perlu dicek penjual" dan kamu belum perlu membayar.';
  $('tfCatatan').textContent = 'Nominal transfer yang pasti (termasuk kode unik) muncul setelah pesanan dibuat.';
  $('qrisNanti').innerHTML = 'QRIS dengan <b>nominal pasti</b> (barang + ongkir) muncul setelah kamu menekan <b>Setuju &amp; buat pesanan</b>. Berlaku ' + menit + ' menit.';
  $('alurBayar').hidden = false;
  $('vcBox').hidden = !srv.opsi.voucher;
  const h3 = $('kirimOpsi').closest('.psn-box').querySelector('h3'); if (h3 && h3.lastChild) h3.lastChild.textContent = 'Pengiriman & ongkir';
  runteksPromo();
  setTimeout(pulihkanPesanan, 0);
  if (srv.opsi.grosir && typeof render === 'function' && typeof items !== 'undefined' && items.length) render(); else renderPesan();
}
function dataHitung() {
  const daftar = isiKeranjang().filter(x => x.r);
  const d = {items: daftar.map(x => ({id: x.r.id || '', nama: x.r.nama, q: x.q})), kirim: pesan.kirim};
  if (pesan.kirim === 'lokal') { if (pesan.lat != null) { d.lat = pesan.lat; d.lng = pesan.lng; } else d.km = pesan.km; }
  if (pesan.kirim === 'ekspedisi') d.zona = pesan.zona;
  if (pesan.voucher) { d.voucher = pesan.voucher; d.wa = $('psnForm').wa.value.replace(/\D/g, ''); }
  return d;
}
function mintaHitung() {
  if (!modeServer() || tahapPesan !== 'checkout') return;
  const d = dataHitung();
  if (!d.items.length) return;
  const kunci = JSON.stringify(d);
  if (kunci === srv.kunci) return;
  srv.kunci = kunci; srv.memuat = true;
  // belum lengkap: tidak perlu tanya server
  if ((d.kirim === 'lokal' && d.lat == null && !(parseFloat(String(d.km).replace(',', '.')) > 0)) || (d.kirim === 'ekspedisi' && !d.zona)) {
    srv.memuat = false; srv.hasil = null;
    srv.err = d.kirim === 'lokal' ? 'Isi jarak atau ketuk "Pakai lokasi saya" untuk menghitung ongkir.' : 'Pilih provinsi/daerah tujuan untuk menghitung ongkir.';
    return;
  }
  clearTimeout(srv.tunda);
  const no = ++srv.urut;
  srv.tunda = setTimeout(async () => {
    try { const h = await panggilServer(Object.assign({action: 'hitung'}, d)); if (no !== srv.urut) return; srv.hasil = h; srv.err = ''; }
    catch (e) { if (no !== srv.urut) return; srv.hasil = null; srv.err = e.message || String(e); srv.kunci = ''; }
    srv.memuat = false; renderPesan();
  }, 450);
}
function renderServer(daftar, jml) {
  mintaHitung();
  const h = srv.hasil, siap = h && !srv.memuat;
  let ket = '';
  if (srv.memuat) ket = '<div class="catatan">Menghitung ongkir…</div>';
  else if (srv.err) ket = '<div class="catatan">' + esc(srv.err) + '</div>';
  else if (h && h.perluCek) ket = '<div class="peringatan"><i data-ik="awas"></i> <b>Ongkir perlu dicek penjual.</b> ' + esc(h.alasan) + ' Kamu tetap bisa membuat pesanan; penjual akan mengabari ongkir &amp; total lewat WhatsApp. <b>Jangan bayar dulu</b> sebelum ada konfirmasi.</div>';
  else if (h && h.kirim === 'ambil') ket = '<div class="estimasi">Gratis</div><div class="catatan">Ambil langsung di toko (lihat <a href="#lokasi">Lokasi toko</a>).</div>';
  else if (h) ket = '<div class="estimasi">Ongkir: ' + (h.ongkir < h.ongkirAsli ? '<s style="color:var(--muted);font-weight:600">' + rp(h.ongkirAsli) + '</s> ' : '') + rp(h.ongkir) + '</div><div class="catatan">' + esc(h.ongkirKet) + ' · perkiraan berat ±' + String(h.berat).replace('.', ',') + ' kg.</div>' +
    (h.ongkir < h.ongkirAsli ? '<div class="catatan" style="color:#86efac"><i data-ik="tag"></i> Hemat ongkir ' + rp(h.ongkirAsli - h.ongkir) + ' — ' + esc((h.promo || []).filter(x => !x.voucher || h.voucher.jenis === 'ongkir').map(x => x.nama).join(' + ')) + '.</div>' : '') +
    (h.gratisKurang && srv.opsi.gratis ? '<div class="catatan" style="color:#fdba74"><i data-ik="lampu"></i> ' + esc(teksGratis(srv.opsi.gratis, h.gratisKurang)) + '</div>' : '');
  $('ongHasil').innerHTML = ket;
  const sub = siap ? h.subtotal : daftar.reduce((s, x) => s + (x.r ? hargaBaris(x.r, x.q).jumlah : 0), 0);
  $('ringkas').innerHTML = `<div><span>Subtotal (${jml} barang)</span><span>${rp(sub)}</span></div>
    ${siap ? teksHemat(h) : ''}
    ${siap ? barisOngkir(h) : '<div><span>Ongkir</span><span>–</span></div>'}
    <div class="total"><span>Total</span><span>${siap ? totalTeks(h) : rp(sub) + ' + ongkir'}</span></div>
    ${siap && !h.perluCek && srv.opsi.kodeUnik && pesan.bayar && pesan.bayar !== 'tunai' ? '<div class="catatan" style="display:block">+ kode unik Rp1–99 ditambahkan saat pesanan dibuat, supaya pembayaranmu mudah dicocokkan.</div>' : ''}`;
  $('qrisBox').hidden = true; $('qrisNanti').hidden = false;
  $('psnKirim').innerHTML = siap && h.perluCek ? '<i data-ik="catat"></i> Buat pesanan (ongkir dicek penjual)' : '<i data-ik="ok"></i> Setuju & buat pesanan';
  $('psnKirim').disabled = !siap || !daftar.length || !!(h && h.voucherError);
  // voucher
  $('vcPakai').textContent = pesan.voucher ? 'Hapus' : 'Pakai';
  $('vcKode').readOnly = !!pesan.voucher;
  $('vcMsg').innerHTML = !pesan.voucher ? '' : srv.memuat || !h ? 'Mengecek voucher…'
    : h.voucherError ? '<span class="gagal">✕ ' + esc(h.voucherError) + ' Hapus voucher untuk melanjutkan.</span>'
    : h.voucher ? '<span class="ok">✓ ' + esc(h.voucher.nama) + ': −' + rp(h.voucher.nilai) + (h.voucher.dibatasi ? ' (disesuaikan dengan barang di keranjang, maks. ' + rp(h.voucher.penuh) + ')' : '') + '</span>' : '';
}
async function buatPesananServer() {
  const f = $('psnForm'), m = $('psnMsg'), btn = $('psnKirim');
  const d = Object.assign({action: 'buat-pesanan'}, dataHitung(), {
    nama: f.nama.value.trim(), wa: f.wa.value.trim(), alamat: pesan.kirim === 'ambil' ? '' : f.alamat.value.trim(), catatan: f.catatan.value.trim(), metode: pesan.bayar});
  btn.disabled = true; m.className = 'psn-msg'; m.textContent = 'Membuat pesanan…';
  try {
    const p = await panggilServer(d);
    const k = KONTAK[$('psnKontak').value] || KONTAK[0];
    srv.pesanan = Object.assign(p, {metodeKode: pesan.bayar, nama: d.nama, wa: d.wa, alamat: d.alamat, lokasi: lokasiPembeli(), catatan: d.catatan, kontak: k, batas: p.kadaluarsa ? new Date(p.kadaluarsa).getTime() : 0});
    srv.bukti = null; simpanAktif();
    try { localStorage.setItem(LAST_KEY, JSON.stringify({waktu: Date.now(), no: p.no, wa: d.wa, nama: d.nama, metode: METODE_SERVER[pesan.bayar], jumlah: p.total, pasti: !p.rincian.perluCek, kontak: k.no})); } catch {} aturKonf();
    isiKonfirmasi();
    m.textContent = '';
    aturTahap('bayar', true);
    renderBayar();
    clearInterval(srv.timer);
    if (srv.pesanan.batas) srv.timer = setInterval(detakWaktu, 1000);
  } catch (e) {
    m.className = 'psn-msg err'; m.textContent = 'Pesanan belum dibuat: ' + (e.message || e);
    srv.kunci = ''; renderPesan();
  } finally { btn.disabled = false; }
}
// Baris ongkir asli + potongan (subsidi / potongan ongkir) dari hasil server
function barisOngkir(h, ket) {
  const dasar = h.perluCek ? `<div><span>Ongkir</span><span>perlu dicek penjual</span></div>`
    : h.kirim === 'ambil' ? `<div><span>Ongkir</span><span>Gratis (ambil di toko)</span></div>`
    : `<div><span>Ongkir${ket ? ' · ' + esc(h.ongkirKet) : ''}</span><span>${rp(h.ongkirAsli != null ? h.ongkirAsli : h.ongkir)}</span></div>`;
  return dasar + (h.promo || []).map(x => `<div class="potong"><span>${esc(x.nama)}</span><span>−${rp(x.nilai)}</span></div>`).join('');
}
// "Sudah termasuk hemat …" (lusin/grosir + promo hari) atau ajakan menambah belanja untuk promo hari ini
function teksHemat(h) {
  const b = [], ph = h.promoHari;
  if (h.potonganGrosir) b.push('harga lusin/grosir ' + rp(h.potonganGrosir));
  if (ph && ph.nilai) b.push(esc(ph.nama) + ' ' + rp(ph.nilai));
  return (b.length ? '<div class="catatan" style="display:block;color:#86efac"><i data-ik="tag"></i> Subtotal sudah termasuk hemat ' + b.join(' + ') + '.</div>' : '') +
    (ph && ph.kurang ? '<div class="catatan" style="display:block;color:#fdba74"><i data-ik="lampu"></i> Belanja ' + rp(ph.kurang) + ' lagi untuk dapat potongan ' + esc(ph.nama) + '.</div>' : '');
}
const totalTeks = h => h.perluCek ? rp(h.total) + ' + ongkir' : rp(h.total);
const teksGratis = (g, kurang) => 'Belanja ' + rp(kurang) + ' lagi untuk dapat potongan ongkir hingga ' + rp(g.maksPotongan) + (g.lokal && g.ekspedisi ? '' : g.lokal ? ' (kurir lokal)' : ' (ekspedisi)') + '.';
const sisaWaktu = () => srv.pesanan && srv.pesanan.batas ? srv.pesanan.batas - Date.now() : Infinity;
function detakWaktu() {
  const el = $('pbWaktu'); if (!el || !srv.pesanan || el.classList.contains('habis')) return;
  const s = Math.floor(sisaWaktu() / 1000);
  if (s <= 0) { clearInterval(srv.timer); srv.timer = 0; renderBayar(); return; }
  const b = new Date(srv.pesanan.batas), jam = (s >= 43200 ? b.toLocaleDateString('id-ID', {day: 'numeric', month: 'short'}) + ' ' : '') + b.toLocaleTimeString('id-ID', {hour: '2-digit', minute: '2-digit'});
  el.innerHTML = '<i data-ik="jam"></i> Bayar sebelum ' + jam + ' · sisa ' + (s >= 3600 ? Math.floor(s / 3600) + ' jam ' + Math.floor(s % 3600 / 60) + ' mnt' : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'));
}
function teksPesananServer() {
  const p = srv.pesanan, h = p.rincian;
  const bayar = {qris: 'QRIS', tunai: 'Tunai saat ambil di toko'};
  PEMBAYARAN.rekening.forEach(r => { bayar[r.kode] = 'Transfer ' + r.bank + ' ' + r.no + ' a.n. ' + r.an; });
  return [
    '*PESANAN BARU - Gatar Gear (Fadhil Motor)*',
    'Kode pembayaran / no. pesanan: ' + p.no, '',
    '*Pemesan*', 'Nama: ' + p.nama, 'No. WA: ' + p.wa, '',
    '*Barang*',
    ...h.barang.map((b, i) => (i + 1) + '. ' + b.nama + (b.id ? ' (' + b.id + ')' : '') + ' x ' + b.q + ' = ' + rp(b.jumlah) + (b.potong ? ' (harga ' + b.tingkat.toLowerCase() + ' -' + b.persen + '%, hemat ' + rp(b.potong) + ')' : '') + (b.hari && h.promoHari ? ' (' + h.promoHari.nama + ' -' + rp(b.hari) + ')' : '')),
    'Subtotal: ' + rp(h.subtotal), '',
    '*Pengiriman*',
    h.kirim === 'ambil' ? 'Ambil di toko' : (h.perluCek ? 'Ongkir PERLU DICEK PENJUAL (' + h.alasan + ')' : h.ongkirKet + ' - ongkir ' + rp(h.ongkirAsli != null ? h.ongkirAsli : h.ongkir)),
    ...(h.promo || []).map(x => x.nama + ': -' + rp(x.nilai)),
    ...(p.alamat ? ['Alamat: ' + p.alamat] : []),
    ...(p.lokasi ? ['Lokasi (Maps): ' + linkMaps(p.lokasi)] : []), '',
    '*Pembayaran*: ' + (bayar[p.metodeKode] || '-'),
    ...(p.catatan ? ['Catatan: ' + p.catatan] : []), '',
    ...(h.perluCek ? ['*Total*: ' + rp(h.total) + ' + ongkir (menunggu dicek penjual)', 'Mohon kabari ongkir dan total pembayarannya. Terima kasih.']
      : ['*Total bayar*: ' + rp(p.total) + (p.kodeUnik ? ' (termasuk kode unik ' + rp(p.kodeUnik) + ')' : ''),
         ...(p.batas ? ['Batas bayar: ' + new Date(p.batas).toLocaleString('id-ID', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'})] : []),
         ...(p.metodeKode !== 'tunai' ? ['', 'Setelah membayar, foto/screenshot *bukti pembayaran* saya lampirkan di chat ini (pesanan ' + p.no + ').'] : [])]),
  ].join('\n');
}
// Kotak unggah bukti di halaman bayar (file yang dipilih disimpan di srv.bukti, jadi tidak hilang saat halaman digambar ulang)
function kotakBukti() {
  const f = srv.bukti;
  return `<div class="pb-bukti"><div class="jdl"><i data-ik="unggah"></i> <b>Sudah bayar? Unggah bukti pembayaran</b></div>
    <div class="catatan" style="margin:0">Supaya lebih cepat dicek. <b>Tidak wajib</b> — kalau lupa atau screenshot hilang, penjual tetap mengecek pembayaran yang masuk.</div>
    <label class="pb-pilih"><input type="file" accept="image/*" data-pb-file><span><i data-ik="unggah"></i> ${f ? 'Ganti foto' : 'Pilih foto / screenshot bukti'}</span></label>
    <div class="pb-prev" id="pbPrev">${f ? '<img alt="Pratinjau bukti" src="' + esc(srv.buktiUrl) + '"><span>' + esc(f.name || 'bukti') + '</span>' : ''}</div>
    <div class="pb-aksi"><button type="button" class="utama" data-pb-kirim${f ? '' : ' disabled'}><i data-ik="ok"></i> Kirim bukti pembayaran</button></div>
    <div class="psn-msg" id="pbBuktiMsg" role="status"></div></div>`;
}
document.addEventListener('change', e => {
  const i = e.target.closest('[data-pb-file]'); if (!i || !i.files[0]) return;
  if (srv.buktiUrl) URL.revokeObjectURL(srv.buktiUrl);
  srv.bukti = i.files[0]; srv.buktiUrl = URL.createObjectURL(srv.bukti);
  renderBayar();
});
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-pb-kirim]'); if (!b || !srv.pesanan || !srv.bukti) return;
  const p = srv.pesanan, m = $('pbBuktiMsg');
  const data = {no: p.no, wa: p.wa, nama: p.nama, metode: METODE_SERVER[p.metodeKode] || 'QRIS', jumlah: p.total, catatan: ''};
  b.disabled = true; m.className = 'psn-msg'; m.textContent = 'Mengirim bukti pembayaran…';
  try {
    const j = await kirimBukti(data, srv.bukti);
    srv.bukti = null; if (srv.buktiUrl) URL.revokeObjectURL(srv.buktiUrl); srv.buktiUrl = '';
    selesaiBukti(data, j);
  } catch (err) { const mm = $('pbBuktiMsg'); if (mm) { mm.className = 'psn-msg err'; mm.textContent = 'Gagal mengirim: ' + (err.message || err) + ' Coba lagi, atau kirim lewat WhatsApp.'; } const bb = document.querySelector('[data-pb-kirim]'); if (bb) bb.disabled = false; }
});
function renderBayar() {
  const box = $('psnBayar'), p = srv.pesanan;
  if (!box || !p) return;
  if (p.tagihan) return renderTagihan(box, p);
  const h = p.rincian, habis = sisaWaktu() <= 0, waUrl = 'https://wa.me/' + noWa(p.kontak.no) + '?text=' + encodeURIComponent(teksPesananServer());
  const baris = h.barang.map(b => `<div><span>${esc(b.nama)} × ${b.q}${b.potong ? ' <span class="pb-tingkat">(' + esc(b.tingkat.toLowerCase()) + ' −' + String(b.persen).replace('.', ',') + '%)</span>' : ''}${b.hari && h.promoHari ? ' <span class="pb-tingkat">(' + esc(h.promoHari.nama) + ' −' + rp(b.hari) + ')</span>' : ''}</span><span>${rp(b.jumlah)}</span></div>`).join('') +
    `<div><span>Subtotal</span><span>${rp(h.subtotal)}</span></div>` + teksHemat(Object.assign({}, h, {promoHari: h.promoHari && Object.assign({}, h.promoHari, {kurang: 0})})) +
    barisOngkir(h, true) +
    (p.kodeUnik ? `<div><span>Kode unik</span><span>${rp(p.kodeUnik)}</span></div>` : '') +
    `<div class="total"><span>Total bayar</span><span>${h.perluCek ? totalTeks(h) : rp(p.total)}</span></div>`;
  let bayar = '';
  if (h.perluCek) {
    bayar = `<div class="pb-cek"><i data-ik="awas"></i> <b>Ongkir perlu dicek penjual.</b> ${esc(p.alasan || h.alasan)}<br>Pesananmu sudah tercatat. Kirim pesanan ke WhatsApp, penjual akan mengabari ongkir &amp; total. <b>Belum perlu bayar.</b></div>`;
  } else if (habis) {
    bayar = `<div class="pb-cek" style="color:#fca5a5;border-color:#7f1d1d;background:#2a1212">Waktu bayar sudah habis, pesanan ini otomatis dibatalkan. Kalau masih ingin membeli, buat pesanan ulang (ongkir &amp; total dihitung lagi).</div>`;
  } else if (p.metodeKode === 'tunai') {
    bayar = `<div class="pb-nom"><span>Bayar tunai saat ambil di toko</span><b>${rp(p.total)}</b></div>`;
  } else if (p.metodeKode === 'qris') {
    let qr = '';
    if (qrisInfo) { try { qr = `<img alt="QRIS ${rp(p.total)}" src="${QRIS.gambarQr(QRIS.denganNominal(qrisInfo, p.total), 520).toDataURL('image/png')}">`; } catch {} }
    else if (qrisStatisUrl) qr = `<img alt="QRIS Gatar Gear" src="${esc(qrisStatisUrl)}" referrerpolicy="no-referrer"><div class="catatan" style="color:#52525b;text-align:center">Ketik nominal <b>${rp(p.total)}</b> persis saat membayar.</div>`;
    bayar = qr ? `<div class="pb-qr"><div class="qd"><div class="qd-nama">${esc(qrisInfo && qrisInfo.nama || 'Gatar Gear')}</div>${qr}<div class="qd-lbl">Total bayar${qrisInfo ? ' (terisi otomatis saat di-scan)' : ''}</div><div class="qd-nom">${rp(p.total)}</div>${qrisInfo ? '<button type="button" class="qd-unduh" data-unduh-qris-pesanan><i data-ik="unduh"></i> Unduh QRIS</button>' : ''}</div></div>`
      : '<div class="catatan">Memuat QRIS… Kalau tidak muncul, minta QRIS ke penjual lewat WhatsApp.</div>';
  } else {
    const r = PEMBAYARAN.rekening.find(x => x.kode === p.metodeKode);
    bayar = `<div class="pb-tf">${r ? `<div class="rek"><div><small>${esc(r.bank)}</small><b>${esc(r.no)}</b><small>a.n. ${esc(r.an)}</small></div><button type="button" data-salin="${esc(r.no)}">Salin</button></div>` : ''}
      <div class="pb-nom"><span>Transfer tepat</span><b>${rp(p.total)}</b><button type="button" data-salin="${p.total}">Salin</button></div>
      <div class="catatan">${p.kodeUnik ? 'Transfer <b>persis</b> sampai 3 digit terakhir, dan ' : 'Transfer tepat sesuai total, lalu '}boleh juga tulis <b>${esc(p.no)}</b> di berita transfer (tidak wajib).</div></div>`;
  }
  // kode pembayaran cukup ditampilkan untuk tunai (disebutkan di toko); QRIS/transfer terhubung otomatis lewat unggah bukti / WhatsApp
  if (!h.perluCek && !habis && p.metodeKode === 'tunai') bayar += kotakKode(p);
  const unggah = !h.perluCek && !habis && p.metodeKode !== 'tunai';
  const lunasTeks = h.perluCek || habis ? '' : p.metodeKode === 'tunai' ? 'Pesanan disiapkan setelah dikonfirmasi penjual.' : 'Bayar sesuai total di atas, lalu <b>unggah buktinya</b> di bawah supaya lebih cepat dicek. Penjual menandai <b>Lunas</b> setelah dana masuk.';
  box.innerHTML = `${p.dipulihkan ? '<div class="pb-pulih"><i data-ik="info"></i> Pesananmu yang belum selesai dibuka kembali. Kalau sudah membayar, unggah buktinya di bawah.</div>' : ''}<div class="pb-kepala"><div><b>${h.perluCek ? 'Pesanan tercatat' : habis ? 'Waktu bayar habis' : 'Pesanan dibuat — selesaikan pembayaran'}</b><div class="pb-no">No. pesanan ${esc(p.no)}</div></div>
      ${p.batas && !h.perluCek ? `<div class="pb-waktu${habis ? ' habis' : ''}" id="pbWaktu">${habis ? 'Kedaluwarsa' : ''}</div>` : ''}</div>
    <div class="pb-isi"><div class="ringkas">${baris}</div><div>${bayar}</div></div>
    ${lunasTeks ? '<div class="catatan">' + lunasTeks + '</div>' : ''}
    ${unggah ? kotakBukti() : ''}
    <div class="pb-aksi">${habis ? '<button type="button" class="utama" data-pesan-ulang>↻ Buat pesanan ulang</button>' : unggah
      ? `<a class="wa-lain" href="${esc(waUrl)}" target="_blank" rel="noopener" data-wa-pesanan><i data-ik="chat"></i> Atau kirim bukti lewat WhatsApp ${esc(p.kontak.nama)}</a>`
      : `<a class="utama" href="${esc(waUrl)}" target="_blank" rel="noopener" data-wa-pesanan><i data-ik="chat"></i> Kirim pesanan ke WhatsApp ${esc(p.kontak.nama)}</a>`}
      ${!habis && !h.perluCek ? `<button type="button" data-cek-status="${esc(p.no)}" data-cek-wa="${esc(p.wa)}"><i data-ik="cari"></i> Cek status pembayaran</button>` : ''}
      ${!habis && !h.perluCek && p.metodeKode !== 'tunai' ? '<button type="button" data-tutup-pesanan><i data-ik="tas"></i> Lanjut belanja</button>' : ''}
      <button type="button" data-pesan-ulang>← Ubah pesanan</button></div>
    <div class="catatan" id="pbWaNote" hidden>✓ WhatsApp dibuka. Setelah membayar, <b>lampirkan foto/screenshot bukti</b> di chat itu. Halaman ini otomatis berubah menjadi <b>Pembayaran berhasil</b> begitu penjual menandai lunas.<br>Status pembayaran akan otomatis menjadi terbayar setelah dilakukan pengecekan dan konfirmasi ke penjual. Anda bisa melanjutkan atau kembali ke menu utama.<div class="st-aksi"><button type="button" data-menu-utama><i data-ik="rumah"></i> Kembali ke menu utama</button></div></div>
    <div id="pbStatus">${stPesan.no === p.no ? stPesan.html : ''}</div>
    ${p.batas && !habis ? `<div class="catatan">Ubah pesanan = buat pesanan baru; pesanan ${esc(p.no)} yang belum dibayar batal otomatis saat waktunya habis.</div>` : ''}`;
  detakWaktu();
  if (!h.perluCek && !habis && p.metodeKode !== 'tunai' && !p.tagihan) pantauStatus(p.no, p.wa, 'pbStatus', false);
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-unduh-qris-pesanan]') && qrisInfo && srv.pesanan) unduhQris(qrisInfo, srv.pesanan.total, srv.pesanan.no);
  if (e.target.closest('[data-pesan-ulang]')) { if (srv.pesanan && !srv.pesanan.tagihan) hapusAktif(srv.pesanan.no); srv.pesanan = null; srv.kunci = ''; srv.bukti = null; aturTahap('checkout', true); renderPesan(); }
  const tutup = e.target.closest('[data-tutup-pesanan]');
  if ((e.target.closest('[data-wa-pesanan]') || tutup) && srv.pesanan) {
    const p = srv.pesanan, h = p.rincian, adaQr = p.metodeKode === 'qris' && qrisInfo && !h.perluCek && sisaWaktu() > 0;
    const perluBayar = !h.perluCek && p.metodeKode !== 'tunai' && sisaWaktu() > 0;
    // QRIS/transfer: WhatsApp dibuka, halaman bayar tetap terbuka (QR/rekening & status otomatis tetap terlihat)
    if (!tutup && perluBayar) { p.waUrl = e.target.closest('[data-wa-pesanan]').href; const n = $('pbWaNote'); if (n) n.hidden = false; return; }
    qrisTerakhir = adaQr ? {info: qrisInfo, nominal: p.total, no: p.no} : null;
    const waUrl = tutup ? (p.waUrl || ('https://wa.me/' + noWa(p.kontak.no) + '?text=' + encodeURIComponent(teksPesananServer()))) : e.target.closest('[data-wa-pesanan]').href;
    srv.pesanan = null; srv.kunci = '';
    // biarkan tautan membuka WhatsApp, lalu tutup pesanan di halaman
    setTimeout(() => {
      selesaiPesan(h.perluCek ? `<b>Pesanan ${esc(p.no)} terkirim!</b><p>Ongkir pesanan ini perlu dicek penjual. Tunggu balasan <b>${esc(p.kontak.nama)}</b> di WhatsApp untuk ongkir &amp; total sebelum membayar.</p>`
        : `<b>Pesanan ${esc(p.no)} ${tutup ? 'tercatat' : 'terkirim'} — total ${rp(p.total)}</b><p>${p.metodeKode === 'tunai' ? 'Bayar tunai saat mengambil barang di toko.' : 'Selesaikan pembayaran sebelum batas waktu, lalu unggah buktinya di <a href="#konfirmasi">Konfirmasi pembayaran</a> atau kirim lewat WhatsApp. Kalau lupa, tidak apa-apa — penjual tetap mengecek pembayaran yang masuk.'}</p>`);
      $('psAksi').innerHTML = `<a class="utama" href="${esc(waUrl)}" target="_blank" rel="noopener"><i data-ik="chat"></i> ${!h.perluCek && p.metodeKode !== 'tunai' ? 'WhatsApp penjual (kirim bukti bayar)' : 'Buka WhatsApp lagi'}</a>${qrisTerakhir ? `<button type="button" data-unduh-qris-terakhir><i data-ik="unduh"></i> Unduh QRIS ${rp(qrisTerakhir.nominal)}</button>` : ''}${!h.perluCek ? `<button type="button" data-cek-status="${esc(p.no)}" data-cek-wa="${esc(p.wa)}"><i data-ik="cari"></i> Cek status pembayaran</button>` : ''}<button type="button" data-tutup-selesai>Lanjut belanja</button>`;
      $('psAksi').insertAdjacentHTML('afterend', '<div id="psStatus"></div>');
      if (!h.perluCek && p.metodeKode !== 'tunai') pantauStatus(p.no, p.wa, 'psStatus', false);
      keKatalog();
    }, 50);
  }
});

// ===== Link bayar dari penjual (ongkir final / tagihan selisih): /?s=...#tagihan=NO.TOKEN =====
async function bukaTagihan() {
  const m = location.hash.match(/^#tagihan=([^.]+)\.([A-Za-z0-9]+)$/);
  if (!m || !SERVER) return;
  const no = decodeURIComponent(m[1]), t = m[2];
  aturTahap('bayar');
  $('psnBayar').innerHTML = '<div class="catatan">Memuat tagihan ' + esc(no) + '…</div>';
  setTimeout(() => $('pesan').scrollIntoView({block: 'start'}), 50);
  try {
    const d = await panggilServer({action: 'tagihan', no, t});
    const kode = {QRIS: 'qris', BRI: 'bri', Mandiri: 'mandiri'}[d.metode] || 'qris';
    srv.pesanan = {tagihan: true, no: d.no, total: d.total, kodeUnik: d.kodeUnik, status: d.status, induk: d.induk, nama: d.nama, rincianTeks: d.rincian,
      metodeKode: kode, batas: d.kadaluarsa ? new Date(d.kadaluarsa).getTime() : 0, kontak: KONTAK[0]};
    const f = $('bayarForm');
    if (f) { f.no.value = d.no; f.jumlah.value = d.total; if (d.nama && !f.nama.value) f.nama.value = d.nama; f.metode.value = d.metode === 'Tunai' ? 'QRIS' : d.metode; }
    renderBayar();
    clearInterval(srv.timer);
    if (srv.pesanan.batas && d.status === 'Belum bayar') srv.timer = setInterval(detakWaktu, 1000);
  } catch (e) {
    $('psnBayar').innerHTML = '<div class="pb-cek" style="color:#fca5a5;border-color:#7f1d1d;background:#2a1212">' + esc(e.message || e) + '</div><div class="pb-aksi"><button type="button" data-tagihan-tutup>Kembali ke katalog</button></div>';
  }
}
function renderTagihan(box, p) {
  const habis = p.status === 'Kedaluwarsa' || (p.status === 'Belum bayar' && sisaWaktu() <= 0);
  const bisaBayar = p.status === 'Belum bayar' && !habis;
  const judul = p.status === 'Lunas' ? '<i data-ik="ok"></i> Sudah lunas — terima kasih!' : p.status === 'Menunggu verifikasi' ? 'Bukti bayar sudah diterima, sedang dicek penjual'
    : habis ? 'Batas waktu bayar sudah habis' : p.status === 'Belum bayar' ? (p.induk ? 'Tagihan selisih ongkir' : 'Tagihan pesanan') : 'Tagihan ' + p.status.toLowerCase();
  const tab = ['qris'].concat(PEMBAYARAN.rekening.map(x => x.kode)).map(k => `<button type="button" data-tg-metode="${k}"${p.metodeKode === k ? ' class="utama"' : ''}>${k === 'qris' ? 'QRIS' : 'Transfer ' + esc(PEMBAYARAN.rekening.find(x => x.kode === k).bank)}</button>`).join('');
  let bayar = '';
  if (bisaBayar && p.metodeKode === 'qris') {
    let qr = '';
    if (qrisInfo) { try { qr = `<img alt="QRIS ${rp(p.total)}" src="${QRIS.gambarQr(QRIS.denganNominal(qrisInfo, p.total), 520).toDataURL('image/png')}">`; } catch {} }
    else if (qrisStatisUrl) qr = `<img alt="QRIS Gatar Gear" src="${esc(qrisStatisUrl)}" referrerpolicy="no-referrer"><div class="catatan" style="color:#52525b;text-align:center">Ketik nominal <b>${rp(p.total)}</b> persis saat membayar.</div>`;
    bayar = qr ? `<div class="pb-qr"><div class="qd"><div class="qd-nama">${esc(qrisInfo && qrisInfo.nama || 'Gatar Gear')}</div>${qr}<div class="qd-lbl">Total bayar${qrisInfo ? ' (terisi otomatis saat di-scan)' : ''}</div><div class="qd-nom">${rp(p.total)}</div>${qrisInfo ? '<button type="button" class="qd-unduh" data-unduh-qris-pesanan><i data-ik="unduh"></i> Unduh QRIS</button>' : ''}</div></div>` : '<div class="catatan">Memuat QRIS…</div>';
  } else if (bisaBayar) {
    const rk = PEMBAYARAN.rekening.find(x => x.kode === p.metodeKode);
    bayar = `<div class="pb-tf"><div class="rek"><div><small>${esc(rk.bank)}</small><b>${esc(rk.no)}</b><small>a.n. ${esc(rk.an)}</small></div><button type="button" data-salin="${esc(rk.no)}">Salin</button></div>
      <div class="pb-nom"><span>Transfer tepat</span><b>${rp(p.total)}</b><button type="button" data-salin="${p.total}">Salin</button></div></div>`;
  }
  const wa = 'https://wa.me/' + noWa(p.kontak.no) + '?text=' + encodeURIComponent('Halo Gatar Gear, saya ' + (p.nama || '') + ' terkait tagihan ' + p.no + ' (' + rp(p.total) + ').');
  box.innerHTML = `<div class="pb-kepala"><div><b>${judul}</b><div class="pb-no">No. ${esc(p.no)}${p.induk ? ' · untuk pesanan ' + esc(p.induk) : ''}</div></div>
      ${bisaBayar && p.batas ? '<div class="pb-waktu" id="pbWaktu"></div>' : ''}</div>
    <div class="pb-isi"><div><div class="catatan" style="white-space:pre-line;line-height:1.6">${esc(p.rincianTeks)}</div>
      <div class="ringkas"><div class="total"><span>Total bayar</span><span>${rp(p.total)}</span></div></div></div>
      <div>${bisaBayar ? '<div class="pb-aksi" style="margin-bottom:8px">' + tab + '</div>' + bayar : ''}</div></div>
    ${bisaBayar ? '<div class="catatan">Sudah bayar? Kirim buktinya di <a href="#konfirmasi">Konfirmasi pembayaran</a> di bawah (nomor tagihan &amp; jumlah sudah terisi).</div>' : habis ? '<div class="catatan">Hubungi penjual untuk minta link bayar baru.</div>' : ''}
    <div class="pb-aksi"><a class="utama" href="${esc(wa)}" target="_blank" rel="noopener"><i data-ik="chat"></i> Hubungi penjual</a><button type="button" data-tagihan-tutup>Belanja di katalog</button></div>`;
  detakWaktu();
}
document.addEventListener('click', e => {
  const m = e.target.closest('[data-tg-metode]');
  if (m && srv.pesanan && srv.pesanan.tagihan) {
    srv.pesanan.metodeKode = m.dataset.tgMetode; renderBayar();
    const f = $('bayarForm'); if (f) f.metode.value = METODE_SERVER[m.dataset.tgMetode];
  }
  if (e.target.closest('[data-tagihan-tutup]')) {
    srv.pesanan = null; history.replaceState(null, '', location.pathname + location.search); aturTahap('keranjang'); renderPesan();
  }
});
window.addEventListener('hashchange', bukaTagihan);
bukaTagihan();
