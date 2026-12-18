# Gambar QRIS

**Cara utama:** buka aplikasi toko → menu **QRIS & foto toko** → **Ganti QRIS** (butuh server sinkron versi terbaru).
Folder ini hanya cadangan.

Upload gambar QRIS toko ke folder ini (format JPG/PNG/WEBP; nama file bebas, mis. `qris.jpg`):
https://github.com/fang-joker-sys/Gatar-Gear/upload/main/pembayaran

Setelah diupload, QRIS otomatis tampil di menu **Pesan online → Pembayaran → QRIS** pada halaman katalog (±1 menit).
Selama gambar belum ada, katalog menampilkan "QRIS segera tersedia".

Nomor rekening transfer diatur di `pesan.js` (bagian `PEMBAYARAN`).
