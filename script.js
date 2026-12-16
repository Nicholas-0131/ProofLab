(function () {
  "use strict";

  var root = document.documentElement;

  /* ---------- Theme ---------- */
  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    try { localStorage.setItem("theme", theme); } catch (e) {}
  }

  var themeToggles = document.querySelectorAll(".theme-toggle");
  themeToggles.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var current = root.getAttribute("data-theme") === "dark" ? "dark" : "light";
      applyTheme(current === "dark" ? "light" : "dark");
    });
  });

  /* ---------- Language ---------- */
  var languages = ["zh", "en", "ja"];
  var labels = {
    zh: { language: "选择语言", theme: "切换主题", menu: "菜单", nav: "主导航", copied: "已复制" },
    en: { language: "Choose language", theme: "Toggle theme", menu: "Menu", nav: "Primary", copied: "Copied" },
    ja: { language: "言語を選択", theme: "テーマを切り替え", menu: "メニュー", nav: "メインナビゲーション", copied: "コピーしました" }
  };

  function getLang() {
    var lang = root.getAttribute("data-lang");
    return languages.indexOf(lang) !== -1 ? lang : "en";
  }

  function applyLang(lang) {
    if (languages.indexOf(lang) === -1) lang = "en";
    root.setAttribute("lang", lang);
    root.setAttribute("data-lang", lang);
    var title = root.getAttribute("data-title-" + lang);
    if (title) document.title = title;
    document.querySelectorAll(".lang-select").forEach(function (select) {
      select.value = lang;
      select.setAttribute("aria-label", labels[lang].language);
    });
    [[".theme-toggle", "theme"], [".nav-toggle", "menu"], [".nav", "nav"]].forEach(function (item) {
      document.querySelectorAll(item[0]).forEach(function (element) {
        element.setAttribute("aria-label", labels[lang][item[1]]);
      });
    });
    // Keep the chosen language and anchors when returning to the personal site.
    document.querySelectorAll(".site-header a[href]").forEach(function (link) {
      var url = new URL(link.href);
      if (url.origin !== "https://nicholasshu.com" && !link.matches("[aria-current=page]")) return;
      url.searchParams.set("lang", lang);
      link.href = url.href;
    });
    try {
      var url = new URL(window.location.href);
      url.searchParams.set("lang", lang);
      window.history.replaceState(null, "", url.href);
    } catch (e) {}
    try { localStorage.setItem("lang", lang); } catch (e) {}
    document.dispatchEvent(new CustomEvent("site:language", { detail: lang }));
  }

  document.querySelectorAll(".lang-select").forEach(function (select) {
    select.addEventListener("change", function () { applyLang(select.value); });
  });

  applyLang(getLang());

  /* ---------- Header border on scroll ---------- */
  var header = document.querySelector(".site-header");
  function onScroll() {
    if (!header) return;
    if (window.scrollY > 8) header.classList.add("scrolled");
    else header.classList.remove("scrolled");
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* Research page link and its adjacent disclosure share the primary navigation. */
  var researchNav = document.querySelector(".research-nav");
  var researchToggle = document.querySelector(".research-toggle-nav");
  var researchMenu = document.getElementById("research-menu");
  function showResearchMenu(open) {
    if (!researchMenu) return;
    researchMenu.hidden = !open;
    researchToggle.setAttribute("aria-expanded", String(open));
  }
  if (researchNav) {
    var closeResearchTimer;
    var wideScreen = window.matchMedia("(min-width: 961px)");
    researchToggle.addEventListener("click", function () {
      showResearchMenu(researchMenu.hidden);
    });
    researchNav.querySelector("a").addEventListener("pointerenter", function (event) {
      if (wideScreen.matches && event.pointerType === "mouse") showResearchMenu(true);
    });
    researchNav.addEventListener("pointerenter", function () { clearTimeout(closeResearchTimer); });
    researchNav.addEventListener("pointerleave", function (event) {
      if (!wideScreen.matches || event.pointerType !== "mouse") return;
      // Allow a diagonal pointer path from the link to the wider menu.
      closeResearchTimer = setTimeout(function () {
        if (!researchNav.contains(document.activeElement)) showResearchMenu(false);
      }, 180);
    });
    ["pointerdown", "focusin"].forEach(function (name) {
      document.addEventListener(name, function (event) {
        if (!researchNav.contains(event.target)) showResearchMenu(false);
      });
    });
    wideScreen.addEventListener("change", function () { showResearchMenu(false); });
  }

  /* ---------- Mobile navigation ---------- */
  var navToggle = document.querySelector(".nav-toggle");
  var nav = document.querySelector(".nav");
  if (navToggle && nav) {
    navToggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () {
        showResearchMenu(false);
        nav.classList.remove("open");
        navToggle.setAttribute("aria-expanded", "false");
      });
    });
    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      if (researchMenu && !researchMenu.hidden) {
        showResearchMenu(false);
        researchToggle.focus();
      } else if (nav.classList.contains("open")) {
        nav.classList.remove("open");
        navToggle.setAttribute("aria-expanded", "false");
        navToggle.focus();
      }
    });
  }

})();
