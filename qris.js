// QRIS dinamis: membaca QRIS statis toko, lalu membuat QRIS baru dengan nominal terisi (tag 54).
// Format QRIS mengikuti standar EMVCo: [tag 2 digit][panjang 2 digit][isi]..., ditutup CRC16 (tag 63).
// Dipakai katalog (pesan.js). Library: vendor/jsQR.min.js (baca QR) dan vendor/qrcode.min.js (buat QR).
const QRIS = (() => {
  function crc16(str) {
    let crc = 0xFFFF;
    for (let i = 0; i < str.length; i++) {
      crc ^= str.charCodeAt(i) << 8;
      for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }
  function urai(s) {
    const out = [];
    let i = 0;
    while (i < s.length) {
      const tag = s.substr(i, 2), len = parseInt(s.substr(i + 2, 2), 10);
      if (!/^\d\d$/.test(tag) || isNaN(len) || i + 4 + len > s.length) return null;
      out.push({tag, val: s.substr(i + 4, len)});
      i += 4 + len;
    }
    return out;
  }
  const susun = list => list.map(t => t.tag + String(t.val.length).padStart(2, '0') + t.val).join('');
  // Periksa apakah teks hasil scan adalah QRIS yang sah (format & CRC benar)
  function cek(payload) {
    payload = String(payload || '').trim();
    if (!/^000201/.test(payload) || payload.length < 40) return null;
    const list = urai(payload);
    if (!list) return null;
    const crc = list[list.length - 1];
    if (!crc || crc.tag !== '63' || crc.val.length !== 4) return null;
    if (crc16(payload.slice(0, -4)) !== crc.val.toUpperCase()) return null;
    const ambil = t => (list.find(x => x.tag === t) || {}).val || '';
    if (!list.some(x => +x.tag >= 26 && +x.tag <= 51)) return null; // harus ada data merchant
    return {payload, list, nama: ambil('59'), kota: ambil('60'), mata: ambil('53'), statis: ambil('01') !== '12'};
  }
  // Buat payload QRIS dengan nominal (rupiah, bilangan bulat)
  function denganNominal(info, nominal) {
    nominal = Math.round(Number(nominal) || 0);
    let list = info.list.filter(t => t.tag !== '63' && t.tag !== '54');
    list = list.map(t => t.tag === '01' ? {tag: '01', val: nominal > 0 ? '12' : '11'} : t);
    if (nominal > 0) {
      // tag 54 diletakkan setelah tag 53 (mata uang); kalau tidak ada, sebelum tag 58
      let pos = list.findIndex(t => t.tag === '53');
      pos = pos >= 0 ? pos + 1 : Math.max(0, list.findIndex(t => +t.tag >= 55));
      list.splice(pos, 0, {tag: '54', val: String(nominal)});
    }
    const isi = susun(list) + '6304';
    return isi + crc16(isi);
  }
  // Baca QR dari gambar (Image/canvas yang boleh dibaca pikselnya)
  function bacaGambar(im) {
    if (!window.jsQR) throw new Error('Pembaca QR belum dimuat');
    const w0 = im.naturalWidth || im.width, h0 = im.naturalHeight || im.height;
    for (const maks of [1000, 1600, 700]) {
      const sk = Math.min(1, maks / Math.max(w0, h0));
      const cv = document.createElement('canvas'); cv.width = Math.round(w0 * sk); cv.height = Math.round(h0 * sk);
      const ctx = cv.getContext('2d', {willReadFrequently: true});
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(im, 0, 0, cv.width, cv.height);
      const d = ctx.getImageData(0, 0, cv.width, cv.height);
      const hasil = jsQR(d.data, cv.width, cv.height, {inversionAttempts: 'attemptBoth'});
      if (hasil && cek(hasil.data)) return cek(hasil.data);
      if (sk === 1) break;
    }
    return null;
  }
  // Gambar QR ke canvas
  function gambarQr(payload, ukuran) {
    const qr = qrcode(0, 'M'); qr.addData(payload); qr.make();
    const n = qr.getModuleCount(), tepi = 4, px = Math.max(2, Math.floor(ukuran / (n + tepi * 2)));
    const cv = document.createElement('canvas'); cv.width = cv.height = px * (n + tepi * 2);
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect((c + tepi) * px, (r + tepi) * px, px, px);
    return cv;
  }
  // Kartu QRIS siap unduh (PNG): nama merchant, QR, nominal, no. pesanan
  function kartu(info, nominal, opsi) {
    opsi = opsi || {};
    const W = 900, qr = gambarQr(denganNominal(info, nominal), 640);
    const H = 1270, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#111214'; ctx.fillRect(0, 0, W, 150);
    ctx.fillStyle = '#f97316'; ctx.fillRect(0, 150, W, 8);
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fff'; ctx.font = 'bold 54px system-ui, Arial, sans-serif'; ctx.fillText('QRIS', W / 2, 78);
    ctx.fillStyle = '#fdba74'; ctx.font = '600 28px system-ui, Arial, sans-serif'; ctx.fillText('Gatar Gear · Fadhil Motor', W / 2, 122);
    ctx.fillStyle = '#1a1b1f'; ctx.font = 'bold 34px system-ui, Arial, sans-serif';
    ctx.fillText((info.nama || 'Gatar Gear').slice(0, 40), W / 2, 220);
    if (info.kota) { ctx.fillStyle = '#6b6f78'; ctx.font = '24px system-ui, Arial, sans-serif'; ctx.fillText(info.kota, W / 2, 254); }
    const q = 640; ctx.imageSmoothingEnabled = false; ctx.drawImage(qr, (W - q) / 2, 280, q, q);
    ctx.fillStyle = '#6b6f78'; ctx.font = '26px system-ui, Arial, sans-serif'; ctx.fillText('Total bayar', W / 2, 980);
    ctx.fillStyle = '#ea580c'; ctx.font = 'bold 64px system-ui, Arial, sans-serif';
    ctx.fillText('Rp ' + Math.round(nominal).toLocaleString('id-ID'), W / 2, 1050);
    ctx.fillStyle = '#1a1b1f'; ctx.font = '24px system-ui, Arial, sans-serif';
    if (opsi.no) ctx.fillText('No. pesanan: ' + opsi.no, W / 2, 1100);
    ctx.fillStyle = '#6b6f78'; ctx.font = '22px system-ui, Arial, sans-serif';
    ctx.fillText('Scan dengan aplikasi bank / e-wallet. Nominal terisi otomatis.', W / 2, 1150);
    ctx.fillText(new Date().toLocaleString('id-ID', {dateStyle: 'long', timeStyle: 'short'}), W / 2, 1190);
    return cv;
  }
  return {crc16, urai, cek, denganNominal, bacaGambar, gambarQr, kartu};
})();
if (typeof module !== 'undefined') module.exports = QRIS;
