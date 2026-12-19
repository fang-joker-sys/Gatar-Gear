# Gatar-Gear
List Item Barang Toko

Website untuk mencatat stok barang, pendapatan & pengeluaran bulanan, serta sisa hutang Gatar Gear.

- `index.html` — halaman utama **gatargear.web.id**: langsung membuka katalog pembeli. (Aplikasi toko yang sudah terpasang dan link perangkat `#hubung=` diteruskan ke dashboard.)
- `admin.html` — dashboard toko (stok, keuangan, hutang, list barang, pemasukan online, pembukuan) di **gatargear.web.id/admin**. Pasang aplikasi toko dari alamat ini.
- `katalog.html` — katalog untuk pembeli: foto, harga jual, dan stok (hanya-lihat). Bisa disimpan/dibagikan sebagai PDF. Linknya dibagikan lewat menu **Bagikan katalog**.
- `lokasi.js` — lokasi toko (Google Maps) dan foto toko; dipakai menu **Lokasi toko** dan halaman katalog. Foto toko diganti lewat menu **QRIS & foto toko** (disimpan di Drive, link di tab "Pengaturan" spreadsheet produk); folder `toko/` dipakai sebagai cadangan.
- `brand/` — banner headline "Gatar Gear & Sparepart" (JPG + WebP) di dashboard (Ringkasan) dan katalog, dibagi 70:30 dengan logo Gatar Elektro.nic (`gatar-elektronic.png`), dipisah efek petir.
- `qris.js` — QRIS dinamis: membaca QRIS statis toko (dari menu QRIS & foto toko) lalu membuat QRIS dengan nominal checkout terisi otomatis (tag 54 + CRC), plus kartu QRIS siap unduh. Library di `vendor/` (jsQR, qrcode-generator).
- `pesan.js` — menu **Pesan online** di katalog: keranjang → **Checkout** → selesai (pembeli kembali ke katalog, keranjang dikosongkan), ongkir & total **dihitung server** kalau server tersambung (tarif diatur di menu **Aturan ongkir** dashboard; QRIS/rekening dengan nominal pasti + kode unik muncul setelah pembeli menekan *Setuju & buat pesanan*, berlaku 30 menit; potongan ongkir untuk belanja minimum/subsidi dibatasi % margin; kode voucher dari menu **Voucher** dashboard; link bayar `#tagihan=` untuk ongkir final / tagihan selisih; tanpa server tetap memakai estimasi di `ONGKIR`), pembayaran (QRIS dari folder `pembayaran/`, nomor rekening di `PEMBAYARAN`), kirim pesanan ke WhatsApp kontak toko (bernomor Q-/B-/M-/T-…, otomatis tercatat), dan form **Konfirmasi pembayaran** (bukti transfer) yang masuk ke menu **Pemasukan online** di dashboard.
- **Kode pembayaran**: nomor pesanan diawali kode metode — `Q-` QRIS, `B-` transfer BRI, `M-` transfer Mandiri, `T-` tunai (pesanan lama `GG-` tetap terbaca). Pembeli menulisnya di berita transfer / menyebutnya saat kirim bukti; penjual mencarinya di kolom cari menu **Pemasukan online**. Kode unik nominal Rp1–99 kini opsional (bawaan mati, saklar di **Aturan ongkir**).
- **Cek status pembayaran** (katalog): setelah membuat pesanan / mengirim bukti, pembeli bisa menekan *Cek status pembayaran* (halaman juga memeriksa otomatis tiap 20 detik). Begitu penjual menandai **Lunas**, muncul *Pembayaran berhasil* dan tombol **Lanjut ke menu utama**. Memakai aksi publik `status-pesanan` (no. pesanan + nomor WA harus cocok).
- `pembukuan.js` — menu **Pembukuan** di dashboard: laporan bulanan (saldo awal, pendapatan per sumber, pengeluaran, laba/rugi, saldo akhir, buku kas berjalan, hutang, rekap tahunan) dari data Keuangan & Hutang, bisa diunduh sebagai **PDF** dan **Excel (.xlsx)**. File .xlsx dibuat langsung di browser tanpa library tambahan.
- `keatas.js` — tombol **↑ Ke atas** yang muncul saat halaman digulir (aplikasi & katalog).
- `mirip.js` — pencocok kemiripan nama barang untuk menu **Request barang** (salinan fungsi yang sama di `server/Code.gs`; ubah keduanya bersamaan).
- `ikon.js` — ikon jenis barang dan pengubah link foto, dipakai bersama `admin.html` dan `katalog.html`.
- `vendor/jspdf.umd.min.js` — [jsPDF](https://github.com/parallax/jsPDF) 2.5.2 (lisensi MIT) untuk membuat PDF katalog.
- `Dashboard Gatar Gear.html` — versi dashboard asli untuk Claude.

## Menjalankan sebagai website (GitHub Pages)

1. Buka **Settings → Pages** di repo ini.
2. Di **Build and deployment**, pilih **Deploy from a branch**, branch `main`, folder `/ (root)`, lalu **Save**.
3. Setelah 1–2 menit website aktif di `https://fang-joker-sys.github.io/Gatar-Gear/`.

## Sinkron HP & laptop (server Google Drive)

Supaya data sama di semua perangkat dan ter-backup di Google Drive, pasang server sinkron sekali saja: lihat [server/README.md](server/README.md).

## Penyimpanan data

Di GitHub Pages, data tersimpan di browser perangkat yang dipakai (localStorage), jadi tiap perangkat punya datanya sendiri.
Gunakan tombol **Unduh cadangan** untuk menyimpan file JSON, dan **Pulihkan dari cadangan** untuk memindahkan data ke perangkat lain.
Jika halaman dibuka sebagai dashboard Claude, data otomatis memakai database dashboard tersebut.

## Foto contoh

Folder `foto-contoh/` berisi 16 foto ilustrasi buatan AI (satu per jenis barang) yang dipakai sementara di kolom Gambar spreadsheet. Di katalog, foto ini diberi label "Foto contoh". Ganti dengan foto asli lewat menu **Foto barang**.
