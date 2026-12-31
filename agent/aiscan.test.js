process.env.GEMINI_API_KEY = "x".repeat(30);
global.fetch = async () => ({
  ok: true,
  status: 200,
  json: async () => ({
    candidates: [{ content: { parts: [{ text: JSON.stringify({
      suspicious: true,
      confidence: "tinggi",
      flags: [{ flag: "gaji_tidak_wajar", detail: "Gaji terlalu tinggi untuk pemula" }],
      explanation: "Tawaran ini mencurigakan karena menjanjikan gaji besar tanpa syarat.",
    }) }] } }],
  }),
});

const { fullScan } = require("./fullscan");
fullScan({ text: "Admin online gaji 8 juta tanpa pengalaman, kirim CV ke hrd@kerjabaru.example", companies: [] })
  .then((r) => console.log(r.riskScore, r.level, r.aiAnalysis, r.toolsCalled));