// Melzo — official website
(function () {
  "use strict";

  // ---- mobile menu ----
  var burger = document.querySelector(".burger");
  var links = document.getElementById("nav-links");
  if (burger && links) {
    burger.addEventListener("click", function () {
      var open = links.classList.toggle("open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
    });
    links.addEventListener("click", function (e) {
      if (e.target.tagName === "A") links.classList.remove("open");
    });
    // tap anywhere outside the drawer (or press Escape) closes it
    function closeMenu() {
      if (!links.classList.contains("open")) return;
      links.classList.remove("open");
      burger.setAttribute("aria-expanded", "false");
    }
    document.addEventListener("click", function (e) {
      if (!links.classList.contains("open")) return;
      if (links.contains(e.target) || burger.contains(e.target)) return;
      closeMenu();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeMenu();
    });
  }

  // ---- features: five visible, the rest behind a button ----
  document.querySelectorAll(".feature-more").forEach(function (btn) {
    var stack = document.getElementById(btn.getAttribute("data-target"));
    if (!stack) return;
    var cards = stack.querySelectorAll(":scope > .card");
    var hidden = cards.length - 5;
    btn.textContent = "Show " + hidden + " more";
    btn.addEventListener("click", function () {
      var open = !stack.classList.contains("collapsed");
      stack.classList.toggle("collapsed");
      btn.setAttribute("aria-expanded", open ? "false" : "true");
      btn.textContent = open ? "Show " + hidden + " more" : "Show less";
      if (open) stack.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  // ---- latest APK, straight from the release ----
  var REPO = "prakha194/Melzo";
  var dlBtn = document.getElementById("dl-btn");
  var dlVer = document.getElementById("dl-version");
  var dlNote = document.getElementById("dl-note");

  fetch("https://api.github.com/repos/" + REPO + "/releases/latest", {
    headers: { Accept: "application/vnd.github+json" }
  })
    .then(function (r) {
      if (!r.ok) throw new Error("GitHub answered " + r.status);
      return r.json();
    })
    .then(function (rel) {
      if (!rel || !rel.tag_name) return;
      var apks = (rel.assets || []).filter(function (a) { return /\.apk$/i.test(a.name); });
      // prefer the universal build, else the first APK, else the release page
      var apk = apks.filter(function (a) { return /universal/i.test(a.name); })[0] || apks[0];
      if (dlVer) dlVer.textContent = rel.tag_name;
      if (dlBtn) dlBtn.href = apk ? apk.browser_download_url : rel.html_url;
      if (dlNote) dlNote.textContent = apk ? Math.round(apk.size / 1048576) + " MB" : "latest APK";
    })
    .catch(function () {
      /* offline or rate-limited: the button still opens /releases/latest */
    });

  // ---- screenshot slider: swipe, arrows, dots, autoplay ----
  var track = document.getElementById("shots-track");
  if (track) {
    var slides = Array.prototype.slice.call(track.querySelectorAll(".slide"));
    var dotsBox = document.getElementById("shots-dots");
    var slider = document.getElementById("shots-slider");
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var timer = null;
    var paused = false;

    function step() {
      if (slides.length < 2) return slides[0] ? slides[0].offsetWidth : 0;
      return slides[1].offsetLeft - slides[0].offsetLeft;
    }

    function current() {
      return Math.round(track.scrollLeft / step()) || 0;
    }

    function goTo(i) {
      var n = slides.length;
      var target = ((i % n) + n) % n;
      track.scrollTo({ left: target * step(), behavior: reduce ? "auto" : "smooth" });
    }

    var nameLine = document.getElementById("shots-name");
    var tabsBox = document.getElementById("shots-tabs") || dotsBox;

    if (tabsBox) {
      slides.forEach(function (slide, i) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "tab";
        b.textContent = String(i + 1);
        var cap = slide.querySelector("figcaption");
        b.setAttribute("aria-label", cap ? cap.textContent : "Screenshot " + (i + 1));
        b.title = cap ? cap.textContent : "Screenshot " + (i + 1);
        b.addEventListener("click", function () {
          goTo(i);
          restart();
        });
        tabsBox.appendChild(b);
      });
    }

    function paintDots() {
      var i = current();
      if (tabsBox) {
        Array.prototype.forEach.call(tabsBox.children, function (d, k) {
          d.classList.toggle("on", k === i);
        });
      }
      if (nameLine && slides[i]) {
        var cap = slides[i].querySelector("figcaption");
        if (cap) nameLine.textContent = cap.textContent;
      }
    }

    var scrollTimer = null;
    track.addEventListener("scroll", function () {
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(paintDots, 90);
    }, { passive: true });

    var prev = slider && slider.querySelector(".slider-prev");
    var next = slider && slider.querySelector(".slider-next");
    if (prev) prev.addEventListener("click", function () { goTo(current() - 1); restart(); });
    if (next) next.addEventListener("click", function () { goTo(current() + 1); restart(); });

    track.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); goTo(current() + 1); restart(); }
      if (e.key === "ArrowLeft") { e.preventDefault(); goTo(current() - 1); restart(); }
    });

    function start() {
      if (reduce || timer) return;
      timer = setInterval(function () {
        if (paused || document.hidden) return;
        goTo(current() + 1);
      }, 4200);
    }
    function stop() {
      clearInterval(timer);
      timer = null;
    }
    function restart() {
      stop();
      start();
    }

    slider && slider.addEventListener("pointerenter", function () { paused = true; });
    slider && slider.addEventListener("pointerleave", function () { paused = false; });
    track.addEventListener("focusin", function () { paused = true; });
    track.addEventListener("focusout", function () { paused = false; });

    paintDots();
    start();
  }

  // ---- copy the extension address ----
  Array.prototype.forEach.call(document.querySelectorAll(".copy-btn"), function (btn) {
    btn.addEventListener("click", function () {
      var text = btn.getAttribute("data-copy") || "";
      var done = function () {
        var old = btn.textContent;
        btn.textContent = "Copied";
        btn.classList.add("copied");
        setTimeout(function () {
          btn.textContent = old;
          btn.classList.remove("copied");
        }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, fallback);
      } else {
        fallback();
      }
      function fallback() {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "absolute";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); done(); } catch (e) { /* leave the text visible */ }
        document.body.removeChild(ta);
      }
    });
  });
})();

// ---- reveal on scroll, header state, reading progress ----
(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // progress bar
  var bar = document.createElement("div");
  bar.className = "scroll-progress";
  document.body.appendChild(bar);

  // what fades in, and in what order
  var targets = document.querySelectorAll(
    ".hero-avatar, .eyebrow, .hero h1, .lead, .cta-row, .donate-row, .meta-line, " +
    ".section-head, .card, .ext, .steps li, .shot-wide, .slider, .slider-dots, " +
    ".page h1, .page .updated, .prose h2, .prose p, .prose ul, .prose .note, " +
    ".icon-pair, .copy-box, .rate-row, details.faq, .contact-card, .site-footer .footer-top"
  );

  Array.prototype.forEach.call(targets, function (el, i) {
    if (reduce) return;
    el.setAttribute("data-reveal", "");
    // stagger the tiles inside a grid so a row arrives one after another
    var group = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
    el.style.transitionDelay = Math.min(group, 6) * 55 + "ms";
  });

  if ("IntersectionObserver" in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    Array.prototype.forEach.call(targets, function (el) { io.observe(el); });
  } else {
    Array.prototype.forEach.call(targets, function (el) { el.classList.add("is-in"); });
  }

  // header + progress on scroll
  var header = document.querySelector(".site-header");
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      var y = window.scrollY || document.documentElement.scrollTop;
      var h = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = (h > 0 ? (y / h) * 100 : 0) + "%";
      if (header) header.classList.toggle("scrolled", y > 8);
      ticking = false;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
})();
