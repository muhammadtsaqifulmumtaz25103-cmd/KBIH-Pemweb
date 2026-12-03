/* =========================================================
   ui.js — komponen UI yang dipakai di semua halaman
   ========================================================= */

// Render bagian kanan navbar (Masuk/Daftar vs Nama anggota + Keluar)
function renderNavAkun() {
  const el = document.getElementById("navAkun");
  if (!el) return;
  const session = getSession();

  if (session) {
    el.innerHTML = `
      <a href="akun.html">👤 ${session.nama.split(" ")[0]}</a>
      ${session.role === "ADMIN" ? '<a href="admin.html">Admin</a>' : ""}
      <a href="#" id="btnLogout">Keluar</a>
    `;
    document.getElementById("btnLogout").addEventListener("click", (e) => {
      e.preventDefault();
      logout();
      window.location.href = "index.html";
    });
  } else {
    el.innerHTML = `
      <a href="login.html">Masuk</a>
      <a href="daftar.html">Daftar</a>
    `;
  }
}

// Tandai menu aktif berdasarkan nama file saat ini
function highlightActiveNav() {
  let current = window.location.pathname.split("/").pop() || "index.html";
  if (current === "kegiatan-detail.html") current = "kegiatan.html"; // halaman detail ikut menu Daftar Kegiatan
  document.querySelectorAll("nav.nav-links a").forEach((a) => {
    const href = a.getAttribute("href");
    if (href === current) a.classList.add("active");
  });
}

// Toggle menu hamburger di layar kecil
function initNavToggle() {
  const toggle = document.getElementById("navToggle");
  const links = document.getElementById("navLinks");
  if (!toggle || !links) return;
  toggle.addEventListener("click", () => links.classList.toggle("open"));
}

// Tampilkan pesan alert di dalam elemen tertentu
function showAlert(elementId, message, type = "success") {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.textContent = message;
  el.className = `alert alert-${type} show`;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
}
function hideAlert(elementId) {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.classList.remove("show");
}

// Escape teks sebelum dimasukkan ke innerHTML (mencegah XSS)
function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Ubah tanggal ISO menjadi format input[type=date] (YYYY-MM-DD)
function toInputDate(iso) {
  return iso ? String(iso).slice(0, 10) : "";
}

function formatTanggal(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

function initLayout() {
  renderNavAkun();
  highlightActiveNav();
  initNavToggle();
}

document.addEventListener("DOMContentLoaded", initLayout);
