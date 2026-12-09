// Before first paint: the saved theme mode, brand colours and language, so the page doesn't flash.
(function () {
  try {
    var root = document.documentElement;
    var prefs = JSON.parse(localStorage.getItem("edu.theme") || "{}");
    if (prefs.mode === "light" || prefs.mode === "dark") root.setAttribute("data-theme", prefs.mode);
    var vars = JSON.parse(localStorage.getItem("edu.theme.vars") || "null");
    if (vars) for (var k in vars) root.style.setProperty(k, vars[k]);
    var surface = localStorage.getItem("edu.theme.surface");
    if (surface) root.setAttribute("data-surface", surface);
    var lang = localStorage.getItem("edu.locale");
    root.lang = lang === "en" ? "en" : "lo";
  } catch (e) {}
})();
