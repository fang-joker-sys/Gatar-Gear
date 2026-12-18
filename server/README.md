# Server sinkron Gatar Gear (Google Apps Script)

Server ini membuat data **Stok, Keuangan, dan Hutang** di website sama di semua perangkat (HP, laptop, tablet).
Datanya tersimpan di Google Sheet **"Gatar Gear - Data Server Sinkron"** di Google Drive, jadi sekaligus menjadi backup.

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

## Catatan

- Perubahan dari perangkat lain muncul dalam sekitar 15 detik.
- Kalau kode di Apps Script diubah, buat versi deploy baru (**Kelola deployment → Edit → Versi: Baru**) supaya link server tetap sama.
- Data bisa dilihat dan diedit langsung di tab *Stok*, *Transaksi*, *Hutang* pada spreadsheet. Jangan ubah kolom `id` dan baris judul.
