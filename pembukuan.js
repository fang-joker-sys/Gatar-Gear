// ===== Pembukuan bulanan Gatar Gear =====
// Disusun dari data Keuangan (transaksi pendapatan/pengeluaran) dan Hutang yang sudah ada di aplikasi.
// Pemasukan online yang ditandai Lunas otomatis tercatat di Keuangan, jadi ikut masuk pembukuan.
// Bisa diunduh sebagai PDF (jsPDF) dan Excel .xlsx (dibuat langsung di browser, tanpa library tambahan).
(function () {
  const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const namaBulan = ym => { const [y, m] = ym.split('-').map(Number); return NAMA_BULAN[m - 1] + ' ' + y; };
  const tglId = t => { const m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(t || ''); };
  const angka = n => Number(n || 0).toLocaleString('id-ID');
  const sisaOf = h => Math.max(0, Number(h.jumlah || 0) - Number(h.dibayar || 0));
  const hariIni = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };

  // Sumber pendapatan: "Online QRIS · Q-..." (dari Pemasukan online) atau pencatatan manual
  function sumberTrx(t) {
    if (t.jenis !== 'masuk') return 'Pengeluaran';
    const m = String(t.keterangan || '').match(/^Online (QRIS|BRI|Mandiri|Tunai|Lainnya)\b/);
    return m ? 'Online ' + m[1] : 'Penjualan toko / lainnya';
  }

  function susun(ym) {
    const semua = (typeof trx !== 'undefined' ? trx : []).filter(t => /^\d{4}-\d{2}-\d{2}/.test(String(t.tanggal || '')));
    const nilai = t => (t.jenis === 'masuk' ? 1 : -1) * Number(t.jumlah || 0);
    const saldoAwal = sum(semua.filter(t => t.tanggal < ym + '-01').map(nilai));
    const bulanIni = semua.filter(t => t.tanggal.startsWith(ym)).sort((a, b) => a.tanggal.localeCompare(b.tanggal) || (a.jenis === 'masuk' ? -1 : 1));
    const masuk = sum(bulanIni.filter(t => t.jenis === 'masuk').map(t => t.jumlah));
    const keluar = sum(bulanIni.filter(t => t.jenis === 'keluar').map(t => t.jumlah));
    let saldo = saldoAwal;
    const kas = bulanIni.map(t => { saldo += nilai(t); return {tanggal: t.tanggal, ket: t.keterangan || (t.jenis === 'masuk' ? 'Pendapatan' : 'Pengeluaran'), sumber: sumberTrx(t), masuk: t.jenis === 'masuk' ? Number(t.jumlah || 0) : 0, keluar: t.jenis === 'keluar' ? Number(t.jumlah || 0) : 0, saldo}; });
    const perSumber = {};
    bulanIni.filter(t => t.jenis === 'masuk').forEach(t => { const k = sumberTrx(t); perSumber[k] = (perSumber[k] || 0) + Number(t.jumlah || 0); });
    const tahun = ym.slice(0, 4);
    const rekap = NAMA_BULAN.map((n, i) => {
      const b = tahun + '-' + pad(i + 1), x = semua.filter(t => t.tanggal.startsWith(b));
      const mi = sum(x.filter(t => t.jenis === 'masuk').map(t => t.jumlah)), ke = sum(x.filter(t => t.jenis === 'keluar').map(t => t.jumlah));
      return {bulan: n, masuk: mi, keluar: ke, laba: mi - ke, n: x.length};
    });
    const hut = [...(typeof hutang !== 'undefined' ? hutang : [])].sort((a, b) => (sisaOf(b) > 0) - (sisaOf(a) > 0) || String(a.jatuhTempo || '9999').localeCompare(String(b.jatuhTempo || '9999')));
    const hi = hariIni();
    const hutRows = hut.map(h => ({kreditur: h.kreditur || '-', jumlah: Number(h.jumlah || 0), dibayar: Number(h.dibayar || 0), sisa: sisaOf(h), tempo: h.jatuhTempo || '',
      status: sisaOf(h) <= 0 ? 'Lunas' : (h.jatuhTempo && h.jatuhTempo < hi ? 'Lewat tempo' : 'Belum lunas')}));
    return {ym, judul: namaBulan(ym), saldoAwal, masuk, keluar, laba: masuk - keluar, saldoAkhir: saldoAwal + masuk - keluar, kas, perSumber, rekap, tahun,
      hutang: hutRows, sisaHutang: sum(hutRows.map(h => h.sisa)), dibuat: new Date().toLocaleString('id-ID', {day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'})};
  }

  // ---------- Tampilan ----------
  function renderBuku() {
    const view = $('viewBuku');
    if (!view || view.hidden) return;
    const inp = $('bukuBulan');
    if (!inp.value) inp.value = ($('bulan') && $('bulan').value) || hariIni().slice(0, 7);
    const d = susun(inp.value);
    $('bukuKpi').innerHTML = [['Saldo awal', d.saldoAwal], ['Pendapatan', d.masuk], ['Pengeluaran', d.keluar], ['Laba / rugi', d.laba], ['Saldo akhir', d.saldoAkhir], ['Sisa hutang', d.sisaHutang]]
      .map(([l, v]) => `<div class="kpi"><div class="label">${l}</div><div class="val${v < 0 ? ' neg' : ''}">${rp(v)}</div></div>`).join('');
    const sumberKeys = Object.keys(d.perSumber).sort();
    $('bukuSumber').innerHTML = sumberKeys.length ? `<table><tr><th>Sumber pendapatan</th><th class="num">Jumlah</th><th class="num">Porsi</th></tr>${sumberKeys.map(k => `<tr><td>${esc(k)}</td><td class="num">${rp(d.perSumber[k])}</td><td class="num">${d.masuk ? Math.round(d.perSumber[k] / d.masuk * 100) : 0}%</td></tr>`).join('')}</table>` : '<div class="empty">Belum ada pendapatan di bulan ini.</div>';
    $('bukuInfo').textContent = d.kas.length + ' transaksi · ' + d.judul;
    $('bukuKas').innerHTML = d.kas.length ? `<table><tr><th>Tanggal</th><th>Keterangan</th><th class="num">Masuk</th><th class="num">Keluar</th><th class="num">Saldo</th></tr>
      <tr class="sub-row"><td></td><td><i>Saldo awal</i></td><td></td><td></td><td class="num">${rp(d.saldoAwal)}</td></tr>
      ${d.kas.map(k => `<tr><td>${esc(tglId(k.tanggal))}</td><td>${esc(k.ket)}<br><span class="sub">${esc(k.sumber)}</span></td><td class="num">${k.masuk ? rp(k.masuk) : ''}</td><td class="num">${k.keluar ? rp(k.keluar) : ''}</td><td class="num">${rp(k.saldo)}</td></tr>`).join('')}
      <tr class="tot-row"><td></td><td><b>Total ${esc(d.judul)}</b></td><td class="num"><b>${rp(d.masuk)}</b></td><td class="num"><b>${rp(d.keluar)}</b></td><td class="num"><b>${rp(d.saldoAkhir)}</b></td></tr></table>`
      : '<div class="empty">Tidak ada transaksi di bulan ini. Catat pendapatan & pengeluaran di menu Keuangan; pemasukan online yang Lunas tercatat otomatis.</div>';
    $('bukuHutang').innerHTML = d.hutang.length ? `<table><tr><th>Kreditur</th><th class="num">Hutang</th><th class="num">Dibayar</th><th class="num">Sisa</th><th>Jatuh tempo</th><th>Status</th></tr>${d.hutang.map(h => `<tr><td>${esc(h.kreditur)}</td><td class="num">${rp(h.jumlah)}</td><td class="num">${rp(h.dibayar)}</td><td class="num">${rp(h.sisa)}</td><td>${esc(tglId(h.tempo)) || '-'}</td><td><span class="tag ${h.status === 'Lunas' ? 'ok' : h.status === 'Lewat tempo' ? 'bad' : 'warn'}">${h.status}</span></td></tr>`).join('')}</table>` : '<div class="empty">Tidak ada data hutang.</div>';
    $('bukuRekapJudul').textContent = 'Rekap tahun ' + d.tahun;
    $('bukuRekap').innerHTML = `<table><tr><th>Bulan</th><th class="num">Pendapatan</th><th class="num">Pengeluaran</th><th class="num">Laba / rugi</th></tr>${d.rekap.map((r, i) => `<tr${d.ym === d.tahun + '-' + pad(i + 1) ? ' class="aktif"' : ''}><td>${r.bulan}</td><td class="num">${r.n ? rp(r.masuk) : '-'}</td><td class="num">${r.n ? rp(r.keluar) : '-'}</td><td class="num${r.laba < 0 ? ' neg' : ''}">${r.n ? rp(r.laba) : '-'}</td></tr>`).join('')}
      <tr class="tot-row"><td><b>Total</b></td><td class="num"><b>${rp(sum(d.rekap.map(r => r.masuk)))}</b></td><td class="num"><b>${rp(sum(d.rekap.map(r => r.keluar)))}</b></td><td class="num"><b>${rp(sum(d.rekap.map(r => r.laba)))}</b></td></tr></table>`;
  }
  window.renderBuku = renderBuku;

  // ---------- Excel (.xlsx) ----------
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files) { // metode "store" (tanpa kompresi): cukup untuk file kecil dan dibaca semua aplikasi spreadsheet
    const enc = new TextEncoder(), lokal = [], pusat = []; let off = 0;
    const d = new Date(), waktu = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), tgl = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    files.forEach(f => {
      const nama = enc.encode(f.nama), data = enc.encode(f.isi), c = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, waktu, 2], [12, tgl, 2], [14, c, 4], [18, data.length, 4], [22, data.length, 4], [26, nama.length, 2], [28, 0, 2]]
        .forEach(([o, v, n]) => n === 4 ? h.setUint32(o, v, true) : h.setUint16(o, v, true));
      lokal.push(new Uint8Array(h.buffer), nama, data);
      const p = new DataView(new ArrayBuffer(46));
      [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, waktu, 2], [14, tgl, 2], [16, c, 4], [20, data.length, 4], [24, data.length, 4], [28, nama.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, off, 4]]
        .forEach(([o, v, n]) => n === 4 ? p.setUint32(o, v, true) : p.setUint16(o, v, true));
      pusat.push(new Uint8Array(p.buffer), nama);
      off += 30 + nama.length + data.length;
    });
    const besarPusat = pusat.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22));
    [[0, 0x06054b50, 4], [4, 0, 2], [6, 0, 2], [8, files.length, 2], [10, files.length, 2], [12, besarPusat, 4], [16, off, 4], [20, 0, 2]]
      .forEach(([o, v, n]) => n === 4 ? e.setUint32(o, v, true) : e.setUint16(o, v, true));
    return new Blob([...lokal, ...pusat, new Uint8Array(e.buffer)], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }
  const xmlEsc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const kolom = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const serialTgl = t => { const m = String(t).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? (Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 864e5 : null; };
  // Gaya sel: 1 judul kolom, 2 angka, 3 angka tebal, 4 tanggal, 5 judul besar, 6 teks tebal, 7 persen
  function lembar(rows, lebar, beku) {
    const isi = rows.map((r, ri) => `<row r="${ri + 1}">${(r || []).map((c, ci) => {
      if (c == null || c === '') return '';
      const ref = kolom(ci) + (ri + 1), o = typeof c === 'object' ? c : {v: c};
      const s = o.s != null ? ` s="${o.s}"` : (typeof o.v === 'number' ? ' s="2"' : '');
      return typeof o.v === 'number' ? `<c r="${ref}"${s}><v>${o.v}</v></c>` : `<c r="${ref}" t="inlineStr"${s}><is><t xml:space="preserve">${xmlEsc(o.v)}</t></is></c>`;
    }).join('')}</row>`).join('');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      (beku ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${beku}" topLeftCell="A${beku + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` : '') +
      `<cols>${lebar.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${isi}</sheetData></worksheet>`;
  }
  function buatXlsx(sheets) {
    const ns = 'http://schemas.openxmlformats.org/', files = [];
    files.push({nama: '[Content_Types].xml', isi: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`});
    files.push({nama: '_rels/.rels', isi: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${ns}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`});
    files.push({nama: 'xl/workbook.xml', isi: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="${ns}spreadsheetml/2006/main" xmlns:r="${ns}officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${xmlEsc(s.nama)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`});
    files.push({nama: 'xl/_rels/workbook.xml.rels', isi: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${ns}package/2006/relationships">${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="${ns}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${ns}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`});
    files.push({nama: 'xl/styles.xml', isi: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="${ns}spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="&quot;Rp&quot; #,##0;[Red]-&quot;Rp&quot; #,##0"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FFC2410C"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFEDD5"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border/><border><bottom style="thin"><color rgb="FFF97316"/></bottom></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="8"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="9" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`});
    sheets.forEach((s, i) => files.push({nama: 'xl/worksheets/sheet' + (i + 1) + '.xml', isi: lembar(s.rows, s.lebar, s.beku)}));
    return zip(files);
  }
  function excel(d) {
    const H = v => ({v, s: 1}), B = v => ({v, s: 6}), N = v => ({v: Number(v) || 0, s: 2}), NB = v => ({v: Number(v) || 0, s: 3}), T = t => { const x = serialTgl(t); return x == null ? t : {v: x, s: 4}; };
    const ringkas = [[{v: 'Pembukuan Gatar Gear (Fadhil Motor)', s: 5}], ['Periode', d.judul], ['Dibuat', d.dibuat], [],
      [H('Ringkasan'), H('Jumlah')], ['Saldo awal', N(d.saldoAwal)], ['Pendapatan', N(d.masuk)], ['Pengeluaran', N(d.keluar)], [B('Laba / rugi'), NB(d.laba)], [B('Saldo akhir'), NB(d.saldoAkhir)], ['Sisa hutang', N(d.sisaHutang)], [],
      [H('Sumber pendapatan'), H('Jumlah'), H('Porsi')], ...Object.keys(d.perSumber).sort().map(k => [k, N(d.perSumber[k]), {v: d.masuk ? d.perSumber[k] / d.masuk : 0, s: 7}])];
    const kas = [[{v: 'Buku kas ' + d.judul, s: 5}], [H('Tanggal'), H('Keterangan'), H('Sumber'), H('Masuk'), H('Keluar'), H('Saldo')],
      ['', B('Saldo awal'), '', '', '', NB(d.saldoAwal)],
      ...d.kas.map(k => [T(k.tanggal), k.ket, k.sumber, k.masuk ? N(k.masuk) : '', k.keluar ? N(k.keluar) : '', N(k.saldo)]),
      ['', B('Total'), '', NB(d.masuk), NB(d.keluar), NB(d.saldoAkhir)]];
    const hut = [[{v: 'Hutang (per ' + d.dibuat + ')', s: 5}], [H('Kreditur'), H('Hutang'), H('Dibayar'), H('Sisa'), H('Jatuh tempo'), H('Status')],
      ...d.hutang.map(h => [h.kreditur, N(h.jumlah), N(h.dibayar), N(h.sisa), h.tempo ? T(h.tempo) : '-', h.status]), ['', '', B('Total sisa'), NB(d.sisaHutang)]];
    const rekap = [[{v: 'Rekap tahun ' + d.tahun, s: 5}], [H('Bulan'), H('Pendapatan'), H('Pengeluaran'), H('Laba / rugi'), H('Transaksi')],
      ...d.rekap.map(r => [r.bulan, N(r.masuk), N(r.keluar), N(r.laba), r.n]), [B('Total'), NB(sum(d.rekap.map(r => r.masuk))), NB(sum(d.rekap.map(r => r.keluar))), NB(sum(d.rekap.map(r => r.laba))), sum(d.rekap.map(r => r.n))]];
    return buatXlsx([{nama: 'Ringkasan', rows: ringkas, lebar: [30, 22, 12]}, {nama: 'Buku Kas', rows: kas, lebar: [13, 46, 26, 16, 16, 18], beku: 2},
      {nama: 'Hutang', rows: hut, lebar: [28, 16, 16, 16, 14, 14], beku: 2}, {nama: 'Rekap ' + d.tahun, rows: rekap, lebar: [14, 18, 18, 18, 11], beku: 2}]);
  }

  // ---------- PDF ----------
  let jspdfMuat = null;
  const muatJspdf = () => window.jspdf ? Promise.resolve(window.jspdf) : (jspdfMuat = jspdfMuat || new Promise((ok, gagal) => {
    const el = document.createElement('script'); el.src = 'vendor/jspdf.umd.min.js';
    el.onload = () => window.jspdf ? ok(window.jspdf) : gagal(new Error('PDF tidak bisa dibuat')); el.onerror = () => { jspdfMuat = null; gagal(new Error('Gagal memuat pembuat PDF (cek internet)')); };
    document.head.appendChild(el);
  }));
  async function pdf(d) {
    const {jsPDF} = await muatJspdf();
    const doc = new jsPDF({unit: 'mm', format: 'a4'}), W = 210, M = 14, Hh = 297;
    const teks = s => String(s == null ? '' : s).replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '');
    let y = M;
    const kepala = () => {
      doc.setFillColor(234, 88, 12); doc.rect(0, 0, W, 4, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(17); doc.text('Pembukuan Gatar Gear', M, 15);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(90); doc.text('Fadhil Motor  ·  Periode ' + d.judul, M, 21);
      doc.text('Dibuat ' + teks(d.dibuat), W - M, 21, {align: 'right'}); doc.setDrawColor(230); doc.line(M, 24, W - M, 24); y = 31;
    };
    const cekHalaman = h => { if (y + h > Hh - 14) { doc.addPage(); kepala(); } };
    const judul = s => { cekHalaman(14); doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(194, 65, 12); doc.text(s, M, y); y += 6; };
    function tabel(kolom, baris, opsi) {
      opsi = opsi || {};
      const lebar = kolom.map(k => k.w), total = W - 2 * M, sk = total / lebar.reduce((a, b) => a + b, 0);
      const xs = []; let x = M; lebar.forEach(w => { xs.push(x); x += w * sk; });
      const garisJudul = () => {
        doc.setFillColor(255, 237, 213); doc.rect(M, y - 4.2, total, 6.4, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(60);
        kolom.forEach((k, i) => doc.text(k.t, k.kanan ? xs[i] + lebar[i] * sk - 1.5 : xs[i] + 1.5, y, {align: k.kanan ? 'right' : 'left'})); y += 6;
      };
      cekHalaman(14); garisJudul();
      baris.forEach((r, ri) => {
        doc.setFontSize(9);
        const sel = r.sel.map((v, i) => doc.splitTextToSize(teks(v), lebar[i] * sk - 3));
        const tinggi = Math.max(...sel.map(s => s.length)) * 3.9 + 1.6;
        if (y + tinggi > Hh - 14) { doc.addPage(); kepala(); garisJudul(); }
        if (r.tebal) { doc.setFillColor(245, 245, 245); doc.rect(M, y - 3.8, total, tinggi, 'F'); }
        doc.setFont('helvetica', r.tebal ? 'bold' : 'normal'); doc.setTextColor(r.merah ? 185 : 30, r.merah ? 28 : 30, r.merah ? 28 : 30);
        sel.forEach((s, i) => doc.text(s, kolom[i].kanan ? xs[i] + lebar[i] * sk - 1.5 : xs[i] + 1.5, y, {align: kolom[i].kanan ? 'right' : 'left'}));
        y += tinggi; doc.setDrawColor(238); doc.line(M, y - 3.6, W - M, y - 3.6);
      });
      y += opsi.spasi || 5;
    }
    kepala();
    // kotak ringkasan
    const kotak = [['Saldo awal', d.saldoAwal], ['Pendapatan', d.masuk], ['Pengeluaran', d.keluar], ['Laba / rugi', d.laba], ['Saldo akhir', d.saldoAkhir], ['Sisa hutang', d.sisaHutang]];
    const kw = (W - 2 * M - 10) / 3;
    kotak.forEach(([l, v], i) => {
      const kx = M + (i % 3) * (kw + 5), ky = y + Math.floor(i / 3) * 19;
      doc.setDrawColor(253, 186, 116); doc.setFillColor(255, 247, 237); doc.roundedRect(kx, ky, kw, 15, 2, 2, 'FD');
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(110); doc.text(l, kx + 3, ky + 5.5);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(v < 0 ? 185 : 17, v < 0 ? 28 : 17, v < 0 ? 28 : 17); doc.text(teks(rp(v)), kx + 3, ky + 11.8);
    });
    y += 44;
    const sumber = Object.keys(d.perSumber).sort();
    if (sumber.length) { judul('Sumber pendapatan'); tabel([{t: 'Sumber', w: 60}, {t: 'Jumlah', w: 30, kanan: 1}, {t: 'Porsi', w: 16, kanan: 1}], sumber.map(k => ({sel: [k, rp(d.perSumber[k]), (d.masuk ? Math.round(d.perSumber[k] / d.masuk * 100) : 0) + '%']}))); }
    judul('Buku kas ' + d.judul);
    tabel([{t: 'Tanggal', w: 20}, {t: 'Keterangan', w: 62}, {t: 'Masuk', w: 26, kanan: 1}, {t: 'Keluar', w: 26, kanan: 1}, {t: 'Saldo', w: 28, kanan: 1}],
      [{sel: ['', 'Saldo awal', '', '', rp(d.saldoAwal)], tebal: 1}, ...d.kas.map(k => ({sel: [tglId(k.tanggal), k.ket + ' (' + k.sumber + ')', k.masuk ? rp(k.masuk) : '', k.keluar ? rp(k.keluar) : '', rp(k.saldo)], merah: k.saldo < 0})),
        {sel: ['', 'Total', rp(d.masuk), rp(d.keluar), rp(d.saldoAkhir)], tebal: 1}]);
    if (d.hutang.length) { judul('Hutang'); tabel([{t: 'Kreditur', w: 44}, {t: 'Hutang', w: 26, kanan: 1}, {t: 'Dibayar', w: 26, kanan: 1}, {t: 'Sisa', w: 26, kanan: 1}, {t: 'Jatuh tempo', w: 22}, {t: 'Status', w: 22}],
      [...d.hutang.map(h => ({sel: [h.kreditur, rp(h.jumlah), rp(h.dibayar), rp(h.sisa), tglId(h.tempo) || '-', h.status], merah: h.status === 'Lewat tempo'})), {sel: ['Total sisa', '', '', rp(d.sisaHutang), '', ''], tebal: 1}]); }
    judul('Rekap tahun ' + d.tahun);
    tabel([{t: 'Bulan', w: 30}, {t: 'Pendapatan', w: 30, kanan: 1}, {t: 'Pengeluaran', w: 30, kanan: 1}, {t: 'Laba / rugi', w: 30, kanan: 1}],
      [...d.rekap.map(r => ({sel: [r.bulan, r.n ? rp(r.masuk) : '-', r.n ? rp(r.keluar) : '-', r.n ? rp(r.laba) : '-'], merah: r.laba < 0, tebal: r.bulan === d.judul.split(' ')[0]})),
        {sel: ['Total', rp(sum(d.rekap.map(r => r.masuk))), rp(sum(d.rekap.map(r => r.keluar))), rp(sum(d.rekap.map(r => r.laba)))], tebal: 1}]);
    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(150); doc.text('gatargear.web.id  ·  halaman ' + i + ' dari ' + n, W / 2, Hh - 7, {align: 'center'}); }
    return doc.output('blob');
  }

  function unduh(blob, nama) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function say(t, err) { const m = $('bukuMsg'); m.textContent = t; m.className = 'msg' + (err ? ' err' : ''); }
  let terpasang = false;
  document.addEventListener('DOMContentLoaded', pasang);
  if (document.readyState !== 'loading') pasang();
  function pasang() {
    if (terpasang || !$('viewBuku')) return; terpasang = true;
    $('bukuBulan').addEventListener('change', renderBuku);
    $('bukuPdf').addEventListener('click', async () => {
      const d = susun($('bukuBulan').value), b = $('bukuPdf'); b.disabled = true; say('Membuat PDF…');
      try { unduh(await pdf(d), 'Pembukuan Gatar Gear ' + d.ym + '.pdf'); say('PDF ' + d.judul + ' diunduh.'); } catch (e) { say('Gagal membuat PDF: ' + (e.message || e), true); } finally { b.disabled = false; }
    });
    $('bukuXlsx').addEventListener('click', () => {
      const d = susun($('bukuBulan').value);
      try { unduh(excel(d), 'Pembukuan Gatar Gear ' + d.ym + '.xlsx'); say('Excel ' + d.judul + ' diunduh.'); } catch (e) { say('Gagal membuat Excel: ' + (e.message || e), true); }
    });
  }
  window.__buku = {susun, excel, pdf}; // untuk pengujian
})();
