const { ruleScan } = require("./scanner");

const cases = [
  ["scam 1", "Admin Online Gaji 8 Juta. TANPA PENGALAMAN, TANPA INTERVIEW. Wajib transfer biaya pendaftaran Rp250.000. Daftar HARI INI! WhatsApp 0800-0000-0001"],
  ["scam 2", "Staf packing rumahan Rp300.000/hari. Kirim foto KTP, selfie memegang KTP, nomor rekening dan kode OTP. hrd.contoh@gmail.com"],
  ["aman", "Magang Desain Grafis, uang saku Rp1.500.000/bulan. Seleksi lewat portofolio dan wawancara. Kirim CV ke hrd@kreasinusantara.example"],
];

for (const [name, text] of cases) {
  const r = ruleScan(text);
  console.log(name, "=>", r.riskScore, r.level, "|", r.reasons.map((x) => x.flag).join(", "));
}