const sidebarUrl = new URL('../components/sidebar.html', document.currentScript.src);

fetch(sidebarUrl)
    .then(response => {
        if (!response.ok) throw new Error('Sidebar gagal dimuat');
        return response.text();
    })
    .then(html => {
        const container = document.getElementById('sidebar-container');
        container.innerHTML = html;
        // nama user diambil dari token login
        try {
            const isi = localStorage.getItem('token').split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
            const bytes = Uint8Array.from(atob(isi), c => c.charCodeAt(0));
            const user = JSON.parse(new TextDecoder().decode(bytes));
            const nama = user.user_metadata?.name || user.email.split('@')[0];

            container.querySelector('#nama-user').textContent = nama;
            container.querySelector('#inisial-user').textContent = nama.charAt(0).toUpperCase();
        } catch {
            // belum login: biarkan tulisan bawaan
        }

        // tandai menu sesuai halaman yang dibuka
        let halaman = window.location.pathname.split('/').pop().replace('.html', '');
        if (halaman === 'detail') halaman = 'loker';

        container.querySelectorAll('.navbar a').forEach(link => {
            if (link.getAttribute('href').replace('.html', '') === halaman) {
                link.classList.add('active');
            }
        });
    })
    .catch(error => console.error(error));