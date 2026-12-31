const API = 'https://tech-league.vercel.app';
const db = supabase.createClient('https://nvntxqabwbpstqlpgfkn.supabase.co', 'sb_publishable_NjO1gvvSzuGrZO9PTLrFYg_nRze2D6e');
const $ = id => document.getElementById(id);
let modeMasuk = false;

$('ganti').addEventListener('click', () => {
    modeMasuk = !modeMasuk;
    $('judul').textContent = modeMasuk ? 'Masuk lagi, yuk' : 'Buat akun dulu, yuk';
    $('sub').textContent = modeMasuk ? 'Lanjutkan cari loker.' : 'Habis ini ada tes singkat, 6 pertanyaan.';
    $('label-nama').hidden = modeMasuk;
    $('nama').disabled = modeMasuk;
    $('password').autocomplete = modeMasuk ? 'current-password' : 'new-password';
    $('tombol').textContent = modeMasuk ? 'Masuk' : 'Daftar dan mulai tes';
    $('tanya').textContent = modeMasuk ? 'Belum punya akun?' : 'Sudah punya akun?';
    $('ganti').textContent = modeMasuk ? 'Daftar' : 'Masuk';
    $('pesan').textContent = '';
});

$('form-akun').addEventListener('submit', async e => {
    e.preventDefault();
    $('pesan').textContent = 'Sebentar...';

    const email = $('email').value;
    const password = $('password').value;
    const { data, error } = modeMasuk
        ? await db.auth.signInWithPassword({ email, password })
        : await db.auth.signUp({ email, password, options: { data: { name: $('nama').value } } });

    if (error) return $('pesan').textContent = error.message;
    if (!data.session) return $('pesan').textContent = 'Cek email untuk konfirmasi, lalu masuk.';

    localStorage.setItem('token', data.session.access_token);
    if (modeMasuk) return location.href = 'dashboard.html';

    $('bagian-akun').hidden = true;
    $('bagian-tes').hidden = false;
    window.scrollTo(0, 0);
});

$('form-tes').addEventListener('submit', async e => {
    e.preventDefault();
    $('pesan-tes').textContent = 'Menyimpan...';

    try {
        const res = await fetch(API + '/api/profile', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${localStorage.getItem('token')}`
            },
            body: JSON.stringify({
                education: $('status').value,
                interests: $('minat').value,
                goal: $('tujuan').value,
                location: $('lokasi').value,
                salary: $('gaji').value,
                readiness: $('kesiapan').value
            })
        });
        const json = await res.json();
        if (!json.ok) return $('pesan-tes').textContent = json.error.message;
        location.href = 'dashboard.html';
    } catch {
        $('pesan-tes').textContent = 'Gagal terhubung ke server.';
    }
});
if (location.hash === '#tes' && localStorage.getItem('token')) {
    $('bagian-akun').hidden = true;
    $('bagian-tes').hidden = false;
}