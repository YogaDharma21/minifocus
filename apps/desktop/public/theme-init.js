// Force dark canvas before first paint across desktop windows.
(function () {
  var DARK_BG = "#14141b";
  try {
    var el = document.documentElement;
    el.classList.add("dark");
    el.style.colorScheme = "dark";
    el.style.backgroundColor = DARK_BG;
    var applyBody = function () {
      if (document.body) {
        document.body.style.backgroundColor = DARK_BG;
      }
    };
    if (document.body) {
      applyBody();
    } else {
      document.addEventListener("DOMContentLoaded", applyBody);
    }
  } catch (e) {}
})();
