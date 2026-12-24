// FRAM site: one video playing at a time.
(function () {
  "use strict";

  // Only one demo video plays at a time.
  document.addEventListener("play", function (e) {
    if (e.target.muted) return;  // a muted clip never stops others
    document.querySelectorAll("video").forEach(function (v) {
      if (v !== e.target && !v.muted) v.pause();
    });
  }, true);
})();
