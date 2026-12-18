/* Live download counts from GitHub releases, with a "+" after the number.
   Cached in localStorage for 6 hours so the API is not hit on every visit. */
(function () {
  function fmt(n) {
    if (n < 1000) return String(n);
    var k = n / 1000;
    return (k >= 10 ? Math.round(k) : Math.round(k * 10) / 10) + 'k';
  }
  function total(repo) {
    return fetch('https://api.github.com/repos/prakha194/' + repo + '/releases?per_page=100', {
      headers: { Accept: 'application/vnd.github+json' }
    }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (rel) {
      return rel.reduce(function (a, x) {
        return a + (x.assets || []).reduce(function (b, y) { return b + (y.download_count || 0); }, 0);
      }, 0);
    });
  }
  function paint(id, repo) {
    var el = document.getElementById(id);
    if (!el) return;
    var key = 'melzo_dl_' + repo, cached = null;
    try { cached = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) {}
    if (cached && Date.now() - cached.t < 6 * 3600 * 1000) { el.textContent = fmt(cached.n) + '+'; return; }
    total(repo).then(function (n) {
      el.textContent = fmt(n) + '+';
      try { localStorage.setItem(key, JSON.stringify({ n: n, t: Date.now() })); } catch (e) {}
    }).catch(function () { if (!el.textContent) el.textContent = ''; });
  }
  function paintSum(id, repos) {
    var el = document.getElementById(id);
    if (!el) return;
    var key = 'melzo_dl_sum_' + repos.length, cached = null;
    try { cached = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) {}
    if (cached && Date.now() - cached.t < 6 * 3600 * 1000) { el.textContent = fmt(cached.n) + '+'; return; }
    Promise.all(repos.map(total)).then(function (ns) {
      var n = ns.reduce(function (a, b) { return a + b; }, 0);
      el.textContent = fmt(n) + '+';
      try { localStorage.setItem(key, JSON.stringify({ n: n, t: Date.now() })); } catch (e) {}
    }).catch(function () {});
  }

  function run() {
    paint('dl-total', 'Melzo');
    paint('ext-dl', 'Melzo-Extension');
    paint('ext-dl-page', 'Melzo-Extension');
    paint('ext-dl-jio', 'Melzo-JioSaavn-Extension');
    paint('ext-dl-upgrade', 'melzo--upgrade');
    paintSum('ext-dl-total', ['Melzo-Extension', 'Melzo-JioSaavn-Extension', 'melzo--upgrade']);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
