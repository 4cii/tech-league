{
    const API = "https://tech-league.vercel.app";
    const $ = (s) => document.querySelector(s);
    const token = localStorage.getItem("token");
    const headers = { Authorization: `Bearer ${token}` };
    let semua = [];

    const el = (tag, text = "", cls = "") => {
        const e = document.createElement(tag);
        e.textContent = text;
        e.className = cls;
        return e;
    };

    function kartu(job, i) {
        const card = el("article", "", i === 0 ? "card utama" : "card biru");
        const company = el("div", "", "company");
        const info = el("div");
        info.append(el("small", job.company), el("h3", job.title));
        company.append(el("b", job.company[0]), info);

        const tag = el("p", "", "tag");
        tag.append(el("span", "Risiko " + job.riskLevel));
        if (job.matchScore !== null) tag.append(el("span", job.matchScore + "% cocok"));

        const bawah = el("div", "", "bawah");
        const link = el("a", "Lihat detail →");
        link.href = "detail.html?id=" + encodeURIComponent(job.id);
        bawah.append(el("small", `${job.location} - ${job.salary}`), link);

        card.append(company, tag, bawah);
        return card;
    }

    function tampil(filter) {
        const cocok = {
            "Semua": () => true,
            "Magang": (j) => /magang/i.test(j.title),
            "Fresh graduate": (j) => !/magang/i.test(j.title),
            "Remote": (j) => /remote|online|dari rumah/i.test(j.location),
        };
        const dua = semua.filter(cocok[filter]).slice(0, 2);
        $("#daftar-loker").replaceChildren(...dua.map(kartu));
        if (!dua.length) $("#daftar-loker").textContent = "Belum ada loker.";
    }

    async function muat() {
        if (!token) return (location.href = "auth.html");

        const [resProfil, resLoker] = await Promise.all([
            fetch(API + "/api/profile", { headers }),
            fetch(API + "/api/jobs", { headers }),
        ]);
        if (resProfil.status === 401) return (location.href = "auth.html");
        const profil = (await resProfil.json()).data;

        const isiToken = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
        const nama = isiToken.user_metadata?.name || "kamu";
        $("header h1").textContent = `Halo, ${nama}! Siap cari loker hari ini?`;

        const json = await resLoker.json();
        if (!json.ok) return ($("#daftar-loker").textContent = json.error.message);
        semua = json.data.filter((j) => j.riskLevel !== "tinggi");
        tampil("Semua");

        const top = profil ? semua.slice(0, 3) : [];
        const label = ["Paling cocok", "Cocok", "Boleh dicoba"];
        $(".hasil h2").replaceChildren(
            top.length ? "Paling cocok buat kamu: " : "Isi tes dulu, yuk",
            el("span", top.length ? top[0].title : "")
        );
        $(".hasil ul").replaceChildren(...top.map((j, i) => {
            const li = el("li", j.title + " ", i === 0 ? "active" : "");
            li.append(el("span", label[i]));
            return li;
        }));
    }

    document.querySelectorAll("#lowongan .filter button").forEach((b, _, tombol) => {
        b.onclick = () => {
            tombol.forEach((t) => t.classList.toggle("active", t === b));
            tampil(b.dataset.filter);
        };
    });

    $("header .btn").onclick = () => (location.href = "auth.html#tes");
    $(".hasil a").href = "auth.html#tes";
    $("#lowongan .judul a").href = "loker.html";
    $("#keluhan .btn").onclick = () => (location.href = "keluhan.html");
    $(".scan button").onclick = () => {
        sessionStorage.setItem("scanTeks", $(".scan input").value);
        location.href = "scan.html";
    };

    muat();
}