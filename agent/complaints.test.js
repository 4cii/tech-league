const { diagnoseComplaint } = require("./complaints");

const tools = {
  getProfile: async () => ({ goal: "Magang", readiness: "Belum punya CV" }),
  countApplications: async () => 0,
  findSafeJobs: async () => [{ id: "job_001", title: "Magang Desain Grafis" }],
};

diagnoseComplaint({ text: "Sudah kirim 20 lamaran tapi tidak ada balasan", tools })
  .then((r) => console.log(JSON.stringify(r, null, 2)));