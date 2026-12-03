/* ============================================================================
   Cosy Prints — behaviour and motion.

   Progressive enhancement, in three tiers:
     tier 0  no JS at all  -> everything visible, everything works
     tier 1  this file     -> nav, accordion, filters, IntersectionObserver reveals
     tier 2  GSAP + Lenis  -> smooth scroll, line-masked headings, batched grids

   Tier 2 is loaded only when the visitor has not asked for reduced motion, so
   those users never pay the ~55 KB.
   ========================================================================== */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var canMove = !reduced.matches;

  // Versioned library URLs, written by build.py onto this script tag. Read now:
  // document.currentScript is only set while this file is first running.
  var vendor = {};
  try { vendor = JSON.parse((document.currentScript && document.currentScript.dataset.vendor) || "{}"); } catch (err) {}

  /* Only opt into the hiding styles once we know we can un-hide them. */
  if (canMove) root.classList.add("js-motion");

  /* ------------------------------------------------------------------ nav */
  (function nav() {
    var last = 0, ticking = false;
    var DELTA = 6;       // ignore sub-pixel jitter
    var REVEAL_AT = 80;  // never hide inside the first 80px

    var darkZones = [];
    function measureDark() {
      darkZones = Array.prototype.map.call(
        document.querySelectorAll('[data-tone="night"]'),
        function (el) {
          var r = el.getBoundingClientRect();
          var top = r.top + window.scrollY;
          return [top, top + r.height];
        }
      );
    }

    function onScroll() {
      var y = Math.max(0, window.scrollY);
      root.classList.toggle("nav-solid", y > 24);
      if (Math.abs(y - last) >= DELTA) {
        root.classList.toggle("nav-hidden", y > last && y > REVEAL_AT);
        last = y;
      }
      // invert the nav while it sits over a night section
      var probe = y + 40;
      var dark = false;
      for (var i = 0; i < darkZones.length; i++) {
        if (probe >= darkZones[i][0] && probe <= darkZones[i][1]) { dark = true; break; }
      }
      root.classList.toggle("nav-dark", dark);
    }

    function request() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () { onScroll(); ticking = false; });
    }

    measureDark();
    onScroll();
    addEventListener("scroll", request, { passive: true });
    addEventListener("resize", function () { measureDark(); request(); }, { passive: true });
    addEventListener("load", measureDark);
    // Filtering the grid or opening an FAQ answer moves the night sections without
    // resizing the window, so re-measure whenever the page itself changes size.
    if ("ResizeObserver" in window) {
      new ResizeObserver(function () { measureDark(); request(); }).observe(document.body);
    }
  })();

  /* ------------------------------------------------- accordion (details) */
  (function accordion() {
    var items = document.querySelectorAll(".qa");
    Array.prototype.forEach.call(items, function (d) {
      var body = d.querySelector(".qa__a");
      if (!body) return;

      // <details> has no animatable height, so drive it by hand
      d.addEventListener("toggle", function () {
        if (!canMove) return;
        if (d.open) {
          var h = body.scrollHeight;
          body.style.height = "0px";
          body.getBoundingClientRect();          // force a reflow so the 0 sticks
          body.style.transition = "height 420ms cubic-bezier(.23,1,.32,1)";
          body.style.height = h + "px";
          body.addEventListener("transitionend", function done() {
            body.style.height = ""; body.style.transition = "";
            body.removeEventListener("transitionend", done);
          });
        }
      });

      // closing needs to be intercepted, or the browser collapses it instantly
      var summary = d.querySelector("summary");
      if (!summary) return;
      summary.addEventListener("click", function (e) {
        if (!canMove || !d.open) return;
        e.preventDefault();
        var h = body.scrollHeight;
        body.style.height = h + "px";
        body.getBoundingClientRect();
        body.style.transition = "height 320ms cubic-bezier(.5,0,.75,0)";
        body.style.height = "0px";
        body.addEventListener("transitionend", function done() {
          d.open = false;
          body.style.height = ""; body.style.transition = "";
          body.removeEventListener("transitionend", done);
        });
      });
    });
  })();

  /* ------------------------------------------------------------ filters */
  (function filters() {
    var bar = document.querySelector("[data-filters]");
    if (!bar) return;
    // only the pieces for sale in this section — not the concepts further down
    var cards = (bar.closest("section") || document).querySelectorAll("[data-rooms]");
    var live = document.querySelector("[data-filter-count]");
    var ed = document.querySelector("[data-ed]");

    bar.addEventListener("click", function (e) {
      var btn = e.target.closest(".filter");
      if (!btn) return;
      var room = btn.dataset.room || "";

      Array.prototype.forEach.call(bar.querySelectorAll(".filter"), function (b) {
        b.setAttribute("aria-pressed", String(b === btn));
      });

      var shown = 0;
      Array.prototype.forEach.call(cards, function (c) {
        var match = !room || (c.dataset.rooms || "").split("|").indexOf(room) > -1;
        c.hidden = !match;
        if (match) shown++;
      });
      if (live) {
        // the wording comes from the page (data-one / data-many), so it follows its language
        var pattern = (shown === 1 ? live.dataset.one : live.dataset.many) ||
                      (shown === 1 ? "{n} piece" : "{n} pieces");
        live.textContent = pattern.replace("{n}", shown);
      }
      // the editorial spreads only hold together with every piece in them
      if (ed) ed.toggleAttribute("data-filtered", !!room);
    });
  })();

  /* ------------------------------------------------------ colour swatches */
  /* The page ships a text list of colours and the first colour's photo. With JS
     the real radio buttons appear instead, and picking one crossfades the first
     frame to that colour's photo (held in a <template> so it never downloads
     unless chosen) and names it in the email subject. */
  (function swatches() {
    var set = document.querySelector("[data-swatches]");
    var frame = document.querySelector(".pdp__shot");
    if (!set || !frame) return;
    var list = document.querySelector("[data-colour-list]");
    var nameEl = set.querySelector("[data-colour-name]");
    var order = document.querySelector("[data-order]");
    set.hidden = false;
    if (list) list.hidden = true;

    set.addEventListener("change", function (e) {
      var r = e.target;
      if (r.name !== "colour") return;
      nameEl.textContent = r.dataset.name;
      if (order) {
        order.href = order.href.split("?")[0] + "?subject=" +
          encodeURIComponent(order.dataset.order + " (" + r.dataset.name + ")");
      }
      var tpl = set.querySelector('template[data-colour-photo="' + r.value + '"]');
      if (!tpl) return;
      var pic = tpl.content.firstElementChild.cloneNode(true);
      var img = pic.querySelector("img");
      img.loading = "eager";
      if (canMove) pic.classList.add("is-entering");
      frame.classList.add("slot--photo");
      frame.appendChild(pic);
      var label = frame.querySelector(".slot__label");
      if (label) label.remove();

      function settle() {
        // drop everything under the newest picture once it is fully up
        Array.prototype.forEach.call(frame.querySelectorAll("picture"), function (p) {
          if (p !== pic && p.compareDocumentPosition(pic) & Node.DOCUMENT_POSITION_FOLLOWING) p.remove();
        });
      }
      if (!canMove) { settle(); return; }
      var shown = false;
      function fadeIn() {
        if (shown) return;
        shown = true;
        requestAnimationFrame(function () { pic.classList.remove("is-entering"); });
        setTimeout(settle, 400);
      }
      (img.decode ? img.decode() : Promise.resolve()).then(fadeIn, fadeIn);
      setTimeout(fadeIn, 1500);   // a slow network still gets the photo, just without waiting
    });
  })();

  /* ----------------------------------------------- tier 1 scroll reveals */
  (function reveals() {
    var targets = document.querySelectorAll(".lay, .rise, .lines");
    if (!canMove || !targets.length) return;

    function show(el) { el.classList.add("is-in"); }

    if (!("IntersectionObserver" in window)) {
      targets.forEach(show);
      return;
    }

    /* threshold 0, not 0.01. A .lay frame is clipped to nothing until it is
       revealed, and a fully clipped box has an intersection ratio of 0: at any
       threshold above 0 it never counts as intersecting, so it never revealed.
       At 0 the observer reports isIntersecting from geometry alone. */
    var fired = false;
    var io = new IntersectionObserver(function (entries) {
      fired = true;
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        show(en.target);
        io.unobserve(en.target);
      });
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0 });

    /* On a slow connection the page can paint before this deferred script runs.
       Then what is on screen is already visible, and hiding it to animate it in
       makes it blink out and back. Show it in this same task instead — the one
       that added .js-motion — so no frame ever renders it hidden. */
    var painted = !!(window.performance && performance.getEntriesByType &&
                     performance.getEntriesByType("paint").length);

    var above = [];
    targets.forEach(function (el) {
      // anything already on screen at load reveals immediately, not on scroll
      if (el.getBoundingClientRect().top < innerHeight * 0.9) {
        if (painted) { show(el); return; }
        above.push(el);
        requestAnimationFrame(function () { show(el); });
      } else {
        io.observe(el);
      }
    });

    /* Safety nets. These styles hide content, so JS must not be the only thing
       that can bring it back: rAF and IntersectionObserver callbacks both need a
       rendering opportunity, which a background or non-compositing tab never
       gets. setTimeout still fires there. */
    setTimeout(function () { above.forEach(show); }, 1200);
    setTimeout(function () {
      if (fired) return;          // the observer works — leave the scroll reveals alone
      io.disconnect();
      targets.forEach(show);      // it does not, so nothing stays invisible
    }, 2500);
  })();

  /* --------------------------------------------- view transition naming */
  /* Give the clicked card's image the same name as the hero on the page we are
     going to, so the browser morphs one into the other instead of cross-fading. */
  (function morph() {
    if (!canMove || !document.startViewTransition) return;
    // A product page's first frame is named `hero-media` by the build, so a card
    // on the page before can morph into it.
    var own = document.querySelector('.pdp__shot[style*="hero-media"]');

    function clearCards() {
      document.querySelectorAll("[data-morph] .pcard__media, [data-morph] .cat__media").forEach(function (m) {
        m.style.viewTransitionName = "";
      });
    }

    document.addEventListener("click", function (e) {
      var card = e.target.closest("[data-morph]");
      // a new-tab or new-window click does not navigate this page: leave the names alone
      if (!card || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      clearCards();
      // Two elements with one name and the browser skips the whole transition. On
      // a product page that was this page's own frame plus the "More" card clicked.
      if (own) own.style.viewTransitionName = "none";
      var media = card.querySelector(".pcard__media, .cat__media");
      if (media) media.style.viewTransitionName = "hero-media";
    }, true);

    /* Put the names back when the visitor returns from the back/forward cache, or
       the old card's name leaks into the next transition. Not on `pageswap`: that
       fires just before the old page is captured, so clearing there removed the
       very name the morph needed. */
    addEventListener("pageshow", function (e) {
      if (!e.persisted) return;
      clearCards();
      if (own) own.style.viewTransitionName = "hero-media";
    });
  })();

  /* ------------------------------------------- language-change transition */
  /* The language marker travels from one code to the other only when the
     language changes. CSS cannot tell a language change from any other page
     change, so this tags the transition with the type `lang`, and site.css
     names the marker and codes only under :active-view-transition-type(lang).
     On every other navigation they stay inside the nav's snapshot and move with
     it. The motion itself is all CSS; without this, nothing animates. */
  (function langTransition() {
    if (!canMove || !("onpagereveal" in window)) return;
    var KEY = "cp-lang-vt";
    var switching = false;

    document.addEventListener("click", function (e) {
      var a = e.target.closest("a.lang__opt");
      if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      switching = true;
      try { sessionStorage.setItem(KEY, "1"); } catch (err) {}
    }, true);

    function tag(vt) {
      if (vt && vt.types) vt.types.add("lang");
    }
    // old page, just before it is captured
    addEventListener("pageswap", function (e) {
      if (switching) tag(e.viewTransition);
      switching = false;
    });
    // new page, before its first frame
    addEventListener("pagereveal", function (e) {
      var flag = null;
      try { flag = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } catch (err) {}
      if (flag) tag(e.viewTransition);
    });
  })();

  /* ============================== tier 2 ================================ */
  if (!canMove) return;

  function load(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement("script");
      s.src = src; s.async = false;
      s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }

  function url(name) { return vendor[name] || "/assets/vendor/" + name; }

  // Lenis's stylesheet only matters once Lenis runs, so it no longer blocks the
  // first paint of every page — including for visitors who never get Lenis.
  var lenisCss = document.createElement("link");
  lenisCss.rel = "stylesheet";
  lenisCss.href = url("lenis.css");
  document.head.appendChild(lenisCss);

  /* All four download in parallel; `async = false` still runs them in this
     order. They used to be fetched one after another, four round trips deep. */
  Promise.all(["lenis.min.js", "gsap.min.js", "ScrollTrigger.min.js", "SplitText.min.js"].map(function (n) {
    return load(url(n));
  }))
    .then(upgrade)
    .catch(function () { /* tier 1 already looks fine — nothing to do */ });

  function upgrade() {
    if (!window.gsap || !window.ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger, window.SplitText);

    /* -------------------------------------------------- smooth scroll */
    if (window.Lenis) {
      var lenis = new Lenis({
        lerp: 0.09,          // 0.1 default; slightly heavier reads as weighted, not floaty
        wheelMultiplier: 0.9,
        syncTouch: false,    // never hijack touch — native momentum already feels right
        anchors: true
      });
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);   // not optional: lag smoothing fights Lenis
      window.__lenis = lenis;        // so scripted scrolling can drive it instead of fighting it
    }

    /* ------------------------------------- headings: line-masked reveal */
    if (window.SplitText) {
      document.querySelectorAll("[data-split]").forEach(function (el) {
        SplitText.create(el, {
          type: "lines",
          linesClass: "split-line",
          mask: "lines",     // makes its own overflow:clip wrappers (.split-line-mask)
          autoSplit: true,   // re-splits on resize and after the webfont swaps
          onSplit: function (self) {
            return gsap.from(self.lines, {
              yPercent: 120,     // the mask reaches below the line for descenders
              duration: 0.9,
              stagger: 0.08,
              ease: "power4.out",   // === easeOutQuart
              scrollTrigger: { trigger: el, start: "top 88%", once: true }
              // deliberately no opacity — the mask is the reveal
            });
          }
        });
      });
    }

    /* --------------------------------------------- product grids: batch */
    /* Only cards still below the screen are hidden for the batch reveal. These
       libraries arrive after the page has painted, so hiding the cards already
       showing would blank them and fade them back in — the same re-hide the hero
       is built to avoid. */
    var later = gsap.utils.toArray("[data-batch] .pcard").filter(function (c) {
      return c.getBoundingClientRect().top > innerHeight;
    });
    if (later.length) {
      ScrollTrigger.batch(later, {
        start: "top 88%",
        once: true,
        interval: 0.1,
        batchMax: 4,          // stops 20 cards rippling down the page
        onEnter: function (els) {
          gsap.to(els, {
            opacity: 1, y: 0,
            duration: 0.8, stagger: 0.09,
            ease: "power3.out", overwrite: true
          });
        }
      });
      gsap.set(later, { opacity: 0, y: 22 });
    }

    /* The hero is deliberately NOT animated here. It is above the fold, so a
       GSAP timeline created after the libraries arrive would visibly re-hide
       content that has already painted. Its stagger is CSS `--rd` delays. */

    addEventListener("load", function () { ScrollTrigger.refresh(); });

    /* Filtering hides and shows cards, which moves the rest of the grid. Without a
       refresh, a card that slides up into view keeps waiting at opacity 0 for its
       old trigger point. Added after the filter's own handler, so it runs after it. */
    var filterBar = document.querySelector("[data-filters]");
    if (filterBar) filterBar.addEventListener("click", function () { ScrollTrigger.refresh(); });
  }
})();
