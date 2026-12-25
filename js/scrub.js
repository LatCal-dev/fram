// "Pause anywhere. Ask why." One widget, two uses:
//  * FRAM sample videos (#scrub): a recorded FRAM plan with its reasons for every shot;
//  * a video you admire (#ref, see dissect.js): FRAM's breakdown of every shot.
// Same player, same timeline lanes, same card. Data comes from assets/demo/<name>.json,
// saved from real FRAM runs; nothing is generated on this page.
(function () {
  "use strict";

  function mmss(t) {
    t = Math.max(0, t);
    var m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ":" + (s < 10 ? "0" : "") + s;
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function find(list, t) {
    for (var i = 0; i < list.length; i++) if (t >= list[i].start && t < list[i].end) return list[i];
    return null;
  }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

  // Build the widget whose elements have ids "<prefix>-video", "<prefix>-timeline", ...
  function Scrub(prefix) {
    function $(part) { return document.getElementById(prefix + "-" + part); }
    var root = document.getElementById(prefix);
    if (!root) return null;
    var video = $("video"), tl = $("timeline"), head = $("playhead"), chip = $("chip"), title = $("title");
    var words = $("words"), answer = $("answer"), tc = $("tc"), caption = $("caption"), playBtn = $("play");
    var beatsLane = $("beats"), shotsLane = $("shots");
    var asks = Array.prototype.slice.call(root.querySelectorAll("#" + prefix + "-asks button"));
    var data = null, ask = asks.length ? asks[0].dataset.ask : "why", lastKey = "", shotEls = {};
    var dragging = false, loadId = 0;

    // Hide a label that does not fit its block (narrow screens, long videos).
    function fitLabels() {
      tl.querySelectorAll(".lane span").forEach(function (s) {
        s.classList.remove("tight");
        if (s.scrollWidth > s.clientWidth + 1) s.classList.add("tight");
      });
    }

    function build() {
      var D = data.duration;
      beatsLane.textContent = "";
      shotsLane.textContent = "";
      shotEls = {};
      data.beats.forEach(function (b) {
        var s = el("span", null, b.label);
        s.style.left = (100 * b.start / D) + "%";
        s.style.width = (100 * (b.end - b.start) / D) + "%";
        s.style.background = b.color;
        s.title = b.label + ": " + b.role_def;
        beatsLane.appendChild(s);
      });
      data.shots.forEach(function (sh) {
        var s = el("span", sh.kind ? "k-" + sh.kind : null, sh.label);
        s.style.left = (100 * sh.start / D) + "%";
        s.style.width = (100 * (sh.end - sh.start) / D) + "%";
        s.title = sh.title || ("Shot " + sh.label);
        shotsLane.appendChild(s);
        shotEls[sh.id] = s;
      });
      tl.setAttribute("aria-valuemax", String(Math.round(D)));
      fitLabels();
      // Start on the first shot (the poster shows it), not on an opening card.
      var first = data.shots.length ? data.shots[0].start + 0.9 : 0;
      function start() { if (video.currentTime < first) video.currentTime = first; update(true); }
      if (video.readyState >= 1) start(); else video.addEventListener("loadedmetadata", start, { once: true });
      lastKey = "";
      update(true);
    }

    function field(f) {
      answer.appendChild(el("span", "label", f.label));
      if (f.items) {
        var ul = el("ul", f.cls || null);
        f.items.forEach(function (x) { ul.appendChild(el("li", null, x)); });
        answer.appendChild(ul);
      } else {
        answer.appendChild(el("p", f.cls || null, f.text));
      }
    }

    // Cards of a FRAM sample video shot (older data without "cards").
    function planCards(shot, beat) {
      if (ask === "why") {
        var out = [{ label: "Why this shot", text: shot.why }];
        if (shot.principle && shot.principle.name) {
          out.push({ label: "The principle", cls: "principle",
                     text: cap(shot.principle.name) + (shot.principle.explain ? ". " + shot.principle.explain : "") });
        }
        if (beat) out.push({ label: "This part of your script", text: beat.label + ": " + beat.role_def });
        return out;
      }
      if (ask === "term") {
        return [{ label: cap(shot.framing), text: shot.framing_def }, { label: cap(shot.angle), text: shot.angle_def },
                { label: cap(shot.move), text: shot.move_def }];
      }
      return [{ label: "How to film it", text: shot.how }, { label: "What is in the shot", text: shot.subject }];
    }

    function update(force) {
      if (!data) return;
      var t = video.currentTime || 0, D = data.duration;
      head.style.left = Math.min(100, 100 * t / D) + "%";
      tl.setAttribute("aria-valuenow", String(Math.round(t)));
      tl.setAttribute("aria-valuetext", mmss(t));
      tc.textContent = mmss(t) + " / " + mmss(D);
      var shot = find(data.shots, t);
      var part = shot ? "shot" : (t < data.card_s ? "open" : "close");
      var key = (shot ? shot.id : part) + "|" + ask;
      if (!force && key === lastKey) return;
      lastKey = key;
      Object.keys(shotEls).forEach(function (id) { shotEls[id].classList.toggle("on", !!shot && id === shot.id); });
      answer.textContent = "";
      var piece = find(data.words || [], t);
      words.textContent = piece ? "“" + piece.text + "”" : "";
      words.hidden = !piece;
      if (!shot) {
        if (data.kind === "reference") {
          chip.textContent = mmss(t);
          title.textContent = "Drag the playhead onto a shot";
          return;
        }
        chip.textContent = mmss(t) + " · " + (part === "open" ? "opening card" : "closing card");
        title.textContent = part === "open" ? "Opening card" : "Closing card";
        field({ label: "What this is", text: "The title card. Drag into the video to see the shots." });
        return;
      }
      var beat = null;
      data.beats.forEach(function (b) { if (b.id === shot.beat) beat = b; });
      chip.textContent = mmss(t) + " · " + (shot.name || "Shot " + shot.label);
      title.textContent = shot.title ||
        ("Shot " + shot.label + " · " + shot.framing + " · " + shot.angle + " · " + shot.move);
      (shot.cards ? shot.cards[ask] || [] : planCards(shot, beat)).forEach(field);
    }

    function seekTo(clientX) {
      var r = tl.getBoundingClientRect();
      var f = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
      video.currentTime = f * data.duration;
      update(false);
    }
    tl.addEventListener("pointerdown", function (e) {
      if (!data) return;
      dragging = true;
      tl.setPointerCapture(e.pointerId);
      video.pause();
      seekTo(e.clientX);
    });
    tl.addEventListener("pointermove", function (e) { if (dragging && data) seekTo(e.clientX); });
    tl.addEventListener("pointerup", function () { dragging = false; });
    tl.addEventListener("pointercancel", function () { dragging = false; });
    tl.addEventListener("keydown", function (e) {
      if (!data) return;
      var t = video.currentTime, step = e.shiftKey ? 5 : 0.5;
      if (e.key === "ArrowRight") t += step;
      else if (e.key === "ArrowLeft") t -= step;
      else if (e.key === "Home") t = 0;
      else if (e.key === "End") t = data.duration - 0.05;
      else return;
      e.preventDefault();
      video.currentTime = Math.max(0, Math.min(data.duration - 0.05, t));
      update(false);
    });
    window.addEventListener("resize", fitLabels);

    asks.forEach(function (b) {
      b.setAttribute("aria-pressed", b.dataset.ask === ask ? "true" : "false");
      b.addEventListener("click", function () {
        ask = b.dataset.ask;
        asks.forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        update(true);
      });
    });

    playBtn.addEventListener("click", function () { if (video.paused) video.play(); else video.pause(); });
    video.addEventListener("play", function () { playBtn.textContent = "❚❚"; playBtn.setAttribute("aria-label", "Pause"); loop(); });
    video.addEventListener("pause", function () { playBtn.textContent = "▶"; playBtn.setAttribute("aria-label", "Play"); });
    video.addEventListener("seeked", function () { update(false); });
    video.addEventListener("timeupdate", function () { update(false); });
    function loop() { update(false); if (!video.paused && !video.ended) requestAnimationFrame(loop); }

    // opts: {src, video, poster, aspect, caption}. Returns a promise of the data.
    function load(opts) {
      var id = ++loadId;
      root.classList.toggle("wide", opts.aspect === "16:9");
      data = null;
      video.pause();
      if (opts.poster) video.poster = opts.poster;
      video.src = opts.video;
      video.load();
      if (opts.caption != null) caption.textContent = opts.caption;
      title.textContent = "Loading…";
      answer.textContent = "";
      words.hidden = true;
      return fetch(opts.src).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      }).then(function (d) {
        if (id !== loadId) return null;  // a newer choice won
        data = d;
        build();
        return d;
      }).catch(function (err) {
        if (id === loadId) title.textContent = "This demo could not load.";
        throw err;
      });
    }

    // Light up some shots (e.g. the ones a style value came from) and jump to the first.
    function highlight(ids) {
      Object.keys(shotEls).forEach(function (id) { shotEls[id].classList.toggle("lit", ids.indexOf(id) >= 0); });
      var first = null;
      data.shots.forEach(function (s) { if (!first && ids.indexOf(s.id) >= 0) first = s; });
      if (first) {
        video.pause();
        video.currentTime = first.start + Math.min(0.5, (first.end - first.start) / 2);
        update(true);
      }
    }

    return { load: load, highlight: highlight, fit: fitLabels, root: root };
  }
  window.FramScrub = Scrub;

  // The sample-video demo: format buttons (Shorts, YouTube); a format with storytelling
  // styles shows the style toggle and plays the chosen style.
  var demo = Scrub("scrub");
  if (!demo) return;
  var formats = Array.prototype.slice.call(document.querySelectorAll("#scrub-format button"));
  var styleRow = document.getElementById("scrub-style");
  var styles = styleRow ? Array.prototype.slice.call(styleRow.querySelectorAll("button")) : [];
  var styleChoice = styles[0] || null;
  function press(list, btn) { list.forEach(function (b) { b.setAttribute("aria-pressed", b === btn ? "true" : "false"); }); }
  function play(btn) { demo.load(btn.dataset).catch(function () {}); }
  function choose(fmt) {
    press(formats, fmt);
    var hasStyles = styleRow && styleRow.dataset.for === fmt.dataset.format;
    if (styleRow) styleRow.hidden = !hasStyles;
    if (hasStyles) { press(styles, styleChoice); play(styleChoice); } else play(fmt);
  }
  formats.forEach(function (f) { f.addEventListener("click", function () { choose(f); }); });
  styles.forEach(function (b) { b.addEventListener("click", function () { styleChoice = b; press(styles, b); play(b); }); });
  if (formats.length) choose(formats[0]);
})();
