// FRAM beta questionnaires: is an answer a real answer? Shared word for word by the website
// (fram-site/js/quality.js, copied by tools/site/build_site_assets.py quality) and the Google
// Sheet script (this file, pasted next to Code.gs), so the site's check cannot be skipped.
//
// framAnswerProblem(value, kind) -> "" when the answer is fine, else a plain sentence.
// kind: "short" (a few words), "long" (a sentence), "email", "channel" (a channel link),
// "url" (any link), "number".
// Works for any language: the letter checks apply to Latin-letter words only.

var FRAM_PLACEHOLDERS = ["na", "n a", "nil", "null", "none", "nothing", "no", "nope", "idk", "i dont know",
  "dont know", "not sure", "no idea", "nothing yet", "test", "testing", "asdf", "qwerty", "abc", "abcd", "xyz",
  "x", "xx", "xxx", "aaa", "blah", "lol", "ok", "okay", "yes", "hi", "hello", "whatever", "same", "nah",
  "nothing much", "dunno", "random", "something", "anything", "idc", "na na", "skip"];
var FRAM_KEYBOARD_RUNS = ["qwert", "werty", "ertyu", "rtyui", "tyuio", "yuiop", "asdfg", "sdfgh", "dfghj",
  "fghjk", "ghjkl", "zxcvb", "xcvbn", "cvbnm", "asdf", "qwer", "zxcv", "hjkl"];
var FRAM_CHANNEL_HOSTS = ["youtube.com", "youtu.be", "tiktok.com", "instagram.com"];

function framWords_(text) {
  return text.toLowerCase().split(/[^0-9a-zÀ-ɏͰ-ϿЀ-ӿ֐-ۿऀ-෿฀-໿぀-ヿ㐀-鿿가-힯]+/)
    .filter(function (w) { return w.length > 0; });
}

// A Latin-letter word that looks typed at random.
function framOddWord_(w) {
  if (!/^[a-z]+$/.test(w) || w.length < 4) return false;
  if (/(.)\1{3,}/.test(w)) return true;  // aaaa
  for (var i = 0; i < FRAM_KEYBOARD_RUNS.length; i++) if (w.indexOf(FRAM_KEYBOARD_RUNS[i]) >= 0) return true;
  if (w.length >= 5 && !/[aeiouy]/.test(w)) return true;  // sdfgh
  if (/[bcdfghjklmnpqrstvwxz]{6,}/.test(w)) return true;
  var seen = {};
  for (var j = 0; j < w.length; j++) seen[w.charAt(j)] = 1;
  return w.length >= 6 && Object.keys(seen).length <= 2;  // ababab
}

function framAnswerProblem(value, kind) {
  var v = String(value === null || value === undefined ? "" : value).trim();
  if (!v) return "Please answer this question.";
  if (kind === "number") return /^\d+([.,]\d+)?$/.test(v) ? "" : "Please give a number.";
  if (kind === "email") {
    return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v) && v.length <= 254 ? "" : "Please give an email address we can write to.";
  }
  if (kind === "url" || kind === "channel") {
    var m = v.match(/^https?:\/\/([^\/\s?#]+)([^\s]*)$/i);
    if (!m) return "Please give a full link, starting with https://";
    if (kind === "url") return "";
    var host = m[1].toLowerCase().replace(/^(www\.|m\.)/, "");
    var known = FRAM_CHANNEL_HOSTS.some(function (h) { return host === h || host.slice(-h.length - 1) === "." + h; });
    if (!known || m[2].replace(/[\/?#]+$/, "").length < 2) {
      return "Please give the link to your YouTube, TikTok or Instagram channel.";
    }
    return "";
  }
  var words = framWords_(v);
  var plain = words.join(" ");
  if (!words.length || FRAM_PLACEHOLDERS.indexOf(plain) >= 0) return "Please write a real answer, not “NA” or a placeholder.";
  var latin = words.filter(function (w) { return /^[a-z]+$/.test(w) && w.length >= 3; });
  var odd = latin.filter(framOddWord_).length;
  if (odd && odd * 2 >= latin.length) return "That looks like random typing. Please write a real answer.";
  if (kind === "long") {
    var other = v.replace(/[\x00-ɏ\s]/g, "").length;  // letters of non-Latin scripts
    if (words.length < 3 && other < 6) return "Please write a little more: a few words.";
  } else if (v.replace(/[\s\W_]/g, "").length < 2 && v.replace(/[\x00-ɏ\s]/g, "").length < 1) {
    return "Please write a real answer.";
  }
  return "";
}
