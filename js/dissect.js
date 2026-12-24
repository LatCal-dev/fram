// "FRAM learns your style": a Creative Commons video, measured by a real FRAM run, in the
// same keyframe interface as the sample videos (scrub.js), plus how the style library
// moved. Each before -> after line lights up the shots it was measured from.
// Data: assets/demo/dissect.json. The block stays hidden until that file loads.
(function () {
  "use strict";
  var root = document.getElementById("ref");
  if (!root || !window.FramScrub) return;
  var widget = window.FramScrub("ref");
  var learned = document.getElementById("ref-learned");
  var MAX_DIFF = 4;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function link(text, href, rel) {
    var a = el("a", null, text);
    a.href = href; a.rel = rel; a.target = "_blank";
    return a;
  }

  function credit(c) {
    var p = document.getElementById("ref-caption");
    p.textContent = "Video: “" + c.title + "” by " + c.author + ", ";
    p.appendChild(link(c.license, c.license_url, "license noopener"));
    p.appendChild(document.createTextNode(", "));
    p.appendChild(link("source", c.source_url, "noopener"));
    p.appendChild(document.createTextNode(". Trimmed and analysed by FRAM; no endorsement implied."));
  }

  function diff(lines) {
    var ul = document.getElementById("ref-diff");
    var buttons = [];
    lines.slice(0, MAX_DIFF).forEach(function (x) {
      var li = el("li");
      var b = el("button", "diff-line");
      b.type = "button";
      b.appendChild(el("span", "what", x.label));
      var v = el("b");
      v.appendChild(document.createTextNode(x.before + " "));
      v.appendChild(el("span", "arrow", "→"));
      v.appendChild(document.createTextNode(" " + x.after));
      b.appendChild(v);
      if (x.source) b.appendChild(el("span", "from", x.source));
      if (!x.shots.length) b.disabled = true;
      b.addEventListener("click", function () {
        buttons.forEach(function (o) { o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
        widget.highlight(x.shots);
      });
      buttons.push(b);
      li.appendChild(b);
      ul.appendChild(li);
    });
    learned.hidden = !lines.length;
  }

  widget.load({ src: root.getAttribute("data-src"), video: root.getAttribute("data-video"),
                poster: root.getAttribute("data-poster"), aspect: "16:9", caption: "" })
    .then(function (d) {
      if (!d) return;
      credit(d.credit);
      diff(d.diff || []);
      root.hidden = false;
      widget.fit();  // labels were measured while hidden
    })
    .catch(function () { root.hidden = true; });
})();
