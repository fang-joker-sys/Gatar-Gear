/**
 * Server sinkron untuk website Gatar Gear (Google Apps Script).
 *
 * Data stok, transaksi, dan hutang dari website disimpan di spreadsheet ini
 * (tab "Stok", "Transaksi", "Hutang"), jadi spreadsheet ini juga menjadi
 * backup di Google Drive. Semua perangkat yang terhubung memakai data yang sama.
 *
 * Cara pasang: lihat server/README.md di repo Gatar-Gear.
 */

// GANTI dengan kode rahasia milikmu sendiri (minimal 8 karakter).
// Kode ini diminta website saat menghubungkan perangkat. Jangan bagikan ke orang lain.
const KODE_AKSES = 'GANTI-KODE-INI';

const KOLEKSI = {
  stok:   {sheet: 'Stok',      fields: ['kode', 'nama', 'kategori', 'jumlah', 'minimal']},
  trx:    {sheet: 'Transaksi', fields: ['tanggal', 'jenis', 'jumlah', 'keterangan']},
  hutang: {sheet: 'Hutang',    fields: ['kreditur', 'jumlah', 'dibayar', 'jatuhTempo']},
};
const ANGKA = {jumlah: true, minimal: true, dibayar: true};

/** Jalankan sekali dari editor (pilih "siapkan" lalu Run) untuk membuat tab dan memberi izin. */
function siapkan() {
  Object.keys(KOLEKSI).forEach(sheetUntuk);
  if (KODE_AKSES === 'GANTI-KODE-INI' || KODE_AKSES.length < 8) {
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
    if (KODE_AKSES === 'GANTI-KODE-INI') return keluar({ok: false, error: 'Server belum disiapkan: KODE_AKSES belum diganti.'});
    if (String(req.kode || '') !== KODE_AKSES) return keluar({ok: false, error: 'Kode akses salah.'});
    const aksi = req.action || 'semua';
    if (aksi === 'semua') return keluar({ok: true, data: bacaSemua(), versi: versi()});
    if (aksi === 'versi') return keluar({ok: true, versi: versi()});

    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      if (aksi === 'set') tulis(req.col, req.id, req.data, false);
      else if (aksi === 'update') tulis(req.col, req.id, req.data, true);
      else if (aksi === 'hapus') hapus(req.col, req.id);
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
  const ss = SpreadsheetApp.getActiveSpreadsheet();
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
