export const themeKey = "upsprint-theme";
export const themeQuery = "(prefers-color-scheme: dark)";
export const themeChangeEvent = "upsprint-theme-change";

export const initializeTheme = `(() => {
  let preference;
  try { preference = localStorage.getItem("${themeKey}"); } catch {}
  const dark = preference === "dark" || ((preference !== "light") && matchMedia("${themeQuery}").matches);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.dataset.theme = preference === "light" || preference === "dark" ? preference : "system";
})();`;
