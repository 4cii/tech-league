const supabase = require("./_lib/supabase");

module.exports = async (req, res) => {
  const { q, location } = req.query;

  let query = supabase
    .from("jobs")
    .select("id, title, company, location, salary")
    .order("id");

  if (q) query = query.ilike("title", `%${q}%`);
  if (location) query = query.ilike("location", `%${location}%`);

  const { data, error } = await query;
  if (error) {
    return res.status(500).json({
      ok: false,
      error: { code: "DB_ERROR", message: error.message },
    });
  }

  res.json({
    ok: true,
    data: data.map((j) => ({ ...j, matchScore: null, riskLevel: null })),
  });
};