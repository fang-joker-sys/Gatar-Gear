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
const KOLOM_KATALOG = ['id', 'nama', 'jenis', 'jual', 'stok', 'status', 'gambar'];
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

    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      if (aksi === 'set') tulis(req.col, req.id, req.data, false);
      else if (aksi === 'update') tulis(req.col, req.id, req.data, true);
      else if (aksi === 'hapus') hapus(req.col, req.id);
      else if (aksi === 'barang-ubah') { ubahBarang(req.sheet, req.row, req.nama, req.data); return keluar({ok: true}); }
      else if (aksi === 'barang-tambah') { return keluar({ok: true, row: tambahBarang(req.sheet, req.data)}); }
      else if (aksi === 'jenis-ganti') { const n = gantiJenis(req.sheets, req.lama, req.baru); naikkanVersi(); return keluar({ok: true, jumlah: n}); }
      else if (aksi === 'barang-hapus') { hapusBarang(req.sheet, req.row, req.nama); return keluar({ok: true}); }
      else if (aksi === 'barang-foto') { const url = simpanFoto(req.sheet, req.row, req.nama, req.data, req.mime); naikkanVersi(); return keluar({ok: true, url: url}); }
      else if (aksi === 'bayar-ubah') { ubahBayar(req.id, req.data || {}); naikkanVersi(); return keluar({ok: true, data: bacaBayar()}); }
      else if (aksi === 'bayar-tambah') { tambahBayarManual(req.data || {}); naikkanVersi(); return keluar({ok: true, data: bacaBayar()}); }
      else if (aksi === 'bayar-hapus') { hapusBayar(req.id); naikkanVersi(); return keluar({ok: true, data: bacaBayar()}); }
      else if (aksi === 'aset-simpan') { const url = simpanAset(req.jenis, req.data, req.mime); return keluar({ok: true, url: url, data: bacaAset()}); }
      else if (aksi === 'aset-hapus') { hapusAset(req.jenis); return keluar({ok: true, data: bacaAset()}); }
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
  Object.keys(semua).forEach(key => {
    out[key] = semua[key].filter(r => r.nama).map(r => {
      const o = {};
      KOLOM_KATALOG.forEach(k => { o[k] = r[k]; });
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
const KOLOM_BAYAR = ['id', 'waktu', 'no', 'nama', 'wa', 'metode', 'jumlah', 'rincian', 'status', 'bukti', 'catatan', 'sumber', 'diubah'];
const STATUS_BAYAR = ['Belum bayar', 'Menunggu verifikasi', 'Lunas', 'Ditolak', 'Batal'];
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
  const sh = sheetBayar(), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, KOLOM_BAYAR.length).getValues().filter(r => r[0] !== '').map(r => {
    const o = {};
    KOLOM_BAYAR.forEach((k, i) => { o[k] = r[i] instanceof Date ? r[i].toISOString() : (k === 'jumlah' ? (Number(r[i]) || 0) : teks(r[i])); });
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
  if (!/^GG-[\w-]{4,26}$/.test(no)) throw new Error('Nomor pesanan tidak valid.');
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
function ubahBayar(id, data) {
  const sh = sheetBayar(), r = barisBayar(sh, 'id', id);
  if (r < 0) throw new Error('Data pemasukan tidak ditemukan (mungkin sudah dihapus).');
  const o = bacaBaris(sh, r);
  if (data.status != null) { if (STATUS_BAYAR.indexOf(data.status) < 0) throw new Error('Status tidak dikenal.'); o.status = data.status; }
  if (data.metode != null) { if (METODE_BAYAR.indexOf(data.metode) < 0) throw new Error('Metode tidak dikenal.'); o.metode = data.metode; }
  if (data.jumlah != null) o.jumlah = Math.max(0, Math.round(Number(data.jumlah) || 0));
  if (data.catatan != null) o.catatan = potongTeks(data.catatan, 600);
  tulisBaris(sh, r, o);
  sinkronTrx(o);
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
  o.status = 'Batal'; sinkronTrx(o);
  if (o.bukti) { try { DriveApp.getFileById(o.bukti).setTrashed(true); } catch (e) {} }
  sh.deleteRow(r);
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
