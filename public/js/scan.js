{
  const API = "https://tech-league.vercel.app";
  const $ = (s) => document.querySelector(s);
  const form = $("#form-scan");
  const input = form.querySelector("input");
  const tombol = form.querySelector("button");
  const modal = $("#modal-hasil");
  const riwayat = document.querySelectorAll(".tengah .box")[1];
  const simpan = modal.querySelector(".aksi button:not(.utama)");
  const LABEL = { tinggi: ["Bahaya", "bahaya"], sedang: ["Waspada", "waspada"], rendah: ["Cukup aman", "cek"] };
  const JUDUL = { tinggi: "Tahan dulu, jangan transfer", sedang: "Hati-hati, cek lagi", rendah: "Belum ada tanda mencurigakan" };
  let terakhir = "";

  const el = (tag, text = "", cls = "") => {
    const e = document.createElement(tag);
    e.textContent = text;
    e.className = cls;
    return e;
  };

  async function post(path, body) {
    const res = await fetch(API + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${localStorage.getItem("token")}`,
      },
      body: JSON.stringify(body),
    });
    if (res.status === 401) location.href = "auth.html";
    const json = await res.json();
    if (!json.ok) throw new Error(json.error.message);
    return json.data;
  }

  function tampilRiwayat() {
    const data = JSON.parse(localStorage.getItem("riwayatScan") || "[]");
    const items = data.map((r) => {
      const item = el("div", "", "item riwayat");
      const info = el("div");
      info.append(el("h3", r.teks), el("p", r.tanggal));
      item.append(info, el("span", ...LABEL[r.level]));
      return item;
    });
    if (!items.length) items.push(el("p", "Belum ada riwayat."));
    riwayat.replaceChildren(el("h2", "Riwayat scan"), ...items);
  }

  function tampilHasil(h, teks) {
    modal.querySelector(".sumber").textContent = teks.slice(0, 60);
    modal.querySelector(".lencana").textContent = "Risiko " + h.level;
    $("#judul-hasil").textContent = JUDUL[h.level];
    modal.querySelector(".kartu p:not(.sumber)").textContent = `Skor risiko ${h.riskScore}/100.`;
    modal.querySelector("ul").replaceChildren(
      ...h.reasons.map((r) => el("li", r.detail, h.level === "tinggi" ? "merah" : ""))
    );
    modal.querySelector(".saran p").textContent = h.advice.join(" ");
    modal.showModal();
  }

  form.onsubmit = async (e) => {
    e.preventDefault();
    const isi = input.value.trim();
    if (!isi) return;
    tombol.disabled = true;
    tombol.textContent = "Memeriksa...";
    try {
      const link = /^\S+\.\S+$/.test(isi);
      const h = await post("/api/scan", link ? { url: isi } : { text: isi });
      terakhir = `Loker mencurigakan (risiko ${h.level}): ${isi}`.slice(0, 1000);
      const data = JSON.parse(localStorage.getItem("riwayatScan") || "[]");
      data.unshift({ teks: isi.slice(0, 40), level: h.level, tanggal: new Date().toLocaleDateString("id-ID") });
      localStorage.setItem("riwayatScan", JSON.stringify(data.slice(0, 3)));
      tampilRiwayat();
      tampilHasil(h, isi);
    } catch (err) {
      alert(err.message);
    }
    tombol.disabled = false;
    tombol.textContent = "Scan sekarang";
  };

  modal.querySelector(".tutup").onclick = () => modal.close();
  $("#scan-lain").onclick = () => { modal.close(); input.value = ""; input.focus(); };
  simpan.onclick = async () => {
    try {
      await post("/api/complaints", { text: terakhir });
      location.href = "keluhan.html";
    } catch (err) {
      alert(err.message);
    }
  };

  tampilRiwayat();
}
const titipan = sessionStorage.getItem("scanTeks");
if (titipan) {
  sessionStorage.removeItem("scanTeks");
  input.value = titipan;
  form.requestSubmit();
}