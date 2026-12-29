// Runs synchronously in head before first paint to lock dark canvas #14141b.
// MV3 extension pages block inline scripts, so this stays an external script.
(function () {
  var DARK_BG = "#14141b";
  var DARK_FG = "#e8e8e2";

  function applyDark() {
    var el = document.documentElement;
    if (!el) return;
    el.classList.add("dark");
    el.classList.remove("light");
    try {
      el.style.colorScheme = "dark";
      el.style.backgroundColor = DARK_BG;
      el.style.color = DARK_FG;
    } catch (e) {}
    try {
      if (document.body) {
        document.body.classList.add("dark");
        document.body.classList.remove("light");
        document.body.style.backgroundColor = DARK_BG;
        document.body.style.color = DARK_FG;
      }
    } catch (e) {}
  }

  applyDark();
  document.addEventListener("DOMContentLoaded", applyDark);
})();
