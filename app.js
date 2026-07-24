/* ============================================================
   OYLA demo — paso 4 (final)
   Estados: loading → intro → hero → macro-playing → macro
                   → reveal-playing → product
   El JS solo cambia de estado y posiciona elementos;
   todas las animaciones viven en el CSS.
   ============================================================ */

const $ = (s) => document.querySelector(s);
const body = document.body;

const v1 = $("#v1"), v2 = $("#v2"), v3 = $("#v3");
const stillHero = $("#still-hero");
const hud = $("#chrome");
const uiHero = $("#ui-hero"), uiMacro = $("#ui-macro"), uiProduct = $("#ui-product");
const vprogress = $("#vprogress");

const RATE = 1.5;

function setState(next) {
  body.dataset.state = next;
  hud.classList.toggle("show", next === "hero" || next === "product");
  uiHero.classList.toggle("show", next === "hero");
  uiMacro.classList.toggle("show", next === "macro");
  uiProduct.classList.toggle("show", next === "product");
  if (next === "macro") placeCallouts();
  cursorHint();
}

/* ---------- loader ---------- */

const pctEl = $("#loader-pct");
const fillEl = $("#loader-fill");

function paintProgress(p) { /* p: 0–100 */
  pctEl.textContent = String(Math.floor(p)).padStart(2, "0");
  fillEl.style.clipPath = "inset(0 " + (100 - p) + "% 0 0)";
}

/* resuelve cuando el medio está listo, con tope de tiempo */
function waitFor(el, isImg, ms) {
  return new Promise((resolve) => {
    const done = () => { clearTimeout(t); resolve(); };
    const t = setTimeout(done, ms);
    if (isImg ? (el.complete && el.naturalWidth) : el.readyState >= 3) return done();
    el.addEventListener(isImg ? "load" : "canplaythrough", done, { once: true });
    el.addEventListener("error", done, { once: true });
  });
}

/* fracción realmente bufereada del video de intro */
function v1Loaded() {
  const b = v1.buffered;
  if (!b.length || !v1.duration) return 0;
  return Math.min(1, b.end(b.length - 1) / v1.duration);
}

function boot() {
  let ready = false, imgDone = false;
  const imgReady = waitFor(stillHero, true, 3000);
  imgReady.then(() => { imgDone = true; });
  Promise.all([waitFor(v1, false, 6000), imgReady])
    .then(() => { ready = true; });

  /* el porcentaje persigue el progreso REAL de descarga
     (85% video + 15% imagen) y remata en 100 al estar listo.
     setInterval y no rAF: debe correr aunque la pestaña esté de fondo */
  let pct = 0;
  const tick = setInterval(() => {
    const target = ready ? 100 : Math.min(92, v1Loaded() * 85 + (imgDone ? 15 : 0));
    pct = Math.min(pct + 3, Math.max(pct, target));
    paintProgress(pct);
    if (pct >= 100) { clearInterval(tick); startIntro(); }
  }, 16);
  setTimeout(() => { clearInterval(tick); startIntro(); }, 8000); /* red de seguridad */
}

/* el resto de los medios se precarga detrás de la intro */
function warmRest() {
  document.querySelectorAll("#media img[data-src]").forEach((img) => {
    img.src = img.dataset.src;
    img.removeAttribute("data-src");
  });
  [v2, v3].forEach((v) => { v.preload = "auto"; v.load(); });
}

/* ---------- reproducción con hairline de progreso ---------- */

function trackProgress(video) {
  const tick = () => {
    if (video.paused || video.ended) { vprogress.style.transform = "scaleX(1)"; return; }
    vprogress.style.transform = "scaleX(" + video.currentTime / (video.duration || 1) + ")";
    requestAnimationFrame(tick);
  };
  vprogress.style.transform = "scaleX(0)";
  requestAnimationFrame(tick);
}

function playVideo(video, onEnded) {
  let done = false;
  const finish = () => { if (!done) { done = true; onEnded(); } };
  video.currentTime = 0;
  video.playbackRate = RATE;
  trackProgress(video);
  video.onended = finish;
  const p = video.play();
  if (p) p.catch(finish); /* autoplay bloqueado → saltar al still */
  setTimeout(finish, 6000); /* red de seguridad */
}

/* ---------- flujo ---------- */

function startIntro() {
  if (body.dataset.state !== "loading") return;
  setState("intro");
  playVideo(v1, () => toHero(false));
  warmRest();
}

function toHero(skipped) {
  if (skipped) v1.pause();
  setState("hero");
}

function playMacro() {
  if (body.dataset.state !== "hero") return;
  setState("macro-playing");
  playVideo(v2, () => setState("macro"));
}

function playReveal() {
  if (body.dataset.state !== "macro") return;
  setState("reveal-playing");
  playVideo(v3, () => setState("product"));
}

function backToHero() {
  v2.pause(); v3.pause();
  setState("hero");
}

/* ---------- eventos ---------- */

$("#btn-discover").addEventListener("click", playMacro);
$("#btn-open").addEventListener("click", playReveal);
$("#btn-back").addEventListener("click", backToHero);
$("#skip").addEventListener("click", () => {
  if (body.dataset.state === "intro") toHero(true);
});

/* en macro, todo el escenario abre la pieza */
addEventListener("click", (e) => {
  if (body.dataset.state === "macro" && !e.target.closest("#ui-macro")) playReveal();
});

addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const s = body.dataset.state;
  if (s === "intro") toHero(true);
  else if (s === "macro" || s === "product") backToHero();
});

/* ---------- acordeón de specs ---------- */

document.querySelectorAll(".specs li").forEach((li) => {
  const head = li.querySelector(".spec-head");
  head.addEventListener("click", () => {
    const wasOpen = li.classList.contains("open");
    document.querySelectorAll(".specs li.open").forEach((o) => {
      o.classList.remove("open");
      o.querySelector(".spec-head").setAttribute("aria-expanded", "false");
    });
    if (!wasOpen) {
      li.classList.add("open");
      head.setAttribute("aria-expanded", "true");
    }
  });
});

/* ---------- callouts anclados al frame del video ---------- */

const VIDEO_W = 1916, VIDEO_H = 1080;

const CALLOUTS = [
  { sel: "#co-stone",    u: 0.565, v: 0.26,  flip: false },
  { sel: "#co-material", u: 0.695, v: 0.52,  flip: false },
  { sel: "#co-finish",   u: 0.425, v: 0.615, flip: true  },
];

/* pasa un punto (u,v) del frame del video a píxeles de pantalla,
   asumiendo object-fit: cover centrado */
function videoToScreen(u, v) {
  const W = innerWidth, H = innerHeight;
  const scale = Math.max(W / VIDEO_W, H / VIDEO_H);
  const dw = VIDEO_W * scale, dh = VIDEO_H * scale;
  return {
    x: (W - dw) / 2 + u * dw,
    y: (H - dh) / 2 + v * dh,
  };
}

function placeCallout(el, x, y, flip) {
  el.classList.toggle("flip", flip);
  el.style.top = y + "px";
  if (flip) {
    el.style.left = "auto";
    el.style.right = innerWidth - x + 4 + "px";
  } else {
    el.style.right = "auto";
    el.style.left = x - 4 + "px";
  }
  el.style.transform = "translateY(-50%)";
}

function placeCallouts() {
  CALLOUTS.forEach((c) => {
    const el = $(c.sel);
    let { x, y } = videoToScreen(c.u, c.v);
    /* con el recorte de cover el ancla puede caer fuera de pantalla:
       fijarla al borde visible */
    x = Math.min(Math.max(x, 12), innerWidth - 12);
    y = Math.min(Math.max(y, 12), innerHeight - 12);
    placeCallout(el, x, y, c.flip);
    /* si la etiqueta se sale de pantalla, cambia de lado */
    const r = el.getBoundingClientRect();
    if (!c.flip && r.right > innerWidth - 8) placeCallout(el, x, y, true);
    else if (c.flip && r.left < 8) placeCallout(el, x, y, false);
  });
}

addEventListener("resize", () => {
  if (body.dataset.state === "macro") placeCallouts();
});

/* ---------- cursor custom ---------- */

const cursor = $("#cursor");
const cursorLabel = $("#cursor-label");
let mx = -100, my = -100, cx = -100, cy = -100;
let hoverEl = null;

addEventListener("mousemove", (e) => {
  mx = e.clientX; my = e.clientY;
  if (e.target !== hoverEl) { hoverEl = e.target; cursorHint(); }
}, { passive: true });

/* el punto persigue al mouse con un poco de inercia */
(function cursorLoop() {
  cx += (mx - cx) * 0.22;
  cy += (my - cy) * 0.22;
  cursor.style.transform =
    "translate(" + (cx - cursor.offsetWidth / 2) + "px," +
    (cy - cursor.offsetHeight / 2) + "px)";
  cursorLabel.style.transform =
    "translate(" + (cx + 18) + "px," + (cy + 18) + "px)";
  requestAnimationFrame(cursorLoop);
})();

function cursorHint() {
  const s = body.dataset.state;
  const el = hoverEl instanceof Element ? hoverEl : null;
  const interactive = el && el.closest("button, a");
  cursor.classList.toggle("big", Boolean(interactive) || s === "macro");
  const label = s === "macro" ? "OPEN" : "";
  cursorLabel.textContent = label;
  cursorLabel.classList.toggle("on", Boolean(label));
}

/* ---------- go ---------- */

boot();
