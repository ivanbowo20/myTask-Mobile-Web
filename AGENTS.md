# Repository Agent & Engineering Instructions

**WAJIB DIBACA (MANDATORY PRE-FLIGHT):**
Sebelum melakukan perubahan kode apa pun—termasuk edit file, perbaikan bug, implementasi fitur baru, refactoring, atau audit kode—**wajib membaca dan mematuhi** panduan lengkap pada:

- [`MASTER_ENGINEERING_DESIGN_SYSTEM.md`](./MASTER_ENGINEERING_DESIGN_SYSTEM.md)

## Ringkasan Kepatuhan Wajib
1. **Cognitive Gate & Inspeksi Konfigurasi:** Selalu periksa `package.json`, `jsconfig.json`, dan struktur terkait sebelum menulis kode; ajukan klarifikasi bila ada ambiguitas arsitektur.
2. **Plan Preview Gate & Atomic Execution:** Tampilkan *Plan Preview* sebelum menyentuh >1 file atau mengubah struktur folder; eksekusi satu file/tugas secara berurutan dengan pelacakan pemanggil (*callers*).
3. **Folder, Module & Security Hygiene (AEGIS):** Pisahkan UI (`components/`, `app/`), domain/services (`lib/modules/`), dan infrastruktur (`lib/`); jaga fungsi <= 80 baris, file <= 300 baris, validasi input server-side, dan nol kebocoran secret.
4. **Root-Cause Debugging:** Ikuti investigasi 4 langkah sebelum memperbaiki bug; dilarang menebak (*shotgun debugging*).
5. **Anti-AI Slop UI/UX (SielloMita 23-Rule Engine):** Patuhi seluruh 23 aturan visual, larangan emoji/sparkle, animasi GPU-composited (`transform`/`opacity`), dan 5 state komponen (`idle`, `loading`, `empty`, `error`, `success`).
6. **Verifikasi Pasif:** Jalankan `npm run lint` (AST scope & import verification) serta test suite terkait setelah perubahan kode; dilarang menyalakan dev server via shell.
