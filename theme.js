(() => {
  "use strict";

  const root = document.documentElement;
  const toggle = document.getElementById("theme-toggle");

  function applyTheme(theme) {
    const dark = theme === "dark";
    root.dataset.theme = dark ? "dark" : "light";

    if (toggle) {
      toggle.setAttribute("aria-pressed", String(dark));
      toggle.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
      const icon = toggle.querySelector(".theme-icon");
      const label = toggle.querySelector(".theme-label");
      if (icon) icon.textContent = dark ? "☀" : "☾";
      if (label) label.textContent = dark ? "Light mode" : "Dark mode";
    }

    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = dark ? "#111827" : "#f5f7fb";
  }

  let savedTheme = "light";
  try {
    savedTheme = localStorage.getItem("subject-picker-theme") || "light";
  } catch (_) {
    // Theme still works for this visit if browser storage is unavailable.
  }
  applyTheme(savedTheme);

  if (toggle) {
    toggle.addEventListener("click", () => {
      const nextTheme = root.dataset.theme === "dark" ? "light" : "dark";
      applyTheme(nextTheme);
      try {
        localStorage.setItem("subject-picker-theme", nextTheme);
      } catch (_) {
        // Do not interrupt the theme toggle if browser storage is unavailable.
      }
    });
  }
})();
