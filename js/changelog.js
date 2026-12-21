/* The latest release, rendered exactly as its notes were written. */
(function () {
  var ver = document.getElementById("cl-version");
  var date = document.getElementById("cl-date");
  var body = document.getElementById("cl-body");
  var meta = document.getElementById("cl-meta");
  var dl = document.getElementById("cl-download");
  if (!body) return;

  function esc(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function inline(s) {
    return esc(s)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\[(.+?)\]\((https?:[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  }
  function render(md) {
    var out = [], list = false;
    md.replace(/\r\n/g, "\n").split("\n").forEach(function (line) {
      var t = line.trim();
      if (/^[-*]\s+/.test(t)) {
        if (!list) { out.push("<ul>"); list = true; }
        out.push("<li>" + inline(t.replace(/^[-*]\s+/, "")) + "</li>");
        return;
      }
      if (list) { out.push("</ul>"); list = false; }
      if (!t) return;
      if (/^###\s+/.test(t)) out.push("<h3>" + inline(t.replace(/^###\s+/, "")) + "</h3>");
      else if (/^##\s+/.test(t)) out.push("<h2>" + inline(t.replace(/^##\s+/, "")) + "</h2>");
      else if (/^#\s+/.test(t)) out.push("<h2>" + inline(t.replace(/^#\s+/, "")) + "</h2>");
      else out.push("<p>" + inline(t) + "</p>");
    });
    if (list) out.push("</ul>");
    return out.join("\n");
  }

  fetch("https://api.github.com/repos/prakha194/Melzo/releases/latest", {
    headers: { Accept: "application/vnd.github+json" }
  }).then(function (r) {
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }).then(function (rel) {
    if (ver) ver.textContent = rel.tag_name;
    if (date && rel.published_at) {
      var d = new Date(rel.published_at);
      date.textContent = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    }
    if (meta) meta.textContent = "The latest release, exactly as it was published.";
    body.innerHTML = render(rel.body || "No notes for this release.");
    if (dl) {
      var apks = (rel.assets || []).filter(function (a) { return /\.apk$/i.test(a.name); });
      var apk = apks.filter(function (a) { return /universal/i.test(a.name); })[0] || apks[0];
      dl.href = apk ? apk.browser_download_url : rel.html_url;
      dl.textContent = apk ? "Download " + rel.tag_name : "Open the release";
    }
  }).catch(function (e) {
    body.innerHTML = '<p>Could not load the release notes (' + esc(String(e.message || e)) + '). ' +
      '<a href="https://github.com/prakha194/Melzo/releases/latest">Read them on GitHub</a>.</p>';
  });
})();
