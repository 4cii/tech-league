const { ruleScan } = require("./scanner");
const { analyzeDomains } = require("./domaincheck");
const { analyzeWithAI } = require("./aiscan");

const levelOf = (s) => (s >= 60 ? "tinggi" : s >= 25 ? "sedang" : "rendah");
const GENERIC_ADVICE = ["Tidak ada ciri umum", "Jangan lanjutkan lamaran"];
const AI_BOOST = { tinggi: 20, sedang: 10, rendah: 0 };
// Jika AI yakin (confidence tinggi) teks ini mencurigakan, level minimal "sedang".
// Lantai ini hanya menaikkan skor, tidak pernah menurunkannya.
const AI_FLOOR = 25;

async function fullScan({ text, url, companies }) {
  const content = String(text || "").trim();
  const base = content
    ? ruleScan(content.slice(0, 5000))
    : { riskScore: 0, level: "rendah", reasons: [], advice: [], toolsCalled: [] };

  // Domain dari link ditaruh paling depan supaya tidak terpotong batas 5 domain
  const domainText = url ? `${url}\n${content}` : content;

  const [d2, ai] = await Promise.all([
    analyzeDomains({ text: domainText, url, companies }),
    content
      ? analyzeWithAI({ text: content, ruleReasons: base.reasons })
      : Promise.resolve(null),
  ]);

  let extra = d2.extra;
  const reasons = [...base.reasons, ...d2.reasons];
  const toolsCalled = [...base.toolsCalled, ...d2.toolsCalled];
  let aiAnalysis = { used: false, note: "Tidak ada teks untuk dianalisis" };
  let aiSuspiciousSure = false;

  if (ai) {
    if (ai.ok) {
      toolsCalled.push("ai_analysis");
      if (ai.suspicious) {
        extra += AI_BOOST[ai.confidence] || 0;
        for (const f of ai.flags) reasons.push({ layer: "llm", flag: f.flag, detail: f.detail });
        aiSuspiciousSure = ai.confidence === "tinggi";
      }
      aiAnalysis = {
        used: true,
        suspicious: ai.suspicious,
        confidence: ai.confidence,
        explanation: ai.explanation,
      };
    } else {
      aiAnalysis = { used: false, note: ai.note };
    }
  }

  let riskScore = Math.max(0, Math.min(100, base.riskScore + extra));
  let flooredByAI = false;
  if (aiSuspiciousSure && riskScore < AI_FLOOR) {
    riskScore = AI_FLOOR;
    flooredByAI = true;
  }
  const level = levelOf(riskScore);

  const advice = new Set(
    [...base.advice, ...d2.advice].filter((a) => !GENERIC_ADVICE.some((g) => a.startsWith(g)))
  );
  if (level === "tinggi") {
    advice.add("Jangan lanjutkan lamaran sebelum kamu memverifikasi perusahaan lewat situs atau kanal resminya.");
  } else if (level === "rendah") {
    advice.add("Tidak ada ciri umum penipuan yang terdeteksi, tapi tetap verifikasi perusahaan sebelum menyerahkan data pribadi.");
  }
  if (flooredByAI) {
    advice.add("Analisis AI menilai teks ini mencurigakan. Verifikasi perusahaan lewat kanal resminya sebelum melanjutkan.");
  }
  if (!content) advice.add("Isi halaman tidak dibaca. Tempel teks lokernya untuk pemindaian isi.");

  return {
    riskScore,
    level,
    reasons,
    advice: [...advice],
    domainChecks: d2.domainChecks,
    aiAnalysis,
    toolsCalled,
  };
}

module.exports = { fullScan };