const supabase = require("./_lib/supabase");
const { getUser } = require("./_lib/auth");
const { cors } = require("./_lib/http");
const { ruleScan } = require("../agent/scanner");
const { diagnoseComplaint } = require("../agent/complaints");

const fail = (res, status, code, message) =>
  res.status(status).json({ ok: false, error: { code, message } });

const jobText = (j) =>
  [j.title, j.company, j.location, j.salary, j.description,
    Array.isArray(j.requirements) ? j.requirements.join(", ") : "", j.contact]
    .filter(Boolean).join("\n");

const TOOL_SUMMARY = {
  get_profile: "Membaca profil user",
  count_applications: "Menghitung lamaran yang sudah tercatat",
  find_safe_jobs: "Mencari loker yang cocok dan lolos pemindaian scam",
};

const toApi = (c) => ({
  id: c.id,
  text: c.text,
  diagnosis: c.diagnosis,
  causes: c.causes,
  plan: c.plan,
  approvedTaskIds: c.approved_task_ids,
  status: c.status,
  createdAt: c.created_at,
});

module.exports = async (req, res) => {
  if (cors(req, res)) return;

  const user = await getUser(req);
  if (!user) return fail(res, 401, "UNAUTHORIZED", "Login dulu");

  if (req.method === "GET") {
    const { data, error } = await supabase
      .from("complaints").select("*").eq("user_id", user.id)
      .order("created_at", { ascending: false }).limit(50);
    if (error) return fail(res, 500, "DB_ERROR", error.message);
    return res.json({ ok: true, data: data.map(toApi) });
  }

  if (req.method !== "POST") return fail(res, 405, "BAD_REQUEST", "Gunakan GET atau POST");

  const text = String((req.body || {}).text || "").trim();
  if (text.length < 10) return fail(res, 400, "BAD_REQUEST", "Ceritakan keluhanmu minimal 10 karakter");
  if (text.length > 1000) return fail(res, 400, "BAD_REQUEST", "Maksimal 1000 karakter");

  const tools = {
    getProfile: async () => {
      const { data } = await supabase
        .from("profiles").select("data").eq("user_id", user.id).maybeSingle();
      return data ? data.data : {};
    },
    countApplications: async () => {
      const { count } = await supabase
        .from("applications").select("id", { count: "exact", head: true }).eq("user_id", user.id);
      return count || 0;
    },
    findSafeJobs: async (profile) => {
      const { data } = await supabase
        .from("jobs")
        .select("id, title, company, location, salary, description, requirements, contact");
      const words = `${profile.interests || ""} ${profile.goal || ""} ${profile.location || ""}`
        .toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3);
      return (data || [])
        .map((j) => {
          const t = jobText(j).toLowerCase();
          return { j, fit: words.filter((w) => t.includes(w)).length, risk: ruleScan(jobText(j)).level };
        })
        .filter((x) => x.risk === "rendah")
        .sort((a, b) => b.fit - a.fit)
        .slice(0, 3)
        .map(({ j }) => ({ id: j.id, title: j.title, company: j.company, location: j.location, riskLevel: "rendah" }));
    },
  };

  try {
    const result = await diagnoseComplaint({ text, tools });
    const needsApproval = result.plan.some((p) => p.requiresApproval);

    const { data: row, error } = await supabase
      .from("complaints")
      .insert({
        user_id: user.id,
        text,
        diagnosis: result.diagnosis,
        causes: result.causes,
        plan: result.plan,
        status: needsApproval ? "menunggu_persetujuan" : "tidak_perlu_persetujuan",
      })
      .select("*").single();
    if (error) throw new Error(error.message);

    await supabase.from("agent_logs").insert([
      ...result.toolsCalled.map((tool) => ({
        user_id: user.id, tool, summary: TOOL_SUMMARY[tool], requested_approval: false,
      })),
      {
        user_id: user.id,
        tool: "diagnose_complaint",
        summary: needsApproval ? "Rencana disusun, menunggu persetujuan user" : "Rencana disusun",
        requested_approval: needsApproval,
      },
    ]);

    res.json({
      ok: true,
      data: { ...toApi(row), suggestedJobs: result.suggestedJobs, toolsCalled: result.toolsCalled },
    });
  } catch (e) {
    fail(res, 500, "AI_ERROR", e.message);
  }
};