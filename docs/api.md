# Kontrak API (v0.3)

Alur: **Login → isi form → Dashboard 3 bagian** (Lowongan kerja, Scan scam, Keluhan karier).
Semua endpoint ada di folder `/api` (Vercel Serverless). Base URL: `https://tech-league.vercel.app`.
Ubah dokumen ini hanya lewat diskusi tim.

Status: ✅ sudah jalan | ⬜ menyusul

## Aturan umum

- Format: JSON (`Content-Type: application/json`).
- Login/register langsung ke Supabase lewat `supabase-js` (frontend). Hasilnya `access_token`.
- Ke backend kirim header `Authorization: Bearer <access_token>`. Token berlaku ±1 jam.
- Sukses: `{ "ok": true, "data": ... }`
- Gagal: `{ "ok": false, "error": { "code": "STRING", "message": "pesan singkat" } }`
- Kode error: `UNAUTHORIZED`, `BAD_REQUEST`, `NOT_FOUND`, `DB_ERROR`, `AI_ERROR`.
- Tingkat risiko: `rendah` | `sedang` | `tinggi`. `rendah` = "tidak ada ciri umum penipuan yang terdeteksi", **bukan** jaminan aman.
- Semua waktu dalam UTC (`+00:00`). Tampilkan dengan zona `Asia/Jakarta`.
- Semua data demo = sintetis. Nama perusahaan dan kontak di loker contoh = fiktif.

---

## 1. Form awal (profil)

### ✅ `POST /api/profile`  (login)
Simpan jawaban form (boleh dipanggil ulang untuk memperbarui). Wajib: `education` dan `goal`.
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
Response `data`: objek profil yang tersimpan.

Pilihan yang disarankan untuk form:
- `education`: "SMK (akan magang)", "Mahasiswa", "Baru lulus"
- `interests`: "Desain/kreatif", "Coding/teknologi", "Administrasi/data", "Melayani orang", "Jualan/bisnis"
- `goal`: "Magang", "Kerja pertama (full-time)", "Part-time"
- `location`: "Kudus", "Semarang", "Jepara", "Remote/online"
- `salary`: "Uang saku magang", "Rp1-2 juta", "Rp2-3 juta", "Rp3 juta ke atas"
- `readiness`: "Belum punya CV", "Punya CV, belum portofolio", "CV dan portofolio siap"

### ✅ `GET /api/profile`  (login)
Response `data`: objek profil, atau `null` jika form belum diisi (arahkan user ke form).

---

## 2. Dashboard: Lowongan kerja

### ✅ `GET /api/jobs`
Login **opsional**. Tanpa login: `matchScore` = `null`. Dengan login dan profil terisi: skor kecocokan dihitung.
Query opsional: `?q=magang&location=kudus`.
Urutan: jika ada skor, loker berisiko rendah dulu lalu skor tertinggi; loker berisiko tinggi di paling bawah.

Response `data`:
```json
[
  {
    "id": "job_001",
    "title": "Magang Desain Grafis",
    "company": "Studio Kreasi Nusantara",
    "location": "Kudus",
    "salary": "Rp1.500.000/bulan",
    "matchScore": 95,
    "matchReasons": ["Sesuai minat: Desain/kreatif", "Sesuai tujuan: magang", "Lokasi cocok: Kudus"],
    "riskLevel": "rendah",
    "riskScore": 0
  }
]
```
Loker `riskLevel: "tinggi"` mendapat `matchScore` maksimal 20.

### ✅ `GET /api/jobs?id=job_001`
Detail satu loker. Tambahan field: `description`, `requirements` (array), `contact`, `riskReasons` (array `{layer, flag, detail}`), `riskAdvice` (array teks).

### ✅ Lamar dengan persetujuan manusia (human-in-the-loop)
Agen hanya **menyusun draf**. Lamaran baru tersimpan setelah user menekan Approve.

**`POST /api/apply/draft`** (login): `{ "jobId": "job_001" }`
```json
{
  "draftId": "uuid",
  "draft": "Kepada Yth. HRD ...",
  "riskLevel": "rendah",
  "riskScore": 0,
  "warnings": [],
  "requiresConfirmation": false,
  "notes": ["Ganti teks dalam tanda [ ] sebelum menyetujui"]
}
```
Jika `requiresConfirmation: true` (loker berisiko tinggi), tampilkan peringatan (`warnings`) dan minta user mencentang konfirmasi.

**`POST /api/apply/approve`** (login): `{ "draftId": "uuid", "finalText": "teks hasil edit user", "confirmedRisk": true }`
- `finalText` opsional (kosong = pakai draf apa adanya).
- `confirmedRisk` wajib `true` untuk loker berisiko tinggi, kalau tidak error `BAD_REQUEST`.
- Satu loker hanya bisa dilamar sekali per user.
- Response `data`: `{ "applicationId": "uuid", "status": "tersimpan", "jobId": "job_001" }`
- Lamaran dicatat di aplikasi (tracker). Tidak ada pengiriman ke perusahaan.

**`GET /api/applications`** (login):
```json
[{ "id": "uuid", "jobId": "job_001", "jobTitle": "Magang Desain Grafis", "company": "Studio Kreasi Nusantara", "status": "tersimpan", "createdAt": "2026-12-27T14:00:00+00:00" }]
```

---

## 3. Dashboard: Scan scam

### ✅ `POST /api/scan`  (login)
Isi salah satu atau gabungan: `text` (teks loker yang ditempel), `url` (halaman dibaca otomatis jika bisa, jika tidak hanya domainnya yang diperiksa), atau `jobId`.
```json
{ "text": "Admin online gaji 8 juta, tanpa interview. Wajib transfer biaya pendaftaran Rp250.000." }
```
Response `data`:
```json
{
  "riskScore": 100,
  "level": "tinggi",
  "reasons": [{ "layer": "rule", "flag": "minta_biaya", "detail": "Meminta pelamar membayar sesuatu (ditemukan: \"biaya pendaftaran\")" }],
  "advice": ["Perusahaan resmi tidak memungut biaya dari pelamar. Jangan transfer uang apa pun."],
  "toolsCalled": ["rule_engine"]
}
```
Skor 0-100: `rendah` < 25, `sedang` 25-59, `tinggi` ≥ 60. Lapis 2 (✅) menambah `reasons` berlayer `tool`: `domain_baru`, `link_pendek`, `mengaku_perusahaan_lain`, `domain_terverifikasi` (mengurangi skor). Respons juga memuat `domainChecks`, misalnya `[{ "domain": "kerja-cepat.xyz", "checked": true, "registeredAt": "2026-12-10T00:00:00Z", "ageDays": 18 }]` (`checked: false` + `note` jika umur domain tidak bisa diperiksa, dan itu tidak mempengaruhi skor). `toolsCalled` bisa memuat `rule_engine`, `lookup_company`, `check_domain_age`. Lapis 3 (✅, aktif jika `GEMINI_API_KEY` terisi) menambah `aiAnalysis`: `{ "used": true, "suspicious": true, "confidence": "tinggi", "explanation": "penjelasan singkat" }` atau `{ "used": false, "note": "alasan" }`, serta `reasons` berlayer `llm`. AI hanya boleh **menaikkan** skor (maks +20), tidak pernah menurunkannya, dan `toolsCalled` memuat `ai_analysis` saat dipakai. Jika memakai `url`, respons memuat `pageRead`: `{ "ok": true }` atau `{ "ok": false, "note": "alasan halaman tidak bisa dibaca" }`. Banyak situs (LinkedIn, Instagram, Facebook) memblokir pembacaan otomatis, jadi sediakan juga kolom untuk menempel teks.

---

## 4. Dashboard: Keluhan karier sejauh ini

User menulis keluhan, agen memanggil tool, mendiagnosis, dan menyusun rencana. Langkah berdampak menunggu persetujuan user.

### ✅ `POST /api/complaints`  (login)
Request: `{ "text": "Sudah kirim 20 lamaran tapi tidak ada balasan" }` (10-1000 karakter)

Response `data`:
```json
{
  "id": "uuid",
  "text": "...",
  "diagnosis": "Kemungkinan penyebab utama: ...",
  "causes": ["..."],
  "plan": [
    { "id": 1, "task": "Sesuaikan CV dengan satu posisi target", "requiresApproval": false },
    { "id": 6, "task": "Siapkan draf lamaran untuk 3 loker yang lolos pemindaian: ...", "requiresApproval": true }
  ],
  "approvedTaskIds": [],
  "status": "menunggu_persetujuan",
  "createdAt": "2026-12-27T13:53:59+00:00",
  "suggestedJobs": [{ "id": "job_001", "title": "Magang Desain Grafis", "company": "...", "location": "Kudus", "riskLevel": "rendah" }],
  "toolsCalled": ["get_profile", "count_applications", "find_safe_jobs"]
}
```
Status: `menunggu_persetujuan` | `tidak_perlu_persetujuan` | `disetujui` | `ditolak`.
Tampilkan tombol Setujui hanya pada langkah dengan `requiresApproval: true`. Untuk menindaklanjuti langkah "draf lamaran", panggil `/api/apply/draft` untuk tiap loker di `suggestedJobs`.

### ✅ `GET /api/complaints`  (login)
Riwayat keluhan (maks 50, terbaru dulu): array objek seperti di atas (tanpa `suggestedJobs` dan `toolsCalled`).

### ✅ `POST /api/complaints/approve`  (login)
Request: `{ "complaintId": "uuid", "approvedTaskIds": [6] }` (daftar kosong = menolak rencana)
Response `data`: `{ "complaintId": "uuid", "status": "disetujui", "approvedTaskIds": [6] }`

---

## 5. Pendukung

### ✅ `GET /api/agent-log`  (login)
Riwayat aktivitas agen user (50 terbaru). Tampilkan sebagai "Aktivitas agen".
```json
[{ "time": "2026-12-27T14:08:25+00:00", "tool": "approve_plan", "summary": "User menyetujui 1 langkah", "requestedApproval": false }]
```
`requestedApproval: true` = agen sedang menunggu persetujuan user.

### ✅ `GET /api/me`  (login)
Response `data`: `{ "id": "...", "email": "..." }`. Untuk mengecek token valid.

### Endpoint yang sudah dihapus
- `/api/interview` dan `/api/roadmap` (+ `/checklist`) tidak ada lagi di deployment, karena konsep baru memakai form dan paket Hobby membatasi jumlah function. Kodenya masih tersimpan di `agent/interview.js` dan `agent/roadmap.js`.
- **Jangan menambah file baru di folder `api/` tanpa diskusi.** Batas paket Hobby 12 function, saat ini terpakai 11.

---

## Catatan tim

- Mock JSON untuk frontend di `/mock/*.json`.
- Perubahan kontrak = update file ini + kabari di grup.
- Detail model, prompt, dan daftar tool agen ada di `docs/agent.md` (tanggung jawab Dayana).