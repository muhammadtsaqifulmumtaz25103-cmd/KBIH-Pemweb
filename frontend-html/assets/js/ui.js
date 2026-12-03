/* =========================================================
   ui.js — komponen UI yang dipakai di semua halaman
   ========================================================= */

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
  highlightActiveNav();
  initNavToggle();
}

document.addEventListener("DOMContentLoaded", initLayout);
