// Kemiripan teks request barang. SAMA dengan fungsi di server/Code.gs (ubah keduanya bersamaan).
const KATA_UMUM = ('ada mau cari carikan beli minta tolong dong ya yg yang untuk utk buat dan atau juga saya aku gan kak pak bu min ' +
  'stok stock ready barang jual harga berapa apa ini itu dengan pakai yang tersedia kah gak ga tidak nya').split(' ');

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
