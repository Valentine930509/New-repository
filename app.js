/**
 * 組裝渲染與互動層（app.js）
 * 規範依據：AGENTS.md
 * - 嚴格分離資料與視圖：所有內容皆由 window.RESUME_DATA 讀取
 * - 防範 XSS：全程僅使用 document.createElement / textContent / setAttribute，禁用 innerHTML
 * - 外部連結安全：強制驗證 URL 協定並加上 rel="noopener noreferrer"
 */
(function () {
  "use strict";

  const THEME_STORAGE_KEY = "proposal-hogmanay-theme-preference";
  const STYLE_STORAGE_KEY = "proposal-hogmanay-style-preference";
  const LAYOUT_STORAGE_KEY = "proposal-hogmanay-page-layout-preference";
  const SCALE_STORAGE_KEY = "proposal-hogmanay-type-scale-preference";
  const PERSPECTIVE_STORAGE_KEY = "proposal-hogmanay-perspective-preference";
  const PARTICLES_STORAGE_KEY = "proposal-hogmanay-particles-preference";
  const BOOT_SESSION_KEY = "proposal-hogmanay-boot-played";

  const PARTICLE_MODES = [
    { id: "magnetic", code: "01", label: "磁吸微粒" },
    { id: "matrix", code: "02", label: "瑞士點陣" },
    { id: "constellation", code: "03", label: "節點連線" },
    { id: "flowfield", code: "04", label: "流場點雲" },
    { id: "compass", code: "05", label: "磁力指南針" },
    { id: "topo", code: "06", label: "等高線地形" },
    { id: "ribbons", code: "07", label: "絲綢波紋" },
    { id: "ascii", code: "08", label: "互動字元場" },
    { id: "ripple", code: "09", label: "水波紋干涉" },
    { id: "orbital", code: "10", label: "3D 視差星軌" },
    { id: "blackhole", code: "11", label: "黑洞吸積盤" },
    { id: "off", code: "00", label: "關閉微粒" }
  ];

  let particleEngine = null;

  const VISUAL_STYLES = [
    { id: "swiss", code: "01", label: "Swiss Grid 極簡" },
    { id: "brutal", code: "02", label: "Neo-Brutalism 新野獸" },
    { id: "terminal", code: "03", label: "Terminal 終端機" },
    { id: "editorial", code: "04", label: "Editorial 雜誌社論" },
    { id: "paper", code: "05", label: "Warm Paper 溫潤紙感" },
    { id: "architectural", code: "06", label: "Architectural 建築粗獷" }
  ];

  const PAGE_LAYOUTS = [
    { id: "classic", code: "01", label: "經典單頁流", meta: "920px" },
    { id: "sidebar", code: "02", label: "左固定名片＋右作品集", meta: "1320px" },
    { id: "bento-page", code: "03", label: "多欄 Bento 矩陣", meta: "1380px" }
  ];

  const TYPE_SCALES = [
    { id: "compact", code: "01", label: "緊湊 Compact", meta: "1.200" },
    { id: "silver", code: "02", label: "白銀比例 Silver", meta: "1.414" },
    { id: "golden", code: "03", label: "黃金比例 Golden", meta: "1.618" }
  ];

  /**
   * 安全建立 DOM 元素（禁用 innerHTML，所有純文字一律經 textContent 寫入）
   */
  function createEl(tag, options, children) {
    const node = document.createElement(tag);
    if (options) {
      if (options.className) {
        node.className = options.className;
      }
      if (options.id) {
        node.id = options.id;
      }
      if (options.text !== undefined && options.text !== null) {
        node.textContent = String(options.text);
      }
      if (options.attrs) {
        Object.keys(options.attrs).forEach(function (key) {
          const val = options.attrs[key];
          if (val !== undefined && val !== null) {
            node.setAttribute(key, String(val));
          }
        });
      }
    }
    if (Array.isArray(children)) {
      children.forEach(function (child) {
        if (child instanceof Node) {
          node.appendChild(child);
        } else if (typeof child === "string") {
          node.appendChild(document.createTextNode(child));
        }
      });
    }
    return node;
  }

  /**
   * 驗證連結協定，僅允許 https:、http:、mailto: 或站內錨點 #
   */
  function getSafeHref(rawHref) {
    if (typeof rawHref !== "string") {
      return "#";
    }
    const trimmed = rawHref.trim();
    if (trimmed.startsWith("#")) {
      return trimmed;
    }
    try {
      const parsed = new URL(trimmed);
      if (
        parsed.protocol === "https:" ||
        parsed.protocol === "http:" ||
        parsed.protocol === "mailto:"
      ) {
        return trimmed;
      }
    } catch (_err) {
      return "#";
    }
    return "#";
  }

  /**
   * 建立安全超連結（外部連結強制加上 target="_blank" 與 rel="noopener noreferrer"）
   */
  function createSafeLink(href, options, children) {
    const safeHref = getSafeHref(href);
    const linkOptions = Object.assign({}, options);
    const attrs = Object.assign({ href: safeHref }, options && options.attrs);

    if (options && options.external && safeHref !== "#") {
      attrs.target = "_blank";
      attrs.rel = "noopener noreferrer";
    }
    linkOptions.attrs = attrs;
    delete linkOptions.external;

    return createEl("a", linkOptions, children);
  }

  /**
   * 安全清空容器子節點
   */
  function clearNode(node) {
    while (node && node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  /**
   * 檢查使用者是否啟用「減少動態效果」無障礙偏好
   */
  function prefersReducedMotion() {
    return Boolean(
      window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  /**
   * Ease-out Expo 緩動函數（對應 cubic-bezier(0.22, 1, 0.36, 1) 體感）
   */
  function easeOutExpo(t) {
    return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
  }

  /**
   * 數字 Count Up 動畫（從 0 累加至目標值）
   */
  function setupCountUp(metricNodes) {
    if (!metricNodes.length || prefersReducedMotion()) return;

    function runCount(node) {
      if (node.getAttribute("data-counted") === "true") return;
      node.setAttribute("data-counted", "true");

      const finalText = node.getAttribute("data-target-metric") || node.textContent;
      const match = finalText.match(/^([+-]?)(\d+(?:\.\d+)?)(.*)$/);
      if (!match) return;

      const prefix = match[1];
      const targetVal = parseFloat(match[2]);
      const decimals = match[2].indexOf(".") !== -1 ? match[2].split(".")[1].length : 0;
      const suffix = match[3];
      const duration = 950;
      const startTime = performance.now();

      function tick(now) {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const currentVal = targetVal * easeOutExpo(progress);
        node.textContent = prefix + currentVal.toFixed(decimals) + suffix;
        if (progress < 1) {
          window.requestAnimationFrame(tick);
        } else {
          node.textContent = finalText;
        }
      }

      window.requestAnimationFrame(tick);
    }

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              runCount(entry.target);
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.2 }
      );
      metricNodes.forEach(function (node) {
        observer.observe(node);
      });
    } else {
      metricNodes.forEach(runCount);
    }
  }

  /**
   * 全域按鈕極簡 Ripple 水波紋（事件委派）
   */
  function setupButtonRipples() {
    document.addEventListener("pointerdown", function (event) {
      if (prefersReducedMotion()) return;
      const btn = event.target && event.target.closest("button");
      if (!btn || btn.disabled) return;

      const rect = btn.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 0.9;
      const x = event.clientX ? event.clientX - rect.left - size / 2 : (rect.width - size) / 2;
      const y = event.clientY ? event.clientY - rect.top - size / 2 : (rect.height - size) / 2;

      const wave = createEl("span", {
        className: "ripple-wave",
        attrs: { "aria-hidden": "true" }
      });
      wave.style.width = size + "px";
      wave.style.height = size + "px";
      wave.style.left = x + "px";
      wave.style.top = y + "px";

      wave.addEventListener("animationend", function () {
        if (wave.parentNode) {
          wave.parentNode.removeChild(wave);
        }
      });

      btn.appendChild(wave);
    });
  }

  /**
   * 建立統一 Swiss Grid 區塊標題
   */
  function createSectionHeader(sectionMeta, headingId) {
    return createEl("div", { className: "section-header" }, [
      createEl("span", { className: "section-code", text: sectionMeta.code }),
      createEl("h2", {
        id: headingId,
        className: "section-title",
        text: sectionMeta.title
      }),
      createEl("p", {
        className: "section-subtitle",
        text: sectionMeta.subtitle
      })
    ]);
  }

  /**
   * 安全讀取網址查詢參數（供白名單驗證後覆寫預設外觀設定）
   */
  function getUrlParam(keys) {
    try {
      const params = new URLSearchParams(window.location.search);
      for (let i = 0; i < keys.length; i += 1) {
        const val = params.get(keys[i]);
        if (val !== null && val.trim() !== "") {
          return val.trim().toLowerCase();
        }
      }
    } catch (_err) {
      // 略過 URLSearchParams 例外
    }
    return null;
  }

  /**
   * 深淺色主題管理（支援網址參數 > localStorage 記憶 > 系統偏好偵測）
   */
  function getInitialTheme() {
    const urlTheme = getUrlParam(["theme"]);
    if (urlTheme === "light" || urlTheme === "dark") {
      return urlTheme;
    }
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "light" || saved === "dark") {
        return saved;
      }
    } catch (_err) {
      // 無痕模式或儲存權限受限時略過
    }
    if (
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
    ) {
      return "dark";
    }
    return "light";
  }

  function applyTheme(theme, toggleBtn, themeCopy) {
    const normalized = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", normalized);

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, normalized);
    } catch (_err) {
      // 略過儲存例外
    }

    if (toggleBtn && themeCopy) {
      const isDark = normalized === "dark";
      toggleBtn.setAttribute("aria-pressed", String(isDark));
      toggleBtn.setAttribute(
        "aria-label",
        isDark ? themeCopy.toLightLabel : themeCopy.toDarkLabel
      );
      const labelSpan = toggleBtn.querySelector(".theme-toggle-label");
      if (labelSpan) {
        labelSpan.textContent = isDark
          ? themeCopy.lightText
          : themeCopy.darkText;
      }
    }

    if (particleEngine) {
      particleEngine.refreshPalette();
    }
  }

  /**
   * 視覺風格管理（白名單驗證 + localStorage 記憶）
   */
  function isValidStyleId(styleId) {
    return VISUAL_STYLES.some(function (item) {
      return item.id === styleId;
    });
  }

  function getInitialStyle() {
    const urlStyle = getUrlParam(["style"]);
    if (isValidStyleId(urlStyle)) {
      return urlStyle;
    }
    try {
      const saved = window.localStorage.getItem(STYLE_STORAGE_KEY);
      if (isValidStyleId(saved)) {
        return saved;
      }
    } catch (_err) {
      // 略過儲存權限例外
    }
    return "editorial";
  }

  function applyVisualStyle(styleId, barNode) {
    const safeStyle = isValidStyleId(styleId) ? styleId : "editorial";
    document.documentElement.setAttribute("data-style", safeStyle);

    try {
      window.localStorage.setItem(STYLE_STORAGE_KEY, safeStyle);
    } catch (_err) {
      // 略過儲存例外
    }

    if (barNode) {
      Array.prototype.forEach.call(
        barNode.querySelectorAll(".style-pill"),
        function (pill) {
          const isSelected = pill.getAttribute("data-style-id") === safeStyle;
          pill.classList.toggle("is-active", isSelected);
          pill.setAttribute("aria-pressed", String(isSelected));
        }
      );
    }

    if (particleEngine) {
      particleEngine.refreshPalette();
    }
  }

  function renderStyleSwitcher() {
    const bar = document.getElementById("style-switcher-bar");
    if (!bar) return;
    clearNode(bar);

    const initialStyle = getInitialStyle();

    const pills = VISUAL_STYLES.map(function (style) {
      const btn = createEl(
        "button",
        {
          className:
            "style-pill" + (style.id === initialStyle ? " is-active" : ""),
          attrs: {
            type: "button",
            "data-style-id": style.id,
            "aria-pressed": String(style.id === initialStyle)
          }
        },
        [
          createEl("span", { className: "style-pill-index", text: style.code }),
          createEl("span", { text: style.label })
        ]
      );

      btn.addEventListener("click", function () {
        applyVisualStyle(style.id, bar);
      });

      return btn;
    });

    const inner = createEl("div", { className: "container style-switcher-inner" }, [
      createEl("span", {
        className: "style-switcher-label",
        text: "VISUAL STYLE"
      }),
      createEl(
        "div",
        {
          className: "style-switcher-group",
          attrs: { role: "group", "aria-label": "選擇全站視覺風格" }
        },
        pills
      )
    ]);

    bar.appendChild(inner);
    applyVisualStyle(initialStyle, bar);
  }

  /**
   * 全站版面結構管理（白名單驗證 + localStorage 記憶）
   */
  function isValidLayoutId(layoutId) {
    return PAGE_LAYOUTS.some(function (item) {
      return item.id === layoutId;
    });
  }

  function getInitialLayout() {
    const urlLayout = getUrlParam(["layout", "page-layout"]);
    if (isValidLayoutId(urlLayout)) {
      return urlLayout;
    }
    if (getUrlParam(["inspector"]) === "1") {
      try {
        const saved = window.localStorage.getItem(LAYOUT_STORAGE_KEY);
        if (isValidLayoutId(saved)) {
          return saved;
        }
      } catch (_err) {
        // 略過儲存權限例外
      }
    }
    return "classic";
  }

  function applyPageLayout(layoutId, barNode) {
    const safeLayout = isValidLayoutId(layoutId) ? layoutId : "classic";
    document.documentElement.setAttribute("data-page-layout", safeLayout);

    try {
      window.localStorage.setItem(LAYOUT_STORAGE_KEY, safeLayout);
    } catch (_err) {
      // 略過儲存例外
    }

    if (barNode) {
      Array.prototype.forEach.call(
        barNode.querySelectorAll(".layout-pill"),
        function (pill) {
          const isSelected = pill.getAttribute("data-layout-id") === safeLayout;
          pill.classList.toggle("is-active", isSelected);
          pill.setAttribute("aria-pressed", String(isSelected));
        }
      );
    }
  }

  function renderLayoutSwitcher() {
    const bar = document.getElementById("layout-switcher-bar");
    if (!bar) return;
    clearNode(bar);

    const initialLayout = getInitialLayout();

    const pills = PAGE_LAYOUTS.map(function (layout) {
      const btn = createEl(
        "button",
        {
          className:
            "layout-pill" + (layout.id === initialLayout ? " is-active" : ""),
          attrs: {
            type: "button",
            "data-layout-id": layout.id,
            "aria-pressed": String(layout.id === initialLayout)
          }
        },
        [
          createEl("span", { className: "style-pill-index", text: layout.code }),
          createEl("span", { text: layout.label }),
          createEl("span", { className: "layout-pill-meta", text: layout.meta })
        ]
      );

      btn.addEventListener("click", function () {
        applyPageLayout(layout.id, bar);
      });

      return btn;
    });

    const inner = createEl("div", { className: "container layout-switcher-inner" }, [
      createEl("span", {
        className: "layout-switcher-label",
        text: "PAGE LAYOUT"
      }),
      createEl(
        "div",
        {
          className: "layout-switcher-group",
          attrs: { role: "group", "aria-label": "選擇全站版面結構" }
        },
        pills
      )
    ]);

    bar.appendChild(inner);
    applyPageLayout(initialLayout, bar);
  }

  /**
   * 字體數學比例管理（緊湊 1.200 / 白銀 1.414 / 黃金 1.618，記憶於 localStorage）
   */
  function isValidScaleId(scaleId) {
    return TYPE_SCALES.some(function (item) {
      return item.id === scaleId;
    });
  }

  function getInitialScale() {
    const urlScale = getUrlParam(["scale", "type-scale"]);
    if (isValidScaleId(urlScale)) {
      return urlScale;
    }
    if (getUrlParam(["inspector"]) === "1") {
      try {
        const saved = window.localStorage.getItem(SCALE_STORAGE_KEY);
        if (isValidScaleId(saved)) {
          return saved;
        }
      } catch (_err) {
        // 略過儲存權限例外
      }
    }
    return "golden";
  }

  function applyTypeScale(scaleId, barNode) {
    const safeScale = isValidScaleId(scaleId) ? scaleId : "golden";
    document.documentElement.setAttribute("data-type-scale", safeScale);

    try {
      window.localStorage.setItem(SCALE_STORAGE_KEY, safeScale);
    } catch (_err) {
      // 略過儲存例外
    }

    if (barNode) {
      Array.prototype.forEach.call(
        barNode.querySelectorAll(".scale-pill"),
        function (pill) {
          const isSelected = pill.getAttribute("data-scale-id") === safeScale;
          pill.classList.toggle("is-active", isSelected);
          pill.setAttribute("aria-pressed", String(isSelected));
        }
      );
    }
  }

  function renderScaleSwitcher() {
    const bar = document.getElementById("scale-switcher-bar");
    if (!bar) return;
    clearNode(bar);

    const initialScale = getInitialScale();

    const pills = TYPE_SCALES.map(function (scale) {
      const btn = createEl(
        "button",
        {
          className:
            "scale-pill" + (scale.id === initialScale ? " is-active" : ""),
          attrs: {
            type: "button",
            "data-scale-id": scale.id,
            "aria-pressed": String(scale.id === initialScale)
          }
        },
        [
          createEl("span", { className: "style-pill-index", text: scale.code }),
          createEl("span", { text: scale.label }),
          createEl("span", { className: "layout-pill-meta", text: scale.meta })
        ]
      );

      btn.addEventListener("click", function () {
        applyTypeScale(scale.id, bar);
      });

      return btn;
    });

    const inner = createEl(
      "div",
      { className: "container scale-switcher-inner" },
      [
        createEl("span", {
          className: "scale-switcher-label",
          text: "TYPE SCALE"
        }),
        createEl(
          "div",
          {
            className: "scale-switcher-group",
            attrs: { role: "group", "aria-label": "選擇字體數學比例" }
          },
          pills
        )
      ]
    );

    bar.appendChild(inner);
    applyTypeScale(initialScale, bar);
  }

  /* ==========================================================================
     背景互動微粒引擎（原生 HTML5 Canvas · 4 模式 + Off · CSS Variables 連動）
     ========================================================================== */

  function isValidParticleMode(modeId) {
    return PARTICLE_MODES.some(function (m) {
      return m.id === modeId;
    });
  }

  function getInitialParticleMode() {
    const urlParticles = getUrlParam(["particles", "bg"]);
    if (isValidParticleMode(urlParticles)) {
      return urlParticles;
    }
    if (getUrlParam(["inspector"]) === "1") {
      try {
        const saved = window.localStorage.getItem(PARTICLES_STORAGE_KEY);
        if (isValidParticleMode(saved)) {
          return saved;
        }
      } catch (_err) {
        // 略過儲存權限例外
      }
    }
    return prefersReducedMotion() ? "off" : "blackhole";
  }

  function parseCssColorToRgb(raw) {
    const fallback = { r: 120, g: 120, b: 120 };
    if (!raw || typeof raw !== "string") return fallback;
    const str = raw.trim();

    if (str.startsWith("#")) {
      let hex = str.slice(1);
      if (hex.length === 3) {
        hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
      }
      if (hex.length === 6) {
        const num = parseInt(hex, 16);
        if (!isNaN(num)) {
          return {
            r: (num >> 16) & 255,
            g: (num >> 8) & 255,
            b: num & 255
          };
        }
      }
    }

    const rgbMatch = str.match(/rgba?\((\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgbMatch) {
      return {
        r: parseInt(rgbMatch[1], 10),
        g: parseInt(rgbMatch[2], 10),
        b: parseInt(rgbMatch[3], 10)
      };
    }

    return fallback;
  }

  function toRgba(rgb, alpha) {
    return "rgba(" + rgb.r + "," + rgb.g + "," + rgb.b + "," + alpha.toFixed(3) + ")";
  }

  function createParticleEngine(canvas) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let mode = "off";
    let rafId = null;
    let lastFrameTime = 0;
    let time = 0;
    let scrollTarget = window.scrollY || 0;
    let scrollSmooth = scrollTarget;
    let scrollVelocity = 0;

    const pointer = {
      x: -9999,
      y: -9999,
      vx: 0,
      vy: 0,
      nx: 0,
      ny: 0,
      smoothNx: 0,
      smoothNy: 0,
      active: false,
      lastRippleX: -9999,
      lastRippleY: -9999,
      lastRippleAt: 0
    };

    let palette = {
      accent: { r: 184, g: 41, b: 37 },
      muted: { r: 107, g: 107, b: 101 },
      monoFont: "JetBrains Mono, ui-monospace, monospace"
    };

    let magneticNodes = [];
    let matrixDots = [];
    let constellationNodes = [];
    let flowGrid = [];
    let compassCells = [];
    let asciiCells = [];
    let rippleDots = [];
    let rippleWaves = [];
    let orbitalRings = [];
    let blackHoleParticles = [];
    let blackHoleStars = [];
    let bhIntroStart = performance.now();
    const BH_ZOOM_DURATION = 1800;

    function refreshPalette() {
      const styles = window.getComputedStyle(document.documentElement);
      palette.accent = parseCssColorToRgb(styles.getPropertyValue("--accent"));
      palette.muted = parseCssColorToRgb(styles.getPropertyValue("--text-muted"));
      const mono = styles.getPropertyValue("--font-mono").trim();
      if (mono) {
        palette.monoFont = mono;
      }
    }

    function initMagnetic() {
      const count = Math.min(82, Math.max(42, Math.floor((width * height) / 22000)));
      magneticNodes = [];
      for (let i = 0; i < count; i += 1) {
        magneticNodes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.36,
          vy: (Math.random() - 0.5) * 0.36,
          r: 1.4 + Math.random() * 1.7,
          isAccent: i % 3 === 0
        });
      }
    }

    function initMatrix() {
      const gap = width < 720 ? 38 : 34;
      matrixDots = [];
      const offsetX = (width % gap) / 2;
      const offsetY = (height % gap) / 2;
      for (let y = offsetY; y <= height; y += gap) {
        for (let x = offsetX; x <= width; x += gap) {
          matrixDots.push({
            homeX: x,
            homeY: y,
            x: x,
            y: y,
            vx: 0,
            vy: 0
          });
        }
      }
    }

    function initConstellation() {
      const count = Math.min(64, Math.max(32, Math.floor((width * height) / 26000)));
      constellationNodes = [];
      for (let i = 0; i < count; i += 1) {
        constellationNodes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.42,
          vy: (Math.random() - 0.5) * 0.42,
          r: 1.5 + Math.random() * 1.3,
          isAccent: i % 4 === 0
        });
      }
    }

    function initFlowField() {
      const cols = width < 720 ? 18 : 26;
      const rows = width < 720 ? 13 : 18;
      flowGrid = [];
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          flowGrid.push({
            col: c,
            row: r,
            cols: cols,
            rows: rows,
            nx: (c / (cols - 1)) * 2 - 1,
            nz: (r / (rows - 1)) * 2 - 1,
            ripple: 0
          });
        }
      }
    }

    function initCompass() {
      const gap = width < 720 ? 44 : 38;
      compassCells = [];
      const offsetX = (width % gap) / 2;
      const offsetY = (height % gap) / 2;
      for (let y = offsetY; y <= height; y += gap) {
        for (let x = offsetX; x <= width; x += gap) {
          compassCells.push({
            x: x,
            y: y,
            angle: 0
          });
        }
      }
    }

    function initAscii() {
      const gap = width < 720 ? 38 : 34;
      asciiCells = [];
      const offsetX = (width % gap) / 2;
      const offsetY = (height % gap) / 2;
      for (let y = offsetY; y <= height; y += gap) {
        for (let x = offsetX; x <= width; x += gap) {
          asciiCells.push({ x: x, y: y });
        }
      }
    }

    function initRipple() {
      const gap = width < 720 ? 34 : 28;
      rippleDots = [];
      const offsetX = (width % gap) / 2;
      const offsetY = (height % gap) / 2;
      for (let y = offsetY; y <= height; y += gap) {
        for (let x = offsetX; x <= width; x += gap) {
          rippleDots.push({ x: x, y: y });
        }
      }
      rippleWaves = [
        { x: width * 0.35, y: height * 0.42, bornAt: time, strength: 0.75 },
        { x: width * 0.68, y: height * 0.58, bornAt: time - 1.4, strength: 0.7 }
      ];
    }

    function initOrbital() {
      const baseRadius = Math.min(width, height) * 0.14;
      orbitalRings = [];
      for (let i = 0; i < 6; i += 1) {
        orbitalRings.push({
          rx: baseRadius * (1.1 + i * 0.48),
          ry: baseRadius * (0.46 + i * 0.22),
          tilt: -0.38 + i * 0.14,
          speed: (i % 2 === 0 ? 1 : -1) * (0.14 + (5 - i) * 0.032),
          phase: i * 1.15,
          depthFactor: 0.55 + i * 0.16,
          satellites: i % 2 === 0 ? 2 : 1,
          isAccent: i === 1 || i === 4
        });
      }
    }

    function initBlackHole() {
      blackHoleParticles = [];
      blackHoleStars = [];

      // 吸積盤流體粒子（固定電影感慢速自轉，內圈較快、外圈較慢符合開普勒軌道速度）
      const particleCount = width < 720 ? 220 : 380;
      for (let i = 0; i < particleCount; i += 1) {
        const radialRatio = Math.pow(Math.random(), 0.72); // 內圈密度較高
        const radiusNorm = 1.06 + radialRatio * 2.55;
        const speed = (0.14 / Math.pow(radiusNorm, 1.15)) * (0.85 + Math.random() * 0.3);
        blackHoleParticles.push({
          angle: Math.random() * Math.PI * 2,
          radiusNorm: radiusNorm,
          speed: speed,
          arcLen: 0.08 + Math.random() * 0.22,
          thickness: 0.6 + Math.random() * 1.35,
          alpha: (1 - radialRatio * 0.78) * (0.35 + Math.random() * 0.55),
          heat: Math.max(0, 1 - radialRatio * 1.15 + (Math.random() - 0.5) * 0.25),
          yOffset: (Math.random() - 0.5) * 0.14
        });
      }

      // 極少量深空微塵星點，襯托深墨黑宇宙空間
      const starCount = width < 720 ? 36 : 64;
      for (let s = 0; s < starCount; s += 1) {
        blackHoleStars.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r: 0.5 + Math.random() * 1.0,
          alpha: 0.08 + Math.random() * 0.22,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    function initSceneForMode() {
      if (mode === "magnetic") initMagnetic();
      else if (mode === "matrix") initMatrix();
      else if (mode === "constellation") initConstellation();
      else if (mode === "flowfield") initFlowField();
      else if (mode === "compass") initCompass();
      else if (mode === "ascii") initAscii();
      else if (mode === "ripple") initRipple();
      else if (mode === "orbital") initOrbital();
      else if (mode === "blackhole") initBlackHole();
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initSceneForMode();
    }

    function spawnRippleWave(x, y, strength) {
      if (mode !== "ripple") return;
      rippleWaves.push({
        x: x,
        y: y,
        bornAt: time,
        strength: strength
      });
      if (rippleWaves.length > 8) {
        rippleWaves.shift();
      }
    }

    /* --- 01. 磁吸微粒 --- */
    function drawMagnetic(step) {
      const radius = 190;
      const damp = Math.pow(0.965, step);
      for (let i = 0; i < magneticNodes.length; i += 1) {
        const p = magneticNodes[i];
        let pullRatio = 0;

        if (pointer.active) {
          const dx = pointer.x - p.x;
          const dy = pointer.y - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist < radius && dist > 1) {
            pullRatio = 1 - dist / radius;
            p.vx += ((dx / dist) * pullRatio * 0.13 + pointer.vx * pullRatio * 0.012) * step;
            p.vy += ((dy / dist) * pullRatio * 0.13 + pointer.vy * pullRatio * 0.012) * step;
          }
        }

        p.vx = p.vx * damp + Math.cos(time * 0.55 + i) * 0.006 * step;
        p.vy = p.vy * damp + Math.sin(time * 0.45 + i * 1.3) * 0.006 * step;

        p.x += p.vx * step;
        p.y += p.vy * step;

        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;
        if (p.y < -10) p.y = height + 10;
        if (p.y > height + 10) p.y = -10;

        const baseColor = p.isAccent ? palette.accent : palette.muted;
        const alpha = (p.isAccent ? 0.32 : 0.22) + pullRatio * 0.36;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r + pullRatio * 1.1, 0, Math.PI * 2);
        ctx.fillStyle = toRgba(baseColor, Math.min(alpha, 0.74));
        ctx.fill();
      }
    }

    /* --- 02. 瑞士點陣 --- */
    function drawMatrix(step) {
      const radius = 150;
      const damp = Math.pow(0.78, step);
      for (let i = 0; i < matrixDots.length; i += 1) {
        const d = matrixDots[i];
        let targetX = d.homeX;
        let targetY = d.homeY;
        let influence = 0;

        if (pointer.active) {
          const dx = pointer.x - d.homeX;
          const dy = pointer.y - d.homeY;
          const dist = Math.hypot(dx, dy);
          if (dist < radius && dist > 0.1) {
            influence = 1 - dist / radius;
            const shift = influence * influence * 17;
            targetX = d.homeX + (dx / dist) * shift;
            targetY = d.homeY + (dy / dist) * shift;
          }
        }

        d.vx = (d.vx + (targetX - d.x) * 0.1 * step) * damp;
        d.vy = (d.vy + (targetY - d.y) * 0.1 * step) * damp;
        d.x += d.vx * step;
        d.y += d.vy * step;

        const dotRadius = 1.2 + influence * 1.4;
        const color = influence > 0.22 ? palette.accent : palette.muted;
        const alpha = 0.19 + influence * 0.52;

        ctx.beginPath();
        ctx.arc(d.x, d.y, dotRadius, 0, Math.PI * 2);
        ctx.fillStyle = toRgba(color, alpha);
        ctx.fill();
      }
    }

    /* --- 03. 節點連線 --- */
    function drawConstellation(step) {
      const linkDist = 135;
      const mouseDist = 175;
      const damp = Math.pow(0.992, step);

      for (let i = 0; i < constellationNodes.length; i += 1) {
        const p = constellationNodes[i];

        if (pointer.active) {
          const dx = pointer.x - p.x;
          const dy = pointer.y - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist < mouseDist && dist > 1) {
            const pull = (1 - dist / mouseDist) * 0.04 * step;
            p.vx += (dx / dist) * pull;
            p.vy += (dy / dist) * pull;

            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.strokeStyle = toRgba(palette.accent, (1 - dist / mouseDist) * 0.24);
            ctx.lineWidth = 0.85;
            ctx.stroke();
          }
        }

        p.vx *= damp;
        p.vy *= damp;
        p.x += p.vx * step;
        p.y += p.vy * step;

        if (p.x <= 0 || p.x >= width) {
          p.vx *= -1;
          p.x = Math.max(0, Math.min(width, p.x));
        }
        if (p.y <= 0 || p.y >= height) {
          p.vy *= -1;
          p.y = Math.max(0, Math.min(height, p.y));
        }

        for (let j = i + 1; j < constellationNodes.length; j += 1) {
          const q = constellationNodes[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const dist = Math.hypot(dx, dy);
          if (dist < linkDist) {
            const lineAlpha = (1 - dist / linkDist) * 0.18;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = toRgba(palette.muted, lineAlpha);
            ctx.lineWidth = 0.7;
            ctx.stroke();
          }
        }

        const dotColor = p.isAccent ? palette.accent : palette.muted;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = toRgba(dotColor, p.isAccent ? 0.46 : 0.3);
        ctx.fill();
      }
    }

    /* --- 04. 流場點雲 --- */
    function drawFlowField(step) {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - height);
      const scrollRatio = scrollSmooth / maxScroll;
      const rippleDecay = Math.pow(0.92, step);

      const pitch = 0.42 + Math.sin(scrollRatio * Math.PI * 1.6) * 0.36;
      const yaw = scrollRatio * Math.PI * 0.85 + Math.sin(time * 0.22) * 0.12;
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);

      const scaleX = Math.min(width * 0.52, 560);
      const scaleZ = Math.min(height * 0.46, 380);
      const fov = 560;
      const cx = width * 0.5;
      const cy = height * 0.52;

      const projected = new Array(flowGrid.length);

      for (let i = 0; i < flowGrid.length; i += 1) {
        const pt = flowGrid[i];
        pt.ripple *= rippleDecay;

        const baseX = pt.nx * scaleX;
        const baseZ = pt.nz * scaleZ;
        const wave =
          Math.sin(pt.nx * 3.1 + time * 0.85 + scrollRatio * 4.2) * 32 +
          Math.cos(pt.nz * 2.7 - time * 0.65 + pt.nx * 1.4) * 24 +
          pt.ripple;

        const rx = baseX * cosY - baseZ * sinY;
        const rz1 = baseX * sinY + baseZ * cosY;
        const ry = wave * cosP - rz1 * sinP;
        const rz = wave * sinP + rz1 * cosP + 460;

        const depth = Math.max(120, rz);
        const persp = fov / depth;
        const sx = cx + rx * persp;
        const sy = cy + ry * persp;

        if (pointer.active) {
          const dx = pointer.x - sx;
          const dy = pointer.y - sy;
          const dist = Math.hypot(dx, dy);
          if (dist < 130) {
            const boost = (1 - dist / 130) * 14 * step;
            pt.ripple = Math.max(-50, Math.min(50, pt.ripple + boost));
          }
        }

        projected[i] = {
          sx: sx,
          sy: sy,
          persp: persp,
          rippleAbs: Math.abs(pt.ripple),
          col: pt.col,
          cols: pt.cols
        };
      }

      ctx.lineWidth = 0.7;
      for (let i = 0; i < projected.length; i += 1) {
        const a = projected[i];
        if (a.col + 1 < a.cols) {
          const b = projected[i + 1];
          const alpha = Math.min(0.16, 0.055 * a.persp + a.rippleAbs * 0.0035);
          ctx.beginPath();
          ctx.moveTo(a.sx, a.sy);
          ctx.lineTo(b.sx, b.sy);
          ctx.strokeStyle = toRgba(
            a.rippleAbs > 6 ? palette.accent : palette.muted,
            alpha
          );
          ctx.stroke();
        }
      }

      for (let i = 0; i < projected.length; i += 1) {
        const p = projected[i];
        const radius = Math.max(0.9, 1.5 * p.persp + p.rippleAbs * 0.028);
        const isHighlighted = p.rippleAbs > 6;
        const alpha = Math.min(0.66, 0.17 * p.persp + p.rippleAbs * 0.011);
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, radius, 0, Math.PI * 2);
        ctx.fillStyle = toRgba(
          isHighlighted ? palette.accent : palette.muted,
          alpha
        );
        ctx.fill();
      }
    }

    /* --- 05. 磁力指南針 (Magnetic Vector Field) --- */
    function drawCompass(step) {
      const halfLen = 5.5;
      const radius = 230;
      const lerpFactor = 1 - Math.pow(0.86, step);
      ctx.lineCap = "round";

      for (let i = 0; i < compassCells.length; i += 1) {
        const cell = compassCells[i];
        const ambientAngle =
          Math.sin(cell.x * 0.004 + time * 0.45) * 0.45 +
          Math.cos(cell.y * 0.004 - time * 0.35) * 0.45;
        let targetAngle = ambientAngle;
        let influence = 0;

        if (pointer.active) {
          const dx = pointer.x - cell.x;
          const dy = pointer.y - cell.y;
          const dist = Math.hypot(dx, dy);
          targetAngle = Math.atan2(dy, dx);
          if (dist < radius) {
            influence = 1 - dist / radius;
          }
        }

        const diff = Math.atan2(
          Math.sin(targetAngle - cell.angle),
          Math.cos(targetAngle - cell.angle)
        );
        cell.angle += diff * lerpFactor;

        const cosA = Math.cos(cell.angle);
        const sinA = Math.sin(cell.angle);
        const len = halfLen + influence * 3.5;

        ctx.beginPath();
        ctx.moveTo(cell.x - cosA * len, cell.y - sinA * len);
        ctx.lineTo(cell.x + cosA * len, cell.y + sinA * len);
        ctx.strokeStyle = toRgba(
          influence > 0.25 ? palette.accent : palette.muted,
          0.18 + influence * 0.48
        );
        ctx.lineWidth = 0.85 + influence * 0.5;
        ctx.stroke();
      }
    }

    /* --- 06. 等高線地形 (Topographic Contour Lines) --- */
    function drawTopo() {
      const cell = width < 720 ? 34 : 28;
      const cols = Math.ceil(width / cell) + 1;
      const rows = Math.ceil(height / cell) + 1;
      const field = new Float32Array(cols * rows);
      const t = time * 0.28;

      for (let r = 0; r < rows; r += 1) {
        const y = r * cell;
        const ny = y * 0.0034;
        for (let c = 0; c < cols; c += 1) {
          const x = c * cell;
          const nx = x * 0.0034;

          let h =
            Math.sin(nx * 1.7 + t) * Math.cos(ny * 1.5 - t * 0.7) * 0.55 +
            Math.sin((nx + ny) * 1.15 - t * 0.55) * 0.35 +
            Math.cos((nx - ny * 1.2) * 2.1 + t * 0.4) * 0.2;

          if (pointer.active) {
            const dx = x - pointer.x;
            const dy = y - pointer.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < 48000) {
              h += Math.exp(-d2 / 14500) * 0.65;
            }
          }

          field[r * cols + c] = h;
        }
      }

      const levels = [-0.55, -0.3, -0.05, 0.2, 0.45, 0.7];

      function interp(a, b, level) {
        const denom = b - a;
        if (Math.abs(denom) < 0.0001) return 0.5;
        return Math.max(0, Math.min(1, (level - a) / denom));
      }

      for (let li = 0; li < levels.length; li += 1) {
        const level = levels[li];
        const isMajor = li === 2 || li === 4;
        ctx.beginPath();

        for (let r = 0; r < rows - 1; r += 1) {
          const y0 = r * cell;
          const y1 = y0 + cell;
          const rowOffset = r * cols;
          const nextRowOffset = (r + 1) * cols;

          for (let c = 0; c < cols - 1; c += 1) {
            const v0 = field[rowOffset + c];
            const v1 = field[rowOffset + c + 1];
            const v2 = field[nextRowOffset + c + 1];
            const v3 = field[nextRowOffset + c];

            const x0 = c * cell;
            const x1 = x0 + cell;
            const pts = [];

            if ((v0 < level) !== (v1 < level)) {
              pts.push([x0 + interp(v0, v1, level) * cell, y0]);
            }
            if ((v1 < level) !== (v2 < level)) {
              pts.push([x1, y0 + interp(v1, v2, level) * cell]);
            }
            if ((v2 < level) !== (v3 < level)) {
              pts.push([x1 - interp(v2, v3, level) * cell, y1]);
            }
            if ((v3 < level) !== (v0 < level)) {
              pts.push([x0, y1 - interp(v3, v0, level) * cell]);
            }

            if (pts.length >= 2) {
              ctx.moveTo(pts[0][0], pts[0][1]);
              ctx.lineTo(pts[1][0], pts[1][1]);
              if (pts.length === 4) {
                ctx.moveTo(pts[2][0], pts[2][1]);
                ctx.lineTo(pts[3][0], pts[3][1]);
              }
            }
          }
        }

        ctx.strokeStyle = toRgba(
          isMajor ? palette.accent : palette.muted,
          isMajor ? 0.24 : 0.16
        );
        ctx.lineWidth = isMajor ? 1.05 : 0.75;
        ctx.stroke();
      }
    }

    /* --- 07. 絲綢波紋 (Silk Wave Ribbons) --- */
    function drawRibbons() {
      const count = 11;
      const segments = width < 720 ? 36 : 56;
      const tensionBoost = Math.max(-45, Math.min(45, scrollVelocity * 1.4));

      for (let i = 0; i < count; i += 1) {
        const ratio = i / (count - 1);
        const baseY = height * (0.14 + ratio * 0.72);
        const phase = i * 0.58;
        const amp = 18 + Math.sin(i * 1.1) * 10;
        const isAccent = i === 3 || i === 5 || i === 7;

        ctx.beginPath();
        for (let s = 0; s <= segments; s += 1) {
          const u = s / segments;
          const x = u * width;

          let y =
            baseY +
            Math.sin(u * Math.PI * 2.4 + time * 0.55 + phase) * amp +
            Math.cos(u * Math.PI * 1.3 - time * 0.36 + phase * 0.7) * (amp * 0.55) +
            Math.sin(u * Math.PI) * tensionBoost * (0.4 + ratio * 0.6);

          if (pointer.active) {
            const dx = x - pointer.x;
            const dy = y - pointer.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 220) {
              const pull = Math.pow(1 - dist / 220, 2);
              y += (pointer.y - baseY) * pull * 0.24;
            }
          }

          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        ctx.strokeStyle = toRgba(
          isAccent ? palette.accent : palette.muted,
          isAccent ? 0.24 : 0.15
        );
        ctx.lineWidth = isAccent ? 1.15 : 0.8;
        ctx.stroke();
      }
    }

    /* --- 08. 互動字元場 (Kinetic ASCII Grid) --- */
    function drawAscii() {
      const glyphs = ["·", ":", "-", "+", "/", "×", "≡"];
      const radius = 195;

      ctx.font = "500 12px " + palette.monoFont;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      for (let i = 0; i < asciiCells.length; i += 1) {
        const cell = asciiCells[i];
        const ambient =
          (Math.sin(cell.x * 0.01 + time * 0.7) +
            Math.cos(cell.y * 0.01 - time * 0.55)) *
          0.5;
        let intensity = Math.max(0, ambient * 0.22);
        let isNear = false;

        if (pointer.active) {
          const dx = pointer.x - cell.x;
          const dy = pointer.y - cell.y;
          const dist = Math.hypot(dx, dy);
          if (dist < radius) {
            const prox = 1 - dist / radius;
            intensity = Math.max(intensity, prox * prox * 0.99);
            isNear = prox > 0.22;
          }
        }

        const idx = Math.min(
          glyphs.length - 1,
          Math.floor(intensity * glyphs.length)
        );
        const alpha = 0.17 + intensity * 0.55;
        ctx.fillStyle = toRgba(isNear ? palette.accent : palette.muted, alpha);
        ctx.fillText(glyphs[idx], cell.x, cell.y);
      }
    }

    /* --- 09. 水波紋干涉 (Ripple Interference) --- */
    function drawRipple() {
      const waveSpeed = 96;
      const wavelength = 48;
      const maxAge = 7.5;

      // 清理已消散的舊波
      rippleWaves = rippleWaves.filter(function (w) {
        return time - w.bornAt < maxAge;
      });

      // 靜置時自動維持一道極慢呼吸波，保持畫面生氣
      if (rippleWaves.length === 0) {
        rippleWaves.push({
          x: width * (0.3 + Math.random() * 0.4),
          y: height * (0.3 + Math.random() * 0.4),
          bornAt: time,
          strength: 0.65
        });
      }

      for (let i = 0; i < rippleDots.length; i += 1) {
        const d = rippleDots[i];
        let sumAmp = 0;

        for (let w = 0; w < rippleWaves.length; w += 1) {
          const wave = rippleWaves[w];
          const age = time - wave.bornAt;
          if (age < 0) continue;

          const dist = Math.hypot(d.x - wave.x, d.y - wave.y);
          const front = age * waveSpeed;
          const delta = dist - front;

          // 僅在波峰包絡範圍內疊加，呈現真實水波干涉
          if (Math.abs(delta) < 170) {
            const envelope =
              Math.exp(-(delta * delta) / 5600) *
              Math.max(0, 1 - age / maxAge) *
              wave.strength;
            sumAmp += Math.sin((dist / wavelength) * Math.PI * 2 - age * 3.8) * envelope;
          }
        }

        const mag = Math.min(1.4, Math.abs(sumAmp));
        const r = 1.15 + mag * 1.85;
        const alpha = 0.16 + mag * 0.52;
        const color = mag > 0.34 ? palette.accent : palette.muted;

        ctx.beginPath();
        ctx.arc(d.x, d.y + sumAmp * 4.5, r, 0, Math.PI * 2);
        ctx.fillStyle = toRgba(color, Math.min(0.78, alpha));
        ctx.fill();
      }
    }

    /* --- 10. 3D 視差星軌 (Orbital Parallax Rings) --- */
    function drawOrbital() {
      const cx = width * 0.5;
      const cy = height * 0.52;
      const tiltX = pointer.smoothNx * 0.32;
      const tiltY = pointer.smoothNy * 0.24;

      for (let i = 0; i < orbitalRings.length; i += 1) {
        const ring = orbitalRings[i];
        const ringCx = cx + pointer.smoothNx * 22 * ring.depthFactor;
        const ringCy = cy + pointer.smoothNy * 16 * ring.depthFactor;
        const angleTilt = ring.tilt + tiltX * 0.55;
        const rx = ring.rx;
        const ry = Math.max(24, ring.ry * (1 + tiltY * 0.45));

        ctx.save();
        ctx.translate(ringCx, ringCy);
        ctx.rotate(angleTilt);

        // 幾何軌道線
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle = toRgba(
          ring.isAccent ? palette.accent : palette.muted,
          ring.isAccent ? 0.24 : 0.16
        );
        ctx.lineWidth = ring.isAccent ? 1.0 : 0.75;
        ctx.stroke();

        // 慢速公轉衛星點
        for (let s = 0; s < ring.satellites; s += 1) {
          const theta = ring.phase + time * ring.speed + s * Math.PI;
          const sx = Math.cos(theta) * rx;
          const sy = Math.sin(theta) * ry;
          const depthScale = 0.75 + ((Math.sin(theta) + 1) * 0.25);

          // 衛星微弱尾跡點
          for (let tr = 1; tr <= 3; tr += 1) {
            const tailTheta = theta - ring.speed * tr * 0.28;
            ctx.beginPath();
            ctx.arc(
              Math.cos(tailTheta) * rx,
              Math.sin(tailTheta) * ry,
              1.1 * depthScale,
              0,
              Math.PI * 2
            );
            ctx.fillStyle = toRgba(
              ring.isAccent ? palette.accent : palette.muted,
              (0.28 - tr * 0.07) * depthScale
            );
            ctx.fill();
          }

          ctx.beginPath();
          ctx.arc(sx, sy, 2.3 * depthScale, 0, Math.PI * 2);
          ctx.fillStyle = toRgba(
            ring.isAccent ? palette.accent : palette.muted,
            0.62 * depthScale
          );
          ctx.fill();
        }

        ctx.restore();
      }
    }

    /* --- 11. 星際效應藝文版黑洞（正中央滿版、1.8s 電影拉遠開場 ＋ 慢速自轉） --- */
    function drawBlackHole(step) {
      const cx = width * 0.5;
      const cy = height * 0.45;
      const minDim = Math.min(width, height);
      const baseR = Math.max(76, Math.min(185, minDim * 0.21));
      const introProgress = prefersReducedMotion()
        ? 1
        : Math.min(Math.max((performance.now() - bhIntroStart) / BH_ZOOM_DURATION, 0), 1);
      const easedIntro = easeOutExpo(introProgress);
      const zoomScale = 2.35 - 1.35 * easedIntro; // 由 2.35x 近距離緩緩拉遠至 1.0x
      const R = baseR * zoomScale;
      const tiltAngle = -0.23 + 0.12 * easedIntro; // 隨鏡頭拉遠由 -0.23 轉正至 -0.11
      const diskFlat = 0.24; // 吸積盤透視扁率

      // 依熱度回傳暖金／琥珀銅／象牙白（嚴守無紫藍霓虹）
      function diskColor(heat, alpha) {
        const r = Math.round(188 + heat * 67);
        const g = Math.round(92 + heat * 136);
        const b = Math.round(32 + heat * 138);
        return "rgba(" + r + ", " + g + ", " + b + ", " + alpha.toFixed(3) + ")";
      }

      // 1. 深空極微塵星點
      for (let s = 0; s < blackHoleStars.length; s += 1) {
        const st = blackHoleStars[s];
        const twinkle = 0.7 + 0.3 * Math.sin(time * 0.9 + st.phase);
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(245, 236, 220, " + (st.alpha * twinkle).toFixed(3) + ")";
        ctx.fill();
      }

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tiltAngle);

      // 2. 柔和暖琥珀外暈（低調大氣，不刺眼）
      const outerHalo = ctx.createRadialGradient(0, 0, R * 0.95, 0, 0, R * 3.8);
      outerHalo.addColorStop(0, "rgba(235, 165, 84, 0.22)");
      outerHalo.addColorStop(0.32, "rgba(198, 108, 42, 0.10)");
      outerHalo.addColorStop(0.68, "rgba(110, 48, 18, 0.03)");
      outerHalo.addColorStop(1, "rgba(11, 11, 13, 0)");
      ctx.fillStyle = outerHalo;
      ctx.beginPath();
      ctx.arc(0, 0, R * 3.8, 0, Math.PI * 2);
      ctx.fill();

      // 3. 重力透鏡彎曲光弧（黑洞背面吸積盤受重力彎折至上方與下方）
      // 上方主彎折光弧
      const upperLensSpecs = [
        { rx: R * 1.18, ry: R * 1.16, lw: R * 0.22, a: 0.14, h: 0.72 },
        { rx: R * 1.10, ry: R * 1.09, lw: R * 0.11, a: 0.28, h: 0.86 },
        { rx: R * 1.045, ry: R * 1.045, lw: R * 0.038, a: 0.52, h: 0.98 }
      ];
      for (let u = 0; u < upperLensSpecs.length; u += 1) {
        const sp = upperLensSpecs[u];
        ctx.beginPath();
        ctx.ellipse(0, 0, sp.rx, sp.ry, 0, Math.PI * 1.03, Math.PI * 1.97);
        ctx.strokeStyle = diskColor(sp.h, sp.a);
        ctx.lineWidth = sp.lw;
        ctx.lineCap = "round";
        ctx.stroke();
      }

      // 下方次彎折光弧（較柔細）
      const lowerLensSpecs = [
        { rx: R * 1.14, ry: R * 1.11, lw: R * 0.15, a: 0.09, h: 0.62 },
        { rx: R * 1.05, ry: R * 1.045, lw: R * 0.035, a: 0.34, h: 0.90 }
      ];
      for (let l = 0; l < lowerLensSpecs.length; l += 1) {
        const sp = lowerLensSpecs[l];
        ctx.beginPath();
        ctx.ellipse(0, 0, sp.rx, sp.ry, 0, Math.PI * 0.05, Math.PI * 0.95);
        ctx.strokeStyle = diskColor(sp.h, sp.a);
        ctx.lineWidth = sp.lw;
        ctx.lineCap = "round";
        ctx.stroke();
      }

      // 更新粒子角度（純粹電影慢速自轉，不隨滑鼠變動）
      const dtScale = step * 0.016;
      for (let i = 0; i < blackHoleParticles.length; i += 1) {
        blackHoleParticles[i].angle += blackHoleParticles[i].speed * dtScale;
      }

      // 繪製吸積盤半圈的輔助函式（back = 後半圈在黑洞後面；front = 前半圈橫跨黑洞前方）
      function drawDiskHalf(isFront) {
        // 連續絲帶基底層
        const bandCount = 5;
        for (let b = 0; b < bandCount; b += 1) {
          const t = b / (bandCount - 1);
          const rx = R * (1.28 + t * 2.1);
          const ry = rx * diskFlat;
          const baseAlpha = (isFront ? 0.16 : 0.09) * (1 - t * 0.68);
          ctx.beginPath();
          ctx.ellipse(
            0,
            0,
            rx,
            ry,
            0,
            isFront ? 0 : Math.PI,
            isFront ? Math.PI : Math.PI * 2
          );
          ctx.strokeStyle = diskColor(1 - t * 0.72, baseAlpha);
          ctx.lineWidth = R * (0.14 - t * 0.075);
          ctx.stroke();
        }

        // 電漿軌道流絲粒子
        for (let i = 0; i < blackHoleParticles.length; i += 1) {
          const p = blackHoleParticles[i];
          const sinA = Math.sin(p.angle);
          if ((isFront && sinA < 0) || (!isFront && sinA >= 0)) continue;

          const rx = R * p.radiusNorm;
          const ry = rx * diskFlat;
          const yOff = p.yOffset * R * 0.16;

          // 相對論性多普勒增亮（左側朝向觀測者微亮、右側微暗）
          const doppler = 0.78 + 0.34 * Math.max(-1, Math.min(1, -Math.cos(p.angle)));
          const finalAlpha = Math.min(0.92, p.alpha * doppler * (isFront ? 1.0 : 0.58));

          ctx.beginPath();
          ctx.ellipse(
            0,
            yOff,
            rx,
            ry,
            0,
            p.angle - p.arcLen,
            p.angle
          );
          ctx.strokeStyle = diskColor(p.heat, finalAlpha);
          ctx.lineWidth = p.thickness;
          ctx.lineCap = "round";
          ctx.stroke();
        }
      }

      // 4. 先畫後半吸積盤（被黑洞遮住）
      drawDiskHalf(false);

      // 5. 純黑事件視界核心（Event Horizon）＋ 銳利光子環（Photon Ring）
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.fillStyle = "#040406";
      ctx.fill();

      // 光子環內緣銳利暖金細邊
      ctx.beginPath();
      ctx.arc(0, 0, R * 1.008, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(252, 232, 194, 0.72)";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, R * 1.028, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(232, 166, 86, 0.34)";
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // 6. 最後畫前半吸積盤（橫跨純黑事件視界正前方）
      drawDiskHalf(true);

      // 前半吸積盤核心亮帶（最耀眼的水平暖金光帶）
      const frontCoreGrad = ctx.createLinearGradient(-R * 2.9, 0, R * 2.9, 0);
      frontCoreGrad.addColorStop(0, "rgba(180, 92, 34, 0)");
      frontCoreGrad.addColorStop(0.24, "rgba(236, 168, 86, 0.28)");
      frontCoreGrad.addColorStop(0.42, "rgba(255, 232, 190, 0.52)");
      frontCoreGrad.addColorStop(0.58, "rgba(244, 194, 118, 0.36)");
      frontCoreGrad.addColorStop(0.8, "rgba(196, 108, 42, 0.18)");
      frontCoreGrad.addColorStop(1, "rgba(180, 92, 34, 0)");

      ctx.beginPath();
      ctx.ellipse(0, 0, R * 1.48, R * 1.48 * diskFlat, 0, 0.04, Math.PI - 0.04);
      ctx.strokeStyle = frontCoreGrad;
      ctx.lineWidth = R * 0.065;
      ctx.stroke();

      ctx.restore();
    }

    function isWebGLBlackHoleActive() {
      if (mode !== "blackhole") return false;
      const glBH = getBlackHoleGL();
      return Boolean(glBH && glBH.isSupported);
    }

    /* --- 主動畫迴圈（使用 performance.now() 計算 120Hz 時間步長校正 dt） --- */
    function frame() {
      if (mode === "off" || document.hidden || isWebGLBlackHoleActive()) {
        rafId = null;
        lastFrameTime = 0;
        return;
      }

      const now = performance.now();
      const dt =
        lastFrameTime === 0
          ? 1 / 60
          : Math.min(Math.max((now - lastFrameTime) / 1000, 0.001), 0.05);
      lastFrameTime = now;

      // 以 60fps 為 1.0 基準的步長倍率，確保 60Hz / 120Hz 速度完全一致
      const step = dt * 60;
      time += dt * 0.78;

      const scrollLerp = 1 - Math.pow(0.9, step);
      const prevScroll = scrollSmooth;
      scrollSmooth += (scrollTarget - scrollSmooth) * scrollLerp;
      scrollVelocity = (scrollSmooth - prevScroll) / Math.max(dt * 60, 0.1);

      const ptrLerp = 1 - Math.pow(0.92, step);
      pointer.smoothNx += ((pointer.active ? pointer.nx : 0) - pointer.smoothNx) * ptrLerp;
      pointer.smoothNy += ((pointer.active ? pointer.ny : 0) - pointer.smoothNy) * ptrLerp;

      const ptrVelDamp = Math.pow(0.85, step);
      pointer.vx *= ptrVelDamp;
      pointer.vy *= ptrVelDamp;

      ctx.clearRect(0, 0, width, height);

      if (mode === "magnetic") drawMagnetic(step);
      else if (mode === "matrix") drawMatrix(step);
      else if (mode === "constellation") drawConstellation(step);
      else if (mode === "flowfield") drawFlowField(step);
      else if (mode === "compass") drawCompass(step);
      else if (mode === "topo") drawTopo();
      else if (mode === "ribbons") drawRibbons();
      else if (mode === "ascii") drawAscii();
      else if (mode === "ripple") drawRipple();
      else if (mode === "orbital") drawOrbital();
      else if (mode === "blackhole") drawBlackHole(step);

      rafId = window.requestAnimationFrame(frame);
    }

    function stop() {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastFrameTime = 0;
      ctx.clearRect(0, 0, width, height);
    }

    function start() {
      if (mode === "off" || document.hidden || isWebGLBlackHoleActive()) return;
      if (rafId === null) {
        lastFrameTime = 0;
        rafId = window.requestAnimationFrame(frame);
      }
    }

    function getBlackHoleGL() {
      if (typeof window.initBlackHoleGL === "function") {
        return window.initBlackHoleGL();
      }
      return null;
    }

    function setMode(nextMode) {
      const safeMode = isValidParticleMode(nextMode) ? nextMode : "off";
      mode = safeMode;
      stop();

      const glBH = getBlackHoleGL();
      if (mode === "blackhole" && glBH && glBH.isSupported) {
        canvas.hidden = true;
        glBH.setActive(true);
        return;
      }
      if (glBH) {
        glBH.setActive(false);
      }
      canvas.hidden = mode === "off";

      if (mode !== "off") {
        refreshPalette();
        initSceneForMode();
        start();
      }
    }

    window.addEventListener("resize", resize);
    window.addEventListener(
      "scroll",
      function () {
        scrollTarget = window.scrollY || 0;
      },
      { passive: true }
    );
    window.addEventListener("pointermove", function (event) {
      if (pointer.active) {
        pointer.vx = event.clientX - pointer.x;
        pointer.vy = event.clientY - pointer.y;
      }
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.nx = width > 0 ? (event.clientX / width) * 2 - 1 : 0;
      pointer.ny = height > 0 ? (event.clientY / height) * 2 - 1 : 0;
      pointer.active = true;

      if (mode === "ripple") {
        const moved = Math.hypot(
          event.clientX - pointer.lastRippleX,
          event.clientY - pointer.lastRippleY
        );
        if (moved > 68 && time - pointer.lastRippleAt > 0.22) {
          pointer.lastRippleX = event.clientX;
          pointer.lastRippleY = event.clientY;
          pointer.lastRippleAt = time;
          spawnRippleWave(event.clientX, event.clientY, 0.72);
        }
      }
    });
    window.addEventListener("pointerdown", function (event) {
      if (mode === "ripple") {
        spawnRippleWave(event.clientX, event.clientY, 1.15);
      }
    });
    window.addEventListener("pointerleave", function () {
      pointer.active = false;
    });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
          lastFrameTime = 0;
        }
      } else if (mode !== "off") {
        start();
      }
    });

    resize();
    refreshPalette();

    return {
      setMode: setMode,
      refreshPalette: refreshPalette,
      replayBlackHoleIntro: function () {
        bhIntroStart = performance.now();
        const glBH = getBlackHoleGL();
        if (glBH && glBH.isSupported) {
          mode = "blackhole";
          stop();
          canvas.hidden = true;
          glBH.replayIntro();
          return;
        }
        canvas.hidden = false;
        if (mode !== "blackhole") {
          setMode("blackhole");
        }
      },
      getMode: function () {
        return mode;
      }
    };
  }

  function renderParticlesSwitcher() {
    const bar = document.getElementById("particles-switcher-bar");
    const canvas = document.getElementById("bg-particles-canvas");
    if (!bar || !canvas) return;
    clearNode(bar);

    particleEngine = createParticleEngine(canvas);
    let currentMode = getInitialParticleMode();

    function applyParticleMode(nextMode, persist) {
      const safeMode = isValidParticleMode(nextMode) ? nextMode : "off";
      currentMode = safeMode;

      if (persist) {
        try {
          window.localStorage.setItem(PARTICLES_STORAGE_KEY, safeMode);
        } catch (_err) {
          // 略過儲存例外
        }
      }

      if (particleEngine) {
        particleEngine.setMode(safeMode);
      }

      Array.prototype.forEach.call(
        bar.querySelectorAll(".particle-pill"),
        function (pill) {
          const isSelected = pill.getAttribute("data-particle-id") === safeMode;
          pill.classList.toggle("is-active", isSelected);
          pill.setAttribute("aria-pressed", String(isSelected));
        }
      );
    }

    const pills = PARTICLE_MODES.map(function (item) {
      const btn = createEl(
        "button",
        {
          className:
            "particle-pill" + (item.id === currentMode ? " is-active" : ""),
          attrs: {
            type: "button",
            "data-particle-id": item.id,
            "aria-pressed": String(item.id === currentMode)
          }
        },
        [
          createEl("span", { className: "style-pill-index", text: item.code }),
          createEl("span", { text: item.label })
        ]
      );

      btn.addEventListener("click", function () {
        applyParticleMode(item.id, true);
      });

      return btn;
    });

    const labelEl = createEl("span", { className: "particles-switcher-label" }, [
      createEl("span", { text: "BG PARTICLES" }),
      createEl("kbd", {
        className: "kbd-hint",
        text: "P",
        attrs: { title: "按 P 鍵快速輪播背景微粒模式" }
      })
    ]);

    const inner = createEl(
      "div",
      { className: "container particles-switcher-inner" },
      [
        labelEl,
        createEl(
          "div",
          {
            className: "particles-switcher-group",
            attrs: { role: "group", "aria-label": "選擇背景互動微粒模式" }
          },
          pills
        )
      ]
    );

    bar.appendChild(inner);
    applyParticleMode(currentMode, false);

    // 快捷鍵 P 輪播（避開輸入框與 Ctrl/Cmd/Alt 組合鍵如 Cmd+P 列印）
    window.addEventListener("keydown", function (event) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key !== "p" && event.key !== "P") return;

      const target = event.target;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      const idx = PARTICLE_MODES.findIndex(function (m) {
        return m.id === currentMode;
      });
      const nextItem = PARTICLE_MODES[(idx + 1) % PARTICLE_MODES.length];
      applyParticleMode(nextItem.id, true);
    });
  }

  /* ==========================================================================
     區塊渲染函式
     ========================================================================== */

  function renderMeta(data) {
    document.title = data.meta.pageTitle;
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) {
      descMeta.setAttribute("content", data.meta.description);
    }
    const skipLink = document.getElementById("skip-link");
    if (skipLink) {
      skipLink.textContent = data.ui.skipToContent;
    }
  }

  function renderHeader(data) {
    const brandContainer = document.getElementById("header-brand");
    const navContainer = document.getElementById("site-nav");
    const actionsContainer = document.getElementById("header-actions");

    if (brandContainer) {
      clearNode(brandContainer);
      const brandLink = createSafeLink(
        "#hero-section",
        { className: "brand-link" },
        [
          createEl("span", { text: data.profile.name }),
          createEl("span", {
            className: "brand-tag",
            text: data.profile.englishName
          })
        ]
      );
      brandContainer.appendChild(brandLink);
    }

    if (navContainer) {
      clearNode(navContainer);
      data.ui.navItems.forEach(function (item) {
        const navLink = createSafeLink(
          "#" + item.id,
          {
            className: "nav-link",
            attrs: { "data-section": item.id }
          },
          [
            createEl("span", { className: "nav-code", text: item.code }),
            createEl("span", { text: item.label })
          ]
        );
        navContainer.appendChild(navLink);
      });
    }

    if (actionsContainer) {
      clearNode(actionsContainer);
      const toggleBtn = createEl(
        "button",
        {
          id: "theme-toggle-btn",
          className: "theme-toggle",
          attrs: { type: "button" }
        },
        [
          createEl("span", {
            className: "theme-indicator",
            attrs: { "aria-hidden": "true" }
          }),
          createEl("span", { className: "theme-toggle-label" })
        ]
      );

      const initialTheme = getInitialTheme();
      applyTheme(initialTheme, toggleBtn, data.ui.themeToggle);

      toggleBtn.addEventListener("click", function () {
        const current = document.documentElement.getAttribute("data-theme");
        const next = current === "dark" ? "light" : "dark";
        applyTheme(next, toggleBtn, data.ui.themeToggle);
      });

      const replayBtn = createEl("button", {
        className: "boot-replay-btn",
        text: "REPLAY ↻",
        attrs: {
          type: "button",
          "aria-label": "重播黑洞拉遠開場動畫",
          title: "重播黑洞拉遠開場動畫"
        }
      });

      replayBtn.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: "auto" });
        runBootSequence(data, true);
      });

      actionsContainer.appendChild(replayBtn);
      actionsContainer.appendChild(toggleBtn);
    }
  }

  function renderHero(data) {
    const section = document.getElementById("hero-section");
    if (!section) return;
    clearNode(section);

    const profile = data.profile;

    const kickerChips = [
      createEl("span", {
        className: "mono-chip mono-chip-accent",
        text: profile.experienceYears
      }),
      createEl("span", { className: "mono-chip", text: profile.location })
    ];
    profile.domains.forEach(function (domain) {
      kickerChips.push(createEl("span", { className: "mono-chip", text: domain }));
    });

    const titleEl = createEl("h1", { id: "hero-heading", className: "hero-title" }, [
      createEl("span", { text: profile.name }),
      createEl("span", { className: "hero-en-name", text: profile.englishName })
    ]);

    const leftCol = createEl("div", { className: "hero-main" }, [
      createEl("div", { className: "hero-kicker" }, kickerChips),
      titleEl,
      createEl("p", { className: "hero-role", text: profile.role }),
      createEl("p", { className: "hero-summary", text: profile.summary })
    ]);

    const contactItems = profile.contacts.map(function (contact) {
      const link = createSafeLink(
        contact.href,
        {
          className: "contact-link",
          external: contact.external,
          attrs: { "aria-label": contact.label + ": " + contact.display }
        },
        [
          createEl("span", { className: "contact-label", text: contact.label }),
          createEl("span", { className: "contact-value", text: contact.display }),
          createEl("span", {
            className: "contact-arrow",
            text: contact.external ? "↗" : "→",
            attrs: { "aria-hidden": "true" }
          })
        ]
      );
      return createEl("li", { className: "contact-item" }, [link]);
    });

    const heroMetaCard = data.ui.heroMetaCard || {
      leftLabel: "PROPOSAL INFO",
      rightLabel: "VERIFIED"
    };

    const rightCol = createEl("aside", { className: "hero-meta-card" }, [
      createEl("div", { className: "hero-meta-header" }, [
        createEl("span", { text: heroMetaCard.leftLabel }),
        createEl("span", { text: heroMetaCard.rightLabel })
      ]),
      createEl("ul", { className: "contact-list" }, contactItems)
    ]);

    const container = createEl("div", { className: "container" }, [
      createEl("div", { className: "hero-grid" }, [leftCol, rightCol])
    ]);

    section.appendChild(container);
  }

  function renderLookingFor(data) {
    const section = document.getElementById("looking-for-section");
    if (!section) return;
    clearNode(section);

    const labels = data.ui.lookingForLabels;
    const lf = data.lookingFor;

    const bar = createEl("div", { className: "looking-for-bar" }, [
      createEl("div", { className: "looking-for-top" }, [
        createEl("span", {
          className: "looking-for-tag",
          text: labels.sectionTag
        }),
        createEl("span", { className: "status-badge" }, [
          createEl("span", {
            className: "status-dot",
            attrs: { "aria-hidden": "true" }
          }),
          createEl("span", { text: lf.status })
        ])
      ]),
      createEl("div", { className: "looking-for-grid" }, [
        createEl("div", { className: "looking-for-cell" }, [
          createEl("span", {
            className: "looking-for-label",
            text: labels.roleLabel
          }),
          createEl("p", { className: "looking-for-value", text: lf.targetRole })
        ]),
        createEl("div", { className: "looking-for-cell" }, [
          createEl("span", {
            className: "looking-for-label",
            text: labels.focusLabel
          }),
          createEl("p", { className: "looking-for-value", text: lf.focusAreas })
        ]),
        createEl("div", { className: "looking-for-cell" }, [
          createEl("span", {
            className: "looking-for-label",
            text: labels.modeLabel
          }),
          createEl("p", { className: "looking-for-value", text: lf.workMode })
        ])
      ])
    ]);

    const allTools = [];
    if (Array.isArray(data.skillGroups)) {
      data.skillGroups.forEach(function (group) {
        group.tools.forEach(function (tool) {
          if (allTools.indexOf(tool) === -1) {
            allTools.push(tool);
          }
        });
      });
    }

    function createMarqueeGroup(hidden) {
      const items = allTools.map(function (tool) {
        return createEl("span", { className: "marquee-item" }, [
          createEl("span", {
            className: "marquee-dot",
            attrs: { "aria-hidden": "true" }
          }),
          createEl("span", { text: tool })
        ]);
      });
      return createEl(
        "div",
        {
          className: "marquee-group",
          attrs: hidden ? { "aria-hidden": "true" } : null
        },
        items
      );
    }

    const marqueeBar = createEl(
      "div",
      {
        className: "skills-marquee-bar",
        attrs: { "aria-label": "核心技能與工具標籤跑馬燈（懸停可暫停）" }
      },
      [
        createEl("span", {
          className: "marquee-label",
          text: data.ui.marqueeLabel || "KEY MOTIFS"
        }),
        createEl("div", { className: "marquee-viewport" }, [
          createEl("div", { className: "marquee-track" }, [
            createMarqueeGroup(false),
            createMarqueeGroup(true)
          ])
        ])
      ]
    );

    section.appendChild(
      createEl("div", { className: "container" }, [bar, marqueeBar])
    );
  }

  function renderHighlights(data) {
    const section = document.getElementById("highlights-section");
    if (!section) return;
    clearNode(section);

    const metricNodes = [];

    const cards = data.highlights.map(function (item) {
      const metricEl = createEl("div", {
        className: "highlight-metric",
        text: item.metric,
        attrs: { "data-target-metric": item.metric }
      });
      metricNodes.push(metricEl);

      return createEl("article", { className: "highlight-card" }, [
        createEl("div", null, [
          metricEl,
          createEl("h3", { className: "highlight-label", text: item.label }),
          createEl("p", { className: "highlight-detail", text: item.detail })
        ]),
        createEl("div", { className: "highlight-context", text: item.context })
      ]);
    });

    const container = createEl("div", { className: "container" }, [
      createSectionHeader(data.ui.sections.highlights, "highlights-heading"),
      createEl("div", { className: "highlights-grid" }, cards)
    ]);

    section.appendChild(container);
    setupCountUp(metricNodes);
  }

  function renderRoleFit(data) {
    const section = document.getElementById("role-fit-section");
    if (!section || !Array.isArray(data.roleFitMatches)) return;
    clearNode(section);

    const meta = data.ui.sections.roleFit;
    const cardNodes = [];

    const cards = data.roleFitMatches.map(function (item, idx) {
      const proofChips = item.proofMetrics.map(function (metric) {
        return createEl("span", {
          className: "mono-chip mono-chip-accent",
          text: metric
        });
      });

      const card = createEl("article", { className: "role-fit-card" }, [
        createEl("div", { className: "role-fit-pain" }, [
          createEl("div", { className: "role-fit-head" }, [
            createEl("span", { className: "role-fit-code", text: item.code }),
            createEl("span", {
              className: "role-fit-kicker",
              text: meta.painLabel
            })
          ]),
          createEl("h3", {
            className: "role-fit-pain-title",
            text: item.painTitle
          }),
          createEl("p", {
            className: "role-fit-pain-detail",
            text: item.painDetail
          })
        ]),
        createEl("div", {
          className: "role-fit-bridge",
          text: meta.bridgeLabel
        }),
        createEl("div", { className: "role-fit-evidence" }, [
          createEl("div", null, [
            createEl("span", {
              className: "role-fit-company",
              text: item.company
            }),
            createEl("p", {
              className: "role-fit-evidence-text",
              text: item.evidence
            })
          ]),
          createEl("div", { className: "role-fit-proofs" }, proofChips)
        ])
      ]);

      card.style.setProperty("--stagger-index", String(idx));
      cardNodes.push(card);
      return card;
    });

    const targetStrip = createEl("div", {
      className: "role-fit-target-strip",
      text: meta.targetBadge
    });

    const grid = createEl("div", { className: "role-fit-grid" }, cards);

    const container = createEl("div", { className: "container" }, [
      createSectionHeader(meta, "role-fit-heading"),
      targetStrip,
      grid
    ]);

    section.appendChild(container);

    if (!prefersReducedMotion()) {
      function triggerStagger() {
        cardNodes.forEach(function (card) {
          card.classList.add("is-stagger-in");
          card.addEventListener(
            "animationend",
            function () {
              card.classList.remove("is-stagger-in");
            },
            { once: true }
          );
        });
      }

      if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(
          function (entries) {
            entries.forEach(function (entry) {
              if (entry.isIntersecting) {
                triggerStagger();
                observer.unobserve(entry.target);
              }
            });
          },
          { threshold: 0.15 }
        );
        observer.observe(grid);
      } else {
        triggerStagger();
      }
    }
  }

  function getInitialPerspective() {
    try {
      const saved = window.localStorage.getItem(PERSPECTIVE_STORAGE_KEY);
      if (saved === "ux" || saved === "business") {
        return saved;
      }
    } catch (_err) {
      // 略過儲存權限例外
    }
    return "ux";
  }

  function persistPerspective(perspectiveId) {
    const safeId = perspectiveId === "business" ? "business" : "ux";
    document.documentElement.setAttribute("data-perspective", safeId);
    try {
      window.localStorage.setItem(PERSPECTIVE_STORAGE_KEY, safeId);
    } catch (_err) {
      // 略過儲存例外
    }
    return safeId;
  }

  function renderCaseStudies(data) {
    const section = document.getElementById("cases-section");
    if (!section) return;
    clearNode(section);

    const meta = data.ui.sections.cases;
    const categories = [meta.allFilter];
    data.caseStudies.forEach(function (cs) {
      if (categories.indexOf(cs.category) === -1) {
        categories.push(cs.category);
      }
    });

    let activeCategory = meta.allFilter;
    let activePerspective = persistPerspective(getInitialPerspective());
    let typewriterTimer = null;

    const perspectiveKeys = ["ux", "business"];
    const statusTextEl = createEl("span", { className: "typewriter-text" });
    const cursorEl = createEl("span", {
      className: "typewriter-cursor",
      attrs: { "aria-hidden": "true" }
    });

    function runTypewriter(fullText) {
      if (typewriterTimer) {
        window.clearTimeout(typewriterTimer);
        typewriterTimer = null;
      }
      if (prefersReducedMotion()) {
        statusTextEl.textContent = fullText;
        return;
      }
      statusTextEl.textContent = "";
      let idx = 0;
      function step() {
        idx += 1;
        statusTextEl.textContent = fullText.slice(0, idx);
        if (idx < fullText.length) {
          typewriterTimer = window.setTimeout(step, 18);
        } else {
          typewriterTimer = null;
        }
      }
      step();
    }

    const perspectiveSwitcher = createEl("div", {
      className: "perspective-switcher",
      attrs: { role: "group", "aria-label": "切換代表作閱讀視角" }
    });

    const perspectivePanel = createEl("div", { className: "perspective-panel" }, [
      createEl("div", { className: "perspective-top" }, [
        createEl("span", {
          className: "perspective-kicker",
          text: meta.perspectiveLabel
        }),
        perspectiveSwitcher
      ]),
      createEl(
        "div",
        {
          className: "perspective-status",
          attrs: { role: "status", "aria-live": "polite" }
        },
        [
          createEl("span", {
            className: "perspective-status-dot",
            attrs: { "aria-hidden": "true" }
          }),
          createEl("span", null, [statusTextEl, cursorEl])
        ]
      )
    ]);

    const filterBar = createEl("div", {
      className: "filter-bar",
      attrs: { role: "group", "aria-label": "專案分類篩選" }
    });
    const listContainer = createEl("div", { className: "cases-list" });

    function drawCases() {
      clearNode(listContainer);
      const perspectiveInfo = meta.perspectives[activePerspective];
      const parLabels = meta.parLabels[activePerspective];

      const filtered =
        activeCategory === meta.allFilter
          ? data.caseStudies
          : data.caseStudies.filter(function (cs) {
              return cs.category === activeCategory;
            });

      filtered.forEach(function (cs, idx) {
        const view = cs.perspectives[activePerspective];

        const tagEls = cs.tags.map(function (t) {
          return createEl("span", { className: "mono-chip", text: t });
        });

        const metricCells = view.metrics.map(function (m) {
          return createEl("div", { className: "case-metric-cell" }, [
            createEl("span", { className: "case-metric-value", text: m.value }),
            createEl("span", { className: "case-metric-label", text: m.label })
          ]);
        });

        const actionItems = view.par.action.map(function (step) {
          return createEl("li", { text: step });
        });

        const card = createEl("article", { className: "case-card" }, [
          createEl("div", { className: "case-top" }, [
            createEl("div", { className: "case-meta-left" }, [
              createEl("span", { className: "case-code", text: cs.code }),
              createEl("span", { className: "case-company", text: cs.company }),
              createEl("span", { className: "mono-chip", text: cs.category }),
              createEl("span", {
                className: "mono-chip mono-chip-accent",
                text: perspectiveInfo.badge
              })
            ]),
            createEl("span", { className: "case-period", text: cs.period })
          ]),
          createEl("div", { className: "case-body" }, [
            createEl("h3", { className: "case-title", text: cs.title }),
            createEl("div", { className: "tag-row" }, tagEls),
            createEl("div", { className: "case-metrics-strip" }, metricCells),
            createEl("div", { className: "par-grid" }, [
              createEl("div", { className: "par-block" }, [
                createEl("div", {
                  className: "par-label",
                  text: parLabels.problem
                }),
                createEl("p", { className: "par-text", text: view.par.problem })
              ]),
              createEl("div", { className: "par-block" }, [
                createEl("div", {
                  className: "par-label",
                  text: parLabels.action
                }),
                createEl("ul", { className: "par-list" }, actionItems)
              ]),
              createEl("div", { className: "par-block par-block-result" }, [
                createEl("div", {
                  className: "par-label",
                  text: parLabels.result
                }),
                createEl("p", { className: "par-text", text: view.par.result })
              ])
            ])
          ])
        ]);

        if (!prefersReducedMotion()) {
          card.style.setProperty("--stagger-index", String(idx));
          card.classList.add("is-stagger-in");
          card.addEventListener(
            "animationend",
            function () {
              card.classList.remove("is-stagger-in");
            },
            { once: true }
          );
        }

        listContainer.appendChild(card);
      });
    }

    perspectiveKeys.forEach(function (key) {
      const info = meta.perspectives[key];
      const btn = createEl("button", {
        className:
          "perspective-btn" + (key === activePerspective ? " is-active" : ""),
        text: info.label,
        attrs: {
          type: "button",
          "data-perspective-id": key,
          "aria-pressed": String(key === activePerspective)
        }
      });

      btn.addEventListener("click", function () {
        activePerspective = persistPerspective(key);
        runTypewriter(meta.perspectives[activePerspective].statusText);
        Array.prototype.forEach.call(
          perspectiveSwitcher.querySelectorAll(".perspective-btn"),
          function (b) {
            const isSelected =
              b.getAttribute("data-perspective-id") === activePerspective;
            b.classList.toggle("is-active", isSelected);
            b.setAttribute("aria-pressed", String(isSelected));
          }
        );
        drawCases();
      });

      perspectiveSwitcher.appendChild(btn);
    });

    categories.forEach(function (cat) {
      const btn = createEl("button", {
        className:
          "filter-btn" + (cat === activeCategory ? " is-active" : ""),
        text: cat,
        attrs: {
          type: "button",
          "aria-pressed": String(cat === activeCategory)
        }
      });

      btn.addEventListener("click", function () {
        activeCategory = cat;
        Array.prototype.forEach.call(
          filterBar.querySelectorAll(".filter-btn"),
          function (b) {
            const isSelected = b.textContent === activeCategory;
            b.classList.toggle("is-active", isSelected);
            b.setAttribute("aria-pressed", String(isSelected));
          }
        );
        drawCases();
      });

      filterBar.appendChild(btn);
    });

    drawCases();
    runTypewriter(meta.perspectives[activePerspective].statusText);

    const container = createEl("div", { className: "container" }, [
      createSectionHeader(meta, "cases-heading"),
      perspectivePanel,
      filterBar,
      listContainer
    ]);

    section.appendChild(container);
  }

  function renderExperience(data) {
    const section = document.getElementById("experience-section");
    if (!section) return;
    clearNode(section);

    const meta = data.ui.sections.experience;
    const domains = [meta.allFilter];
    data.experiences.forEach(function (exp) {
      if (domains.indexOf(exp.domain) === -1) {
        domains.push(exp.domain);
      }
    });

    let activeDomain = meta.allFilter;

    const filterBar = createEl("div", {
      className: "filter-bar",
      attrs: { role: "group", "aria-label": "經歷領域篩選" }
    });
    const listEl = createEl("div", { className: "experience-list" });

    function drawExperiences() {
      clearNode(listEl);
      const filtered =
        activeDomain === meta.allFilter
          ? data.experiences
          : data.experiences.filter(function (exp) {
              return exp.domain === activeDomain;
            });

      filtered.forEach(function (exp) {
        const bullets = exp.achievements.map(function (ach) {
          return createEl("li", { text: ach });
        });

        const row = createEl("article", { className: "exp-row" }, [
          createEl("div", { className: "exp-left" }, [
            createEl("span", { className: "exp-period", text: exp.period }),
            createEl("span", { className: "exp-location", text: exp.location }),
            createEl("span", { className: "mono-chip", text: exp.domain })
          ]),
          createEl("div", { className: "exp-right" }, [
            createEl("div", { className: "exp-header" }, [
              createEl("h3", { className: "exp-company", text: exp.company }),
              createEl("span", { className: "exp-role", text: exp.role })
            ]),
            createEl("p", {
              className: "exp-domain-detail",
              text: exp.domainDetail
            }),
            createEl("ul", { className: "exp-bullets" }, bullets)
          ])
        ]);

        listEl.appendChild(row);
      });
    }

    domains.forEach(function (dom) {
      const btn = createEl("button", {
        className: "filter-btn" + (dom === activeDomain ? " is-active" : ""),
        text: dom,
        attrs: {
          type: "button",
          "aria-pressed": String(dom === activeDomain)
        }
      });

      btn.addEventListener("click", function () {
        activeDomain = dom;
        Array.prototype.forEach.call(
          filterBar.querySelectorAll(".filter-btn"),
          function (b) {
            const isSelected = b.textContent === activeDomain;
            b.classList.toggle("is-active", isSelected);
            b.setAttribute("aria-pressed", String(isSelected));
          }
        );
        drawExperiences();
      });

      filterBar.appendChild(btn);
    });

    drawExperiences();

    const container = createEl("div", { className: "container" }, [
      createSectionHeader(meta, "experience-heading"),
      filterBar,
      listEl
    ]);

    section.appendChild(container);
  }

  function renderSkills(data) {
    const section = document.getElementById("skills-section");
    if (!section) return;
    clearNode(section);

    const meta = data.ui.sections.skills;

    const cards = data.skillGroups.map(function (group) {
      const toolChips = group.tools.map(function (tool) {
        return createEl("span", { className: "mono-chip", text: tool });
      });

      const appliedChips = group.appliedAt.map(function (company) {
        return createEl("span", {
          className: "mono-chip mono-chip-accent",
          text: company
        });
      });

      return createEl("article", { className: "skill-card" }, [
        createEl("div", { className: "skill-card-head" }, [
          createEl("span", { className: "skill-code", text: "SKILL " + group.code }),
          createEl("h3", { className: "skill-title", text: group.category })
        ]),
        createEl("div", { className: "skill-card-body" }, [
          createEl("div", { className: "tag-row" }, toolChips),
          createEl("div", null, [
            createEl("span", {
              className: "skill-meta-label",
              text: meta.appliedAtLabel
            }),
            createEl("div", { className: "skill-applied-list" }, appliedChips)
          ]),
          createEl("div", null, [
            createEl("span", {
              className: "skill-meta-label",
              text: meta.evidenceLabel
            }),
            createEl("p", { className: "skill-evidence", text: group.evidence })
          ])
        ])
      ]);
    });

    const container = createEl("div", { className: "container" }, [
      createSectionHeader(meta, "skills-heading"),
      createEl("div", { className: "skills-grid" }, cards)
    ]);

    section.appendChild(container);
  }

  function renderCredentials(data) {
    const section = document.getElementById("credentials-section");
    if (!section) return;
    clearNode(section);

    const meta = data.ui.sections.credentials;

    const eduItems = data.education.map(function (edu) {
      return createEl("div", { className: "credential-item" }, [
        createEl("div", { className: "credential-top" }, [
          createEl("h3", { className: "credential-name", text: edu.school }),
          createEl("span", { className: "credential-period", text: edu.period })
        ]),
        createEl("p", { className: "credential-sub", text: edu.degree })
      ]);
    });

    const certItems = data.certifications.map(function (cert) {
      return createEl("div", { className: "credential-item" }, [
        createEl("div", { className: "credential-top" }, [
          createEl("h3", { className: "credential-name", text: cert.name }),
          createEl("span", { className: "credential-period", text: cert.year })
        ]),
        createEl("p", { className: "credential-sub", text: cert.issuer }),
        createEl("span", { className: "credential-id", text: cert.credentialId })
      ]);
    });

    const grid = createEl("div", { className: "credentials-grid" }, [
      createEl("div", { className: "credential-panel" }, [
        createEl("div", {
          className: "credential-panel-title",
          text: meta.educationHeading
        })
      ].concat(eduItems)),
      createEl("div", { className: "credential-panel" }, [
        createEl("div", {
          className: "credential-panel-title",
          text: meta.certHeading
        })
      ].concat(certItems))
    ]);

    const container = createEl("div", { className: "container" }, [
      createSectionHeader(meta, "credentials-heading"),
      grid
    ]);

    section.appendChild(container);
  }

  function renderFaqs(data) {
    const section = document.getElementById("faq-section");
    if (!section) return;
    clearNode(section);

    const meta = data.ui.sections.faq;
    const qaLabels = data.ui.qaLabels || {
      frontFoot: "FRONT · 現場可能提問",
      frontAction: "點擊翻面看重點整理 ↻",
      backHeader: "SPEAKER BRIEF",
      backFoot: "BACK · 講者回應重點",
      backAction: "點擊翻回提問面 ↺",
      toolbarHint: "點擊任一提問卡可 3D 翻面查看重點整理，或按右側按鈕一次展開"
    };
    const cardNodes = [];

    const flipAllBtn = createEl("button", {
      className: "qa-flip-all-btn",
      text: "全部翻面查看回答 ↻",
      attrs: { type: "button", "aria-pressed": "false" }
    });

    function syncFlipAllState() {
      const allFlipped =
        cardNodes.length > 0 &&
        cardNodes.every(function (node) {
          return node.classList.contains("is-flipped");
        });
      flipAllBtn.classList.toggle("is-active", allFlipped);
      flipAllBtn.setAttribute("aria-pressed", String(allFlipped));
      flipAllBtn.textContent = allFlipped
        ? "全部翻回提問面 ↺"
        : "全部翻面查看回答 ↻";
    }

    const cards = data.faqs.map(function (faq) {
      const frontFace = createEl("div", { className: "qa-face qa-face-front" }, [
        createEl("div", { className: "qa-card-head" }, [
          createEl("div", { className: "qa-interviewer-wrap" }, [
            createEl("span", { className: "qa-code", text: faq.code }),
            createEl("span", {
              className: "qa-interviewer",
              text: faq.interviewer
            })
          ]),
          createEl("span", { className: "mono-chip", text: faq.topic })
        ]),
        createEl("div", { className: "qa-card-body" }, [
          createEl("h3", { className: "qa-question", text: faq.question })
        ]),
        createEl("div", { className: "qa-face-foot" }, [
          createEl("span", { text: qaLabels.frontFoot }),
          createEl("span", { text: qaLabels.frontAction })
        ])
      ]);

      const backFace = createEl("div", { className: "qa-face qa-face-back" }, [
        createEl("div", { className: "qa-card-head" }, [
          createEl("div", { className: "qa-interviewer-wrap" }, [
            createEl("span", { className: "qa-code", text: faq.code }),
            createEl("span", {
              className: "qa-interviewer",
              text: qaLabels.backHeader
            })
          ]),
          createEl("span", { className: "mono-chip mono-chip-accent", text: faq.topic })
        ]),
        createEl("div", { className: "qa-card-body" }, [
          createEl("p", { className: "qa-back-question", text: faq.question }),
          createEl("p", { className: "qa-answer", text: faq.answer })
        ]),
        createEl("div", { className: "qa-face-foot" }, [
          createEl("span", { text: qaLabels.backFoot }),
          createEl("span", { text: qaLabels.backAction })
        ])
      ]);

      const card = createEl(
        "article",
        {
          className: "qa-card",
          attrs: {
            role: "button",
            tabindex: "0",
            "aria-pressed": "false",
            "aria-label": faq.code + " " + faq.question + "（點擊翻面查看回答）"
          }
        },
        [createEl("div", { className: "qa-card-inner" }, [frontFace, backFace])]
      );

      function toggleCard() {
        const nextFlipped = !card.classList.contains("is-flipped");
        card.classList.toggle("is-flipped", nextFlipped);
        card.setAttribute("aria-pressed", String(nextFlipped));
        syncFlipAllState();
      }

      card.addEventListener("click", toggleCard);
      card.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          toggleCard();
        }
      });

      cardNodes.push(card);
      return card;
    });

    flipAllBtn.addEventListener("click", function () {
      const shouldFlipAll = !cardNodes.every(function (node) {
        return node.classList.contains("is-flipped");
      });
      cardNodes.forEach(function (node) {
        node.classList.toggle("is-flipped", shouldFlipAll);
        node.setAttribute("aria-pressed", String(shouldFlipAll));
      });
      syncFlipAllState();
    });

    const toolbar = createEl("div", { className: "qa-toolbar" }, [
      createEl("span", {
        className: "qa-toolbar-hint",
        text: qaLabels.toolbarHint
      }),
      flipAllBtn
    ]);

    const container = createEl("div", { className: "container" }, [
      createSectionHeader(meta, "faq-heading"),
      toolbar,
      createEl("div", { className: "qa-grid" }, cards)
    ]);

    section.appendChild(container);
  }

  function renderFooter(data) {
    const footer = document.getElementById("site-footer");
    if (!footer) return;
    clearNode(footer);

    const inner = createEl("div", { className: "container footer-inner" }, [
      createEl("span", {
        text: "© " + data.meta.updatedAt + " " + data.meta.copyright
      }),
      createEl("span", { text: data.meta.architectureNote })
    ]);

    footer.appendChild(inner);
  }

  /**
   * 捲動時更新導覽列作用中狀態
   */
  function setupScrollSpy(data) {
    if (!("IntersectionObserver" in window)) return;

    const navLinks = Array.prototype.slice.call(
      document.querySelectorAll(".site-nav .nav-link")
    );
    const sections = data.ui.navItems
      .map(function (item) {
        return document.getElementById(item.id);
      })
      .filter(Boolean);

    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            const targetId = entry.target.id;
            navLinks.forEach(function (link) {
              link.classList.toggle(
                "is-active",
                link.getAttribute("data-section") === targetId
              );
            });
          }
        });
      },
      { rootMargin: "-25% 0px -65% 0px", threshold: 0 }
    );

    sections.forEach(function (sec) {
      observer.observe(sec);
    });
  }

  /**
   * 電影感黑洞拉遠開場編舞（取代舊終端機 Boot 框）：
   * 0.0s–1.8s 黑洞從 2.35x 近距離緩緩拉遠至 1.0x 適合距離
   * 1.42s 起 眉標 ➔ 主標題 ➔ 副標 ➔ EXPLORE ➔ 底部資訊與頂部列依序柔和浮現（總長約 2.5s）
   */
  let cinematicRevealTimer = null;

  function runBootSequence(_data, _forceReplay) {
    const overlay = document.getElementById("boot-overlay");
    if (overlay) {
      overlay.hidden = true;
      clearNode(overlay);
    }

    if (cinematicRevealTimer) {
      window.clearTimeout(cinematicRevealTimer);
      cinematicRevealTimer = null;
    }

    if (prefersReducedMotion()) {
      document.body.classList.remove("is-cinematic-intro");
      document.body.classList.add("is-cinematic-revealed");
      return;
    }

    document.body.classList.remove("is-cinematic-revealed");
    document.body.classList.add("is-cinematic-intro");

    if (particleEngine && typeof particleEngine.replayBlackHoleIntro === "function") {
      particleEngine.replayBlackHoleIntro();
    }

    cinematicRevealTimer = window.setTimeout(function () {
      document.body.classList.remove("is-cinematic-intro");
      document.body.classList.add("is-cinematic-revealed");
      cinematicRevealTimer = null;
    }, 1420);
  }

  /**
   * 右側 Studio Inspector 抽屜控制（懸浮鈕開啟、點遮罩或按 Esc 關閉）
   */
  function setupStudioInspector() {
    const fab = document.getElementById("inspector-fab");
    const backdrop = document.getElementById("inspector-backdrop");
    const drawer = document.getElementById("studio-inspector-drawer");
    const closeBtn = document.getElementById("inspector-close-btn");
    if (!fab || !backdrop || !drawer || !closeBtn) return;

    const showInspector = getUrlParam(["inspector"]) === "1";
    fab.hidden = !showInspector;
    if (!showInspector) {
      backdrop.hidden = true;
      drawer.hidden = true;
      return;
    }

    let isOpen = false;
    let closeTimer = null;

    function openDrawer() {
      if (isOpen) return;
      isOpen = true;
      if (closeTimer) {
        window.clearTimeout(closeTimer);
        closeTimer = null;
      }

      backdrop.hidden = false;
      drawer.hidden = false;
      fab.setAttribute("aria-expanded", "true");

      if (prefersReducedMotion()) {
        backdrop.classList.add("is-open");
        drawer.classList.add("is-open");
      } else {
        window.requestAnimationFrame(function () {
          backdrop.classList.add("is-open");
          drawer.classList.add("is-open");
        });
      }

      closeBtn.focus();
    }

    function closeDrawer(restoreFocus) {
      if (!isOpen) return;
      isOpen = false;
      fab.setAttribute("aria-expanded", "false");
      backdrop.classList.remove("is-open");
      drawer.classList.remove("is-open");

      if (prefersReducedMotion()) {
        backdrop.hidden = true;
        drawer.hidden = true;
      } else {
        closeTimer = window.setTimeout(function () {
          if (!isOpen) {
            backdrop.hidden = true;
            drawer.hidden = true;
          }
          closeTimer = null;
        }, 360);
      }

      if (restoreFocus) {
        fab.focus();
      }
    }

    fab.addEventListener("click", function () {
      if (isOpen) {
        closeDrawer(true);
      } else {
        openDrawer();
      }
    });

    closeBtn.addEventListener("click", function () {
      closeDrawer(true);
    });

    backdrop.addEventListener("click", function () {
      closeDrawer(true);
    });

    window.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && isOpen) {
        event.preventDefault();
        closeDrawer(true);
      }
    });
  }

  /**
   * 克制精準型 3D 景深傾斜卡片控制器（最大 ±6°，僅於桌機指標且非減少動態偏好時啟用）
   */
  function setup3DTiltCards() {
    if (prefersReducedMotion()) return;
    if (
      window.matchMedia &&
      !window.matchMedia("(hover: hover) and (pointer: fine)").matches
    ) {
      return;
    }

    const TILT_SELECTOR =
      ".hero-meta-card, .highlight-card, .role-fit-card, .case-card, .skill-card, .credential-card";
    const MAX_TILT_DEG = 6;

    function markTiltCards() {
      const nodes = document.querySelectorAll(TILT_SELECTOR);
      Array.prototype.forEach.call(nodes, function (node) {
        node.classList.add("tilt-card");
      });
    }

    markTiltCards();

    let activeCard = null;
    let rafPending = false;
    let lastClientX = 0;
    let lastClientY = 0;

    function resetCard(card) {
      if (!card) return;
      card.classList.remove("is-tilting");
      card.style.setProperty("--tilt-rx", "0deg");
      card.style.setProperty("--tilt-ry", "0deg");
    }

    function applyTiltFrame() {
      rafPending = false;
      if (!activeCard) return;
      const rect = activeCard.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const relX = (lastClientX - rect.left) / rect.width - 0.5;
      const relY = (lastClientY - rect.top) / rect.height - 0.5;
      const clampedX = Math.max(-0.5, Math.min(0.5, relX));
      const clampedY = Math.max(-0.5, Math.min(0.5, relY));

      const rotateY = (clampedX * 2 * MAX_TILT_DEG).toFixed(2) + "deg";
      const rotateX = (-clampedY * 2 * MAX_TILT_DEG).toFixed(2) + "deg";

      activeCard.classList.add("tilt-card", "is-tilting");
      activeCard.style.setProperty("--tilt-rx", rotateX);
      activeCard.style.setProperty("--tilt-ry", rotateY);
    }

    document.addEventListener("pointermove", function (event) {
      if (event.pointerType === "touch") return;
      const target =
        event.target && event.target.closest
          ? event.target.closest(TILT_SELECTOR)
          : null;

      if (target !== activeCard) {
        resetCard(activeCard);
        activeCard = target;
      }

      if (!activeCard) return;
      lastClientX = event.clientX;
      lastClientY = event.clientY;
      if (!rafPending) {
        rafPending = true;
        window.requestAnimationFrame(applyTiltFrame);
      }
    });

    document.addEventListener("pointerleave", function () {
      resetCard(activeCard);
      activeCard = null;
    });

    window.addEventListener("blur", function () {
      resetCard(activeCard);
      activeCard = null;
    });
  }

  /**
   * 單屏沉浸式開場（Landing Gate）：
   * 初始進入僅呈現黑洞主視覺首屏，點擊 EXPLORE 或導覽連結後展開完整節目單並平滑捲動
   */
  function setupExploreLanding() {
    const heroSection = document.getElementById("hero-section");
    if (!heroSection) return;

    const heroMain = heroSection.querySelector(".hero-main");
    if (!heroMain) return;

    document.body.classList.add("is-landing-locked");

    const exploreBtn = createEl(
      "button",
      {
        id: "explore-btn",
        className: "explore-cta-btn",
        attrs: {
          type: "button",
          "aria-expanded": "false",
          "aria-controls": "cases-section"
        }
      },
      [
        createEl("span", { className: "explore-cta-text", text: "EXPLORE" }),
        createEl("span", {
          className: "explore-cta-arrow",
          text: "↓",
          attrs: { "aria-hidden": "true" }
        })
      ]
    );

    const ctaWrap = createEl("div", { className: "explore-cta-wrap" }, [exploreBtn]);
    heroMain.appendChild(ctaWrap);

    function unlockAndScroll(targetId) {
      const wasLocked = document.body.classList.contains("is-landing-locked");
      if (wasLocked) {
        document.body.classList.remove("is-landing-locked");
        document.body.classList.add("is-landing-unlocked");
        exploreBtn.setAttribute("aria-expanded", "true");
      }

      const targetEl = document.getElementById(targetId || "cases-section");
      if (targetEl) {
        window.requestAnimationFrame(function () {
          targetEl.scrollIntoView({
            behavior: prefersReducedMotion() ? "auto" : "smooth",
            block: "start"
          });
        });
      }
    }

    exploreBtn.addEventListener("click", function () {
      unlockAndScroll("cases-section");
    });

    // 若使用者在單屏狀態下直接點擊頂部導覽列或首屏資訊連結，也自動展開並捲動至目標區段
    document.addEventListener("click", function (event) {
      if (!document.body.classList.contains("is-landing-locked")) return;
      const link = event.target && event.target.closest ? event.target.closest("a[href^='#']") : null;
      if (!link) return;
      const href = link.getAttribute("href") || "";
      const targetId = href.slice(1);
      if (targetId && targetId !== "hero-section" && targetId !== "main-content") {
        event.preventDefault();
        unlockAndScroll(targetId);
      }
    });
  }

  function init() {
    const data = window.RESUME_DATA;
    if (!data) return;

    renderStyleSwitcher();
    renderLayoutSwitcher();
    renderScaleSwitcher();
    renderParticlesSwitcher();
    setupStudioInspector();
    renderMeta(data);
    renderHeader(data);
    renderHero(data);
    renderLookingFor(data);
    renderHighlights(data);
    renderRoleFit(data);
    renderCaseStudies(data);
    renderExperience(data);
    renderSkills(data);
    renderCredentials(data);
    renderFaqs(data);
    renderFooter(data);
    setupScrollSpy(data);
    setupButtonRipples();
    setup3DTiltCards();
    setupExploreLanding();
    runBootSequence(data, false);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
