# Kontrak API (v0.2, konsep baru)

Alur: **Login → isi form → Dashboard 3 bagian** (Lowongan kerja, Scan scam, Keluhan karier).
Semua endpoint ada di folder `/api` (Vercel Serverless). Base URL: `https://tech-league.vercel.app`.
Ubah dokumen ini hanya lewat diskusi tim.

Status tiap endpoint: ✅ sudah jalan | 🟡 draf (menunggu konfirmasi) | ⬜ menyusul

## Aturan umum

- Format: JSON (`Content-Type: application/json`).
- Auth: login/register langsung ke Supabase lewat `supabase-js` (frontend). Hasilnya `access_token`.
- Kirim ke backend lewat header `Authorization: Bearer <access_token>`. Token berlaku ±1 jam.
- Respons sukses: `{ "ok": true, "data": ... }`
- Respons gagal: `{ "ok": false, "error": { "code": "STRING", "message": "pesan singkat" } }`
- Kode error: `UNAUTHORIZED`, `BAD_REQUEST`, `NOT_FOUND`, `DB_ERROR`, `AI_ERROR`.
- Tingkat risiko: `rendah` | `sedang` | `tinggi`. `rendah` artinya "tidak ada ciri umum penipuan yang terdeteksi", **bukan** jaminan aman.
- Semua data demo = sintetis. Nama perusahaan dan kontak di loker contoh = fiktif.

---

## 1. Form awal (profil)

### ✅ `POST /api/profile`  (butuh login)
Menyimpan jawaban form. Boleh dipanggil ulang untuk memperbarui.

Request:
```json
{
  "education": "SMK (akan magang)",
  "interests": "Desain/kreatif",
  "goal": "Magang",
  "location": "Kudus",
  "salary": "Uang saku magang",
  "readiness": "Belum punya CV"
}
```
Wajib: `education` dan `goal`. Field lain opsional. Teks dipotong 300 karakter.

Response `data`: objek profil yang tersimpan (isi sama dengan request).

Pilihan nilai yang disarankan untuk form (dropdown/chip):
- `education`: "SMK (akan magang)", "Mahasiswa", "Baru lulus"
- `interests`: "Desain/kreatif", "Coding/teknologi", "Administrasi/data", "Melayani orang", "Jualan/bisnis"
- `goal`: "Magang", "Kerja pertama (full-time)", "Part-time"
- `location`: "Kudus", "Semarang", "Jepara", "Remote/online"
- `salary`: "Uang saku magang", "Rp1-2 juta", "Rp2-3 juta", "Rp3 juta ke atas"
- `readiness`: "Belum punya CV", "Punya CV, belum portofolio", "CV dan portofolio siap"

### ✅ `GET /api/profile`  (butuh login)
Response `data`: objek profil, atau `null` jika form belum diisi (arahkan user ke form).

---

## 2. Dashboard: Lowongan kerja

### ✅ `GET /api/jobs`  (publik)
Query opsional: `?q=magang&location=kudus`

Response `data`:
```json
[
  {
    "id": "job_001",
    "title": "Magang Desain Grafis",
    "company": "Studio Kreasi Nusantara",
    "location": "Kudus",
    "salary": "Rp1.500.000/bulan",
    "matchScore": null,
    "riskLevel": null
  }
]
```
`matchScore` dan `riskLevel` masih `null`. Untuk label risiko, panggil `POST /api/scan` dengan `jobId` (lihat bagian 3). Detail loker lengkap (deskripsi, syarat, kontak) menyusul via `GET /api/jobs/:id` ⬜.

### ⬜ Lamar dengan persetujuan manusia (human-in-the-loop)
- `POST /api/apply/draft` `{ "jobId" }` → `{ "draftId", "draft", "requiresConfirmation" }` (agen menyusun draf, **belum menyimpan**).
- `POST /api/apply/approve` `{ "draftId", "finalText", "confirmedRisk" }` → `{ "applicationId", "status" }`. Hanya ini yang menyimpan lamaran, dipanggil setelah user menekan Approve. Loker berisiko `tinggi` wajib `confirmedRisk: true`.
- `GET /api/applications` → daftar lamaran user.

---

## 3. Dashboard: Scan scam

### ✅ `POST /api/scan`  (butuh login)
Isi salah satu: `text` (teks loker yang ditempel) atau `jobId` (loker di database).

Request:
```json
{ "text": "Admin online gaji 8 juta, tanpa interview. Wajib transfer biaya pendaftaran Rp250.000." }
```
atau `{ "jobId": "job_007" }`

Response `data`:
```json
{
  "riskScore": 100,
  "level": "tinggi",
  "reasons": [
    { "layer": "rule", "flag": "minta_biaya", "detail": "Meminta pelamar membayar sesuatu (ditemukan: \"biaya pendaftaran\")" }
  ],
  "advice": ["Perusahaan resmi tidak memungut biaya dari pelamar. Jangan transfer uang apa pun."],
  "toolsCalled": ["rule_engine"]
}
```
Skor 0-100: `rendah` < 25, `sedang` 25-59, `tinggi` ≥ 60. Lapis berikutnya (cek domain, analisis AI) akan menambah isi `reasons` dan `toolsCalled` tanpa mengubah bentuk respons. Input `url` belum didukung ⬜.

---

## 4. Dashboard: Keluhan karier sejauh ini  🟡 DRAF

Asumsi: user menulis keluhan/kendala saat mencari kerja, agen mendiagnosis dan menyusun rencana langkah. Rencana yang berdampak menunggu persetujuan user. Bentuk final menunggu konfirmasi tim.

### 🟡 `POST /api/complaints`  (butuh login)
Request: `{ "text": "Sudah kirim 20 lamaran tapi tidak ada balasan" }`

Response `data`:
```json
{
  "id": "c_001",
  "text": "Sudah kirim 20 lamaran tapi tidak ada balasan",
  "diagnosis": "CV kemungkinan belum sesuai kebutuhan posisi",
  "causes": ["CV belum disesuaikan per posisi", "Portofolio belum ada"],
  "plan": [
    { "id": 1, "task": "Perbarui CV untuk posisi desain", "requiresApproval": false },
    { "id": 2, "task": "Kirim draf lamaran ke 3 loker yang cocok", "requiresApproval": true }
  ],
  "status": "menunggu_persetujuan",
  "createdAt": "2026-12-27T10:00:00+07:00"
}
```

### 🟡 `GET /api/complaints`  (butuh login)
Riwayat keluhan user, terbaru dulu: array berisi objek seperti di atas.

### 🟡 `POST /api/complaints/approve`  (butuh login)
Request: `{ "complaintId": "c_001", "approvedTaskIds": [2] }` → `{ "complaintId": "c_001", "status": "disetujui" }`
Langkah yang `requiresApproval: true` hanya dijalankan agen setelah user menyetujui.

---

## 5. Pendukung

### ✅ `GET /api/agent-log`  (butuh login)
Riwayat aktivitas agen user (50 terbaru).
```json
[
  { "time": "2026-12-26T10:15:00+07:00", "tool": "rule_engine", "summary": "Memindai loker: risiko tinggi (skor 100)", "requestedApproval": false }
]
```
Tampilkan sebagai "Aktivitas agen" supaya terlihat tool apa yang dipanggil dan kapan.

### ✅ `GET /api/me`  (butuh login)
Response `data`: `{ "id": "...", "email": "..." }`. Dipakai untuk mengecek token valid.

### Opsional / cadangan
- ✅ `POST /api/interview`: wawancara via chat (tidak dipakai di konsep baru, disimpan sebagai cadangan).
- ✅ `GET /api/roadmap` dan `PATCH /api/roadmap/checklist`: peta persiapan (opsional, tergantung waktu).

---

## Catatan tim

- Mock JSON untuk frontend di `/mock/*.json`.
- Perubahan kontrak = update file ini + kabari di grup.
- Detail model, prompt, dan daftar tool agen ada di `docs/agent.md` (tanggung jawab Dayana).