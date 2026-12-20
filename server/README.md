# Server sinkron Gatar Gear (Google Apps Script)

Server ini membuat data **Keuangan dan Hutang** di website sama di semua perangkat (HP, laptop, tablet).
Datanya tersimpan di Google Sheet **"Gatar Gear - Data Server Sinkron"** di Google Drive, jadi sekaligus menjadi backup.

Server yang sama juga dipakai menu **List Barang & Stok** untuk mengubah harga beli, harga jual, stok,
serta menambah/menghapus barang langsung di spreadsheet **"Gatar Gear - Product"**.

Pemasangan cukup sekali. Sebaiknya lakukan dari laptop, karena editor Apps Script sulit dipakai di HP.

## 1. Pasang kode server

1. Buka spreadsheet **Gatar Gear - Data Server Sinkron** di Google Drive.
2. Menu **Ekstensi → Apps Script**.
3. Hapus semua isi `Code.gs`, lalu tempel seluruh isi file
   https://raw.githubusercontent.com/fang-joker-sys/Gatar-Gear/main/server/Code.gs
4. Di baris `const KODE_AKSES = 'GANTI-KODE-INI';` ganti `GANTI-KODE-INI` dengan kode rahasia buatanmu
   (minimal 8 karakter, misalnya gabungan huruf dan angka). Klik **Simpan** (ikon disket).
5. Di atas editor, pilih fungsi **siapkan**, klik **Jalankan / Run**, lalu izinkan akses
   (*Tinjau izin → pilih akun → Lanjutan → Buka project (tidak aman) → Izinkan*). Ini wajar karena skrip buatanmu sendiri.

## 2. Deploy sebagai Web App

1. Klik **Terapkan / Deploy → Deployment baru**.
2. Klik ikon roda gigi di samping "Pilih jenis", pilih **Aplikasi web / Web app**.
3. Isi:
   - **Jalankan sebagai / Execute as:** *Saya (akunmu)*
   - **Yang memiliki akses / Who has access:** *Siapa saja / Anyone*
4. Klik **Terapkan / Deploy**, lalu salin **URL aplikasi web** (diakhiri `/exec`). Inilah *link server*.

## 3. Hubungkan perangkat

1. Buka website https://fang-joker-sys.github.io/Gatar-Gear/ di perangkat pertama.
2. Klik tombol **Server sinkron**, tempel link server dan kode akses, lalu klik **Hubungkan**.
   Kalau di perangkat itu sudah ada data, website menawarkan untuk mengirimnya ke server.
3. Klik **Server sinkron → Salin link perangkat**. Kirim link itu ke dirimu sendiri (misalnya lewat catatan atau chat ke diri sendiri),
   lalu buka sekali di HP/laptop lain. Perangkat itu langsung terhubung.

> Link perangkat berisi kode akses. Jangan dibagikan ke orang lain: siapa pun yang memegangnya bisa melihat dan mengubah data.

## Memperbarui server (kalau kode Code.gs berubah)

1. Buka **Ekstensi → Apps Script** di spreadsheet server, ganti seluruh isi `Code.gs` dengan versi terbaru dari link di atas.
   **Isi lagi `KODE_AKSES` dengan kode yang sama seperti sebelumnya**, lalu **Simpan**.
2. Pilih fungsi **siapkan** → **Jalankan**. Kalau Google meminta izin baru (misalnya akses ke spreadsheet "Gatar Gear - Product"), izinkan.
3. **Terapkan → Kelola deployment → ikon pensil (Edit) → Versi: Versi baru → Terapkan.**
   Link server (`/exec`) tetap sama, jadi perangkat yang sudah terhubung tidak perlu dihubungkan ulang.

## Catatan

- Perubahan dari perangkat lain muncul dalam sekitar 15 detik.
- Kalau kode di Apps Script diubah, buat versi deploy baru (**Kelola deployment → Edit → Versi: Baru**) supaya link server tetap sama.
- Data keuangan bisa dilihat dan diedit langsung di tab *Transaksi* dan *Hutang* pada spreadsheet server. Jangan ubah kolom `id` dan baris judul.
- Di spreadsheet "Gatar Gear - Product", jangan ganti nama baris judul (ID item, Nama item, Jenis, Harga Beli, Harga Jual, Stok, Status, Best Seller, Gambar): server mencari kolom berdasarkan judul itu.
- Saat stok diubah dari website, kolom Status ikut diisi otomatis: stok 0 → "Perlu pembelian ulang", stok > 0 → "Tersedia".
- **Stok berkurang otomatis saat Lunas**: ketika pesanan online diubah menjadi **Lunas**, stok tiap barang di pesanan itu dikurangi (tidak di bawah 0, barang dengan stok kosong dilewati). Bila status Lunas diubah lagi (Ditolak/Batal/dll.) atau datanya dihapus, stok dikembalikan. Yang sudah dipotong dicatat di kolom baru `stok_dipotong` tab "Pemasukan Online", jadi tidak pernah terpotong dua kali. Pesanan yang sudah Lunas sebelum fitur ini tidak dipotong.
- **Stok belum dicatat**: barang yang kolom Stok-nya kosong (status tidak "Perlu…/Habis/Kosong") tetap bisa dipesan, tapi maksimal **3 per pesanan** (`MAKS_TANPA_STOK`) sampai stoknya diisi.
- Katalog publik (`katalog.html`): link katalog yang memakai server hanya bisa memanggil aksi `katalog`, yang tidak butuh kode akses dan hanya mengirim ID, nama, jenis, harga jual, stok, status, dan link foto. Harga beli, keuangan, dan hutang tidak pernah ikut terkirim. Katalog dan gambar QRIS/foto toko (aksi publik `aset`, juga mengirim kunci `server`) dibaca lewat server, sehingga spreadsheet "Gatar Gear - Product" **boleh dan sebaiknya dibuat privat** (Bagikan → Akses umum: *Dibatasi*) agar harga beli tidak bisa dibaca orang lain.
- Kolom **Gambar** (kolom I) berisi link foto barang untuk katalog. Link Google Drive bisa dipakai asal file foto dibagikan "Siapa saja yang memiliki link".
- Menu **Foto barang** di website mengupload foto lewat server ini ke folder **"Gatar Gear - Foto Barang"** di Google Drive. Foto dibagikan otomatis "Siapa saja yang memiliki link: Pelihat" supaya bisa tampil di katalog, dan linknya ditulis ke kolom Gambar. Foto lama yang diganti/dihapus dipindah ke Sampah Drive. Setelah memperbarui Code.gs, jalankan **siapkan** sekali agar Google meminta izin akses Drive.
- **Request barang**: pembeli bisa mengisi form *Request* di halaman katalog (form hanya muncul kalau link katalog dibuat dari menu **Bagikan katalog** / **Katalog** dengan server tersambung; link itu berisi alamat server, **tanpa** kode akses). Request disimpan di tab **"Request"** pada spreadsheet "Gatar Gear - Data Server Sinkron" di Google Drive. Kalau ada `BATAS_MIRIP` (bawaan 2) orang atau lebih yang meminta barang mirip, server mengirim email ke akun Google pemilik script (maks. sekali per 6 jam per barang; matikan dengan `KIRIM_EMAIL = false`), dan website menampilkan notifikasi di menu **Request barang**. Setelah memperbarui Code.gs, jalankan **siapkan** sekali agar Google meminta izin mengirim email.
- **Katalog tersambung otomatis**: saat dashboard terhubung ke server, alamat server (/exec) ditulis otomatis ke tab **Pengaturan** (kunci `server`) di "Gatar Gear - Product". Dengan itu katalog di gatargear.web.id/katalog memakai alur checkout server, sehingga setiap checkout tercatat di **Pemasukan online**. Kode akses tidak pernah ditulis ke sana. Butuh Code.gs versi terbaru (aksi `server-umum`); bila belum, menu Pemasukan online menampilkan peringatan beserta cara manualnya.
- **QRIS & foto toko**: menu **QRIS & foto toko** di website mengupload gambar lewat server ini ke folder "Gatar Gear - Foto Barang" di Google Drive. Link gambarnya ditulis ke tab **"Pengaturan"** (kolom kunci | nilai) di spreadsheet "Gatar Gear - Product", sehingga katalog bisa menampilkannya tanpa login. Gambar lama yang diganti/dihapus dipindah ke Sampah Drive. Butuh Code.gs versi terbaru (jalankan **siapkan** sekali untuk membuat tab Pengaturan, lalu deploy **Versi baru**).
- **Pemasukan online**: setiap pesanan dari katalog (dengan server tersambung) otomatis tercatat di tab **"Pemasukan Online"** spreadsheet "Gatar Gear - Data Server Sinkron" (status *Belum bayar*). Pembeli bisa mengirim bukti transfer QRIS/BRI/Mandiri lewat form **Konfirmasi pembayaran** di katalog; foto bukti disimpan di folder **privat** "Gatar Gear - Bukti Pembayaran" (tidak dibagikan), statusnya jadi *Menunggu verifikasi*, dan server mengirim email ke pemilik script. Di menu **Pemasukan online** website, cek mutasi rekening/aplikasi QRIS lalu klik **Tandai Lunas** — jumlahnya otomatis masuk **Keuangan** sebagai pendapatan (status lain menghapusnya lagi). Pemasukan dari luar katalog bisa dicatat manual dengan **+ Catat pemasukan**. Mutasi bank/QRIS tidak dibaca otomatis (butuh API resmi bank). Setelah memperbarui Code.gs, jalankan **siapkan** sekali (membuat tab & folder, meminta izin), lalu deploy **Versi baru**.
- **Ongkir & pesanan dihitung server**: saat checkout, katalog meminta server menghitung ongkir dan total (`hitung`), lalu membuat pesanan (`buat-pesanan`). Harga barang selalu diambil dari spreadsheet produk (angka dari browser tidak dipakai) dan stok dicek. Tarif ongkir (kurir lokal per km, ekspedisi per zona & kg, batas waktu bayar, kode unik Rp1–99) diatur di menu **Aturan ongkir** website dan disimpan di Script Properties (`ongkir`). Pesanan QRIS/transfer berstatus *Belum bayar* dengan batas waktu (bawaan 30 menit); lewat batas → *Kedaluwarsa* (dicek pemicu waktu tiap 10 menit dan setiap daftar dibaca). Ongkir yang tidak bisa dihitung otomatis (di luar jangkauan kurir lokal, zona tidak ada, aki/cat semprot lewat ekspedisi) → *Perlu dicek penjual*, tanpa QRIS. Tab "Pemasukan Online" mendapat kolom baru: `kirim, alamat, subtotal, ongkir, kode_unik, kadaluarsa, barang` (header diperbarui otomatis). Setelah memperbarui Code.gs, **wajib** jalankan **siapkan** sekali (memasang pemicu waktu & meminta izin), lalu deploy **Versi baru**. Server versi lama tetap bisa dipakai katalog (alur estimasi lama).
- **Potongan ongkir** (menu Aturan ongkir → *Potongan ongkir*): urutan subsidi (tetap Rp / persen dari ongkir, opsional maksimal) → potongan untuk belanja minimum (bawaan: belanja ≥ Rp150.000, potongan maks. Rp20.000). Jumlah semua potongan dibatasi **% dari margin kotor** pesanan (bawaan 30%; harga jual − harga beli dari spreadsheet produk, dihitung di server, harga beli tidak pernah dikirim ke katalog). Barang tanpa harga beli dianggap tanpa margin. Setiap pesanan menyimpan ongkir asli (`ongkir`), `potongan`, dan keterangan `promo`; `jumlah` = subtotal + ongkir − potongan + kode unik.
- **Voucher** (menu **Voucher** di website, tersimpan di tab **"Voucher"** spreadsheet server): kode, jenis (*persen* dari belanja dengan potongan maks., atau *potongan ongkir* Rp), minimal belanja, kuota, batas per nomor WA, tanggal mulai/berakhir, aktif. Satu voucher per pesanan, dihitung setelah subsidi & potongan ongkir, dan **ikut dibatasi % margin kotor** (sisa setelah potongan ongkir). Pemakaian dihitung langsung dari tab "Pemasukan Online" (kolom `voucher`, `potongan_voucher` + status): *ditahan* = pesanan aktif, *terpakai* = Lunas, kembali otomatis kalau Kedaluwarsa/Batal/Ditolak. Pesanan dibuat di dalam kunci (LockService), jadi sisa kuota tidak bisa dipakai dua pesanan sekaligus.
- **Ongkir final & selisih** (tombol **🚚 Ongkir final** di menu Pemasukan online, aturan di Aturan ongkir → *Ongkir final & selisih*). Penjual mengisi ongkir sebenarnya:
  - pesanan **belum dibayar** (Perlu dicek penjual / Belum bayar / Kedaluwarsa): total dihitung ulang (potongan ongkir ikut dihitung, kode unik baru), status *Belum bayar*, batas bayar `jamTagihan` (bawaan 24 jam), dan dibuat **link bayar** `katalog.html?s=…#tagihan=NO.TOKEN` (token acak per pesanan, tanpa kode akses) untuk dikirim lewat WhatsApp;
  - pesanan **sudah dibayar** (Lunas / Menunggu verifikasi): selisih = ongkir sebenarnya − ongkir saat pesanan dibuat. Lebih mahal ≥ `ambang` (bawaan Rp5.000) → baris baru **tagihan selisih** `NO-S` (kolom `induk`) dengan link bayar 24 jam; lebih mahal < ambang → ditanggung toko; lebih murah ≥ `minKembali` → **voucher saldo** `KB…` khusus nomor WA pembeli, sekali pakai, berlaku `hariVoucher` (bawaan 90) hari, tidak dibatasi margin.
  Kolom baru: `ongkir_final, token, induk`; tab Voucher mendapat kolom `wa`.
