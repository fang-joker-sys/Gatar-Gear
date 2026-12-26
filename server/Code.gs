/**
 * Server sinkron untuk website Gatar Gear (Google Apps Script).
 *
 * Data stok, transaksi, dan hutang dari website disimpan di spreadsheet ini
 * (tab "Stok", "Transaksi", "Hutang"), jadi spreadsheet ini juga menjadi
 * backup di Google Drive. Semua perangkat yang terhubung memakai data yang sama.
 *
 * Server ini juga dipakai tab "List Barang & Stok" di website untuk mengubah
 * harga beli, harga jual, stok, dan item di spreadsheet "Gatar Gear - Product",
 * serta menyimpan foto barang ke folder "Gatar Gear - Foto Barang" di Google Drive.
 *
 * Cara pasang: lihat server/README.md di repo Gatar-Gear.
 */

// GANTI dengan kode rahasia milikmu sendiri (minimal 8 karakter).
// Kode ini diminta website saat menghubungkan perangkat. Jangan bagikan ke orang lain.
const KODE_AKSES = 'GANTI-KODE-INI';
// (Jangan ubah baris di bawah ini: dipakai untuk mengecek apakah kode di atas sudah diganti.)
const KODE_CONTOH = ['GANTI', 'KODE', 'INI'].join('-');

// Spreadsheet server "Gatar Gear - Data Server Sinkron" (tempat tab Stok, Transaksi, Hutang, Request).
// Dipakai kalau script ini tidak dibuat dari menu Ekstensi → Apps Script di spreadsheet itu.
const SERVER_ID = '1fRgIweuQXwCx2r0MNZS4sGa6cgL7wjOkxu8UFG4RPiI';
function ssServer() {
  return SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SERVER_ID);
}

const KOLEKSI = {
  stok:   {sheet: 'Stok',      fields: ['kode', 'nama', 'kategori', 'jumlah', 'minimal']},
  trx:    {sheet: 'Transaksi', fields: ['tanggal', 'jenis', 'jumlah', 'keterangan']},
  hutang: {sheet: 'Hutang',    fields: ['kreditur', 'jumlah', 'dibayar', 'jatuhTempo']},
};
const ANGKA = {jumlah: true, minimal: true, dibayar: true};

// Spreadsheet list barang (tab List Barang & Stok di website).
const PRODUK_ID = '10BPc-57hbCEhMs1jY3Naoy1Vi1XOhqA2YHTxQHAYdag';
const PRODUK_SHEET = {sparepart: 'List Barang Sparepart', elektronik: 'List Barang Elektronik'};
const KOLOM_BARANG = {id: 'ID item', nama: 'Nama item', jenis: 'Jenis', beli: 'Harga Beli', jual: 'Harga Jual', stok: 'Stok', status: 'Status', best: 'Best Seller', gambar: 'Gambar'};
// Kolom yang boleh dilihat publik di katalog (tanpa harga beli).
const KOLOM_KATALOG = ['id', 'nama', 'jenis', 'jual', 'stok', 'status', 'best', 'gambar']; // best = poin 0–5, 6 = Best Seller (label di katalog)
const ANGKA_BARANG = {beli: true, jual: true, stok: true, best: true};

// Request barang dari pembeli (form di katalog).
// Notifikasi dikirim saat sudah ada BATAS_MIRIP request yang mirip (termasuk yang baru).
const BATAS_MIRIP = 2;
const KIRIM_EMAIL = true;   // kirim email notifikasi ke pemilik script (akun Google kamu)

/** Jalankan sekali dari editor (pilih "siapkan" lalu Run) untuk membuat tab dan memberi izin. */
function siapkan() {
  Object.keys(KOLEKSI).forEach(sheetUntuk);
  Object.keys(PRODUK_SHEET).forEach(sheetBarang); // memastikan izin ke spreadsheet list barang
  folderFoto(); // memastikan izin Google Drive untuk foto barang
  sheetRequest(); // tab "Request" untuk request barang dari pembeli
  sheetPengaturan(); // tab "Pengaturan" (QRIS & foto toko) di spreadsheet Gatar Gear - Product
  sheetBayar(); folderBukti(); // tab "Pemasukan Online" + folder bukti pembayaran (privat)
  pasangPemicuKedaluwarsa(); // cek pesanan yang lewat batas bayar tiap 10 menit
  if (KIRIM_EMAIL) MailApp.getRemainingDailyQuota(); // memastikan izin kirim email notifikasi
  if (KODE_AKSES === KODE_CONTOH || KODE_AKSES.length < 8) {
    throw new Error('Ganti KODE_AKSES di baris atas dengan kode rahasia minimal 8 karakter, lalu Run lagi.');
  }
}

function doGet(e) { return tangani(e && e.parameter ? e.parameter : {}); }

function doPost(e) {
  let body = {};
  try { body = JSON.parse(e.postData.contents); } catch (err) { body = {}; }
  return tangani(body);
}

function tangani(req) {
  try {
    // Katalog publik: tanpa kode akses, hanya kolom KOLOM_KATALOG (harga beli tidak dikirim).
    if (req.action === 'katalog') return keluar({ok: true, data: bacaKatalog()});
    // Foto untuk PDF katalog: hanya file di folder foto barang.
    if (req.action === 'foto') return keluar({ok: true, data: ambilFoto(req.id)});
    // Request barang dari pembeli: tanpa kode akses (dibatasi jumlah dan panjangnya).
    if (req.action === 'request') return keluar(Object.assign({ok: true}, tambahRequest(req)));
    // QRIS & foto toko untuk katalog
    if (req.action === 'aset') return keluar({ok: true, data: bacaAset()});
    // Pesanan & konfirmasi pembayaran dari katalog (tanpa kode akses, dibatasi)
    if (req.action === 'pesanan') return keluar(Object.assign({ok: true}, catatPesanan(req)));
    if (req.action === 'bayar') return keluar(Object.assign({ok: true}, konfirmasiBayar(req)));
    // Ongkir & total dihitung di server (harga dari spreadsheet, tarif dari menu Aturan ongkir)
    if (req.action === 'ongkir-opsi') return keluar({ok: true, data: opsiOngkirPublik()});
    if (req.action === 'hitung') { batasPublik('htg', 120); return keluar({ok: true, data: hitungPesanan(req, true)}); }
    if (req.action === 'buat-pesanan') return keluar({ok: true, data: buatPesanan(req)});
    if (req.action === 'tagihan') return keluar({ok: true, data: lihatTagihan(req)});
    if (req.action === 'status-pesanan') return keluar({ok: true, data: statusPesanan(req)});
    if (KODE_AKSES === KODE_CONTOH) return keluar({ok: false, error: 'Server belum disiapkan: KODE_AKSES belum diganti.'});
    if (String(req.kode || '') !== KODE_AKSES) return keluar({ok: false, error: 'Kode akses salah.'});
    const aksi = req.action || 'semua';
    if (aksi === 'semua') return keluar({ok: true, data: bacaSemua(), versi: versi()});
    if (aksi === 'versi') return keluar({ok: true, versi: versi()});
    if (aksi === 'barang') return keluar({ok: true, data: bacaBarang()});
    if (aksi === 'request-list') return keluar({ok: true, data: bacaRequest(), batas: BATAS_MIRIP});
    if (aksi === 'request-ubah') { ubahRequest(req.ids || [req.id], req.status); return keluar({ok: true}); }
    if (aksi === 'request-hapus') { hapusRequest(req.ids || [req.id]); return keluar({ok: true}); }
    if (aksi === 'bayar-list') return keluar({ok: true, data: bacaBayar()});
    if (aksi === 'bayar-bukti') return keluar({ok: true, data: ambilBukti(req.id)});
    if (aksi === 'ongkir-baca') return keluar({ok: true, data: bacaOngkir()});
    if (aksi === 'voucher-baca') return keluar({ok: true, data: dataVoucherAdmin()});
    if (aksi === 'belanja-list') return keluar({ok: true, data: bacaBelanja()});

    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      if (aksi === 'set') tulis(req.col, req.id, req.data, false);
      else if (aksi === 'update') tulis(req.col, req.id, req.data, true);
      else if (aksi === 'hapus') hapus(req.col, req.id);
      else if (aksi === 'barang-ubah') { ubahBarang(req.sheet, req.row, req.nama, req.data); return keluar({ok: true}); }
      else if (aksi === 'barang-tambah') { return keluar({ok: true, row: tambahBarang(req.sheet, req.data)}); }
      else if (aksi === 'jenis-ganti') { const n = gantiJenis(req.sheets, req.lama, req.baru); naikkanVersi(); return keluar({ok: true, jumlah: n}); }
      else if (aksi === 'barang-pindah') { pindahBarang(req.sheet, req.row, req.nama, req.ke, req.namaKe, req.arah); return keluar({ok: true}); }
      else if (aksi === 'belanja-simpan') { const r = simpanBelanja(req.data || {}); naikkanVersi(); return keluar({ok: true, hasil: r, data: bacaBelanja(), versi: versi()}); }
      else if (aksi === 'belanja-batal') { batalBelanja(req.id); naikkanVersi(); return keluar({ok: true, data: bacaBelanja(), versi: versi()}); }
      else if (aksi === 'barang-hapus') { hapusBarang(req.sheet, req.row, req.nama); return keluar({ok: true}); }
      else if (aksi === 'barang-foto') { const url = simpanFoto(req.sheet, req.row, req.nama, req.data, req.mime); naikkanVersi(); return keluar({ok: true, url: url}); }
      else if (aksi === 'bayar-ubah') { const x = ubahBayar(req.id, req.data || {}); naikkanVersi(); return keluar({ok: true, data: bacaBayar(), kurang: x.kurang}); }
      else if (aksi === 'bayar-refund') { const x = refundBayar(req.id, req.data || {}); naikkanVersi(); return keluar({ok: true, hasil: x, data: bacaBayar()}); }
      else if (aksi === 'bayar-refund-batal') { batalRefund(req.id, req.k); naikkanVersi(); return keluar({ok: true, data: bacaBayar()}); }
      else if (aksi === 'bayar-tambah') { tambahBayarManual(req.data || {}); naikkanVersi(); return keluar({ok: true, data: bacaBayar()}); }
      else if (aksi === 'bayar-hapus') { hapusBayar(req.id); naikkanVersi(); return keluar({ok: true, data: bacaBayar()}); }
      else if (aksi === 'aset-simpan') { const url = simpanAset(req.jenis, req.data, req.mime); return keluar({ok: true, url: url, data: bacaAset()}); }
      else if (aksi === 'server-umum') { return keluar({ok: true, server: aturServerUmum(req.url)}); }
      else if (aksi === 'aset-hapus') { hapusAset(req.jenis); return keluar({ok: true, data: bacaAset()}); }
      else if (aksi === 'ongkir-simpan') { return keluar({ok: true, data: simpanOngkir(req.data || {})}); }
      else if (aksi === 'ongkir-final') { const hasil = ongkirFinal(req.id, req.ongkir); naikkanVersi(); return keluar({ok: true, hasil: hasil, data: bacaBayar()}); }
      else if (aksi === 'voucher-simpan') { simpanVoucher(req.data || []); return keluar({ok: true, data: dataVoucherAdmin()}); }
      else if (aksi === 'barang-foto-hapus') { hapusFoto(req.sheet, req.row, req.nama); naikkanVersi(); return keluar({ok: true}); }
      else if (aksi === 'impor') {
        const data = req.data || {};
        Object.keys(data).forEach(col => Object.keys(data[col] || {}).forEach(id => tulis(col, id, data[col][id], false)));
      } else return keluar({ok: false, error: 'Aksi tidak dikenal: ' + aksi});
      naikkanVersi();
    } finally {
      lock.releaseLock();
    }
    return keluar({ok: true, versi: versi()});
  } catch (err) {
    return keluar({ok: false, error: String(err && err.message ? err.message : err)});
  }
}

function keluar(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function versi() { return PropertiesService.getScriptProperties().getProperty('versi') || '0'; }
function naikkanVersi() {
  PropertiesService.getScriptProperties().setProperty('versi', String(Date.now()));
}

function sheetUntuk(col) {
  const k = KOLEKSI[col];
  if (!k) throw new Error('Koleksi tidak dikenal: ' + col);
  const ss = ssServer();
  const header = ['id'].concat(k.fields, ['diubah']);
  let sh = ss.getSheetByName(k.sheet);
  if (!sh) sh = ss.insertSheet(k.sheet);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return {sh: sh, header: header};
}

function teks(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return v == null ? '' : String(v);
}

function bacaKoleksi(col) {
  const s = sheetUntuk(col);
  const n = s.sh.getLastRow();
  const hasil = {};
  if (n < 2) return hasil;
  const nilai = s.sh.getRange(2, 1, n - 1, s.header.length).getValues();
  nilai.forEach(r => {
    if (r[0] === '' || r[0] == null) return;
    const o = {};
    s.header.forEach((h, i) => {
      if (h === 'id' || h === 'diubah') return;
      o[h] = ANGKA[h] ? (Number(r[i]) || 0) : teks(r[i]);
    });
    hasil[String(r[0])] = o;
  });
  return hasil;
}

function bacaSemua() {
  const out = {};
  Object.keys(KOLEKSI).forEach(col => { out[col] = bacaKoleksi(col); });
  return out;
}

function cariBaris(sh, id) {
  const n = sh.getLastRow();
  if (n < 2) return -1;
  const ids = sh.getRange(2, 1, n - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2;
  return -1;
}

function tulis(col, id, data, gabung) {
  if (!id) throw new Error('ID kosong');
  const s = sheetUntuk(col);
  let baris = cariBaris(s.sh, id);
  const lama = {};
  if (baris > 0) {
    const r = s.sh.getRange(baris, 1, 1, s.header.length).getValues()[0];
    s.header.forEach((h, i) => { lama[h] = r[i]; });
  } else if (gabung) {
    throw new Error('Data tidak ditemukan (mungkin sudah dihapus di perangkat lain).');
  }
  const baru = Object.assign({}, gabung ? lama : {}, data || {});
  const nilai = s.header.map(h => {
    if (h === 'id') return String(id);
    if (h === 'diubah') return new Date();
    return ANGKA[h] ? (Number(baru[h]) || 0) : teks(baru[h]);
  });
  if (baris < 0) baris = s.sh.getLastRow() + 1;
  // Kolom teks disimpan sebagai teks biasa supaya tanggal & kode tidak diubah otomatis oleh Sheets.
  s.header.forEach((h, i) => { if (h !== 'diubah' && !ANGKA[h]) s.sh.getRange(baris, i + 1).setNumberFormat('@'); });
  s.sh.getRange(baris, 1, 1, s.header.length).setValues([nilai]);
}

function hapus(col, id) {
  const s = sheetUntuk(col);
  const baris = cariBaris(s.sh, id);
  if (baris > 0) s.sh.deleteRow(baris);
}

// ===== List barang (spreadsheet "Gatar Gear - Product") =====

function sheetBarang(key) {
  const nama = PRODUK_SHEET[key];
  if (!nama) throw new Error('Sheet barang tidak dikenal: ' + key);
  const sh = SpreadsheetApp.openById(PRODUK_ID).getSheetByName(nama);
  if (!sh) throw new Error('Sheet "' + nama + '" tidak ditemukan di spreadsheet Gatar Gear - Product.');
  const head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(h => String(h).trim().toLowerCase());
  const kol = {};
  Object.keys(KOLOM_BARANG).forEach(k => { const i = head.indexOf(KOLOM_BARANG[k].toLowerCase()); if (i >= 0) kol[k] = i + 1; });
  if (!kol.nama) throw new Error('Kolom "Nama item" tidak ditemukan di sheet ' + nama + '.');
  return {sh: sh, kol: kol};
}

function nilaiBarang(k, x) {
  if (ANGKA_BARANG[k]) return (x === '' || x == null || isNaN(Number(x))) ? '' : Number(x);
  return teks(x).trim();
}

function bacaBarang() {
  const out = {};
  Object.keys(PRODUK_SHEET).forEach(key => {
    const s = sheetBarang(key);
    const n = s.sh.getLastRow();
    const rows = [];
    if (n >= 2) {
      const v = s.sh.getRange(2, 1, n - 1, s.sh.getLastColumn()).getValues();
      v.forEach((r, i) => {
        const o = {row: i + 2};
        Object.keys(KOLOM_BARANG).forEach(k => { o[k] = s.kol[k] ? nilaiBarang(k, r[s.kol[k] - 1]) : ''; });
        if (o.nama || o.id || o.jenis) rows.push(o);
      });
    }
    out[key] = rows;
  });
  return out;
}

function bacaKatalog() {
  const semua = bacaBarang(), out = {};
  let G = null; try { G = bacaOngkir().grosir; } catch (e) {}
  Object.keys(semua).forEach(key => {
    out[key] = semua[key].filter(r => r.nama).map(r => {
      const o = {};
      KOLOM_KATALOG.forEach(k => { o[k] = r[k]; });
      const d = diskonGrosir(r, G);
      if (d.l || d.g) o.grosir = d; // hanya persen yang berlaku, harga beli tidak ikut dikirim
      return o;
    });
  });
  return out;
}

function tulisBarang(s, row, data) {
  data = Object.assign({}, data || {});
  // Status ikut menyesuaikan saat stok diubah (kecuali status dikirim sendiri).
  if ('stok' in data && !('status' in data) && s.kol.status && data.stok !== '' && data.stok != null) {
    data.status = Number(data.stok) > 0 ? 'Tersedia' : 'Perlu pembelian ulang';
  }
  Object.keys(data).forEach(k => {
    if (!KOLOM_BARANG[k] || !s.kol[k]) return;
    let v = data[k];
    if (ANGKA_BARANG[k]) {
      if (v === '' || v == null) v = '';
      else { v = Number(v); if (isNaN(v) || v < 0) throw new Error('Nilai ' + KOLOM_BARANG[k] + ' harus angka 0 atau lebih.'); }
    } else v = v == null ? '' : String(v);
    s.sh.getRange(row, s.kol[k]).setValue(v);
  });
}

function cekBaris(s, row, nama) {
  row = Number(row);
  if (!(row >= 2) || row > s.sh.getLastRow()) throw new Error('Baris tidak ditemukan. Muat ulang lalu coba lagi.');
  const sekarang = teks(s.sh.getRange(row, s.kol.nama).getValue()).trim();
  if (sekarang !== String(nama || '').trim()) {
    throw new Error('Baris ini sudah berubah di spreadsheet (sekarang "' + sekarang + '"). Muat ulang lalu coba lagi.');
  }
  return row;
}

function ubahBarang(key, row, nama, data) {
  const s = sheetBarang(key);
  tulisBarang(s, cekBaris(s, row, nama), data);
}

// Pindahkan satu barang ke atas / ke bawah barang lain (urutan baris di sheet = urutan di katalog).
// Seluruh baris ikut dipindah (format & isi tetap). Kedua baris dicek dulu supaya tidak salah pindah.
function pindahBarang(key, row, nama, ke, namaKe, arah) {
  const s = sheetBarang(key);
  const a = cekBaris(s, row, nama), b = cekBaris(s, ke, namaKe);
  if (a === b) return;
  if (arah !== 'atas' && arah !== 'bawah') throw new Error('Arah pindah tidak dikenal.');
  s.sh.moveRows(s.sh.getRange(a + ':' + a), arah === 'atas' ? b : b + 1);
}

// Barang baru diletakkan tepat di bawah barang terakhir dengan jenis yang sama,
// jadi masuk ke kelompoknya. Jenis baru ditaruh di akhir sheet (kelompok baru).
function tambahBarang(key, data) {
  const s = sheetBarang(key);
  if (!data || !String(data.nama || '').trim()) throw new Error('Nama item wajib diisi.');
  const isi = Object.assign({best: 0}, data);
  const akhir = s.sh.getLastRow();
  let row = akhir + 1;
  const jenis = String(isi.jenis || '').trim().toLowerCase();
  if (jenis && s.kol.jenis && akhir >= 2) {
    const v = s.sh.getRange(2, s.kol.jenis, akhir - 1, 1).getValues();
    let terakhir = -1;
    v.forEach((r, i) => {
      if (String(r[0]).trim().toLowerCase() === jenis) { terakhir = i + 2; isi.jenis = String(r[0]).trim(); }
    });
    if (terakhir > 0 && terakhir < akhir) {
      s.sh.insertRowAfter(terakhir);
      row = terakhir + 1;
      s.sh.getRange(terakhir, 1, 1, s.sh.getLastColumn()).copyFormatToRange(s.sh, 1, s.sh.getLastColumn(), row, row);
    }
  }
  if (row === akhir + 1 && row > 2) s.sh.getRange(row - 1, 1, 1, s.sh.getLastColumn()).copyFormatToRange(s.sh, 1, s.sh.getLastColumn(), row, row);
  tulisBarang(s, row, isi);
  return row;
}

// Ganti nama kelompok (kolom Jenis) untuk semua barang dengan jenis lama, di sheet yang dipilih.
function gantiJenis(sheets, lama, baru) {
  lama = String(lama || '').trim(); baru = String(baru || '').trim();
  if (!baru) throw new Error('Nama kelompok baru wajib diisi.');
  if (!lama) throw new Error('Kelompok lama tidak dikenal.');
  let n = 0;
  (sheets && sheets.length ? sheets : Object.keys(PRODUK_SHEET)).forEach(key => {
    const s = sheetBarang(key);
    if (!s.kol.jenis) return;
    const akhir = s.sh.getLastRow();
    if (akhir < 2) return;
    const rg = s.sh.getRange(2, s.kol.jenis, akhir - 1, 1), v = rg.getValues();
    let ubah = false;
    v.forEach(r => { if (String(r[0]).trim().toLowerCase() === lama.toLowerCase()) { r[0] = baru; n++; ubah = true; } });
    if (ubah) rg.setValues(v);
  });
  if (!n) throw new Error('Tidak ada barang dengan jenis "' + lama + '". Muat ulang lalu coba lagi.');
  return n;
}

function hapusBarang(key, row, nama) {
  const s = sheetBarang(key);
  s.sh.deleteRow(cekBaris(s, row, nama));
}

// ===== Foto barang (Google Drive) =====
const NAMA_FOLDER_FOTO = 'Gatar Gear - Foto Barang';
const MAKS_FOTO = 5 * 1024 * 1024;

function folderFoto() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('folderFoto');
  if (id) {
    try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {}
  }
  const ada = DriveApp.getFoldersByName(NAMA_FOLDER_FOTO);
  const folder = ada.hasNext() ? ada.next() : DriveApp.createFolder(NAMA_FOLDER_FOTO);
  props.setProperty('folderFoto', folder.getId());
  return folder;
}

function idDrive(url) {
  const m = String(url || '').match(/(?:\/d\/|[?&]id=)([\w-]{20,})/);
  return m ? m[1] : '';
}

// File hanya dianggap milik website kalau ada di folder foto barang.
function fileFoto(id) {
  if (!id) return null;
  try {
    const file = DriveApp.getFileById(id);
    const folderId = folderFoto().getId();
    const parents = file.getParents();
    while (parents.hasNext()) if (parents.next().getId() === folderId) return file;
  } catch (e) {}
  return null;
}

function kolomGambar(s) {
  if (s.kol.gambar) return s.kol.gambar;
  const c = s.sh.getLastColumn() + 1;
  s.sh.getRange(1, c).setValue(KOLOM_BARANG.gambar).setFontWeight('bold');
  s.kol.gambar = c;
  return c;
}

function simpanFoto(key, row, nama, data, mime) {
  mime = String(mime || 'image/jpeg');
  if (!/^image\/(jpeg|png|webp)$/.test(mime)) throw new Error('Format foto harus JPG, PNG, atau WEBP.');
  const bytes = Utilities.base64Decode(String(data || '').replace(/^data:[^,]*,/, ''));
  if (!bytes.length) throw new Error('Foto kosong.');
  if (bytes.length > MAKS_FOTO) throw new Error('Foto terlalu besar (maksimal 5 MB).');
  const s = sheetBarang(key);
  row = cekBaris(s, row, nama);
  const kol = kolomGambar(s);
  const id = s.kol.id ? teks(s.sh.getRange(row, s.kol.id).getValue()).trim() : '';
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const nm = ((id ? id + ' - ' : '') + String(nama || 'barang')).replace(/[\\/:*?"<>|]/g, ' ').slice(0, 90) + '.' + ext;
  const file = folderFoto().createFile(Utilities.newBlob(bytes, mime, nm));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  const lama = fileFoto(idDrive(s.sh.getRange(row, kol).getValue()));
  const url = 'https://drive.google.com/file/d/' + file.getId() + '/view';
  s.sh.getRange(row, kol).setValue(url);
  if (lama && lama.getId() !== file.getId()) lama.setTrashed(true);
  return url;
}

function hapusFoto(key, row, nama) {
  const s = sheetBarang(key);
  row = cekBaris(s, row, nama);
  if (!s.kol.gambar) return;
  const lama = fileFoto(idDrive(s.sh.getRange(row, s.kol.gambar).getValue()));
  s.sh.getRange(row, s.kol.gambar).setValue('');
  if (lama) lama.setTrashed(true);
}

function ambilFoto(id) {
  const file = fileFoto(String(id || ''));
  if (!file) throw new Error('Foto tidak ditemukan.');
  const blob = file.getBlob();
  return {mime: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes())};
}

// ===== QRIS & foto toko =====
// Gambar disimpan di folder foto barang (Google Drive); link-nya ditulis ke tab "Pengaturan"
// di spreadsheet Gatar Gear - Product (kolom kunci | nilai | diubah) supaya katalog bisa membacanya.
const NAMA_SHEET_PENGATURAN = 'Pengaturan';
const ASET = {qris: 'QRIS', foto_toko: 'Foto toko'};

function sheetPengaturan() {
  const ss = SpreadsheetApp.openById(PRODUK_ID);
  let sh = ss.getSheetByName(NAMA_SHEET_PENGATURAN);
  if (!sh) {
    sh = ss.insertSheet(NAMA_SHEET_PENGATURAN);
    sh.getRange(1, 1, 1, 3).setValues([['kunci', 'nilai', 'diubah']]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function barisPengaturan(sh, kunci) {
  const n = sh.getLastRow();
  if (n < 2) return 0;
  const v = sh.getRange(2, 1, n - 1, 1).getValues();
  for (let i = 0; i < v.length; i++) if (String(v[i][0]).trim() === kunci) return i + 2;
  return 0;
}

function bacaAset() {
  const sh = SpreadsheetApp.openById(PRODUK_ID).getSheetByName(NAMA_SHEET_PENGATURAN);
  const hasil = {};
  if (!sh || sh.getLastRow() < 2) return hasil;
  sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(r => {
    const k = String(r[0]).trim();
    if (ASET[k] && r[1]) hasil[k] = String(r[1]).trim();
    else if (k === 'server' && /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(String(r[1]).trim())) hasil.server = String(r[1]).trim();
  });
  return hasil;
}

function simpanAset(jenis, data, mime) {
  if (!ASET[jenis]) throw new Error('Jenis gambar tidak dikenal: ' + jenis);
  mime = String(mime || 'image/jpeg');
  if (!/^image\/(jpeg|png|webp)$/.test(mime)) throw new Error('Format gambar harus JPG, PNG, atau WEBP.');
  const bytes = Utilities.base64Decode(String(data || '').replace(/^data:[^,]*,/, ''));
  if (!bytes.length) throw new Error('Gambar kosong.');
  if (bytes.length > MAKS_FOTO) throw new Error('Gambar terlalu besar (maksimal 5 MB).');
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const tgl = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Jakarta', 'yyyy-MM-dd HH.mm');
  const file = folderFoto().createFile(Utilities.newBlob(bytes, mime, 'Gatar Gear - ' + ASET[jenis] + ' ' + tgl + '.' + ext));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  const url = 'https://drive.google.com/file/d/' + file.getId() + '/view';
  const sh = sheetPengaturan();
  let r = barisPengaturan(sh, jenis);
  if (!r) { r = sh.getLastRow() + 1; sh.getRange(r, 1).setValue(jenis); }
  const lama = fileFoto(idDrive(sh.getRange(r, 2).getValue()));
  sh.getRange(r, 2, 1, 2).setValues([[url, new Date()]]);
  if (lama && lama.getId() !== file.getId()) lama.setTrashed(true);
  return url;
}

// Alamat server (/exec) ditulis ke tab Pengaturan (kunci "server") supaya katalog di
// gatargear.web.id otomatis tersambung: checkout tercatat di Pemasukan Online.
// URL /exec memang boleh dibagikan; kode akses TIDAK pernah ditulis di sini.
function aturServerUmum(url) {
  url = String(url || '').trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) throw new Error('URL server tidak valid.');
  const sh = sheetPengaturan();
  let r = barisPengaturan(sh, 'server');
  if (!r) { r = sh.getLastRow() + 1; sh.getRange(r, 1).setValue('server'); }
  sh.getRange(r, 2, 1, 2).setValues([[url, new Date()]]);
  return url;
}

function hapusAset(jenis) {
  if (!ASET[jenis]) throw new Error('Jenis gambar tidak dikenal: ' + jenis);
  const sh = sheetPengaturan();
  const r = barisPengaturan(sh, jenis);
  if (!r) return;
  const lama = fileFoto(idDrive(sh.getRange(r, 2).getValue()));
  sh.getRange(r, 2, 1, 2).setValues([['', new Date()]]);
  if (lama) lama.setTrashed(true);
}

// ===== Pemasukan online (pesanan & pembayaran QRIS / transfer dari katalog) =====
// Tab "Pemasukan Online" di spreadsheet server. Bukti pembayaran disimpan PRIVAT di folder
// "Gatar Gear - Bukti Pembayaran" (hanya bisa dilihat lewat aplikasi toko dengan kode akses).
// Saat ditandai Lunas, otomatis dicatat sebagai Pendapatan di Keuangan (tab Transaksi).
// Kolom baru selalu ditambahkan di akhir supaya data lama tetap terbaca.
const KOLOM_BAYAR = ['id', 'waktu', 'no', 'nama', 'wa', 'metode', 'jumlah', 'rincian', 'status', 'bukti', 'catatan', 'sumber', 'diubah',
  'kirim', 'alamat', 'subtotal', 'ongkir', 'kode_unik', 'kadaluarsa', 'barang', 'potongan', 'promo', 'voucher', 'potongan_voucher', 'ongkir_final', 'token', 'induk', 'stok_dipotong', 'lokasi', 'refund', 'refund_info'];
const ANGKA_BAYAR = {jumlah: true, subtotal: true, ongkir: true, kode_unik: true, potongan: true, potongan_voucher: true, ongkir_final: true, refund: true};
const STATUS_BAYAR = ['Belum bayar', 'Menunggu verifikasi', 'Lunas', 'Perlu dicek penjual', 'Kedaluwarsa', 'Ditolak', 'Batal'];
const METODE_BAYAR = ['QRIS', 'BRI', 'Mandiri', 'Tunai', 'Lainnya'];
const NAMA_FOLDER_BUKTI = 'Gatar Gear - Bukti Pembayaran';
const MAKS_BUKTI = 3 * 1024 * 1024;

function sheetBayar() {
  const ss = ssServer();
  let sh = ss.getSheetByName('Pemasukan Online');
  if (!sh) {
    sh = ss.insertSheet('Pemasukan Online');
    sh.getRange(1, 1, 1, KOLOM_BAYAR.length).setValues([KOLOM_BAYAR]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('C:C').setNumberFormat('@'); sh.getRange('E:E').setNumberFormat('@');
  } else if (sh.getLastColumn() < KOLOM_BAYAR.length) {
    sh.getRange(1, 1, 1, KOLOM_BAYAR.length).setValues([KOLOM_BAYAR]).setFontWeight('bold'); // tambah judul kolom baru
  }
  return sh;
}
function folderBukti() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('folderBukti');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  const ada = DriveApp.getFoldersByName(NAMA_FOLDER_BUKTI);
  const folder = ada.hasNext() ? ada.next() : DriveApp.createFolder(NAMA_FOLDER_BUKTI);
  props.setProperty('folderBukti', folder.getId());
  return folder;
}
function bacaBayar() {
  const sh = sheetBayar();
  kedaluwarsakan(sh);
  const n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, KOLOM_BAYAR.length).getValues().filter(r => r[0] !== '').map(r => {
    const o = {};
    KOLOM_BAYAR.forEach((k, i) => { o[k] = r[i] instanceof Date ? r[i].toISOString() : (ANGKA_BAYAR[k] ? (r[i] === '' ? '' : Number(r[i]) || 0) : teks(r[i])); });
    o.adaBukti = !!o.bukti; delete o.bukti;
    return o;
  });
}
function barisBayar(sh, kolom, nilai) {
  const n = sh.getLastRow();
  if (n < 2) return -1;
  const v = sh.getRange(2, KOLOM_BAYAR.indexOf(kolom) + 1, n - 1, 1).getValues();
  for (let i = v.length - 1; i >= 0; i--) if (String(v[i][0]) === String(nilai)) return i + 2;
  return -1;
}
function bacaBaris(sh, r) {
  const v = sh.getRange(r, 1, 1, KOLOM_BAYAR.length).getValues()[0], o = {};
  KOLOM_BAYAR.forEach((k, i) => { o[k] = v[i]; });
  return o;
}
function tulisBaris(sh, r, o) {
  o.diubah = new Date();
  sh.getRange(r, 1, 1, KOLOM_BAYAR.length).setValues([KOLOM_BAYAR.map(k => o[k] == null ? '' : o[k])]);
}
const potongTeks = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const digitWa = v => String(v || '').replace(/\D/g, '').replace(/^62/, '0');
function batasPublik(nama, maks) {
  const cache = CacheService.getScriptCache();
  const k = nama + '-' + Math.floor(Date.now() / 60000), j = Number(cache.get(k) || 0);
  if (j >= maks) throw new Error('Sedang banyak permintaan. Coba lagi sebentar lagi.');
  cache.put(k, String(j + 1), 120);
}

// Pesanan baru dari katalog (status "Belum bayar")
function catatPesanan(req) {
  if (req.hp) return {};
  batasPublik('psn', 20);
  const no = potongTeks(req.no, 30), nama = potongTeks(req.nama, 60), wa = potongTeks(req.wa, 20);
  if (!POLA_NO.test(no)) throw new Error('Nomor pesanan tidak valid.');
  if (nama.length < 2 || digitWa(wa).length < 9) throw new Error('Nama dan nomor WhatsApp wajib diisi.');
  const metode = METODE_BAYAR.indexOf(req.metode) >= 0 ? req.metode : 'Lainnya';
  const jumlah = Math.max(0, Math.min(1e9, Math.round(Number(req.jumlah) || 0)));
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = sheetBayar();
    if (barisBayar(sh, 'no', no) > 0) return {no: no, kembar: true};
    const o = {id: Utilities.getUuid().slice(0, 8), waktu: new Date(), no: no, nama: nama, wa: wa, metode: metode, jumlah: jumlah,
      rincian: potongTeks(req.rincian, 1500), status: 'Belum bayar', bukti: '', catatan: potongTeks(req.catatan, 300), sumber: 'Pesanan katalog'};
    tulisBaris(sh, sh.getLastRow() + 1, o);
    kirimNotifBayar('Pesanan baru ' + no + ' dari ' + nama, o, 'Pesanan baru masuk dari katalog. Pembeli akan membayar setelah kamu konfirmasi total & ongkir lewat WhatsApp.');
    return {no: no, id: o.id};
  } finally { lock.releaseLock(); }
}

// Pembeli mengirim bukti pembayaran (status "Menunggu verifikasi")
function konfirmasiBayar(req) {
  if (req.hp) return {};
  batasPublik('byr', 10);
  const no = potongTeks(req.no, 30).toUpperCase(), wa = potongTeks(req.wa, 20), nama = potongTeks(req.nama, 60);
  const metode = METODE_BAYAR.indexOf(req.metode) >= 0 ? req.metode : 'Lainnya';
  const jumlah = Math.max(0, Math.min(1e9, Math.round(Number(req.jumlah) || 0)));
  if (digitWa(wa).length < 9) throw new Error('Isi nomor WhatsApp yang dipakai saat memesan.');
  if (!jumlah) throw new Error('Isi jumlah yang sudah dibayar.');
  let fileId = '';
  if (req.data) {
    const mime = String(req.mime || 'image/jpeg');
    if (!/^image\/(jpeg|png|webp)$/.test(mime)) throw new Error('Bukti harus berupa gambar JPG/PNG.');
    const bytes = Utilities.base64Decode(String(req.data).replace(/^data:[^,]*,/, ''));
    if (bytes.length > MAKS_BUKTI) throw new Error('Foto bukti terlalu besar (maks. 3 MB).');
    const file = folderBukti().createFile(Utilities.newBlob(bytes, mime, 'Bukti ' + (no || 'tanpa-no') + ' ' + metode + ' ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH.mm') + (mime === 'image/png' ? '.png' : '.jpg')));
    fileId = file.getId();
  }
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = sheetBayar();
    let r = no ? barisBayar(sh, 'no', no) : -1, o;
    if (r > 0) {
      o = bacaBaris(sh, r);
      if (digitWa(o.wa).slice(-6) !== digitWa(wa).slice(-6)) r = -1; // nomor WA harus sama dengan pesanan
      else if (o.status === 'Lunas') return {no: no, sudahLunas: true};
    }
    if (r > 0) {
      const lama = o.bukti;
      Object.assign(o, {metode: metode, jumlah: jumlah, status: 'Menunggu verifikasi', bukti: fileId || o.bukti,
        catatan: [o.catatan, potongTeks(req.catatan, 300)].filter(String).join(' | ').slice(0, 600)});
      tulisBaris(sh, r, o);
      if (fileId && lama && lama !== fileId) { try { DriveApp.getFileById(lama).setTrashed(true); } catch (e) {} }
    } else {
      o = {id: Utilities.getUuid().slice(0, 8), waktu: new Date(), no: no, nama: nama, wa: wa, metode: metode, jumlah: jumlah, rincian: '',
        status: 'Menunggu verifikasi', bukti: fileId, catatan: potongTeks(req.catatan, 300), sumber: 'Konfirmasi pembeli'};
      tulisBaris(sh, sh.getLastRow() + 1, o);
    }
    kirimNotifBayar('Bukti bayar ' + metode + ' Rp ' + jumlah.toLocaleString('id-ID') + (no ? ' (' + no + ')' : ''), o, 'Pembeli mengirim bukti pembayaran. Cek mutasi rekening / aplikasi QRIS, lalu tandai Lunas di menu Pemasukan online.');
    return {no: no, terkirim: true};
  } finally { lock.releaseLock(); }
}

// ===== Ongkir & pesanan: dihitung di server =====
// Tarif ongkir disimpan di Script Properties ("ongkir") dan diatur dari menu "Aturan ongkir" di aplikasi.
// Harga barang selalu diambil dari spreadsheet produk, angka dari browser tidak dipakai.
const ONGKIR_BAWAAN = {
  menitBayar: 30,           // batas waktu bayar pesanan (menit)
  kodeUnik: false,          // tambah Rp1-99 (opsional); pencocokan utama memakai kode pembayaran Q/B/M/T
  toko: {lat: -5.1050284, lng: 105.6593502},
  lokal: {aktif: true, nama: 'Kurir lokal / ojek online', minimal: 10000, kmMinimal: 4, perKm: 2500, maksKm: 40, faktorJalan: 1.35, pembulatan: 1000},
  ekspedisi: {aktif: true, nama: 'Ekspedisi reguler (JNE / J&T / SiCepat)', beratMin: 1, pembulatan: 500, zona: [
    {id: 'z1', nama: 'Bandar Lampung / Lampung Selatan', perKg: 10000, hari: '1–2', aktif: true},
    {id: 'z2', nama: 'Lampung (kabupaten/kota lain)', perKg: 13000, hari: '2–3', aktif: true},
    {id: 'z3', nama: 'DKI Jakarta / Banten', perKg: 17000, hari: '2–3', aktif: true},
    {id: 'z4', nama: 'Jawa Barat', perKg: 20000, hari: '2–4', aktif: true},
    {id: 'z5', nama: 'Sumatera Selatan / Bengkulu / Jambi', perKg: 21000, hari: '2–4', aktif: true},
    {id: 'z6', nama: 'Jawa Tengah / DI Yogyakarta', perKg: 25000, hari: '3–5', aktif: true},
    {id: 'z7', nama: 'Jawa Timur', perKg: 27000, hari: '3–5', aktif: true},
    {id: 'z8', nama: 'Sumbar / Riau / Kepri / Bangka Belitung', perKg: 31000, hari: '3–5', aktif: true},
    {id: 'z9', nama: 'Sumatera Utara / Aceh', perKg: 37500, hari: '3–6', aktif: true},
    {id: 'z10', nama: 'Bali / NTB', perKg: 40000, hari: '3–6', aktif: true},
    {id: 'z11', nama: 'Kalimantan', perKg: 51500, hari: '3–7', aktif: true},
    {id: 'z12', nama: 'NTT', perKg: 57500, hari: '4–7', aktif: true},
    {id: 'z13', nama: 'Sulawesi', perKg: 62500, hari: '4–8', aktif: true},
    {id: 'z14', nama: 'Maluku / Maluku Utara', perKg: 90000, hari: '5–10', aktif: true},
    {id: 'z15', nama: 'Papua', perKg: 125000, hari: '6–14', aktif: true},
  ]},
  // Potongan ongkir. Urutan: subsidi -> gratis ongkir. Jumlah semua potongan dibatasi
  // batasMargin % dari margin kotor pesanan (harga jual - harga beli), jadi toko tidak rugi karena ongkir.
  // Ongkir final (diisi penjual setelah tahu ongkir sebenarnya)
  selisih: {ambang: 5000, jamTagihan: 24, hariVoucher: 90, minKembali: 1000},
  // Harga lusin & grosir: potongan % per barang menurut jumlah. Hanya untuk barang yang harga belinya terisi,
  // dan hanya kalau setelah dipotong harga per pcs masih >= harga beli + minMargin % (toko tidak rugi).
  grosir: {aktif: true, lusinMin: 12, lusinPersen: 5, grosirMin: 36, grosirPersen: 10, minMargin: 5},
  // Promo hari tertentu (hari: 0 = Minggu … 5 = Jumat … 6 = Sabtu, waktu WIB). "Hingga" persen: per barang dibatasi
  // pengaman margin yang sama dengan grosir. gabungGrosir false = barang berharga lusin/grosir memakai potongan yang lebih besar saja.
  hariPromo: {aktif: true, nama: 'Jumat Berkah', hari: [5], persen: 5, minBelanja: 50000, maks: 25000, gabungGrosir: false},
  promo: {
    batasMargin: 30,
    subsidi: {aktif: false, jenis: 'tetap', nilai: 5000, maks: 10000, lokal: true, ekspedisi: true},
    gratis: {aktif: true, minBelanja: 150000, maksPotongan: 20000, lokal: true, ekspedisi: true},
  },
};
const angkaOk = (v, min, maks, bawaan) => { const n = Number(v); return isNaN(n) || v === '' || v == null ? bawaan : Math.max(min, Math.min(maks, n)); };
function bacaOngkir() {
  let c = null;
  try { c = JSON.parse(PropertiesService.getScriptProperties().getProperty('ongkir') || 'null'); } catch (e) {}
  return rapikanOngkir(c || ONGKIR_BAWAAN);
}
function rapikanOngkir(c) {
  const B = ONGKIR_BAWAAN, L = c.lokal || {}, E = c.ekspedisi || {}, T = c.toko || {};
  const P = c.promo || B.promo, PS = P.subsidi || B.promo.subsidi, PG = P.gratis || B.promo.gratis, BS = B.promo.subsidi, BG = B.promo.gratis;
  const zona = (Array.isArray(E.zona) ? E.zona : B.ekspedisi.zona).slice(0, 40).map((z, i) => ({
    id: /^[\w-]{1,20}$/.test(z.id || '') ? z.id : 'z' + Date.now().toString(36) + i,
    nama: potongTeks(z.nama, 60) || 'Zona ' + (i + 1), perKg: Math.round(angkaOk(z.perKg, 0, 1e7, 0)), hari: potongTeks(z.hari, 12), aktif: z.aktif !== false,
  })).filter(z => z.nama);
  return {
    menitBayar: Math.round(angkaOk(c.menitBayar, 5, 1440, B.menitBayar)), kodeUnik: c.kodeUnik === undefined ? B.kodeUnik : c.kodeUnik !== false,
    toko: {lat: angkaOk(T.lat, -90, 90, B.toko.lat), lng: angkaOk(T.lng, -180, 180, B.toko.lng)},
    lokal: {aktif: L.aktif !== false, nama: potongTeks(L.nama, 60) || B.lokal.nama, minimal: Math.round(angkaOk(L.minimal, 0, 1e7, B.lokal.minimal)),
      kmMinimal: angkaOk(L.kmMinimal, 0, 500, B.lokal.kmMinimal), perKm: Math.round(angkaOk(L.perKm, 0, 1e6, B.lokal.perKm)),
      maksKm: angkaOk(L.maksKm, 1, 1000, B.lokal.maksKm), faktorJalan: angkaOk(L.faktorJalan, 1, 3, B.lokal.faktorJalan), pembulatan: Math.round(angkaOk(L.pembulatan, 1, 100000, B.lokal.pembulatan))},
    ekspedisi: {aktif: E.aktif !== false, nama: potongTeks(E.nama, 60) || B.ekspedisi.nama, beratMin: angkaOk(E.beratMin, 0.1, 100, B.ekspedisi.beratMin),
      pembulatan: Math.round(angkaOk(E.pembulatan, 1, 100000, B.ekspedisi.pembulatan)), zona: zona},
    grosir: (() => { const G = c.grosir || B.grosir, BG = B.grosir, lMin = Math.round(angkaOk(G.lusinMin, 2, 999, BG.lusinMin));
      return {aktif: G.aktif !== false, lusinMin: lMin, lusinPersen: angkaOk(G.lusinPersen, 0, 30, BG.lusinPersen),
        grosirMin: Math.max(lMin + 1, Math.round(angkaOk(G.grosirMin, 3, 9999, BG.grosirMin))), grosirPersen: angkaOk(G.grosirPersen, 0, 30, BG.grosirPersen),
        minMargin: angkaOk(G.minMargin, 0, 100, BG.minMargin)}; })(),
    hariPromo: (() => { const H = c.hariPromo || B.hariPromo, BH = B.hariPromo;
      const hari = (Array.isArray(H.hari) ? H.hari : BH.hari).map(Number).filter((d, i, a) => d >= 0 && d <= 6 && Math.floor(d) === d && a.indexOf(d) === i).sort();
      return {aktif: H.aktif !== false, nama: potongTeks(H.nama, 40) || BH.nama, hari: hari, persen: angkaOk(H.persen, 0, 30, BH.persen),
        minBelanja: Math.round(angkaOk(H.minBelanja, 0, 1e9, BH.minBelanja)), maks: Math.round(angkaOk(H.maks, 0, 1e8, BH.maks)), gabungGrosir: H.gabungGrosir === true}; })(),
    selisih: (() => { const X = c.selisih || {}, BX = B.selisih; return {ambang: Math.round(angkaOk(X.ambang, 0, 1e7, BX.ambang)),
      jamTagihan: Math.round(angkaOk(X.jamTagihan, 1, 720, BX.jamTagihan)), hariVoucher: Math.round(angkaOk(X.hariVoucher, 1, 3650, BX.hariVoucher)),
      minKembali: Math.round(angkaOk(X.minKembali, 0, 1e7, BX.minKembali))}; })(),
    promo: {
      batasMargin: angkaOk(P.batasMargin, 0, 100, B.promo.batasMargin),
      subsidi: {aktif: PS.aktif === true, jenis: PS.jenis === 'persen' ? 'persen' : 'tetap',
        nilai: angkaOk(PS.nilai, 0, PS.jenis === 'persen' ? 100 : 1e7, BS.nilai), maks: Math.round(angkaOk(PS.maks, 0, 1e7, BS.maks)),
        lokal: PS.lokal !== false, ekspedisi: PS.ekspedisi !== false},
      gratis: {aktif: PG.aktif !== false, minBelanja: Math.round(angkaOk(PG.minBelanja, 0, 1e9, BG.minBelanja)),
        maksPotongan: Math.round(angkaOk(PG.maksPotongan, 0, 1e7, BG.maksPotongan)), lokal: PG.lokal !== false, ekspedisi: PG.ekspedisi !== false},
    },
  };
}
function simpanOngkir(c) {
  const r = rapikanOngkir(c);
  PropertiesService.getScriptProperties().setProperty('ongkir', JSON.stringify(r));
  return r;
}
// Data untuk katalog (tanpa tarif internal)
function opsiOngkirPublik() {
  const c = bacaOngkir();
  return {menitBayar: c.menitBayar, kodeUnik: c.kodeUnik,
    lokal: {aktif: c.lokal.aktif, nama: c.lokal.nama, maksKm: c.lokal.maksKm},
    ekspedisi: {aktif: c.ekspedisi.aktif, nama: c.ekspedisi.nama, zona: c.ekspedisi.zona.filter(z => z.aktif).map(z => ({id: z.id, nama: z.nama, hari: z.hari}))},
    voucher: adaVoucherAktif(),
    hariPromo: promoPublik(c.hariPromo),
    grosir: c.grosir.aktif ? {lusinMin: c.grosir.lusinMin, lusinPersen: c.grosir.lusinPersen, grosirMin: c.grosir.grosirMin, grosirPersen: c.grosir.grosirPersen} : null,
    gratis: c.promo.gratis.aktif && c.promo.batasMargin > 0 ? {minBelanja: c.promo.gratis.minBelanja, maksPotongan: c.promo.gratis.maksPotongan, lokal: c.promo.gratis.lokal, ekspedisi: c.promo.gratis.ekspedisi} : null};
}
// Perkiraan berat (kg) per barang dari nama/jenis (sama dengan katalog)
function beratBarangServer(r) {
  const t = (r.nama + ' ' + r.jenis).toLowerCase();
  let m = t.match(/(\d+(?:[.,]\d+)?)\s*(?:l|lt|ltr|liter)\b/);
  if (m) return parseFloat(m[1].replace(',', '.')) * 0.9 + 0.15;
  m = t.match(/(\d+)\s*ml\b/);
  if (m) return parseInt(m[1], 10) / 1000 * 0.9 + 0.1;
  const aturan = [[/\b(accu|aki)\b/, 2.5], [/ban dalam/, 0.35], [/\bban\b/, 1.6], [/gear set|gir set|paket|rantai/, 1.4], [/\b(gear|gir)\b/, 0.6],
    [/pilox|pilok|semprot|aerosol/, 0.4], [/\boli\b/, 1], [/kabel/, 1], [/kampas|filter/, 0.3], [/mcb/, 0.2],
    [/lampu|bohlam|led/, 0.15], [/saklar|fitting|stop ?kontak|steker|colokan/, 0.15], [/busi/, 0.08]];
  for (let i = 0; i < aturan.length; i++) if (aturan[i][0].test(t)) return aturan[i][1];
  return 0.5;
}
function batasEkspedisiServer(r) {
  const t = (r.nama + ' ' + r.jenis).toLowerCase();
  if (/pilox|pilok|semprot|aerosol/.test(t)) return 'cat semprot (aerosol)';
  if (/\b(accu|aki)\b/.test(t)) return 'aki';
  return '';
}
function katalogUntukHitung(segar) {
  const cache = CacheService.getScriptCache();
  if (!segar) { const c = cache.get('katalog-hitung'); if (c) { try { return JSON.parse(c); } catch (e) {} } }
  const k = bacaBarang(), semua = [].concat.apply([], Object.keys(k).map(s => k[s])).filter(r => r.nama); // termasuk harga beli: hanya dipakai di server
  try { cache.put('katalog-hitung', JSON.stringify(semua), 60); } catch (e) {}
  return semua;
}
// Potongan lusin / grosir yang boleh untuk satu barang: {l: % lusin, g: % grosir}.
// Tingkat yang membuat harga per pcs < harga beli + minMargin % tidak diberikan (grosir turun ke % lusin bila itu masih aman).
function diskonGrosir(r, G) {
  if (!G || !G.aktif) return {l: 0, g: 0};
  const beli = Number(r.beli), jual = Number(r.jual);
  if (!(beli > 0) || !(jual > 0)) return {l: 0, g: 0};
  const aman = p => p > 0 && jual * (1 - p / 100) >= beli * (1 + G.minMargin / 100);
  const l = aman(G.lusinPersen) ? G.lusinPersen : 0;
  return {l: l, g: aman(G.grosirPersen) ? G.grosirPersen : l};
}
// Hari ini (0 = Minggu … 6 = Sabtu) menurut WIB (UTC+7, tanpa jam musim panas)
function hariWIB() { return new Date(Date.now() + 7 * 3600000).getUTCDay(); }
const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
function promoPublik(H) {
  if (!H || !H.aktif || !H.hari.length || !(H.persen > 0)) return null;
  return {nama: H.nama, hari: H.hari, namaHari: H.hari.map(d => NAMA_HARI[d]), persen: H.persen, minBelanja: H.minBelanja, maks: H.maks, hariIni: H.hari.indexOf(hariWIB()) >= 0};
}
// Potongan promo hari ini, dibagi per barang (b.jumlah ikut turun, jadi refund per barang tetap tepat).
// Per barang dibatasi: harga setelah semua potongan >= harga beli + minMargin %. Harga beli kosong = tanpa potongan.
function terapkanPromoHari(barang, c) {
  const H = c.hariPromo, P = promoPublik(H);
  if (!P || !P.hariIni) return null;
  const sebelum = barang.reduce((s, b) => s + b.jumlah, 0);
  if (sebelum < H.minBelanja) return {nama: H.nama, persen: H.persen, nilai: 0, kurang: H.minBelanja - sebelum};
  const m = c.grosir ? c.grosir.minMargin : 5;
  const mentah = barang.map(b => {
    if (!(b.beli > 0)) return 0;
    const asli = b.harga * b.q;
    // tanpa digabung: barang lusin/grosir hanya mendapat selisih % bila promo lebih besar
    const n = H.gabungGrosir ? b.jumlah * H.persen / 100 : Math.max(0, asli * (H.persen - (b.persen || 0)) / 100);
    return Math.max(0, Math.min(n, b.jumlah - b.beli * b.q * (1 + m / 100)));
  });
  const total = mentah.reduce((s, x) => s + x, 0), skala = H.maks > 0 && total > H.maks ? H.maks / total : 1;
  let nilai = 0;
  barang.forEach((b, i) => {
    const n = Math.floor(mentah[i] * skala / 100) * 100;
    if (n > 0) { b.jumlah -= n; b.hari = n; nilai += n; }
  });
  return {nama: H.nama, persen: H.persen, nilai: nilai};
}
// Barang yang kolom Stok-nya masih kosong hanya boleh dipesan maksimal sekian per pesanan.
const MAKS_TANPA_STOK = 3;
const rupiah = n => 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
const bulatKe = (n, ke) => Math.round(n / ke) * ke;
// Hitung rincian pesanan. Error = input pembeli kurang/salah; perluCek = ongkir tidak bisa dihitung otomatis.
function hitungDasar(req, pakaiCache) {
  const c = bacaOngkir(), katalog = katalogUntukHitung(!pakaiCache);
  const daftar = Array.isArray(req.items) ? req.items.slice(0, 60) : [];
  if (!daftar.length) throw new Error('Keranjang masih kosong.');
  const barang = [];
  daftar.forEach(x => {
    const q = Math.floor(Number(x.q) || 0), id = potongTeks(x.id, 40), nama = potongTeks(x.nama, 150);
    if (q < 1 || q > 999) throw new Error('Jumlah barang tidak valid.');
    const r = katalog.find(b => id && String(b.id) === id && (!nama || b.nama === nama)) || katalog.find(b => b.nama === nama);
    if (!r) throw new Error('"' + (nama || id) + '" sudah tidak ada di katalog. Hapus dari keranjang lalu coba lagi.');
    const harga = Number(r.jual);
    if (r.jual === '' || r.jual == null || isNaN(harga) || harga <= 0) throw new Error('Harga "' + r.nama + '" belum tersedia. Tanyakan ke toko lewat WhatsApp.');
    if (r.stok !== '' && r.stok != null && !isNaN(Number(r.stok)) && q > Number(r.stok)) throw new Error('Stok "' + r.nama + '" tinggal ' + Number(r.stok) + '.');
    if ((r.stok === '' || r.stok == null || isNaN(Number(r.stok))) && q > MAKS_TANPA_STOK) throw new Error('"' + r.nama + '" maksimal ' + MAKS_TANPA_STOK + ' per pesanan (stok sedang dicek toko).');
    const d = diskonGrosir(r, c.grosir), G = c.grosir;
    const tingkat = q >= G.grosirMin && d.g ? ['Grosir', d.g] : q >= G.lusinMin && d.l ? ['Lusin', d.l] : null;
    const asli = harga * q, potong = tingkat ? Math.floor(asli * tingkat[1] / 100 / 100) * 100 : 0;
    const b = {id: r.id, nama: r.nama, jenis: r.jenis, harga: harga, beli: Number(r.beli) || 0, q: q, jumlah: asli - potong};
    if (potong > 0) { b.asli = asli; b.potong = potong; b.tingkat = tingkat[0]; b.persen = tingkat[1]; }
    barang.push(b);
  });
  const promoHari = terapkanPromoHari(barang, c);
  const subtotal = barang.reduce((s, b) => s + b.jumlah, 0);
  const berat = barang.reduce((s, b) => s + beratBarangServer(b) * b.q, 0);
  const out = {barang: barang.map(b => { const x = {id: b.id, nama: b.nama, harga: b.harga, q: b.q, jumlah: b.jumlah};
      if (b.potong) { x.asli = b.asli; x.potong = b.potong; x.tingkat = b.tingkat; x.persen = b.persen; }
      if (b.hari) { x.asli = b.harga * b.q; x.hari = b.hari; } return x; }), subtotal: subtotal,
    promoHari: promoHari,
    potonganGrosir: barang.reduce((s, b) => s + (b.potong || 0), 0),
    berat: Math.round(berat * 100) / 100, kirim: '', ongkir: 0, ongkirKet: '', perluCek: false, alasan: '', total: subtotal};
  // margin kotor (rahasia, tidak ikut dikirim ke pembeli karena tidak enumerable)
  Object.defineProperty(out, '_margin', {value: barang.reduce((s, b) => s + marginBaris(b), 0), enumerable: false});
  const kirim = ['ambil', 'lokal', 'ekspedisi'].indexOf(req.kirim) >= 0 ? req.kirim : 'ambil';
  out.kirim = kirim;
  const perluCek = alasan => { out.perluCek = true; out.alasan = alasan; out.ongkir = null; out.total = subtotal; return out; };
  if (kirim === 'ambil') { out.ongkirKet = 'Ambil di toko'; return out; }
  if (kirim === 'lokal') {
    const L = c.lokal;
    if (!L.aktif) return perluCek('Kurir lokal sedang tidak tersedia.');
    let km = Number(String(req.km == null ? '' : req.km).replace(',', '.'));
    const lat = Number(req.lat), lng = Number(req.lng);
    if (req.lat != null && req.lng != null && !isNaN(lat) && !isNaN(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      const R = 6371, d = v => v * Math.PI / 180;
      const a = Math.pow(Math.sin(d(lat - c.toko.lat) / 2), 2) + Math.cos(d(c.toko.lat)) * Math.cos(d(lat)) * Math.pow(Math.sin(d(lng - c.toko.lng) / 2), 2);
      km = 2 * R * Math.asin(Math.sqrt(a)) * L.faktorJalan;
    }
    if (!(km > 0)) throw new Error('Isi jarak dari toko atau ketuk "Pakai lokasi saya".');
    km = Math.round(km * 10) / 10;
    out.km = km;
    if (km > L.maksKm) return perluCek('Jarak ±' + Math.round(km) + ' km di luar jangkauan kurir lokal (maks. ' + L.maksKm + ' km).');
    out.ongkir = bulatKe(L.minimal + Math.max(0, Math.ceil(km) - L.kmMinimal) * L.perKm, L.pembulatan);
    out.ongkirKet = L.nama + ' ±' + String(km).replace('.', ',') + ' km';
  } else {
    const E = c.ekspedisi;
    if (!E.aktif) return perluCek('Pengiriman ekspedisi sedang tidak tersedia.');
    if (!req.zona) throw new Error('Pilih provinsi/daerah tujuan.');
    const z = E.zona.find(v => v.id === req.zona);
    if (!z || !z.aktif) return perluCek('Daerah tujuan belum ada di daftar ongkir toko.');
    const terbatas = barang.map(batasEkspedisiServer).filter(String);
    if (terbatas.length) return perluCek('Keranjang berisi ' + terbatas.filter((v, i, a) => a.indexOf(v) === i).join(' dan ') + ' yang biasanya ditolak ekspedisi reguler.');
    const kg = Math.max(E.beratMin, Math.ceil(berat * 1.1 - 0.3));
    out.kg = kg;
    out.ongkir = bulatKe(kg * z.perKg, E.pembulatan);
    out.ongkirKet = E.nama + ' ke ' + z.nama + ' (±' + kg + ' kg' + (z.hari ? ', ' + z.hari + ' hari' : '') + ')';
  }
  // Potongan ongkir (subsidi -> gratis ongkir), dibatasi margin
  const pr = hitungPotongan(c.promo, barang, subtotal, out.ongkir, kirim);
  out.ongkirAsli = out.ongkir;
  out.potongan = pr.total;
  out.promo = pr.daftar;
  out.ongkir = out.ongkirAsli - pr.total;
  if (pr.kurang) out.gratisKurang = pr.kurang;
  out.total = subtotal + out.ongkir;
  return out;
}
// Margin kotor satu baris (setelah potongan lusin/grosir). Tanpa harga beli: dianggap 0 (aman untuk toko).
function marginBaris(b) {
  if (!(b.beli > 0)) return 0;
  const jual = b.jumlah != null ? Number(b.jumlah) : b.harga * b.q;
  return Math.max(0, jual - b.beli * b.q);
}
function hitungPotongan(P, barang, subtotal, ongkir, kirim) {
  const hasil = {total: 0, daftar: [], kurang: 0}, G = P.gratis, S = P.subsidi;
  if (G.aktif && G[kirim] && subtotal < G.minBelanja) hasil.kurang = G.minBelanja - subtotal;
  if (!(ongkir > 0)) return hasil;
  // margin kotor: barang tanpa harga beli dianggap tidak punya margin (aman untuk toko)
  const margin = barang.reduce((s, b) => s + marginBaris(b), 0);
  let sisa = Math.max(0, Math.floor(margin * P.batasMargin / 100)), ong = ongkir;
  const tambah = (nama, n) => { n = Math.floor(Math.min(n, sisa, ong) / 100) * 100; if (n > 0) { hasil.daftar.push({nama: nama, nilai: n}); hasil.total += n; sisa -= n; ong -= n; } };
  if (S.aktif && S[kirim]) tambah('Subsidi ongkir', S.jenis === 'persen' ? Math.min(ongkir * S.nilai / 100, S.maks > 0 ? S.maks : Infinity) : S.nilai);
  if (G.aktif && G[kirim] && subtotal >= G.minBelanja) tambah('Potongan ongkir (belanja ≥ ' + rupiah(G.minBelanja) + ')', G.maksPotongan);
  return hasil;
}
// ===== Voucher =====
// Disimpan di tab "Voucher" (spreadsheet server), diatur dari menu Voucher di aplikasi.
// Pemakaian dihitung dari tab "Pemasukan Online" (kolom voucher + status), jadi selalu cocok dengan pesanan:
// ditahan = pesanan aktif (Belum bayar yang belum lewat batas, Menunggu verifikasi, Perlu dicek penjual),
// terpakai = Lunas, kembali otomatis kalau Kedaluwarsa / Batal / Ditolak.
const KOLOM_VOUCHER = ['kode', 'jenis', 'nilai', 'maks', 'min_belanja', 'kuota', 'per_wa', 'mulai', 'sampai', 'aktif', 'keterangan', 'wa'];
function sheetVoucher() {
  const ss = ssServer();
  let sh = ss.getSheetByName('Voucher');
  if (!sh) {
    sh = ss.insertSheet('Voucher');
    sh.getRange(1, 1, 1, KOLOM_VOUCHER.length).setValues([KOLOM_VOUCHER]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
const tglTeks = v => v instanceof Date ? Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd') : (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '').trim()) ? String(v).trim() : '');
function rapikanVoucher(v) {
  const jenis = v.jenis === 'ongkir' || v.jenis === 'saldo' ? v.jenis : 'persen';
  return {kode: String(v.kode || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20), jenis: jenis,
    nilai: angkaOk(v.nilai, 0, jenis === 'persen' ? 100 : 1e7, 0), maks: Math.round(angkaOk(v.maks, 0, 1e7, 0)),
    min_belanja: Math.round(angkaOk(v.min_belanja, 0, 1e9, 0)), kuota: Math.round(angkaOk(v.kuota, 0, 1e6, 0)), per_wa: Math.round(angkaOk(v.per_wa, 0, 1000, 1)),
    mulai: tglTeks(v.mulai), sampai: tglTeks(v.sampai), aktif: v.aktif === true || v.aktif === 'TRUE' || v.aktif === 'ya', keterangan: potongTeks(v.keterangan, 100), wa: digitWa(v.wa)};
}
function bacaVoucher() {
  const sh = sheetVoucher(), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, KOLOM_VOUCHER.length).getValues().filter(r => r[0] !== '').map(r => {
    const o = {}; KOLOM_VOUCHER.forEach((k, i) => { o[k] = r[i]; }); return rapikanVoucher(o);
  }).filter(v => v.kode);
}
function simpanVoucher(list) {
  const rapi = (Array.isArray(list) ? list : []).slice(0, 200).map(rapikanVoucher).filter(v => v.kode.length >= 3);
  const ada = {};
  rapi.forEach(v => { if (ada[v.kode]) throw new Error('Kode voucher "' + v.kode + '" dipakai dua kali.'); ada[v.kode] = true;
    if (!(v.nilai > 0)) throw new Error('Isi nilai voucher ' + v.kode + '.'); });
  const sh = sheetVoucher(), n = sh.getLastRow();
  if (n >= 2) sh.getRange(2, 1, n - 1, KOLOM_VOUCHER.length).clearContent();
  if (rapi.length) {
    const rg = sh.getRange(2, 1, rapi.length, KOLOM_VOUCHER.length);
    rg.setNumberFormat('@');
    rg.setValues(rapi.map(v => KOLOM_VOUCHER.map(k => k === 'aktif' ? (v.aktif ? 'ya' : 'tidak') : String(v[k] == null ? '' : v[k]))));
  }
}
// Hitung pemakaian voucher dari pesanan
function pakaiVoucher() {
  const sh = sheetBayar(), n = sh.getLastRow(), out = {};
  if (n < 2) return out;
  const iV = KOLOM_BAYAR.indexOf('voucher'), iS = KOLOM_BAYAR.indexOf('status'), iK = KOLOM_BAYAR.indexOf('kadaluarsa'), iW = KOLOM_BAYAR.indexOf('wa'), iP = KOLOM_BAYAR.indexOf('potongan_voucher'), now = Date.now();
  sh.getRange(2, 1, n - 1, KOLOM_BAYAR.length).getValues().forEach(r => {
    const kode = String(r[iV] || '').toUpperCase(); if (!kode) return;
    const st = r[iS], lunas = st === 'Lunas';
    const aktif = lunas || st === 'Menunggu verifikasi' || st === 'Perlu dicek penjual' || (st === 'Belum bayar' && !(r[iK] instanceof Date && r[iK].getTime() < now));
    if (!aktif) return;
    const o = out[kode] = out[kode] || {ditahan: 0, terpakai: 0, potongan: 0, wa: {}};
    if (lunas) { o.terpakai++; o.potongan += Number(r[iP]) || 0; } else o.ditahan++;
    const w = digitWa(r[iW]); if (w) o.wa[w] = (o.wa[w] || 0) + 1;
  });
  return out;
}
function dataVoucherAdmin() {
  const p = pakaiVoucher();
  return bacaVoucher().map(v => { const x = p[v.kode] || {}; return Object.assign(v, {ditahan: x.ditahan || 0, terpakai: x.terpakai || 0, totalPotongan: x.potongan || 0}); });
}
function adaVoucherAktif() {
  const hari = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  try { return bacaVoucher().some(v => v.aktif && (!v.mulai || hari >= v.mulai) && (!v.sampai || hari <= v.sampai)); } catch (e) { return false; }
}
// Cek & hitung voucher untuk pesanan. Melempar Error berisi alasan kalau tidak bisa dipakai.
function terapkanVoucher(h, kode, wa) {
  const v = bacaVoucher().find(x => x.kode === kode);
  const hari = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  if (!v || !v.aktif) throw new Error('Kode voucher tidak ditemukan atau tidak aktif.');
  if (v.mulai && hari < v.mulai) throw new Error('Voucher baru berlaku mulai ' + v.mulai + '.');
  if (v.sampai && hari > v.sampai) throw new Error('Voucher sudah berakhir.');
  if (h.subtotal < v.min_belanja) throw new Error('Voucher berlaku untuk belanja minimal ' + rupiah(v.min_belanja) + '.');
  const p = pakaiVoucher()[kode] || {ditahan: 0, terpakai: 0, wa: {}};
  if (v.kuota > 0 && p.ditahan + p.terpakai >= v.kuota) throw new Error('Kuota voucher sudah habis.');
  const w = digitWa(wa);
  if (v.wa) {
    if (w.length < 9) throw new Error('Isi nomor WhatsApp dulu: voucher ini khusus untuk nomor tertentu.');
    if (w !== v.wa) throw new Error('Voucher ini khusus untuk nomor WhatsApp lain.');
  }
  if (v.jenis === 'saldo') { // kelebihan bayar pembeli: tidak dibatasi margin
    const n = Math.min(v.nilai, h.subtotal - (h.potonganBarang || 0));
    if (p.ditahan + p.terpakai >= Math.max(1, v.kuota)) throw new Error('Voucher ini sudah dipakai.');
    return {kode: v.kode, jenis: 'saldo', nilai: Math.round(n), penuh: Math.round(n), dibatasi: false, nama: 'Voucher ' + v.kode + ' (saldo)'};
  }
  if (v.per_wa > 0 && w.length >= 9 && (p.wa[w] || 0) >= v.per_wa) throw new Error('Voucher ini sudah dipakai nomor WA kamu (maks. ' + v.per_wa + ' kali).');
  let n;
  if (v.jenis === 'ongkir') {
    if (h.kirim === 'ambil') throw new Error('Voucher ongkir tidak berlaku untuk ambil di toko.');
    if (h.perluCek) throw new Error('Voucher ongkir bisa dipakai setelah ongkir dicek penjual. Sebutkan kodenya di WhatsApp.');
    n = Math.min(v.nilai, h.ongkir);
  } else {
    n = h.subtotal * v.nilai / 100;
    if (v.maks > 0) n = Math.min(n, v.maks);
  }
  // dibatasi sisa % margin setelah potongan ongkir lain
  const c = bacaOngkir(), sisa = Math.max(0, Math.floor(h._margin * c.promo.batasMargin / 100) - (h.potongan || 0));
  const penuh = Math.floor(n / 100) * 100, pot = Math.floor(Math.min(n, sisa) / 100) * 100;
  if (pot <= 0) throw new Error(penuh > 0 ? 'Voucher tidak bisa dipakai untuk barang di keranjang ini.' : 'Voucher tidak memberi potongan untuk pesanan ini.');
  return {kode: v.kode, jenis: v.jenis, nilai: pot, penuh: penuh, dibatasi: pot < penuh,
    nama: 'Voucher ' + v.kode + (v.jenis === 'ongkir' ? ' (ongkir)' : ' (' + String(v.nilai).replace('.', ',') + '% belanja)')};
}
function hitungPesanan(req, pakaiCache) {
  const h = hitungDasar(req, pakaiCache);
  h.potonganBarang = 0;
  const kode = String(req.voucher || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);
  if (!kode) return h;
  try {
    const v = terapkanVoucher(h, kode, req.wa);
    h.voucher = v;
    h.promo = (h.promo || []).concat([{nama: v.nama, nilai: v.nilai, voucher: true}]);
    if (v.jenis === 'ongkir') h.ongkir -= v.nilai; else h.potonganBarang = v.nilai;
    h.total = h.subtotal - h.potonganBarang + (h.perluCek ? 0 : h.ongkir);
  } catch (e) { h.voucherError = e.message; }
  return h;
}

// ===== Ongkir final, tagihan selisih, voucher kelebihan bayar =====
const tokenBaru = () => Utilities.getUuid().replace(/-/g, '').slice(0, 16);
const AKTIF_BELUM_BAYAR = ['Perlu dicek penjual', 'Belum bayar', 'Kedaluwarsa'];
function ongkirFinal(id, nilai) {
  const final = Math.round(Number(nilai));
  if (!(final >= 0) || String(nilai).trim() === '') throw new Error('Isi ongkir sebenarnya (Rp).');
  const c = bacaOngkir(), X = c.selisih, sh = sheetBayar();
  kedaluwarsakan(sh);
  const r = barisBayar(sh, 'id', id);
  if (r < 0) throw new Error('Pesanan tidak ditemukan.');
  const o = bacaBaris(sh, r);
  if (o.induk) throw new Error('Ini tagihan selisih. Ongkir final diisi di pesanan utamanya.');
  if (o.kirim !== 'lokal' && o.kirim !== 'ekspedisi') throw new Error('Ongkir final hanya untuk pesanan yang dikirim (kurir lokal / ekspedisi).');
  if (o.ongkir_final !== '' && o.ongkir_final != null && AKTIF_BELUM_BAYAR.indexOf(o.status) < 0) throw new Error('Ongkir final pesanan ini sudah dicatat.');
  const subtotal = Number(o.subtotal) || 0, potV = Number(o.potongan_voucher) || 0, tz = Session.getScriptTimeZone();
  // A. Belum dibayar (perlu dicek / belum bayar / kedaluwarsa): total diperbarui, link bayar baru
  if (AKTIF_BELUM_BAYAR.indexOf(o.status) >= 0) {
    let barang = []; try { barang = JSON.parse(o.barang || '[]'); } catch (e) {}
    const kat = katalogUntukHitung(true);
    barang.forEach(b => { const k = kat.find(x => (b.id && String(x.id) === String(b.id)) || x.nama === b.nama); b.beli = k ? Number(k.beli) || 0 : 0; });
    const pr = hitungPotongan(c.promo, barang, subtotal, final, o.kirim);
    const dasar = Math.max(0, subtotal + final - pr.total - potV);
    o.status = 'Belum bayar'; // dulu, supaya kode unik baris ini sendiri tidak dihitung
    const kode = c.kodeUnik && o.metode !== 'Tunai' ? pilihKodeUnik(sh, dasar) : 0;
    const lama = Number(o.jumlah) || 0;
    o.ongkir_final = final; o.potongan = pr.total || ''; o.promo = pr.daftar.map(x => x.nama + ' ' + x.nilai).concat(o.voucher ? [o.voucher + ' ' + potV] : []).join('; ');
    o.kode_unik = kode || ''; o.jumlah = dasar + kode; o.token = o.token || tokenBaru();
    o.kadaluarsa = new Date(Date.now() + X.jamTagihan * 3600000);
    o.rincian = String(o.rincian || '') + '\n— Ongkir final ' + rupiah(final) + (pr.total ? ', ' + pr.daftar.map(x => x.nama + ' -' + rupiah(x.nilai)).join(', ') : '') +
      (kode ? ', kode unik ' + rupiah(kode) : '') + ' → total ' + rupiah(o.jumlah) + ' (sebelumnya ' + rupiah(lama) + ')';
    tulisBaris(sh, r, o);
    return {jenis: 'revisi', no: o.no, token: o.token, jumlah: o.jumlah, ongkir: final, potongan: pr.total, kadaluarsa: o.kadaluarsa.toISOString(), jam: X.jamTagihan, nama: o.nama, wa: o.wa};
  }
  if (o.status !== 'Lunas' && o.status !== 'Menunggu verifikasi') throw new Error('Pesanan berstatus "' + o.status + '", ongkir final tidak bisa dicatat.');
  // B. Sudah dibayar: bandingkan dengan ongkir yang dihitung saat pesanan dibuat
  const asli = Number(o.ongkir) || 0, selisih = final - asli;
  o.ongkir_final = final;
  const hasil = {ongkir: final, ongkirAsli: asli, selisih: selisih, no: o.no, nama: o.nama, wa: o.wa};
  if (selisih >= X.ambang && selisih > 0) {
    const t = {id: Utilities.getUuid().slice(0, 8), waktu: new Date(), no: o.no + '-S', nama: o.nama, wa: o.wa, metode: o.metode === 'Tunai' ? 'QRIS' : o.metode,
      status: 'Belum bayar', bukti: '', catatan: '', sumber: 'Tagihan selisih ongkir', kirim: o.kirim, subtotal: 0, ongkir: selisih, induk: o.no, token: tokenBaru()};
    for (let i = 2; barisBayar(sh, 'no', t.no) >= 0; i++) t.no = o.no + '-S' + i;
    const kode = c.kodeUnik ? pilihKodeUnik(sh, selisih) : 0;
    t.kode_unik = kode || ''; t.jumlah = selisih + kode;
    t.kadaluarsa = new Date(Date.now() + X.jamTagihan * 3600000);
    t.rincian = 'Selisih ongkir pesanan ' + o.no + '\nOngkir sebenarnya ' + rupiah(final) + ' - sudah dihitung ' + rupiah(asli) + ' = ' + rupiah(selisih) + (kode ? '\nKode unik ' + rupiah(kode) : '');
    tulisBaris(sh, sh.getLastRow() + 1, t);
    o.rincian = String(o.rincian || '') + '\n— Ongkir final ' + rupiah(final) + ': tagihan selisih ' + t.no + ' ' + rupiah(t.jumlah);
    tulisBaris(sh, r, o);
    return Object.assign(hasil, {jenis: 'tagihan', no: t.no, induk: o.no, token: t.token, jumlah: t.jumlah, kadaluarsa: t.kadaluarsa.toISOString(), jam: X.jamTagihan});
  }
  if (selisih > 0) {
    o.rincian = String(o.rincian || '') + '\n— Ongkir final ' + rupiah(final) + ': selisih ' + rupiah(selisih) + ' ditanggung toko';
    tulisBaris(sh, r, o);
    return Object.assign(hasil, {jenis: 'ditanggung'});
  }
  const lebih = Math.floor(-selisih / 100) * 100;
  if (lebih > 0 && lebih >= X.minKembali && digitWa(o.wa).length >= 9) {
    const vs = bacaVoucher();
    let kode; do { kode = 'KB' + Math.random().toString(36).slice(2, 7).toUpperCase(); } while (vs.some(v => v.kode === kode));
    const sampai = Utilities.formatDate(new Date(Date.now() + X.hariVoucher * 86400000), tz, 'yyyy-MM-dd');
    simpanVoucher(vs.concat([{kode: kode, jenis: 'saldo', nilai: lebih, kuota: 1, per_wa: 1, mulai: '', sampai: sampai, aktif: true,
      keterangan: 'Kelebihan ongkir ' + o.no, wa: o.wa}]));
    o.rincian = String(o.rincian || '') + '\n— Ongkir final ' + rupiah(final) + ': kelebihan ' + rupiah(lebih) + ' jadi voucher ' + kode + ' (s/d ' + sampai + ')';
    tulisBaris(sh, r, o);
    return Object.assign(hasil, {jenis: 'voucher', voucher: {kode: kode, nilai: lebih, sampai: sampai}});
  }
  o.rincian = String(o.rincian || '') + '\n— Ongkir final ' + rupiah(final) + (selisih ? ' (selisih ' + rupiah(selisih) + ', di bawah batas pengembalian)' : ' (sesuai)');
  tulisBaris(sh, r, o);
  return Object.assign(hasil, {jenis: 'sama'});
}
// Pembeli membuka link bayar (no + token rahasia dari penjual)
function lihatTagihan(req) {
  batasPublik('tgh', 60);
  const no = potongTeks(req.no, 30).toUpperCase(), t = potongTeks(req.t, 40);
  const sh = sheetBayar();
  kedaluwarsakan(sh);
  const r = no ? barisBayar(sh, 'no', no) : -1;
  const o = r > 0 ? bacaBaris(sh, r) : null;
  if (!o || !o.token || String(o.token) !== t) throw new Error('Link pembayaran tidak valid. Minta link baru ke penjual.');
  return {no: o.no, nama: o.nama, status: o.status, total: Number(o.jumlah) || 0, kodeUnik: Number(o.kode_unik) || 0, metode: o.metode,
    rincian: String(o.rincian || ''), induk: o.induk || '', kadaluarsa: o.kadaluarsa instanceof Date ? o.kadaluarsa.toISOString() : ''};
}

// Kode pembayaran = nomor pesanan dengan awalan metode: Q (QRIS), B (BRI), M (Mandiri), T (Tunai).
// Pembeli menulisnya di berita transfer / menyebutnya saat kirim bukti, penjual mencocokkan di Pemasukan online.
const AWALAN_METODE = {QRIS: 'Q', BRI: 'B', Mandiri: 'M', Tunai: 'T'};
const POLA_NO = /^(GG|Q|B|M|T)-[\w-]{4,26}$/;
function nomorPesananServer(sh, metode) {
  const tz = Session.getScriptTimeZone(), now = new Date();
  for (let i = 0; i < 20; i++) {
    const no = (AWALAN_METODE[metode] || 'GG') + '-' + Utilities.formatDate(now, tz, 'ddMM-HHmm') + '-' + Math.random().toString(36).slice(2, 5).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
    if (barisBayar(sh, 'no', no) < 0) return no;
  }
  throw new Error('Gagal membuat nomor pesanan, coba lagi.');
}
// Kode unik 1-99 yang belum dipakai pesanan lain yang sedang menunggu bayar dengan total sama
function pilihKodeUnik(sh, dasar) {
  const n = sh.getLastRow(), dipakai = {};
  if (n >= 2) {
    const iS = KOLOM_BAYAR.indexOf('status'), iJ = KOLOM_BAYAR.indexOf('jumlah');
    sh.getRange(2, 1, n - 1, KOLOM_BAYAR.length).getValues().forEach(r => { if (r[iS] === 'Belum bayar') dipakai[Number(r[iJ])] = true; });
  }
  const acak = [];
  for (let k = 1; k <= 99; k++) acak.push(k);
  acak.sort(() => Math.random() - 0.5);
  for (let i = 0; i < acak.length; i++) if (!dipakai[dasar + acak[i]]) return acak[i];
  return acak[0];
}
const METODE_PESAN = {qris: 'QRIS', bri: 'BRI', mandiri: 'Mandiri', tunai: 'Tunai'};
function buatPesanan(req) {
  if (req.hp) return {};
  batasPublik('psn', 20);
  const nama = potongTeks(req.nama, 60), wa = potongTeks(req.wa, 20), alamat = potongTeks(req.alamat, 300);
  if (nama.length < 2) throw new Error('Isi nama pemesan.');
  if (digitWa(wa).length < 9) throw new Error('Isi nomor WhatsApp yang benar.');
  const metode = METODE_PESAN[req.metode];
  if (!metode) throw new Error('Pilih metode pembayaran.');
  if (req.kirim && req.kirim !== 'ambil' && alamat.length < 8) throw new Error('Isi alamat pengiriman lengkap.');
  if (metode === 'Tunai' && req.kirim && req.kirim !== 'ambil') throw new Error('Bayar tunai hanya untuk pesanan yang diambil di toko.');
  const c = bacaOngkir();
  // Dihitung di dalam kunci: kuota voucher tidak bisa direbut dua pesanan sekaligus
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = sheetBayar();
    kedaluwarsakan(sh);
    const h = hitungPesanan(req, false);
    if (h.voucherError) throw new Error('Voucher: ' + h.voucherError);
    cekStokDitahan(sh, h.barang, c.menitBayar);
    const no = nomorPesananServer(sh, metode);
    const tunai = metode === 'Tunai';
    const kode = !h.perluCek && !tunai && c.kodeUnik ? pilihKodeUnik(sh, h.total) : 0;
    const total = h.total + kode;
    const kadaluarsa = h.perluCek || tunai ? '' : new Date(Date.now() + c.menitBayar * 60000);
    const status = h.perluCek ? 'Perlu dicek penjual' : 'Belum bayar';
    // Titik lokasi pembeli (dari tombol "Pakai lokasi saya", kurir lokal) untuk link Google Maps kurir
    const lat = Number(req.lat), lng = Number(req.lng);
    const lokasi = h.kirim === 'lokal' && req.lat != null && req.lng != null && req.lat !== '' && req.lng !== '' && isFinite(lat) && isFinite(lng) &&
      Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? lat.toFixed(6) + ',' + lng.toFixed(6) : '';
    const rincian = h.barang.map(b => b.nama + ' x' + b.q + ' = ' + rupiah(b.jumlah) + (b.potong ? ' (harga ' + b.tingkat.toLowerCase() + ' -' + b.persen + '%, hemat ' + rupiah(b.potong) + ')' : '') + (b.hari ? ' (' + h.promoHari.nama + ' -' + rupiah(b.hari) + ')' : '')).join('\n') + '\nSubtotal ' + rupiah(h.subtotal) +
      '\n' + (h.perluCek ? 'Ongkir perlu dicek: ' + h.alasan : (h.kirim === 'ambil' ? 'Ambil di toko' : h.ongkirKet + ' = ' + rupiah(h.ongkirAsli))) +
      (h.promo || []).map(x => '\n' + x.nama + ' -' + rupiah(x.nilai)).join('') +
      (kode ? '\nKode unik ' + rupiah(kode) : '') + (alamat && h.kirim !== 'ambil' ? '\nAlamat: ' + alamat : '') +
      (lokasi ? '\nLokasi: https://maps.google.com/?q=' + lokasi : '');
    const o = {id: Utilities.getUuid().slice(0, 8), waktu: new Date(), no: no, nama: nama, wa: wa, metode: metode, jumlah: total, rincian: rincian,
      status: status, bukti: '', catatan: potongTeks(req.catatan, 300), sumber: 'Pesanan katalog',
      kirim: h.kirim, alamat: h.kirim === 'ambil' ? '' : alamat, subtotal: h.subtotal, ongkir: h.perluCek ? '' : h.ongkirAsli, kode_unik: kode || '',
      kadaluarsa: kadaluarsa, barang: JSON.stringify(h.barang), potongan: h.potongan || '', promo: (h.promo || []).map(x => x.nama + ' ' + x.nilai).join('; '),
      voucher: h.voucher ? h.voucher.kode : '', potongan_voucher: h.voucher ? h.voucher.nilai : '', lokasi: lokasi};
    tulisBaris(sh, sh.getLastRow() + 1, o);
    kirimNotifBayar((h.perluCek ? 'Ongkir perlu dicek: ' : 'Pesanan baru ') + no + ' dari ' + nama, o,
      h.perluCek ? 'Ongkir pesanan ini tidak bisa dihitung otomatis (' + h.alasan + '). Hubungi pembeli lewat WhatsApp untuk ongkir & total.'
        : 'Pesanan baru masuk dari katalog dengan total ' + rupiah(total) + (kadaluarsa ? ', batas bayar ' + c.menitBayar + ' menit' : '') + '.');
    return {no: no, id: o.id, status: status, total: total, kodeUnik: kode, kadaluarsa: kadaluarsa ? kadaluarsa.toISOString() : '', menit: c.menitBayar, rincian: h, alasan: h.alasan};
  } finally { lock.releaseLock(); }
}
// Stok yang sedang "ditahan" pesanan lain (belum bayar & belum lewat batas, atau bukti bayar menunggu dicek),
// supaya barang terakhir tidak terjual ke dua pembeli sekaligus.
const kunciBarang = (id, nama) => String(id || '').trim() + '|' + String(nama || '').trim();
function stokDitahan(sh) {
  const n = sh.getLastRow(), out = {};
  if (n < 2) return out;
  const iS = KOLOM_BAYAR.indexOf('status'), iK = KOLOM_BAYAR.indexOf('kadaluarsa'), iB = KOLOM_BAYAR.indexOf('barang'), now = Date.now();
  sh.getRange(2, 1, n - 1, KOLOM_BAYAR.length).getValues().forEach(r => {
    const st = r[iS];
    if (!(st === 'Menunggu verifikasi' || (st === 'Belum bayar' && r[iK] instanceof Date && r[iK].getTime() >= now))) return;
    let b = []; try { b = JSON.parse(String(r[iB] || '[]')); } catch (e) {}
    (Array.isArray(b) ? b : []).forEach(x => { if (x && x.q > 0) { const k = kunciBarang(x.id, x.nama); out[k] = (out[k] || 0) + Number(x.q); } });
  });
  return out;
}
function cekStokDitahan(sh, barang, menit) {
  const tahan = stokDitahan(sh), kat = katalogUntukHitung(false);
  barang.forEach(b => {
    const ditahan = tahan[kunciBarang(b.id, b.nama)] || 0;
    if (!ditahan) return;
    const r = kat.find(x => (b.id && String(x.id) === String(b.id) && x.nama === b.nama)) || kat.find(x => x.nama === b.nama);
    if (!r || r.stok === '' || r.stok == null || isNaN(Number(r.stok))) return;
    const sisa = Math.max(0, Number(r.stok) - ditahan);
    if (b.q <= sisa) return;
    throw new Error(sisa > 0
      ? 'Stok "' + b.nama + '" yang bisa dipesan tinggal ' + sisa + ' (sisanya sedang menunggu pembayaran pembeli lain).'
      : '"' + b.nama + '" sedang dipesan pembeli lain dan menunggu pembayaran. Coba lagi dalam ±' + menit + ' menit, atau tanyakan ke toko lewat WhatsApp.');
  });
}
// Pembeli mengecek status pesanannya sendiri (no + nomor WA harus cocok)
function statusPesanan(req) {
  batasPublik('sts', 60);
  const no = potongTeks(req.no, 30).toUpperCase(), wa = potongTeks(req.wa, 20);
  const sh = sheetBayar();
  kedaluwarsakan(sh);
  const r = no ? barisBayar(sh, 'no', no) : -1;
  if (r < 0) throw new Error('Pesanan tidak ditemukan.');
  const o = bacaBaris(sh, r);
  if (digitWa(o.wa).slice(-6) !== digitWa(wa).slice(-6)) throw new Error('Pesanan tidak ditemukan.');
  return {no: o.no, status: o.status, total: Number(o.jumlah) || 0, metode: o.metode, nama: o.nama, bukti: !!o.bukti, refund: Number(o.refund) || 0,
    kadaluarsa: o.kadaluarsa instanceof Date ? o.kadaluarsa.toISOString() : '', diubah: o.diubah instanceof Date ? o.diubah.toISOString() : ''};
}
// Pesanan "Belum bayar" yang lewat batas waktu menjadi "Kedaluwarsa"
function kedaluwarsakan(sh) {
  const n = sh.getLastRow();
  if (n < 2) return 0;
  const iS = KOLOM_BAYAR.indexOf('status'), iK = KOLOM_BAYAR.indexOf('kadaluarsa'), now = Date.now();
  const v = sh.getRange(2, 1, n - 1, KOLOM_BAYAR.length).getValues();
  let jml = 0;
  v.forEach((r, i) => {
    if (r[iS] === 'Belum bayar' && r[iK] instanceof Date && r[iK].getTime() < now) {
      sh.getRange(i + 2, iS + 1).setValue('Kedaluwarsa'); jml++;
    }
  });
  return jml;
}
function cekKedaluwarsa() { // dijalankan pemicu waktu
  const lock = LockService.getScriptLock(); if (!lock.tryLock(10000)) return;
  try { if (kedaluwarsakan(sheetBayar())) naikkanVersi(); } finally { lock.releaseLock(); }
}
function pasangPemicuKedaluwarsa() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'cekKedaluwarsa').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('cekKedaluwarsa').timeBased().everyMinutes(10).create();
}

// Pemasukan yang Lunas dicatat ke Keuangan (koleksi trx) dengan id "online-<id>"
function sinkronTrx(o) {
  const trxId = 'online-' + o.id;
  if (o.status === 'Lunas' && Number(o.jumlah) > 0) {
    tulis('trx', trxId, {tanggal: Utilities.formatDate(o.waktu instanceof Date ? o.waktu : new Date(o.waktu), Session.getScriptTimeZone(), 'yyyy-MM-dd'),
      jenis: 'masuk', jumlah: Number(o.jumlah), keterangan: 'Online ' + o.metode + (o.no ? ' · ' + o.no : '') + (o.nama ? ' · ' + o.nama : '')}, false);
  } else {
    const s = sheetUntuk('trx'), r = cariBaris(s.sh, trxId);
    if (r > 0) s.sh.deleteRow(r);
  }
}
// Stok barang di "Gatar Gear - Product" otomatis berkurang saat pesanan online ditandai Lunas,
// dan dikembalikan bila status Lunas dibatalkan/diubah. Kolom "stok_dipotong" mencatat apa yang
// sudah dipotong supaya tidak terpotong dua kali. Barang dengan stok kosong (tidak dihitung) dilewati.
// baruLunas: status baru saja diubah menjadi Lunas (pesanan lama yang sudah Lunas tidak dipotong ulang).
function sinkronStok(o, baruLunas) {
  const lunas = o.status === 'Lunas', sudah = String(o.stok_dipotong == null ? '' : o.stok_dipotong).trim();
  if (lunas === !!sudah || (lunas && !baruLunas)) return;
  const sheets = {}, ambil = key => sheets[key] || (sheets[key] = sheetBarang(key));
  const cari = (key, id, nama) => {
    const s = ambil(key), n = s.sh.getLastRow();
    if (n < 2) return 0;
    const ids = s.kol.id ? s.sh.getRange(2, s.kol.id, n - 1, 1).getValues() : null;
    const nm = s.sh.getRange(2, s.kol.nama, n - 1, 1).getValues();
    let i = -1;
    if (id && ids) i = ids.findIndex((r, j) => String(r[0]).trim() === id && (!nama || String(nm[j][0]).trim() === nama));
    if (i < 0 && nama) i = nm.findIndex(r => String(r[0]).trim() === nama);
    // Nama barang sempat diubah di dashboard: cocokkan lewat ID saja, asalkan ID itu unik di sheet
    if (i < 0 && id && ids) { const cocok = ids.map((r, j) => String(r[0]).trim() === id ? j : -1).filter(j => j >= 0); if (cocok.length === 1) i = cocok[0]; }
    return i < 0 ? 0 : i + 2;
  };
  let tercatat = false; // stok barang terakhir yang diubah memang tercatat (bukan kosong)
  const ubahStok = (key, row, delta) => {
    const s = ambil(key);
    tercatat = false;
    if (!s.kol.stok) return 0;
    const v = s.sh.getRange(row, s.kol.stok).getValue();
    if (v === '' || v == null || isNaN(Number(v))) return 0;
    tercatat = true;
    const lama = Number(v), baru = Math.max(0, lama + delta);
    if (baru !== lama) tulisBarang(s, row, {stok: baru});
    return baru - lama;
  };
  if (lunas) {
    let daftar = [];
    try { daftar = JSON.parse(String(o.barang || '[]')); } catch (e) {}
    if (!Array.isArray(daftar)) daftar = [];
    const catat = [], kurang = [];
    daftar.forEach(b => {
      const q = Math.floor(Number(b && b.q) || 0), id = String(b && b.id || '').trim(), nama = String(b && b.nama || '').trim();
      if (q < 1) return;
      for (const key of Object.keys(PRODUK_SHEET)) {
        const row = cari(key, id, nama);
        if (!row) continue;
        const d = ubahStok(key, row, -q);
        if (d) catat.push({s: key, id: id, nama: nama, q: -d});
        // stok di spreadsheet tidak cukup (mis. barang terakhir sudah dibeli orang lain): penjual perlu refund / inden
        if (tercatat && -d < q) kurang.push({nama: nama, q: q, kurang: q + d});
        break;
      }
    });
    o.stok_dipotong = JSON.stringify(catat);
    if (kurang.length) Object.defineProperty(o, '_kurang', {value: kurang, enumerable: false});
  } else {
    let catat = [];
    try { catat = JSON.parse(sudah); } catch (e) {}
    (Array.isArray(catat) ? catat : []).forEach(c => {
      if (!c || !PRODUK_SHEET[c.s] || !(c.q > 0)) return;
      const row = cari(c.s, String(c.id || ''), String(c.nama || ''));
      if (row) ubahStok(c.s, row, Number(c.q));
    });
    o.stok_dipotong = '';
  }
  try { CacheService.getScriptCache().remove('katalog-hitung'); } catch (e) {}
}
// ===== Belanja barang (restock) =====
// Satu nota belanja: stok barang bertambah, harga beli diperbarui, dicatat sebagai Pengeluaran
// (tab Transaksi) dan riwayatnya disimpan di tab "Belanja Barang" spreadsheet server.
const KOLOM_BELANJA = ['id', 'waktu', 'tanggal', 'supplier', 'catatan', 'barang', 'total', 'trx', 'status'];
function sheetBelanja() {
  const ss = ssServer();
  let sh = ss.getSheetByName('Belanja Barang');
  if (!sh) {
    sh = ss.insertSheet('Belanja Barang');
    sh.getRange(1, 1, 1, KOLOM_BELANJA.length).setValues([KOLOM_BELANJA]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('A:A').setNumberFormat('@'); sh.getRange('C:C').setNumberFormat('@');
  }
  return sh;
}
function bacaBelanja() {
  const sh = sheetBelanja(), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, KOLOM_BELANJA.length).getValues().filter(r => r[0] !== '').map(r => {
    const o = {};
    KOLOM_BELANJA.forEach((k, i) => { o[k] = r[i] instanceof Date ? r[i].toISOString() : (k === 'total' ? Number(r[i]) || 0 : teks(r[i])); });
    try { o.barang = JSON.parse(o.barang || '[]'); } catch (e) { o.barang = []; }
    return o;
  }).reverse().slice(0, 200);
}
// Cari baris barang lewat ID + nama; kalau nama sudah diubah, lewat ID yang unik; kalau tidak ada ID, lewat nama.
function cariBarisBarang(s, id, nama) {
  const n = s.sh.getLastRow();
  if (n < 2) return 0;
  const ids = s.kol.id ? s.sh.getRange(2, s.kol.id, n - 1, 1).getValues().map(r => String(r[0]).trim()) : null;
  const nm = s.sh.getRange(2, s.kol.nama, n - 1, 1).getValues().map(r => String(r[0]).trim());
  let i = -1;
  if (id && ids) i = ids.findIndex((v, j) => v === id && nm[j] === nama);
  if (i < 0 && nama) i = nm.indexOf(nama);
  if (i < 0 && id && ids) { const c = ids.map((v, j) => v === id ? j : -1).filter(j => j >= 0); if (c.length === 1) i = c[0]; }
  return i < 0 ? 0 : i + 2;
}
function simpanBelanja(d) {
  const tanggal = /^\d{4}-\d{2}-\d{2}$/.test(String(d.tanggal || '')) ? String(d.tanggal) : Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd');
  const supplier = potongTeks(d.supplier, 60), catatan = potongTeks(d.catatan, 300), ubahBeli = d.ubahBeli !== false;
  const items = Array.isArray(d.items) ? d.items : [];
  if (!items.length) throw new Error('Nota belanja masih kosong.');
  if (items.length > 100) throw new Error('Maksimal 100 barang per nota.');
  const bersih = items.map((x, i) => {
    const q = Math.floor(Number(x && x.q));
    const harga = Math.round(Number(x && x.harga));
    const nama = potongTeks(x && x.nama, 120);
    if (!nama) throw new Error('Baris ' + (i + 1) + ': nama barang kosong.');
    if (!(q >= 1) || q > 100000) throw new Error('"' + nama + '": jumlah harus 1 atau lebih.');
    if (!(harga >= 0)) throw new Error('"' + nama + '": harga beli harus angka 0 atau lebih.');
    if (!PRODUK_SHEET[x.sheet]) throw new Error('"' + nama + '": sheet barang tidak dikenal.');
    return {sheet: x.sheet, row: Number(x.row) || 0, id: potongTeks(x.id, 20).toUpperCase(), nama: nama, q: q, harga: harga, baru: !!x.baru,
      jenis: potongTeks(x.jenis, 40), jual: x.jual === '' || x.jual == null ? '' : Math.max(0, Math.round(Number(x.jual) || 0))};
  });
  const sheets = {}, ambil = k => sheets[k] || (sheets[k] = sheetBarang(k));
  const catat = [];
  // Periksa semua baris dulu, supaya nota tidak tersimpan setengah kalau ada yang salah.
  const lama = bersih.filter(x => !x.baru), baru = bersih.filter(x => x.baru);
  lama.forEach(x => { x.row = cekBaris(ambil(x.sheet), x.row, x.nama); });
  baru.forEach(x => {
    if (cariBarisBarang(ambil(x.sheet), x.id, x.nama)) throw new Error('"' + x.nama + '" sudah ada di list barang. Pilih dari daftar, jangan sebagai barang baru.');
  });
  // Barang yang sudah ada dulu (barang baru bisa menyisipkan baris dan menggeser nomor baris).
  lama.forEach(x => {
    const s = ambil(x.sheet);
    const row = x.row;
    const data = {};
    if (s.kol.stok) {
      const v = s.sh.getRange(row, s.kol.stok).getValue();
      const lama = v === '' || v == null || isNaN(Number(v)) ? 0 : Number(v);
      data.stok = lama + x.q;
    }
    if (ubahBeli && x.harga > 0) data.beli = x.harga;
    tulisBarang(s, row, data);
    const id = s.kol.id ? teks(s.sh.getRange(row, s.kol.id).getValue()).trim() : '';
    catat.push({s: x.sheet, id: id, nama: x.nama, q: x.q, harga: x.harga});
  });
  baru.forEach(x => {
    tambahBarang(x.sheet, {id: x.id, nama: x.nama, jenis: x.jenis, beli: x.harga, jual: x.jual, stok: x.q});
    catat.push({s: x.sheet, id: x.id, nama: x.nama, q: x.q, harga: x.harga, baru: true});
  });
  const total = catat.reduce((a, x) => a + x.q * x.harga, 0);
  const id = Utilities.getUuid().slice(0, 8), trxId = 'blj-' + id;
  const ringkas = catat.map(x => x.nama + ' x' + x.q).join(', ');
  tulis('trx', trxId, {tanggal: tanggal, jenis: 'keluar', jumlah: total,
    keterangan: potongTeks('Belanja barang' + (supplier ? ' (' + supplier + ')' : '') + ': ' + ringkas, 450)}, false);
  const sh = sheetBelanja();
  const baris = [id, new Date(), tanggal, supplier, catatan, JSON.stringify(catat), total, trxId, 'Tercatat'];
  sh.getRange(sh.getLastRow() + 1, 1, 1, baris.length).setValues([baris]);
  try { CacheService.getScriptCache().remove('katalog-hitung'); } catch (e) {}
  return {id: id, total: total, jumlah: catat.length};
}
// Batalkan nota: stok dikurangi lagi (tidak kurang dari 0), pengeluaran dihapus. Harga beli tidak dikembalikan.
function batalBelanja(id) {
  const sh = sheetBelanja(), n = sh.getLastRow();
  const ids = n < 2 ? [] : sh.getRange(2, 1, n - 1, 1).getValues().map(r => String(r[0]));
  const i = ids.indexOf(String(id || ''));
  if (i < 0) throw new Error('Nota belanja tidak ditemukan.');
  const row = i + 2, r = sh.getRange(row, 1, 1, KOLOM_BELANJA.length).getValues()[0];
  const o = {}; KOLOM_BELANJA.forEach((k, j) => { o[k] = r[j]; });
  if (String(o.status) === 'Dibatalkan') throw new Error('Nota ini sudah dibatalkan.');
  let catat = [];
  try { catat = JSON.parse(String(o.barang || '[]')); } catch (e) {}
  const sheets = {}, ambil = k => sheets[k] || (sheets[k] = sheetBarang(k));
  (Array.isArray(catat) ? catat : []).forEach(c => {
    if (!c || !PRODUK_SHEET[c.s] || !(c.q > 0)) return;
    const s = ambil(c.s), b = cariBarisBarang(s, String(c.id || ''), String(c.nama || ''));
    if (!b || !s.kol.stok) return;
    const v = s.sh.getRange(b, s.kol.stok).getValue();
    if (v === '' || v == null || isNaN(Number(v))) return;
    tulisBarang(s, b, {stok: Math.max(0, Number(v) - Number(c.q))});
  });
  try { hapus('trx', String(o.trx)); } catch (e) {}
  sh.getRange(row, KOLOM_BELANJA.indexOf('status') + 1).setValue('Dibatalkan');
  try { CacheService.getScriptCache().remove('katalog-hitung'); } catch (e) {}
}
function ubahBayar(id, data) {
  const sh = sheetBayar(), r = barisBayar(sh, 'id', id);
  if (r < 0) throw new Error('Data pemasukan tidak ditemukan (mungkin sudah dihapus).');
  const o = bacaBaris(sh, r), statusLama = o.status;
  const sudahRefund = Number(o.refund) || 0;
  if (sudahRefund && data.status != null && data.status !== 'Lunas') throw new Error('Pesanan ini sudah ada refund ' + rupiah(sudahRefund) + '. Batalkan refund-nya dulu sebelum mengubah status.');
  if (sudahRefund && data.jumlah != null && Math.round(Number(data.jumlah) || 0) < sudahRefund) throw new Error('Jumlah tidak boleh lebih kecil dari refund yang sudah dicatat (' + rupiah(sudahRefund) + ').');
  if (data.status != null) { if (STATUS_BAYAR.indexOf(data.status) < 0) throw new Error('Status tidak dikenal.'); o.status = data.status; }
  if (data.metode != null) { if (METODE_BAYAR.indexOf(data.metode) < 0) throw new Error('Metode tidak dikenal.'); o.metode = data.metode; }
  if (data.jumlah != null) o.jumlah = Math.max(0, Math.round(Number(data.jumlah) || 0));
  if (data.catatan != null) o.catatan = potongTeks(data.catatan, 600);
  sinkronStok(o, statusLama !== 'Lunas');
  tulisBaris(sh, r, o);
  sinkronTrx(o);
  return {kurang: o._kurang || []};
}
function tambahBayarManual(d) {
  const metode = METODE_BAYAR.indexOf(d.metode) >= 0 ? d.metode : 'Lainnya';
  const jumlah = Math.max(0, Math.round(Number(d.jumlah) || 0));
  if (!jumlah) throw new Error('Isi jumlah pemasukan.');
  const tgl = /^\d{4}-\d{2}-\d{2}$/.test(d.tanggal || '') ? new Date(d.tanggal + 'T12:00:00') : new Date();
  const o = {id: Utilities.getUuid().slice(0, 8), waktu: tgl, no: potongTeks(d.no, 30), nama: potongTeks(d.nama, 60), wa: potongTeks(d.wa, 20), metode: metode, jumlah: jumlah,
    rincian: '', status: STATUS_BAYAR.indexOf(d.status) >= 0 ? d.status : 'Lunas', bukti: '', catatan: potongTeks(d.catatan, 600), sumber: 'Catat manual'};
  const sh = sheetBayar();
  tulisBaris(sh, sh.getLastRow() + 1, o);
  sinkronTrx(o);
}
function hapusBayar(id) {
  const sh = sheetBayar(), r = barisBayar(sh, 'id', id);
  if (r < 0) return;
  const o = bacaBaris(sh, r);
  if (Number(o.refund) > 0) throw new Error('Pesanan ini sudah ada refund. Batalkan refund-nya dulu sebelum menghapus.');
  o.status = 'Batal'; sinkronTrx(o); sinkronStok(o);
  if (o.bukti) { try { DriveApp.getFileById(o.bukti).setTrashed(true); } catch (e) {} }
  sh.deleteRow(r);
}
// ===== Refund pesanan online yang sudah Lunas =====
// Contoh: barang terakhir ternyata sudah terjual, pembeli batal, barang rusak.
// Refund dicatat sebagai Pengeluaran (trx "refund-<id>-<k>"); pemasukan Lunas tetap ada, jadi pembukuan rapi.
// Stok hanya dikembalikan sebanyak yang dulu benar-benar dipotong pesanan ini (kolom stok_dipotong).
const ALASAN_REFUND = ['Stok habis / tidak cukup', 'Pembeli membatalkan', 'Barang rusak / cacat', 'Salah kirim / tidak sesuai', 'Lainnya'];
const bacaJson = v => { try { const x = JSON.parse(String(v || '')); return Array.isArray(x) ? x : []; } catch (e) { return []; } };
function ubahStokBaris(s, row, delta) {
  if (!s.kol.stok) return 0;
  const v = s.sh.getRange(row, s.kol.stok).getValue();
  if (v === '' || v == null || isNaN(Number(v))) return 0;
  const lama = Number(v), baru = Math.max(0, lama + delta);
  if (baru !== lama) tulisBarang(s, row, {stok: baru});
  return baru - lama;
}
function refundBayar(id, d) {
  const sh = sheetBayar(), r = barisBayar(sh, 'id', id);
  if (r < 0) throw new Error('Pesanan tidak ditemukan.');
  const o = bacaBaris(sh, r);
  if (o.status !== 'Lunas') throw new Error('Refund hanya untuk pesanan yang sudah Lunas. Pesanan yang belum dibayar cukup diubah statusnya ke Batal.');
  const info = bacaJson(o.refund_info), sudah = info.reduce((a, x) => a + (Number(x.nominal) || 0), 0);
  const sisa = (Number(o.jumlah) || 0) - sudah;
  const nominal = Math.round(Number(d.nominal));
  if (!(nominal > 0)) throw new Error('Isi nominal refund.');
  if (nominal > sisa) throw new Error('Nominal refund melebihi sisa pembayaran pesanan ini (' + rupiah(sisa) + ').');
  const alasan = ALASAN_REFUND.indexOf(d.alasan) >= 0 ? d.alasan : '';
  if (!alasan) throw new Error('Pilih alasan refund.');
  const barang = bacaJson(o.barang), sudahQ = {};
  info.forEach(x => (x.items || []).forEach(it => { sudahQ[it.i] = (sudahQ[it.i] || 0) + Number(it.q || 0); }));
  const items = (Array.isArray(d.items) ? d.items : []).map(x => ({i: Math.floor(Number(x && x.i)), q: Math.floor(Number(x && x.q))})).filter(x => x.q > 0);
  items.forEach(x => {
    const b = barang[x.i];
    if (!b) throw new Error('Barang refund tidak dikenal. Muat ulang lalu coba lagi.');
    if (x.q > Number(b.q) - (sudahQ[x.i] || 0)) throw new Error('"' + b.nama + '": jumlah refund melebihi jumlah yang dipesan.');
    x.nama = String(b.nama || ''); x.id = String(b.id || '');
  });
  // stok kembali (opsional; barang rusak biasanya tidak dikembalikan ke stok)
  const kembali = [];
  if (d.stok && items.length) {
    const catat = bacaJson(o.stok_dipotong), sheets = {}, ambil = k => sheets[k] || (sheets[k] = sheetBarang(k));
    items.forEach(x => {
      let perlu = x.q;
      catat.forEach(c => {
        if (perlu <= 0 || !c || !PRODUK_SHEET[c.s] || !(c.q > 0) || kunciBarang(c.id, c.nama) !== kunciBarang(x.id, x.nama)) return;
        const n = Math.min(perlu, Number(c.q)), s = ambil(c.s), row = cariBarisBarang(s, String(c.id || ''), String(c.nama || ''));
        if (!row) return;
        const dlt = ubahStokBaris(s, row, n);
        if (dlt > 0) { c.q = Number(c.q) - dlt; perlu -= dlt; kembali.push({s: c.s, id: c.id, nama: c.nama, q: dlt}); }
      });
    });
    o.stok_dipotong = JSON.stringify(catat);
    try { CacheService.getScriptCache().remove('katalog-hitung'); } catch (e) {}
  }
  const tz = Session.getScriptTimeZone(), tanggal = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  const k = 'r' + (info.length + 1) + Utilities.getUuid().slice(0, 4);
  tulis('trx', 'refund-' + o.id + '-' + k, {tanggal: tanggal, jenis: 'keluar', jumlah: nominal,
    keterangan: potongTeks('Refund ' + (o.no || '') + (o.nama ? ' · ' + o.nama : '') + ': ' + alasan + (items.length ? ' (' + items.map(x => x.nama + ' x' + x.q).join(', ') + ')' : ''), 450)}, false);
  const e = {k: k, waktu: new Date().toISOString(), tanggal: tanggal, items: items, nominal: nominal, alasan: alasan,
    cara: potongTeks(d.cara, 60), catatan: potongTeks(d.catatan, 300), kembali: kembali};
  info.push(e);
  o.refund = sudah + nominal; o.refund_info = JSON.stringify(info);
  tulisBaris(sh, r, o);
  return {k: k, nominal: nominal, sisa: sisa - nominal, kembali: kembali};
}
// Batalkan satu catatan refund (salah input): pengeluaran dihapus, stok yang dikembalikan dipotong lagi.
function batalRefund(id, k) {
  const sh = sheetBayar(), r = barisBayar(sh, 'id', id);
  if (r < 0) throw new Error('Pesanan tidak ditemukan.');
  const o = bacaBaris(sh, r), info = bacaJson(o.refund_info), i = info.findIndex(x => x && x.k === k);
  if (i < 0) throw new Error('Catatan refund tidak ditemukan.');
  const e = info[i], catat = bacaJson(o.stok_dipotong), sheets = {}, ambil = key => sheets[key] || (sheets[key] = sheetBarang(key));
  (e.kembali || []).forEach(x => {
    if (!x || !PRODUK_SHEET[x.s] || !(x.q > 0)) return;
    const s = ambil(x.s), row = cariBarisBarang(s, String(x.id || ''), String(x.nama || ''));
    if (!row) return;
    const dlt = -ubahStokBaris(s, row, -Number(x.q));
    if (!(dlt > 0)) return;
    const c = catat.find(c => c && c.s === x.s && kunciBarang(c.id, c.nama) === kunciBarang(x.id, x.nama));
    if (c) c.q = Number(c.q || 0) + dlt; else catat.push({s: x.s, id: x.id, nama: x.nama, q: dlt});
  });
  if ((e.kembali || []).length) { o.stok_dipotong = JSON.stringify(catat); try { CacheService.getScriptCache().remove('katalog-hitung'); } catch (err) {} }
  hapus('trx', 'refund-' + o.id + '-' + e.k);
  info.splice(i, 1);
  o.refund = info.reduce((a, x) => a + (Number(x.nominal) || 0), 0) || '';
  o.refund_info = info.length ? JSON.stringify(info) : '';
  tulisBaris(sh, r, o);
}
function ambilBukti(id) {
  const sh = sheetBayar(), r = barisBayar(sh, 'id', id);
  if (r < 0) throw new Error('Data tidak ditemukan.');
  const fid = bacaBaris(sh, r).bukti;
  if (!fid) throw new Error('Tidak ada bukti pembayaran.');
  const file = DriveApp.getFileById(fid), parents = file.getParents(), folderId = folderBukti().getId();
  let ok = false; while (parents.hasNext()) if (parents.next().getId() === folderId) ok = true;
  if (!ok) throw new Error('Bukti tidak ditemukan.');
  const blob = file.getBlob();
  return {mime: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes())};
}
function kirimNotifBayar(subjek, o, pengantar) {
  if (!KIRIM_EMAIL) return;
  try {
    const ke = Session.getEffectiveUser().getEmail();
    if (!ke || MailApp.getRemainingDailyQuota() < 5) return;
    const e = t => String(t || '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
    MailApp.sendEmail({to: ke, subject: 'Gatar Gear: ' + subjek, htmlBody: '<p>' + e(pengantar) + '</p><table cellpadding="4">' +
      [['No. pesanan', o.no], ['Nama', o.nama], ['WhatsApp', o.wa], ['Metode', o.metode], ['Jumlah', 'Rp ' + Number(o.jumlah || 0).toLocaleString('id-ID')], ['Status', o.status], ['Rincian', o.rincian], ['Catatan', o.catatan]]
        .filter(x => x[1]).map(x => '<tr><td style="color:#666">' + x[0] + '</td><td><b>' + e(x[1]).replace(/\n/g, '<br>') + '</b></td></tr>').join('') +
      '</table><p>Buka menu <b>Pemasukan online</b> di aplikasi Gatar Gear.</p>'});
  } catch (err) {}
}

// ===== Request barang dari pembeli =====
const KOLOM_REQUEST = ['id', 'waktu', 'barang', 'jumlah', 'nama', 'kontak', 'catatan', 'status', 'diubah'];
const STATUS_REQUEST = ['Baru', 'Diproses', 'Sudah tersedia', 'Ditolak'];
const KATA_UMUM = ('ada mau cari carikan beli minta tolong dong ya yg yang untuk utk buat dan atau juga saya aku gan kak pak bu min ' +
  'stok stock ready barang jual harga berapa apa ini itu dengan pakai yang tersedia kah gak ga tidak nya').split(' ');

function sheetRequest() {
  const ss = ssServer();
  let sh = ss.getSheetByName('Request');
  if (!sh) sh = ss.insertSheet('Request');
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, KOLOM_REQUEST.length).setValues([KOLOM_REQUEST]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

const SINONIM = {aki: 'accu', akki: 'accu', aqi: 'accu', laher: 'klaker', bearing: 'klaker', bohlam: 'lampu', bolam: 'lampu', busy: 'busi', pilok: 'pilox', piloks: 'pilox', ster: 'gear', gir: 'gear'};
function kataRequest(t) {
  return String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ')
    .filter(w => w && KATA_UMUM.indexOf(w) < 0).map(w => SINONIM[w] || w);
}
function kataSama(a, b) {
  if (a === b) return true;
  if (/^\d+$/.test(a) || /^\d+$/.test(b)) return false;
  if (a.length >= 4 && b.length >= 4 && (a.indexOf(b) === 0 || b.indexOf(a) === 0)) return true;
  if (a.length >= 5 && b.length >= 5 && Math.abs(a.length - b.length) <= 1) {
    let beda = 0, i = 0, j = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++beda > 1) return false;
      if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
    }
    return beda + (a.length - i) + (b.length - j) <= 1;
  }
  return false;
}
// Kemiripan 0..1 (koefisien Dice dengan pencocokan kata longgar). >= 0.6 dianggap mirip.
function miripRequest(x, y) {
  const a = kataRequest(x), b = kataRequest(y);
  if (!a.length || !b.length) return 0;
  const pakai = {};
  let sama = 0;
  a.forEach(w => { for (let k = 0; k < b.length; k++) if (!pakai[k] && kataSama(w, b[k])) { pakai[k] = 1; sama++; break; } });
  return 2 * sama / (a.length + b.length);
}

function bacaRequest() {
  const sh = sheetRequest(), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, KOLOM_REQUEST.length).getValues().filter(r => r[0] !== '').map(r => {
    const o = {};
    KOLOM_REQUEST.forEach((k, i) => { o[k] = r[i] instanceof Date ? r[i].toISOString() : (k === 'jumlah' ? r[i] : teks(r[i])); });
    return o;
  });
}

function tambahRequest(req) {
  if (req.hp) return {mirip: 1}; // jebakan bot: kolom tersembunyi terisi
  const potong = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
  const barang = potong(req.barang, 100), nama = potong(req.nama, 60), kontak = potong(req.kontak, 40), catatan = potong(req.catatan, 300);
  const jumlah = Math.max(0, Math.min(9999, Math.floor(Number(req.jumlah) || 0))) || '';
  if (barang.length < 2) throw new Error('Tulis nama barang yang dicari.');
  // Batas: maksimal 30 request per menit untuk semua orang, request kembar dalam 10 menit diabaikan.
  const cache = CacheService.getScriptCache();
  const menit = 'rq-menit-' + Math.floor(Date.now() / 60000), jml = Number(cache.get(menit) || 0);
  if (jml >= 30) throw new Error('Sedang banyak request. Coba lagi sebentar lagi.');
  cache.put(menit, String(jml + 1), 120);
  const kunci = 'rq-' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, kataRequest(barang).join(' ') + '|' + kontak.toLowerCase()));
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const semua = bacaRequest();
    const mirip = semua.filter(r => (r.status === 'Baru' || r.status === 'Diproses') && miripRequest(r.barang, barang) >= 0.6);
    if (cache.get(kunci)) return {mirip: mirip.length || 1, kembar: true};
    const id = Utilities.getUuid().slice(0, 8), waktu = new Date();
    sheetRequest().appendRow([id, waktu, barang, jumlah, nama, kontak, catatan, 'Baru', waktu]);
    cache.put(kunci, '1', 600);
    const total = mirip.length + 1;
    if (KIRIM_EMAIL && total >= BATAS_MIRIP) kirimNotifRequest(barang, mirip.concat([{barang: barang, nama: nama, kontak: kontak, jumlah: jumlah, waktu: waktu.toISOString()}]));
    return {mirip: total, id: id};
  } finally {
    lock.releaseLock();
  }
}

function kirimNotifRequest(barang, daftar) {
  const ke = Session.getEffectiveUser().getEmail();
  if (!ke || MailApp.getRemainingDailyQuota() < 5) return;
  // Satu email per kelompok request mirip tiap 6 jam
  const cache = CacheService.getScriptCache();
  const kunci = 'rq-mail-' + kataRequest(daftar[0].barang).sort().join('-').slice(0, 200);
  if (cache.get(kunci)) return;
  cache.put(kunci, '1', 6 * 3600);
  const e = t => String(t || '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const baris = daftar.map(r => '<li><b>' + e(r.barang) + '</b>' + (r.jumlah ? ' × ' + e(r.jumlah) : '') +
    (r.nama || r.kontak ? ' — ' + e([r.nama, r.kontak].filter(String).join(', ')) : '') +
    ' <span style="color:#888">(' + e(Utilities.formatDate(new Date(r.waktu), Session.getScriptTimeZone(), 'd MMM HH:mm')) + ')</span></li>').join('');
  MailApp.sendEmail({
    to: ke,
    subject: 'Gatar Gear: ' + daftar.length + ' orang meminta barang mirip "' + barang + '"',
    htmlBody: '<p><b>' + daftar.length + ' request barang yang mirip</b> masuk dari katalog Gatar Gear:</p><ul>' + baris + '</ul>' +
      '<p>Buka menu <b>Request barang</b> di aplikasi Gatar Gear untuk menindaklanjuti.</p>'
  });
}

function cariBarisRequest(sh, ids) {
  const n = sh.getLastRow();
  if (n < 2) return [];
  const v = sh.getRange(2, 1, n - 1, 1).getValues().map(r => String(r[0]));
  return ids.map(id => v.indexOf(String(id))).filter(i => i >= 0).map(i => i + 2);
}
function ubahRequest(ids, status) {
  if (STATUS_REQUEST.indexOf(status) < 0) throw new Error('Status tidak dikenal.');
  const sh = sheetRequest(), kol = KOLOM_REQUEST.indexOf('status') + 1;
  cariBarisRequest(sh, ids || []).forEach(r => { sh.getRange(r, kol).setValue(status); sh.getRange(r, kol + 1).setValue(new Date()); });
}
function hapusRequest(ids) {
  const sh = sheetRequest();
  cariBarisRequest(sh, ids || []).sort((a, b) => b - a).forEach(r => sh.deleteRow(r));
}
