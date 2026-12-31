const sidebarScript = document.currentScript;

const sidebarUrl = new URL(
    '../components/sidebar.html',
    sidebarScript.src
);

fetch(sidebarUrl)
    .then(response => {
        if (!response.ok) {
            throw new Error('Sidebar gagal dimuat');
        }

        return response.text();
    })
    .then(html => {
        const container = document.getElementById('sidebar-container');

        if (container) {
            container.innerHTML = html;
        }
    })
    .catch(error => {
        console.error('Error:', error);
    });

const container = document.getElementById("sidebar-container");

// Ambil nama file halaman yang sedang dibuka
const currentPage = window.location.pathname
    .split('/')
    .pop()
    .replace('.html', '');

// Cari semua link sidebar
const menuLinks = container.querySelectorAll('.navbar a');

// Cocokkan halaman dengan data-page
menuLinks.forEach(link => {
    if (link.dataset.page === currentPage) {
        link.classList.add('active');
    }
});