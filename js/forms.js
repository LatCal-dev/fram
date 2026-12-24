// FRAM questionnaires: answers go to the FRAM beta Google Sheet (FRAM_CONFIG.formEndpoint),
// which emails the download link and project codes. Nothing is sent until "Send" is pressed,
// and "Send" stays off until every required answer is a real answer (js/quality.js, the same
// check the Sheet runs again).
(function () {
  "use strict";
  var endpoint = (window.FRAM_CONFIG || {}).formEndpoint || "";
  var check = window.framAnswerProblem || function (v) { return String(v || "").trim() ? "" : "Please answer this question."; };

  var MESSAGES = {
    apply: {
      invited: "Check your email: we sent your download link and your code for 2 projects. " +
               "Nothing after 10 minutes? Look in your spam folder.",
      resent: "You already answered with this email, so we sent your download link and code again.",
      waiting: "Thank you! Your beta spot is saved. We will email you the download link and your code soon.",
      waitlist: "Thank you! This beta is for creators who have posted 1 to 9 videos. We will email you " +
                "when FRAM opens to more creators.",
      full: "Thank you! All 50 beta spots are taken, so you are on the waitlist. We will email you when a spot opens.",
      waitlist_computer: "Thank you! For now FRAM needs a Windows or Linux PC with an NVIDIA graphics card, so you are " +
                         "on the waitlist. We will email you when FRAM runs on your computer."
    },
    traction: {
      unlocked: "Thank you! We emailed you a code for your third and last beta project. Paste it into FRAM.",
      recorded: "Thank you, your answers are saved. You already have all 3 projects of the beta.",
      not_used: "Thank you, your answers are saved. Plan your first video with FRAM, then answer again to unlock one more project."
    }
  };

  function visible(el) { var q = el.closest(".q"); return !(q && q.hidden); }

  // The problem with one written answer ("" when fine).
  function problemOf(el) {
    if (!visible(el)) return "";
    var v = el.value.trim();
    if (!v) return el.required ? "Please answer this question." : "";
    return check(v, el.getAttribute("data-check") || "short");
  }

  function showProblem(el, text) {
    var box = el.closest(".q") && el.closest(".q").querySelector(".q-err");
    if (!box) return;
    box.textContent = text;  // the line's space is always kept, so the page never jumps
    el.setAttribute("aria-invalid", text ? "true" : "false");
  }

  // Everything still missing: written answers, choice groups, consent, beta ID.
  function missing(form) {
    var out = [];
    form.querySelectorAll("[data-check]").forEach(function (el) { if (problemOf(el)) out.push(el); });
    form.querySelectorAll("fieldset[data-required]").forEach(function (fs) {
      if (!fs.hidden && !fs.querySelector("input:checked")) out.push(fs);
    });
    form.querySelectorAll("input[type=checkbox][required]").forEach(function (c) { if (!c.checked) out.push(c); });
    var id = form.querySelector("input[name=id]");
    if (id && !id.value) out.push(id);
    return out;
  }

  function collect(form) {
    var answers = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name || el.disabled || el.name === "website" || !visible(el)) return;
      if (el.type === "checkbox") {
        if (!el.checked) return;
        var group = form.querySelectorAll('input[type=checkbox][name="' + CSS.escape(el.name) + '"]');
        if (group.length > 1) (answers[el.name] = answers[el.name] || []).push(el.value);
        else answers[el.name] = el.value;
      } else if (el.type === "radio") {
        if (el.checked) answers[el.name] = el.value;
      } else if (el.value.trim() !== "") {
        answers[el.name] = el.value.trim();
      }
    });
    return answers;
  }

  // "Name~text": show when that question's answer contains text; "Name=value": equals it.
  function applyShowIf(form) {
    form.querySelectorAll("[data-show-if]").forEach(function (q) {
      var m = q.getAttribute("data-show-if").match(/^(.*?)([~=])(.*)$/);
      if (!m) return;
      var picked = form.querySelector('input[name="' + CSS.escape(m[1]) + '"]:checked');
      var v = picked ? picked.value : "";
      q.hidden = !(m[2] === "=" ? v === m[3] : v.indexOf(m[3]) >= 0);
    });
  }

  function say(box, text, kind) {
    box.textContent = text;
    box.className = "form-msg" + (kind ? " " + kind : "");
    box.hidden = false;
    box.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function setup(form) {
    var kind = form.getAttribute("data-form");
    var box = form.querySelector(".form-msg");
    var send = form.querySelector("button[type=submit]");
    var hint = form.querySelector(".send-hint");
    var sending = false;

    function refresh() {
      applyShowIf(form);
      var left = missing(form).length;
      send.disabled = sending || !endpoint || left > 0;
      if (hint) {
        hint.textContent = !endpoint ? "The questionnaire opens very soon."
          : left ? "Answer every question with a real answer to send (" + left + " left)." : "Ready to send.";
      }
    }
    form.addEventListener("input", function (e) {
      var el = e.target;
      // once a problem is shown, update it while the person types
      if (el.hasAttribute("data-check") && el.getAttribute("aria-invalid") === "true") showProblem(el, problemOf(el));
      refresh();
    });
    form.addEventListener("change", refresh);
    form.addEventListener("focusout", function (e) {
      var el = e.target;
      if (el.hasAttribute && el.hasAttribute("data-check") && el.value.trim()) showProblem(el, problemOf(el));
    });
    refresh();

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var left = missing(form);
      if (!endpoint || left.length) {
        left.forEach(function (el) { if (el.hasAttribute && el.hasAttribute("data-check")) showProblem(el, problemOf(el)); });
        if (left[0] && left[0].focus) left[0].focus();
        return;
      }
      var hp = form.querySelector("input[name=website]");
      var body = JSON.stringify({ form: kind, answers: collect(form), website: hp ? hp.value : "" });
      sending = true;
      refresh();
      send.textContent = "Sending…";
      // text/plain keeps this a simple request (no preflight) for the Apps Script web app
      fetch(endpoint, { method: "POST", body: body, headers: { "Content-Type": "text/plain;charset=utf-8" } })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (!res.ok) { var err = new Error(res.error || ""); err.fromServer = true; throw err; }
          var text = (MESSAGES[kind] || {})[res.status] || "Thank you, your answers are saved.";
          say(box, text, "done");
          form.querySelectorAll(".q, .q-head, .form-actions, .form-note").forEach(function (x) { x.hidden = true; });
        })
        .catch(function (err) {
          say(box, err && err.fromServer && err.message ? err.message
                   : "Sending failed. Check your internet connection and try again.", "error");
          sending = false;
          send.textContent = kind === "apply" ? "Send and get FRAM" : "Send";
          refresh();
        });
    });
  }

  document.querySelectorAll("form.fram-form").forEach(setup);

  // The questionnaire before the download opens on request, so the page stays short.
  var open = document.getElementById("open-apply");
  if (open) {
    open.addEventListener("click", function () {
      var f = document.getElementById("apply-form");
      f.hidden = false;
      open.hidden = true;
      var first = f.querySelector("input:not([type=hidden]):not([tabindex='-1']), textarea");
      if (first) first.focus();
    });
  }
})();
