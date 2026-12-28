/* ===== main.js ===== */
/* =========================================================
   main.js — 主题切换 / 导航高亮 / 移动端汉堡菜单
   ========================================================= */
(function () {
  // ---- 主题切换（v2 默认米白浅色，可切深色；记忆到 localStorage）----
  var saved = null;
  try { saved = localStorage.getItem("theme"); } catch (e) {}
  if (saved === "dark") document.documentElement.setAttribute("data-theme", "dark");

  var btn = document.getElementById("themeToggle");
  if (btn) btn.addEventListener("click", function () {
    var isDark = document.documentElement.getAttribute("data-theme") === "dark";
    if (isDark) document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", "dark");
    try { localStorage.setItem("theme", isDark ? "light" : "dark"); } catch (e) {}
    btn.textContent = isDark ? "🌙" : "☀️";
  });
  if (btn) btn.textContent = document.documentElement.getAttribute("data-theme") === "dark" ? "☀️" : "🌙";

  // ---- 当前页导航高亮 ----
  var path = location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".nav .links a").forEach(function (a) {
    var href = a.getAttribute("href");
    if (href === path || (path === "" && href === "index.html")) a.classList.add("active");
  });

  // ---- 移动端汉堡菜单 ----
  var navToggle = document.getElementById("navToggle");
  if (navToggle) navToggle.addEventListener("click", function () {
    document.querySelector(".nav .links").classList.toggle("open");
  });

  // ---- 年份 ----
  var y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();
})();
