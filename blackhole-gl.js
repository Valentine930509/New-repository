/**
 * 原生 WebGL2 史瓦西測地線光線追蹤黑洞（Schwarzschild Geodesic Raytracer）
 * - 零外部依賴（Zero-Build），純原生 WebGL2 + GLSL 300 es
 * - 真實重力透鏡光線彎折、體積雲氣吸積盤（奶油白 / 香檳金 / 琥珀褐）、都卜勒增亮、ACES 電影色調映射
 * - 電影級鏡頭拉遠：0.0s–1.9s 由 Cinema 近景仰斜特寫緩緩拉遠至 Panoramic 正中央全景
 * - 智慧效能控制：手機自動降解析度、捲離首屏或切分頁自動暫停 GPU 渲染
 */
(function () {
  "use strict";

  const VERT_SRC = `#version 300 es
    precision highp float;
    const vec2 POS[3] = vec2[3](
      vec2(-1.0, -1.0),
      vec2( 3.0, -1.0),
      vec2(-1.0,  3.0)
    );
    void main() {
      gl_Position = vec4(POS[gl_VertexID], 0.0, 1.0);
    }
  `;

  const FRAG_SRC = `#version 300 es
    precision highp float;

    uniform vec2 u_resolution;
    uniform float u_time;
    uniform float u_intro; // 0.0 = Cinema 近景仰斜特寫, 1.0 = Panoramic 完整黑洞全景
    uniform int u_steps;

    out vec4 fragColor;

    // 雜湊與平滑 3D Value Noise（用於體積吸積盤絲狀雲氣）
    float hash13(vec3 p3) {
      p3 = fract(p3 * 0.1031);
      p3 += dot(p3, p3.zyx + 31.32);
      return fract((p3.x + p3.y) * p3.z);
    }

    float noise3(vec3 p) {
      vec3 i = floor(p);
      vec3 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);

      float n000 = hash13(i + vec3(0.0, 0.0, 0.0));
      float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
      float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
      float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
      float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
      float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
      float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
      float n111 = hash13(i + vec3(1.0, 1.0, 1.0));

      float nx00 = mix(n000, n100, f.x);
      float nx10 = mix(n010, n110, f.x);
      float nx01 = mix(n001, n101, f.x);
      float nx11 = mix(n011, n111, f.x);

      float nxy0 = mix(nx00, nx10, f.y);
      float nxy1 = mix(nx01, nx11, f.y);

      return mix(nxy0, nxy1, f.z);
    }

    float fbm(vec3 p) {
      float sum = 0.0;
      float amp = 0.52;
      for (int i = 0; i < 4; i++) {
        sum += amp * noise3(p);
        p = p * 2.07 + vec3(13.1, 7.7, 5.3);
        amp *= 0.5;
      }
      return sum;
    }

    // 細微深空星點（精準抗鋸齒點狀，不產生拉長條紋）
    vec3 backgroundStars(vec3 rd) {
      vec3 col = vec3(0.008, 0.008, 0.011);
      vec3 dir = normalize(rd);
      vec3 cell = floor(dir * 210.0);
      float h = hash13(cell);
      if (h > 0.9962) {
        vec3 center = normalize(cell + 0.5);
        float d = length(dir - center) * 210.0;
        float brightness = smoothstep(0.24, 0.0, d) * ((h - 0.9962) / 0.0038);
        vec3 starTint = mix(vec3(0.95, 0.89, 0.80), vec3(1.0, 0.97, 0.92), fract(h * 97.0));
        col += starTint * brightness * 0.75;
      }
      return col;
    }

    // ACES 電影級色調映射（讓 HDR 高光呈現奶油暖金漸層而不死白）
    vec3 acesToneMap(vec3 x) {
      const float a = 2.51;
      const float b = 0.03;
      const float c = 2.43;
      const float d = 0.59;
      const float e = 0.14;
      return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
    }

    // 精準赤道面吸積盤雲氣取樣（無 raymarching 步進階梯紋理）
    vec4 sampleAccretionDisk(vec3 p, vec3 rd, float r) {
      float innerR = 2.85;
      float outerR = 12.2;
      if (r < innerR || r > outerR) return vec4(0.0);

      float radialT = (r - innerR) / (outerR - innerR);
      float radialFade = smoothstep(0.0, 0.08, radialT) * pow(1.0 - radialT, 1.55);

      // 開普勒差速螺旋（內圈轉較快、外圈轉較慢，呈現絲狀電影流體）
      float angle = atan(p.z, p.x);
      float omega = 1.45 / pow(r, 1.25);
      float swirl = angle - u_time * (0.24 + omega * 0.52) + 3.4 * log(r);

      vec3 q1 = vec3(cos(swirl) * r * 0.42, r * 0.55, sin(swirl) * r * 0.42);
      float filaments = fbm(q1 + vec3(0.0, -u_time * 0.05, 0.0));
      float rings = 0.5 + 0.5 * sin(r * 3.8 - u_time * 0.45 + filaments * 4.2);
      float fineStreaks = noise3(vec3(cos(swirl * 2.0) * 3.0, r * 1.9, sin(swirl * 2.0) * 3.0));

      float density = radialFade * (0.28 + 0.72 * filaments) * (0.62 + 0.38 * rings) * (0.72 + 0.48 * fineStreaks);
      density = clamp(density, 0.0, 1.0);

      // 奶油白 -> 香檳暖金 -> 深琥珀褐（參考 Gargantua 與 LSO 暖金色盤）
      vec3 hotCore   = vec3(1.00, 0.93, 0.82);
      vec3 champGold = vec3(0.92, 0.68, 0.36);
      vec3 deepAmber = vec3(0.42, 0.19, 0.07);

      float heat = clamp(pow(1.0 - radialT, 1.5) * 0.85 + filaments * 0.32, 0.0, 1.0);
      vec3 baseCol = mix(deepAmber, champGold, smoothstep(0.0, 0.58, heat));
      baseCol = mix(baseCol, hotCore, smoothstep(0.55, 1.0, heat));

      // 相對論性都卜勒增亮（左右自然光影不對稱）
      vec3 velDir = normalize(vec3(-p.z, 0.0, p.x));
      float doppler = dot(velDir, -rd);
      float beaming = clamp(1.0 + doppler * 0.52, 0.46, 1.65);
      baseCol *= mix(vec3(0.88, 0.78, 0.68), vec3(1.08, 1.02, 0.94), clamp(doppler * 0.5 + 0.5, 0.0, 1.0));

      float intensity = density * beaming * (0.88 + 1.35 * pow(1.0 - radialT, 2.2));
      return vec4(baseCol * intensity, density * 0.82);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution) / min(u_resolution.x, u_resolution.y);

      // 相機位置與視線目標（近景偏向右上方黑洞特寫，拉遠後 100% 精準置中於畫面圓心）
      float tIntro = clamp(u_intro, 0.0, 1.0);
      float isPortrait = step(u_resolution.x, u_resolution.y);
      float finalDist = mix(19.2, 22.8, isPortrait);
      float camDist = mix(7.6, finalDist, tIntro);
      float camElev = mix(0.22, 0.115, tIntro);
      float camAzim = mix(-0.42, 0.0, tIntro) + u_time * 0.012;
      float roll    = mix(-0.24, -0.08, tIntro);

      vec3 ro = vec3(
        camDist * cos(camElev) * sin(camAzim),
        camDist * sin(camElev),
        camDist * cos(camElev) * cos(camAzim)
      );
      vec3 target = mix(vec3(1.4, 0.45, 0.0), vec3(0.0, 0.0, 0.0), tIntro);

      vec3 forward = normalize(target - ro);
      vec3 worldUp = vec3(sin(roll), cos(roll), 0.0);
      vec3 right   = normalize(cross(forward, worldUp));
      vec3 up      = cross(right, forward);

      float fov = mix(1.08, 1.38, tIntro);
      vec3 rd = normalize(forward * fov + right * uv.x + up * uv.y);

      // 史瓦西測地線光線追蹤積分
      vec3 pos = ro;
      vec3 vel = rd;
      vec3 hVec = cross(pos, vel);
      float h2 = dot(hVec, hVec);

      vec3 accumCol = vec3(0.0);
      float transmittance = 1.0;
      bool hitHorizon = false;
      float minR = 1000.0;

      for (int i = 0; i < 128; i++) {
        if (i >= u_steps) break;

        float r = length(pos);
        minR = min(minR, r);

        // 事件視界（Event Horizon, r_s = 1.85，確保中央黑洞陰影純黑深邃）
        if (r < 1.85) {
          hitHorizon = true;
          break;
        }
        if (r > 38.0 && dot(pos, vel) > 0.0) {
          break;
        }

        // 自適應步長
        float stepSize = clamp(r * 0.085, 0.08, 0.72);

        // 史瓦西光線重力彎折加速度：a = -1.5 * h^2 * pos / r^5
        float r2 = r * r;
        float r5 = r2 * r2 * r;
        vec3 acc = -1.5 * h2 * pos / max(r5, 0.001);

        vel = normalize(vel + acc * stepSize);
        vec3 nextPos = pos + vel * stepSize;

        // 僅於精準穿越赤道面（y = 0）時插值取樣吸積盤，徹底消除步進階梯紋理
        if (pos.y * nextPos.y <= 0.0) {
          float frac = abs(pos.y) / (abs(pos.y) + abs(nextPos.y) + 1e-6);
          vec3 crossPos = mix(pos, nextPos, frac);
          float sr = length(crossPos);
          vec4 disk = sampleAccretionDisk(crossPos, vel, sr);
          if (disk.a > 0.001) {
            accumCol += transmittance * disk.rgb;
            transmittance *= (1.0 - disk.a * 0.78);
            if (transmittance < 0.02) break;
          }
        }

        pos = nextPos;
      }

      // 銳利光子環（Photon Ring，僅於未落入事件視界之掠射光線上出現極細暖金光環）
      if (!hitHorizon) {
        float photonRing = exp(-abs(minR - 2.68) * 14.0) * 0.62;
        accumCol += vec3(1.0, 0.91, 0.76) * photonRing * transmittance;
        accumCol += backgroundStars(vel) * transmittance;
      }

      // 柔和 HDR 電影色調映射與暗角收束（降低整體過曝，確保純白標題清晰銳利）
      vec3 color = acesToneMap(accumCol * 0.86);
      color = pow(color, vec3(1.0 / 2.2));

      float vig = 1.0 - smoothstep(0.55, 1.55, length(uv * vec2(0.85, 1.0)));
      color *= mix(0.72, 1.0, vig);

      fragColor = vec4(color, 1.0);
    }
  `;

  function easeOutExpo(t) {
    return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
  }

  function prefersReducedMotion() {
    return Boolean(
      window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  function createBlackHoleGL(canvas) {
    if (!canvas) return null;
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance"
    });
    if (!gl) return null;

    const vert = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vert || !frag) return null;

    const program = gl.createProgram();
    if (!program) return null;
    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }

    const uResolution = gl.getUniformLocation(program, "u_resolution");
    const uTime = gl.getUniformLocation(program, "u_time");
    const uIntro = gl.getUniformLocation(program, "u_intro");
    const uSteps = gl.getUniformLocation(program, "u_steps");

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.useProgram(program);

    const INTRO_DURATION = 3200;
    let introStart = performance.now();
    let active = true;
    let rafId = null;
    let lastTs = 0;
    let elapsed = 0;
    let stepCount = 96;

    function resize() {
      // 以畫布實際 CSS 渲染尺寸為準，確保 iPhone Safari 網址列縮放時長寬比誤差為 0%、黑洞永不變形
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, rect.width || window.innerWidth);
      const h = Math.max(1, rect.height || window.innerHeight);
      const isMobile = w < 768;
      const scale = isMobile
        ? Math.min(window.devicePixelRatio || 1, 1.5) * 0.72
        : Math.min(window.devicePixelRatio || 1, 1.15) * 0.85;
      stepCount = isMobile ? 84 : 104;

      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
    }

    function isHeroVisible() {
      return window.scrollY < window.innerHeight * 1.15;
    }

    function renderFrame(now) {
      if (!active || document.hidden) {
        rafId = null;
        lastTs = 0;
        return;
      }

      const dt = lastTs === 0 ? 0.016 : Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;

      // 捲離首屏進入下方暖白節目單區時暫停 GPU 繪製以節省效能
      if (isHeroVisible()) {
        elapsed += dt;
        const introRaw = prefersReducedMotion()
          ? 1
          : Math.min(Math.max((now - introStart) / INTRO_DURATION, 0), 1);
        const introEased = easeOutExpo(introRaw);

        gl.useProgram(program);
        gl.bindVertexArray(vao);
        gl.uniform2f(uResolution, canvas.width, canvas.height);
        gl.uniform1f(uTime, elapsed);
        gl.uniform1f(uIntro, introEased);
        gl.uniform1i(uSteps, stepCount);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }

      if (prefersReducedMotion()) {
        rafId = null;
        return;
      }

      rafId = window.requestAnimationFrame(renderFrame);
    }

    function start() {
      if (!active) return;
      canvas.hidden = false;
      if (rafId === null && !document.hidden) {
        lastTs = 0;
        rafId = window.requestAnimationFrame(renderFrame);
      }
    }

    function stop() {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTs = 0;
    }

    function setActive(enabled) {
      active = Boolean(enabled);
      canvas.hidden = !active;
      if (active) {
        resize();
        start();
      } else {
        stop();
      }
    }

    function replayIntro() {
      introStart = performance.now();
      active = true;
      canvas.hidden = false;
      resize();
      start();
    }

    resize();
    window.addEventListener("resize", resize);
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", resize);
    }
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        stop();
      } else if (active) {
        start();
      }
    });

    start();

    return {
      setActive: setActive,
      replayIntro: replayIntro,
      isSupported: true
    };
  }

  window.initBlackHoleGL = function () {
    const canvas = document.getElementById("bg-blackhole-gl");
    if (!canvas) return null;
    if (window.blackHoleGLInstance) return window.blackHoleGLInstance;
    const instance = createBlackHoleGL(canvas);
    if (instance) {
      window.blackHoleGLInstance = instance;
    } else {
      canvas.hidden = true;
    }
    return instance;
  };
})();
