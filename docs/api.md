# Kontrak API (draf v0.1)

Platform loker berbasis agen AI. Semua endpoint ada di folder `/api` (Vercel Serverless).
Dokumen ini adalah **kesepakatan bersama**: ubah hanya lewat diskusi tim, lalu update file ini.

## Aturan umum

- Format: JSON (`Content-Type: application/json`).
- Auth: header `Authorization: Bearer <access_token Supabase>` di semua endpoint kecuali yang ditandai publik.
- Respons sukses: `{ "ok": true, "data": ... }`
- Respons gagal: `{ "ok": false, "error": { "code": "STRING", "message": "pesan singkat" } }`
- Kode error umum: `UNAUTHORIZED`, `BAD_REQUEST`, `NOT_FOUND`, `AI_ERROR`, `SERVER_ERROR`.
- Tingkat risiko: `rendah` | `sedang` | `tinggi`.
- Semua data di demo = data sintetis/dummy. Nama perusahaan scam = fiktif.

---

## 1. Wawancara agen

### `POST /api/interview`
Satu giliran percakapan dengan agen wawancara.

Request:
```json
{ "message": "Aku suka desain tapi bingung mulai dari mana", "history": [] }
```
Response `data`:
```json
{
  "reply": "Menarik! Kamu lebih suka kerja kreatif sendiri atau dalam tim?",
  "chips": ["Sendiri", "Dalam tim", "Keduanya"],
  "done": false,
  "profile": null
}
```
Saat `done: true`, `profile` terisi:
```json
{
  "interests": ["desain", "media sosial"],
  "strengths": ["kreatif", "teliti"],
  "education": "SMK Multimedia",
  "goal": "magang desain grafis",
  "preferredLocation": "Kudus",
  "salaryExpectation": "1-2 juta (magang)",
  "readiness": "belum punya portofolio"
}
```

## 2. Peta persiapan

### `GET /api/roadmap`
Mengambil peta persiapan berdasarkan profil user yang sudah tersimpan.

Response `data`:
```json
{
  "directions": [
    { "title": "Desainer Grafis Junior", "why": "Cocok dengan minat desain dan kreatif", "fitScore": 85 }
  ],
  "skillGaps": [
    { "skill": "Figma", "level": "dasar", "howToLearn": "kursus gratis + 3 proyek mini" }
  ],
  "checklist": [
    { "id": 1, "task": "Buat 3 karya portofolio", "done": false }
  ]
}
```

### `PATCH /api/roadmap/checklist`
Request: `{ "id": 1, "done": true }` → Response `data`: `{ "id": 1, "done": true }`

## 3. Loker

### `GET /api/jobs`
Query opsional: `?q=desain&location=Kudus&level=magang`

Response `data`:
```json
[
  {
    "id": "job_001",
    "title": "Magang Desain Grafis",
    "company": "Studio Kreasi Nusantara (fiktif)",
    "location": "Kudus",
    "salary": "Rp1.500.000/bulan",
    "matchScore": 82,
    "riskLevel": "rendah"
  }
]
```

### `GET /api/jobs/:id`
Detail loker + `description`, `requirements`, `contact`, `scanResult` (jika sudah pernah dipindai).

## 4. Cek Aman (scanner)

### `POST /api/scan`
Request (salah satu wajib): 
```json
{ "text": "isi poster/teks loker...", "url": "https://contoh.id/loker", "jobId": "job_001" }
```
Response `data`:
```json
{
  "riskScore": 82,
  "level": "tinggi",
  "reasons": [
    { "layer": "rule", "flag": "minta_biaya", "detail": "Meminta transfer biaya seragam sebelum interview" },
    { "layer": "tool", "flag": "domain_baru", "detail": "Domain berumur 12 hari (RDAP)" },
    { "layer": "llm", "flag": "gaji_tidak_wajar", "detail": "Gaji jauh di atas rata-rata untuk lulusan baru" }
  ],
  "advice": ["Jangan transfer uang apa pun", "Minta interview resmi lewat kanal perusahaan"],
  "toolsCalled": ["rule_engine", "check_domain_age", "lookup_company", "llm_analysis"]
}
```

## 5. Gate lamaran (human-in-the-loop)

### `POST /api/apply/draft`
Agen menyusun draft surat lamaran. **Belum menyimpan apa pun.**

Request: `{ "jobId": "job_001" }`  
Response `data`: `{ "draftId": "d_123", "draft": "Yth. HRD ...", "warnings": [] }`

Jika `riskLevel` loker = `tinggi`, response menyertakan `"requiresConfirmation": true`.

### `POST /api/apply/approve`
**Satu-satunya** endpoint yang menyimpan lamaran. Hanya dipanggil setelah user menekan Approve.

Request:
```json
{ "draftId": "d_123", "finalText": "teks hasil edit user", "confirmedRisk": true }
```
Response `data`: `{ "applicationId": "a_456", "status": "tersimpan" }`

Error `BAD_REQUEST` jika loker berisiko tinggi dan `confirmedRisk` bukan `true`.

### `GET /api/applications`
Daftar lamaran user: `[{ "id", "jobId", "jobTitle", "status", "createdAt" }]`

## 6. Log aktivitas agen

### `GET /api/agent-log`
Response `data`:
```json
[
  { "time": "2027-01-02T10:15:00+07:00", "tool": "check_domain_age", "summary": "Domain contoh.id berumur 12 hari", "requestedApproval": false },
  { "time": "2027-01-02T10:16:30+07:00", "tool": "save_application", "summary": "Menunggu persetujuan user", "requestedApproval": true }
]
```

---

## Catatan tim

- Mock JSON untuk frontend ada di `/mock/*.json` (contoh response di atas).
- Perubahan kontrak = update file ini + kabari di grup.
- Model AI, prompt, dan daftar tools agen didokumentasikan di `docs/agent.md` (tanggung jawab Dayana).
