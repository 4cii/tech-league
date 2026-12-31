{
  const API = "https://tech-league.vercel.app";
  const $ = (s) => document.querySelector(s);
  const token = localStorage.getItem("token");
  const riwayat = $(".riwayat");
  const pesan = $(".pesan");
  const form = $(".obrolan form");
  const input = form.querySelector("input");
  const kirim = form.querySelector("button");
  let data = [];

  const el = (tag, text = "", cls = "") => {
    const e = document.createElement(tag);
    e.textContent = text;
    e.className = cls;
    return e;
  };

  async function api(body) {
    const res = await fetch(API + "/api/complaints", {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: body && JSON.stringify(body),
    });
    if (res.status === 401) location.href = "auth.html";
    const json = await res.json();
    if (!json.ok) throw new Error(json.error.message);
    return json.data;
  }

  function buka(k) {
    $(".obrolan h1").textContent = k ? k.text.slice(0, 40) : "Ada kendala apa?";
    pesan.replaceChildren();
    riwayat.querySelectorAll("a").forEach((a) => a.classList.toggle("active", a.dataset.id === String(k?.id)));
    if (!k) return;

    const jawab = el("div", "", "ai");
    const rencana = el("ol");
    rencana.append(...k.plan.map((p) => el("li", p.task)));
    jawab.append(el("strong", "Asisten KarierLens"), el("p", k.diagnosis), rencana);
    pesan.append(el("p", k.text, "saya"), jawab);
  }

  function isiRiwayat() {
    riwayat.querySelectorAll("a").forEach((a) => a.remove());
    data.forEach((k) => {
      const a = el("a");
      a.href = "#";
      a.dataset.id = k.id;
      a.append(el("strong", k.text.slice(0, 35)), el("small", new Date(k.createdAt).toLocaleDateString("id-ID")));
      a.onclick = (e) => { e.preventDefault(); buka(k); };
      riwayat.append(a);
    });
  }

  async function proses(e) {
    e.preventDefault();
    const text = input.value.trim();
    if (text.length < 10) return alert("Ceritakan minimal 10 karakter, ya.");
    kirim.disabled = true;
    kirim.textContent = "Mengirim...";
    try {
      const baru = await api({ text });
      data.unshift(baru);
      isiRiwayat();
      buka(baru);
      input.value = "";
    } catch (err) {
      alert(err.message);
    }
    kirim.disabled = false;
    kirim.textContent = "Kirim";
  }

  async function muat() {
    if (!token) return (location.href = "auth.html");
    riwayat.querySelectorAll("a").forEach((a) => a.remove());
    pesan.textContent = "Memuat...";
    try {
      data = await api();
      isiRiwayat();
      buka(data[0]);
    } catch (err) {
      pesan.textContent = err.message;
    }
  }

  form.onsubmit = proses;
  kirim.onclick = proses;
  $(".baru").onclick = () => { buka(); input.value = ""; input.focus(); };
  muat();
}