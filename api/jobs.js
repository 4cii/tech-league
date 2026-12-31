const supabase = require("./_lib/supabase");
const { getUser } = require("./_lib/auth");
const { cors } = require("./_lib/http");
const { ruleScan } = require("../agent/scanner");
const { jobText, scoreMatch } = require("../agent/jobs");

const RISK_RANK = { rendah: 0, sedang: 1, tinggi: 2 };

const fail = (res, status, code, message) =>
  res.status(status).json({ ok: false, error: { code, message } });

async function loadProfile(user) {
  if (!user) return null;
  const { data } = await supabase
    .from("profiles").select("data").eq("user_id", user.id).maybeSingle();
  return data ? data.data : null;
}

function summarize(job, profile) {
  const risk = ruleScan(jobText(job));
  const match = profile ? scoreMatch(profile, job, risk.level) : null;
  return {
    risk,
    base: {
      id: job.id,
      title: job.title,
      company: job.company,
      location: job.location,
      salary: job.salary,
      isSimulated: Boolean(job.is_simulated_scam),
      matchScore: match ? match.score : null,
      matchReasons: match ? match.reasons : [],
      riskLevel: risk.level,
      riskScore: risk.riskScore,
    },
  };
}

module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (req.method !== "GET") return fail(res, 405, "BAD_REQUEST", "Gunakan GET");

  const user = await getUser(req);
  const profile = await loadProfile(user);
  const { q, location, id } = req.query;

  if (id) {
    const { data: job, error } = await supabase
      .from("jobs").select("*").eq("id", id).maybeSingle();
    if (error) return fail(res, 500, "DB_ERROR", error.message);
    if (!job) return fail(res, 404, "NOT_FOUND", "Loker tidak ditemukan");

    const { base, risk } = summarize(job, profile);
    return res.json({
      ok: true,
      data: {
        ...base,
        description: job.description,
        requirements: job.requirements,
        contact: job.contact,
        riskReasons: risk.reasons,
        riskAdvice: risk.advice,
      },
    });
  }

  let query = supabase.from("jobs").select("*").order("id");
  if (q) query = query.ilike("title", `%${q}%`);
  if (location) query = query.ilike("location", `%${location}%`);

  const { data, error } = await query;
  if (error) return fail(res, 500, "DB_ERROR", error.message);

  const items = data.map((j) => summarize(j, profile).base);

  if (profile) {
    items.sort(
      (a, b) =>
        RISK_RANK[a.riskLevel] - RISK_RANK[b.riskLevel] ||
        (b.matchScore || 0) - (a.matchScore || 0) ||
        a.id.localeCompare(b.id)
    );
  }

  res.json({ ok: true, data: items });
};