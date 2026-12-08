# AEGIS BACKEND & TRINITY CODE SECURITY AUDIT REPORT

**Target:** MyTask v2 (`todoweb-v2`) — Existing Auth/Account Boundaries, Supabase Keep-Alive, and Proposed Task Collaboration Architecture  
**Standard:** OWASP Top 10:2025 (Final) × Cloudflare 6-Phase Adversarial Verification × Trinity Code  
**Mode:** Read-Only Security & Architecture Audit (Zero Source Mutations)  

---

## 1. Executive Security Summary

| Domain | Status Saat Ini | Risiko Utama Terhadap Akun / Data |
| :--- | :--- | :--- |
| **Autentikasi Akun & Google OAuth** (`lib/auth.js`) | **Baik (Ada 2 Poin Pengerasan)** | `disableImplicitLinking: true` aktif sehingga akun Google tidak dapat ditautkan paksa oleh pendaftar email manual. Namun pendaftaran email/password belum mewajibkan `emailVerified`, sehingga fitur kolaborasi wajib memverifikasi status `emailVerified` dan persetujuan eksplisit. |
| **OAuth Popup Handoff** (`lib/auth-popup-handoff.js`, `app/api/auth/popup-session/route.js`) | **Kuat** | Menggunakan `flowId` 256-bit, enkripsi AES-256-GCM, konsumsi atomik single-use (`DELETE ... RETURNING`), serta cookie `HttpOnly` + `Secure`. |
| **Content-Security-Policy** (`next.config.js`) | **Perlu Perbaikan Sebelum Realtime** | `connect-src 'self' https:` di mode production memblokir `wss://` (WebSocket Supabase Realtime). |
| **Database & Keep-Alive** (`supabase/schema.sql`, `.github/workflows/supabase-keep-alive.yml`) | **Kuat (Perlu Pengecualian Purge)** | Akses `anon`/`authenticated` dicabut total dari tabel `public`. Namun `purge_old_completed_tasks()` otomatis mengarsipkan tugas selesai > 3 hari sehingga berisiko menyembunyikan tugas kelompok jika tidak dikecualikan. |

---

## 2. Vulnerability & Hardening Matrix (OWASP Top 10:2025)

| ID | Severity | OWASP 2025 Tag | Lokasi / Komponen | Status | Ringkasan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **AEG-01** | **HIGH** | `A02: Security Misconfiguration` | `next.config.js:17-19` | **CONFIRMED** | CSP production `connect-src 'self' https:` memblokir koneksi WebSocket `wss://*.supabase.co` untuk Realtime Broadcast. |
| **AEG-02** | **HIGH** | `A01: Broken Access Control` & `A07: Auth Failures` | `lib/auth.js:415-418` + Rencana Kolaborasi | **CONFIRMED** | Pendaftaran email/password tidak mewajibkan verifikasi email (`emailVerified: false`). Klaim undangan berbasis email tanpa cek `emailVerified` atau persetujuan Owner dapat dimanfaatkan oleh akun tidak terverifikasi. |
| **AEG-03** | **HIGH** | `A06: Insecure Design` & `A10: Exceptional Conditions` | `lib/modules/tasks/task.repository.js:104-155` | **CONFIRMED** | `updateTaskInDb` menimpa penuh JSONB `subtasks`. Dua kolaborator yang mencentang sub-tugas berbeda secara bersamaan akan saling menimpa perubahan. |
| **AEG-04** | **MEDIUM** | `A01: Broken Access Control` (Post-Revocation) | Rencana `collab_channel_key` | **DESIGN GUARD** | Mantan kolaborator yang dikeluarkan masih menyimpan `collab_channel_key` lama kecuali UUID channel di-rotate setiap kali anggota keluar/dikeluarkan atau link dicabut. |
| **AEG-05** | **MEDIUM** | `A04: Cryptographic Failures` | Rencana `task_invites.token` | **DESIGN GUARD** | Token undangan harus disimpan sebagai **SHA-256 hash (`token_hash`)** di PostgreSQL, bukan plaintext, dengan masa berlaku maks. 7 hari. |
| **AEG-06** | **MEDIUM** | `A07: Auth Failures` (CSRF Defense-in-Depth) | `lib/auth.js:140-144` & `app/api/tasks/*` | **CONFIRMED** | Cookie sesi memakai `sameSite: "none"` demi kompatibilitas iframe preview. Endpoint mutasi kolaborasi wajib memverifikasi header `Origin` / `Host` (`isSameOriginRequest`). |
| **AEG-07** | **MEDIUM** | `A06: Insecure Design` (Auto-Purge Collision) | `supabase/schema.sql:283-300` | **CONFIRMED** | `purge_old_completed_tasks()` menghapus lunak tugas selesai > 3 hari tanpa mengecek apakah tugas tersebut merupakan tugas kolaborasi. |
| **AEG-08** | **LOW** | `A01: Open Redirect` & `A09: Email Enumeration` | `middleware.js` + `AuthSlider.js` + Invite API | **DESIGN GUARD** | Parameter `callbackUrl` wajib lolos validasi path relatif ketat (`^\/(?!\/)`), dan endpoint undangan email wajib mengembalikan pesan seragam agar email pengguna terdaftar tidak dapat di-enumerasi. |

---

## 3. Deep Dive & Adversarial Verification

### [AEG-01] CSP Production Memblokir WebSocket Supabase Realtime (`next.config.js:17-19`)
- **Kode Terobservasi:**
  ```javascript
  const connectSrc = isProd
    ? "connect-src 'self' https:"
    : "connect-src 'self' https: ws: wss:";
  ```
- **Verifier Check:** Tidak ada rule `wss:` di `isProd`. Browser modern menolak `new WebSocket("wss://<ref>.supabase.co/realtime/v1/websocket")` saat `NODE_ENV === "production"`.
- **Patch yang Direncanakan:** Tambahkan host `wss:` Supabase secara terarah (misal `wss://*.supabase.co` atau host spesifik dari `NEXT_PUBLIC_SUPABASE_URL`) pada `connectSrc` di `next.config.js`.

### [AEG-02] Perlindungan Anti-Takeover & Klaim Undangan (`lib/auth.js:415-428`)
- **Bukti Aman pada Akun Utama:** `accountLinking.disableImplicitLinking: true` (`lib/auth.js:426`) mencegah akun email/password mengambil alih akun Google OAuth milik korban. Cookie sesi juga bertanda `httpOnly: true` dan `secure: true`.
- **Celah pada Alur Kolaborasi:** Jika penyerang mendaftarkan email teman yang belum punya akun (menghasilkan `emailVerified: false`), penyerang tidak boleh bisa otomatis masuk ke tugas kelompok.
- **Kontrol Berlapis (Defense-in-Depth):**
  1. Undangan email berstatus `pending` dan **wajib dikonfirmasi ("Terima / Tolak")** oleh penerima melalui pusat notifikasi.
  2. Link undangan berstatus **Request-to-Join**: teman klik link -> login Google/Email -> muncul notifikasi persetujuan di **Owner** untuk klik **Terima** atau **Tolak**.
  3. Batasi klaim undangan berbasis email hanya untuk akun dengan `emailVerified === true` (Google OAuth selalu `true`), atau tampilkan status verifikasi email dengan jelas pada kartu persetujuan Owner.

### [AEG-04] Rotasi `collab_channel_key` Saat Pencabutan Akses
- **Prinsip:** Setiap tugas memiliki `collab_channel_key uuid`. Channel Broadcast Supabase **hanya** mengirim sinyal ringan `{ taskId, versionTs, actorId }` tanpa isi tugas. Saat anggota keluar/dikeluarkan atau link di-reset, query `UPDATE public.tasks SET collab_channel_key = gen_random_uuid()` otomatis memutus koneksi sinyal pihak yang dicabut.

### [AEG-06] Perlindungan CSRF pada Endpoint Kolaborasi
- **Konteks:** `lib/auth.js:140-144` menyetel `sameSite: "none"` pada cookie sesi. Meskipun `X-Frame-Options: DENY` dan `frame-ancestors 'none'` mencegah clickjacking di production, form/fetch cross-site tetap dapat memicu permintaan jika tidak ada pengecekan Origin.
- **Kontrol:** Terapkan helper `assertSameOrigin(request)` pada seluruh endpoint mutasi kolaborasi (`/api/tasks/collaborators`, `/api/tasks/invites`, `/api/tasks/subtask`) yang menolak request jika header `Origin` ada dan host-nya tidak cocok dengan host server (atau jika `Sec-Fetch-Site === 'cross-site'`).

### [AEG-07] Integrasi `/supabase-keep-alive` (`supabase/schema.sql:283-300` & `.github/workflows/supabase-keep-alive.yml`)
- Workflow `.github/workflows/supabase-keep-alive.yml` dan `scripts/ping-supabase.js` sudah aktif menjaga Supabase Free Tier agar tidak terkena auto-pause 7 hari via RPC `purge_old_completed_tasks` (tier 1) dan `ping()` (tier 2).
- **Penyesuaian Wajib:** Perbarui `purge_old_completed_tasks()` agar mengecualikan tugas yang masih memiliki entri di `public.task_collaborators` (tidak ikut terhapus otomatis setelah 3 hari selesai).

---

## 4. Checklist Pengerasan Cloud & Database
- [x] `anon` dan `authenticated` sudah dicabut dari semua tabel `public` (`supabase/schema.sql:364-368`).
- [x] `SUPABASE_SERVICE_ROLE_KEY` tidak pernah diekspos ke `NEXT_PUBLIC_*` atau client bundle.
- [ ] **Pengingat Opsional User:** Aktifkan *Spend Cap / Email Alert* di dashboard Supabase dan Vercel untuk memantau kuota koneksi & bandwidth gratis.
