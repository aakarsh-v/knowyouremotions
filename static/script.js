const MOODS = {
  sadness: { color: "#4676c4", line: "Heavy and slow, like rain." },
  joy: { color: "#e59b00", line: "Bright and reaching outward." },
  love: { color: "#d93a72", line: "Warm, with a steady beat." },
  anger: { color: "#d6402b", line: "Sharp edges and heat." },
  fear: { color: "#7a56bd", line: "Drawn tight and trembling." },
  surprise: { color: "#0e9c8f", line: "A sudden burst." },
};
const IDLE = "#66738c";
const $ = (id) => document.getElementById(id);
const form = $("form"), input = $("text"), submit = $("submit"), errorBox = $("error");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const percent = (p) => (p * 100).toFixed(1) + "%";

/* ---------- particle field ---------- */
const canvas = $("field"), ctx = canvas.getContext("2d");
let w = 0, h = 0, mood = "idle", busy = false, since = 0;
const pointer = { x: -999, y: -999 };
const dots = Array.from({ length: 700 }, (_, i) => ({
  u: i / 700,                  // position along a shape
  k: Math.random(),            // personal randomness
  r: 1.2 + Math.random() * 2.6,
  x: 0, y: 0,
}));

function resize() {
  const box = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  w = box.width; h = box.height;
  canvas.width = w * dpr; canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (reduced) draw(0);
}

// Where each dot wants to be, for each feeling
function target(d, t) {
  const cx = w / 2, cy = h * 0.4, R = Math.min(w, h) * 0.3;
  const a = d.u * Math.PI * 2 * 29;   // spread dots around the circle
  const fill = Math.sqrt(d.k);
  let x, y;

  if (busy) {
    const spin = a + t * (1.5 + d.k * 2);
    return [cx + Math.cos(spin) * R * (0.35 + d.k * 0.7), cy + Math.sin(spin) * R * (0.35 + d.k * 0.7)];
  }
  switch (mood) {
    case "sadness":
      x = ((d.u * 37) % 1) * w;
      y = ((d.k + t * (0.07 + d.r * 0.025)) % 1) * h * 0.85;
      break;
    case "joy": {
      const ray = Math.round(d.u * 700) % 16, ang = (ray / 16) * Math.PI * 2 + t * 0.15;
      const out = (d.k + t * 0.22) % 1;
      x = cx + Math.cos(ang) * R * (0.2 + out * 1.2);
      y = cy + Math.sin(ang) * R * (0.2 + out * 1.2);
      break;
    }
    case "love": {
      const p = d.u * Math.PI * 2;
      const beat = 1 + 0.09 * Math.pow(Math.max(0, Math.sin(t * 5)), 6);
      const s = (R / 15) * beat * (d.k < 0.55 ? 1 : fill);
      x = cx + 16 * Math.sin(p) ** 3 * s;
      y = cy - (13 * Math.cos(p) - 5 * Math.cos(2 * p) - 2 * Math.cos(3 * p) - Math.cos(4 * p)) * s;
      break;
    }
    case "anger": {
      const spike = Math.abs(((a * 11 / (Math.PI * 2)) % 1) - 0.5) * 2;
      const rad = R * (0.45 + spike * 0.8) * (0.75 + fill * 0.25);
      x = cx + Math.cos(a) * rad + Math.sin(t * 43 + d.k * 90) * 5;
      y = cy + Math.sin(a) * rad + Math.cos(t * 37 + d.k * 70) * 5;
      break;
    }
    case "fear":
      x = cx + Math.cos(a) * R * 0.55 * fill + Math.sin(t * 29 + d.k * 200) * 3.5;
      y = cy + Math.sin(a) * R * 0.55 * fill + Math.cos(t * 31 + d.k * 100) * 3.5;
      break;
    case "surprise": {
      const wave = ((t - since) * 0.55 + (Math.round(d.u * 700) % 3) / 3) % 1;
      const rad = R * (0.15 + (1 - (1 - wave) ** 3) * 1.25) + d.k * 14;
      x = cx + Math.cos(a) * rad;
      y = cy + Math.sin(a) * rad;
      break;
    }
    default: {
      const rad = R * fill * (1 + 0.05 * Math.sin(t * 1.2 + a * 3));
      x = cx + Math.cos(a + t * 0.08) * rad;
      y = cy + Math.sin(a + t * 0.08) * rad;
    }
  }
  return [x, y];
}

function draw(ms) {
  const t = ms / 1000;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = MOODS[mood]?.color || IDLE;
  for (const d of dots) {
    let [tx, ty] = target(d, t);
    const dx = tx - pointer.x, dy = ty - pointer.y, dist = Math.hypot(dx, dy);
    if (dist < 80 && dist > 0) { tx += (dx / dist) * (80 - dist); ty += (dy / dist) * (80 - dist); }
    // Rain and bursts wrap around, so snap instead of flying back across the stage
    const jump = Math.hypot(tx - d.x, ty - d.y) > Math.min(w, h) * 0.5 && t - since > 1.5;
    const ease = reduced || jump ? 1 : 0.07 + d.k * 0.06;
    d.x += (tx - d.x) * ease;
    d.y += (ty - d.y) * ease;
    ctx.globalAlpha = 0.35 + d.k * 0.6;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (!reduced) requestAnimationFrame(draw);
}

canvas.addEventListener("pointermove", (e) => { pointer.x = e.offsetX; pointer.y = e.offsetY; });
canvas.addEventListener("pointerleave", () => { pointer.x = pointer.y = -999; });
new ResizeObserver(resize).observe(canvas);
resize();
if (!reduced) requestAnimationFrame(draw);

/* ---------- results ---------- */
const bars = {};
for (const [name, m] of Object.entries(MOODS)) {
  const li = document.createElement("li");
  li.style.setProperty("--c", m.color);
  li.innerHTML = `<span>${name}</span><div class="track"><div class="fill"></div></div><span class="value">0.0%</span>`;
  $("bars").append(li);
  bars[name] = li;
}

function show(data) {
  mood = data.predicted_emotion;
  since = performance.now() / 1000;
  document.documentElement.style.setProperty("--mood", MOODS[mood].color);

  const title = $("emotion");
  title.textContent = mood[0].toUpperCase() + mood.slice(1);
  title.classList.remove("pop");
  void title.offsetWidth;   // restart the animation
  title.classList.add("pop");

  const ranked = Object.entries(data.all_probabilities).sort((a, b) => b[1] - a[1]);
  $("detail").textContent = data.confidence < 0.6
    ? `Mixed reading: ${percent(data.confidence)}, with some ${ranked[1][0]} (${percent(ranked[1][1])}).`
    : `${percent(data.confidence)} confidence. ${MOODS[mood].line}`;

  for (const [name, li] of Object.entries(bars)) {
    const p = data.all_probabilities[name] ?? 0;
    li.querySelector(".fill").style.transform = `scaleX(${p})`;
    li.querySelector(".value").textContent = percent(p);
    li.classList.toggle("top", name === mood);
  }
  if (reduced) draw(0);
}

function remember(data) {
  const li = document.createElement("li");
  const button = document.createElement("button");
  const text = document.createElement("span"), label = document.createElement("span");
  button.type = "button";
  button.style.setProperty("--c", MOODS[data.predicted_emotion].color);
  text.textContent = data.text;
  label.textContent = data.predicted_emotion;
  button.append(text, label);
  button.onclick = () => { input.value = data.text; updateCount(); show(data); scrollTo({ top: 0, behavior: "smooth" }); };
  li.append(button);
  $("log").prepend(li);
  while ($("log").children.length > 6) $("log").lastChild.remove();
  $("history").hidden = false;
}

/* ---------- input and requests ---------- */
const updateCount = () => ($("count").textContent = `${input.value.length} / 2000`);

function fail(message) {
  errorBox.textContent = message;
  input.classList.remove("shake");
  void input.offsetWidth;
  input.classList.add("shake");
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (submit.disabled) return;
  const text = input.value.trim();
  errorBox.textContent = "";
  // The backend strips everything except a-z and 0-9, so check for that here
  if (!/[a-z0-9]/i.test(text)) return fail("Write a sentence using English words.");

  busy = true;
  submit.disabled = true;
  submit.textContent = "Reading";
  const slow = setTimeout(() => (errorBox.textContent = "Still working. A sleeping server can take a while to wake."), 6000);
  try {
    const res = await fetch("/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!res.ok) throw new Error(res.status === 503 ? "The model is still loading. Try again in a moment." : `The server returned error ${res.status}. Try again.`);
    const data = await res.json();
    errorBox.textContent = "";
    show(data);
    remember(data);
  } catch (err) {
    fail(err instanceof TypeError ? "Could not reach the server. Check your connection and try again." : err.message);
  } finally {
    clearTimeout(slow);
    busy = false;
    since = performance.now() / 1000;
    submit.disabled = false;
    submit.textContent = "Read emotion";
    if (reduced) draw(0);
  }
});

input.addEventListener("input", updateCount);
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); }
});
document.querySelectorAll(".examples button").forEach((b) => {
  b.onclick = () => { input.value = b.textContent; updateCount(); form.requestSubmit(); };
});
$("clear").onclick = () => { $("log").replaceChildren(); $("history").hidden = true; };

async function checkHealth() {
  const status = $("status");
  try {
    const data = await (await fetch("/health")).json();
    status.dataset.state = data.model_loaded ? "ready" : "checking";
    status.textContent = data.model_loaded ? "Model ready" : "Model loading";
    if (!data.model_loaded) setTimeout(checkHealth, 3000);
  } catch {
    status.dataset.state = "down";
    status.textContent = "Server unreachable";
    setTimeout(checkHealth, 5000);
  }
}
checkHealth();
