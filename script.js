/* =========================================================
   AprendeAlgo — lógica de la aplicación
   ---------------------------------------------------------
   1. Utilidades
   2. Progreso guardado (localStorage)
   3. Ejecutor del código del usuario (Web Worker con tiempo límite)
   4. Visualizaciones 
   5. Definición de los ejercicios
   6. Interfaz: inicio, lección, reproductor, práctica
   7. Enrutador
   ========================================================= */

/* ===================== 1. UTILIDADES ===================== */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Convierte un valor a texto legible y lo recorta si es muy largo. */
function show(value, max = 140) {
  let s;
  if (value === undefined) s = "undefined";
  else {
    try { s = JSON.stringify(value); } catch { s = String(value); }
  }
  if (s === undefined) s = String(value);
  s = s.replace(/,/g, ", ");
  return s.length > max ? s.slice(0, max) + " …" : s;
}

/** Resaltado de sintaxis muy simple para JavaScript. */
function highlight(code) {
  const re = /(\/\/.*$|\/\*[\s\S]*?\*\/)|('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`)|\b(function|return|const|let|var|if|else|for|of|in|while|true|false|null|undefined|new)\b|\b(\d+)\b/gm;
  let out = "";
  let last = 0;
  code.replace(re, (m, com, str, kw, num, offset) => {
    out += esc(code.slice(last, offset));
    const cls = com ? "com" : str ? "str" : kw ? "kw" : "num";
    out += `<span class="tok-${cls}">${esc(m)}</span>`;
    last = offset + m.length;
    return m;
  });
  return out + esc(code.slice(last));
}

let toastTimer = null;
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

/* ===================== 2. PROGRESO ===================== */

const STORAGE_KEY = "aprendealgo-progreso-v1";

const Progress = {
  data: (() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch { return {}; }
  })(),
  get(id) {
    if (!this.data[id]) this.data[id] = { lessonDone: false, solved: false, code: null, hints: 0 };
    return this.data[id];
  },
  set(id, patch) {
    Object.assign(this.get(id), patch);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data)); } catch { /* sin almacenamiento */ }
  },
};

/* ===================== 3. EJECUTOR DE CÓDIGO ===================== */

/**
 * Ejecuta el código del usuario. Esta función se serializa y se ejecuta
 * dentro de un Web Worker, por eso NO puede usar variables externas.
 */
function runnerCore(data) {
  const { code, fnName, inputs, forbidFlat } = data;
  const logs = [];
  const fmt = (v) => {
    if (typeof v === "string") return v;
    try { return JSON.stringify(v); } catch { return String(v); }
  };
  const fakeConsole = {
    log: (...a) => { if (logs.length < 200) logs.push(a.map(fmt).join(" ")); },
  };
  fakeConsole.info = fakeConsole.warn = fakeConsole.error = fakeConsole.log;

  const saved = { flat: Array.prototype.flat, flatMap: Array.prototype.flatMap };
  if (forbidFlat) {
    const blocked = () => { throw new Error("No está permitido usar .flat() ni .flatMap() en este ejercicio."); };
    Array.prototype.flat = blocked;
    Array.prototype.flatMap = blocked;
  }

  try {
    let fn;
    try {
      fn = new Function(
        "console",
        `"use strict";\n${code}\n;return (typeof ${fnName} === "function") ? ${fnName} : undefined;`
      )(fakeConsole);
    } catch (err) {
      return { compileError: `${err.name}: ${err.message}`, logs };
    }
    if (!fn) return { compileError: `No se encontró la función "${fnName}". No cambies su nombre.`, logs };

    const results = inputs.map((input) => {
      try {
        const out = fn(JSON.parse(JSON.stringify(input)));
        if (out === undefined) return { ok: true, undef: true, output: null };
        return { ok: true, output: JSON.parse(JSON.stringify(out)) };
      } catch (err) {
        return { ok: false, error: `${err.name}: ${err.message}`, overflow: err instanceof RangeError };
      }
    });
    return { results, logs };
  } finally {
    Array.prototype.flat = saved.flat;
    Array.prototype.flatMap = saved.flatMap;
  }
}

const WORKER_SRC = `const runnerCore = ${runnerCore.toString()};
self.onmessage = (e) => self.postMessage(runnerCore(e.data));`;

/** Ejecuta en un Worker con tiempo límite (para no congelar la página ante bucles infinitos). */
function runUserCode(payload, timeout = 3000) {
  return new Promise((resolve) => {
    let worker;
    try {
      worker = new Worker(URL.createObjectURL(new Blob([WORKER_SRC], { type: "text/javascript" })));
    } catch {
      resolve(runnerCore(payload)); // Respaldo: ejecución directa
      return;
    }
    const timer = setTimeout(() => { worker.terminate(); resolve({ timeout: true }); }, timeout);
    worker.onmessage = (e) => { clearTimeout(timer); worker.terminate(); resolve(e.data); };
    worker.onerror = (e) => {
      e.preventDefault();
      clearTimeout(timer);
      worker.terminate();
      resolve(runnerCore(payload));
    };
    worker.postMessage(payload);
  });
}

/** Heurística: ¿el código contiene alguna función que se llama a sí misma? */
function looksRecursive(code, mainName) {
  const clean = code.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
  const names = new Set([mainName]);
  for (const m of clean.matchAll(/function\s+([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
  for (const m of clean.matchAll(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:function|\([^)]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>)/g)) names.add(m[1]);
  for (const name of names) {
    const calls = (clean.match(new RegExp(`(?<!function\\s+)\\b${name.replace(/\$/g, "\\$")}\\s*\\(`, "g")) || []).length;
    // La función principal no se llama en el código del usuario salvo que sea recursiva.
    // Una auxiliar se llama al menos una vez desde fuera: necesita 2+ llamadas.
    if ((name === mainName && calls >= 1) || calls >= 2) return true;
  }
  return false;
}

/* ===================== 4. VISUALIZACIONES ===================== */
/*
   Toda solución recursiva sigue la misma plantilla:

        Entrada ──► DIVIDE / TRANSFORMA ──► subproblemas
                                         │
                      RESUELVE (llamada recursiva 🎁)
                                         │
                    COMBINA ──► Salida ◄── partes que van directo

   El visualizador arma el árbol de llamadas con esa plantilla:
   - 🎁 Confiar: solo se abre la llamada principal; cada llamada recursiva
     es una flecha RESUELVE que entrega su resultado. Clic en ella = abrirla.
   - 🌀 Rastrear: se abren todas las llamadas en el orden en que se ejecutan.
*/

/* ---------- 4.1 Validación de entradas del aplanador ---------- */

function validateNested(v, depth = 0) {
  if (!Array.isArray(v)) return "La entrada debe ser un arreglo, por ejemplo [1, [2, 3]].";
  if (depth > 50) return "El arreglo es demasiado profundo.";
  for (const el of v) {
    if (Array.isArray(el)) {
      const err = validateNested(el, depth + 1);
      if (err) return err;
    } else if (!Number.isInteger(el)) {
      return `Solo se permiten números enteros y arreglos (se encontró ${JSON.stringify(el)}).`;
    }
  }
  return null;
}

function nestedStats(v, depth = 1) {
  let count = 0, maxDepth = depth;
  for (const el of v) {
    if (Array.isArray(el)) {
      const s = nestedStats(el, depth + 1);
      count += s.count + 1;
      maxDepth = Math.max(maxDepth, s.maxDepth);
    } else count++;
  }
  return { count, maxDepth };
}

function parseNestedInput(text) {
  let value;
  try { value = JSON.parse(text); } catch { return { error: "No es un arreglo válido. Usa formato como [1, [2, [3]], 4]." }; }
  const err = validateNested(value);
  return err ? { error: err } : { value };
}

/* ---------- 4.2 Diagrama de la plantilla (para la lección) ---------- */

function cloudSVG(cx, cy, w, h, fill) {
  const r = h * 0.42;
  return `<g fill="${fill}">
    <rect x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" rx="${h / 2}"/>
    <circle cx="${cx - w * 0.2}" cy="${cy - h * 0.3}" r="${r}"/>
    <circle cx="${cx + w * 0.03}" cy="${cy - h * 0.42}" r="${r * 1.15}"/>
    <circle cx="${cx + w * 0.24}" cy="${cy - h * 0.26}" r="${r * 0.9}"/>
  </g>`;
}

/** Dibuja la plantilla Entrada → DIVIDE → RESUELVE → COMBINA → Salida con un ejemplo. */
function templateSVG({ entrada, parts, salida }) {
  const W = 720, H = 390, cx = W / 2;
  const tw = (s) => s.length * 8.2;
  const colW = (W - 60) / parts.length;
  const xs = parts.map((_, i) => 30 + colW * (i + 0.5));
  const ew = Math.max(160, tw(entrada) + 70);
  const sw = Math.max(180, tw(salida) + 50);
  const busY = 110, partY = 162, outTop = 322;

  let s = `<svg class="tp-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Plantilla: Entrada, Divide, Resuelve, Combina, Salida">
    <defs>
      <pattern id="tp-grid" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M18 0H0V18" fill="none" stroke="#e4dfd2" stroke-width="1"/></pattern>
      <marker id="tp-ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#263238"/></marker>
      <marker id="tp-ahc" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3" markerHeight="3" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#e8643a"/></marker>
    </defs>
    <rect width="${W}" height="${H}" rx="12" fill="#f8f5ee"/>
    <rect width="${W}" height="${H}" rx="12" fill="url(#tp-grid)"/>`;

  // Entrada
  s += cloudSVG(cx, 58, ew, 44, "#8a9f9f");
  s += `<text x="${cx}" y="63" class="tp-txt">${esc(entrada)}</text>`;
  s += `<text x="${cx - ew / 2 - 12}" y="63" class="tp-cap" text-anchor="end">Entrada</text>`;

  // DIVIDE / TRANSFORMA
  xs.forEach((x) => { s += `<path d="M${cx},80 V${busY} H${x} V${partY - 28}" class="tp-div" marker-end="url(#tp-ah)"/>`; });
  s += `<text x="${cx + 12}" y="${busY - 8}" class="tp-lbl">DIVIDE / TRANSFORMA</text>`;

  // Partes: subproblemas (RESUELVE) o partes que van directo a la salida
  let firstSub = true;
  parts.forEach((p, i) => {
    const x = xs[i];
    const tx = cx - sw / 2 + (sw * (i + 1)) / (parts.length + 1);
    if (p.type === "sub") {
      const w = Math.max(90, tw(p.in) + 40);
      s += cloudSVG(x, partY, w, 34, "#9db0b0");
      s += `<text x="${x}" y="${partY + 5}" class="tp-txt sm">${esc(p.in)}</text>`;
      s += `<rect x="${x - 6}" y="${partY + 20}" width="12" height="26" fill="#2f3b3b"/>`;
      s += `<path d="M${x - 14},${partY + 44} H${x + 14} L${x},${partY + 60} Z" fill="#2f3b3b"/>`;
      if (firstSub) { s += `<text x="${x + 20}" y="${partY + 46}" class="tp-lbl">RESUELVE</text>`; firstSub = false; }
      const bw = Math.max(70, tw(p.out) + 24);
      s += `<rect x="${x - bw / 2}" y="${partY + 66}" width="${bw}" height="30" rx="4" fill="#5d6b6b"/>`;
      s += `<text x="${x}" y="${partY + 86}" class="tp-txt sm">${esc(p.out)}</text>`;
      s += `<path d="M${x},${partY + 102} L${tx},${outTop - 10}" class="tp-comb" marker-end="url(#tp-ahc)"/>`;
    } else {
      const w = Math.max(40, tw(p.label) + 20);
      s += `<rect x="${x - w / 2}" y="${partY - 16}" width="${w}" height="30" rx="8" fill="#fff" stroke="#e8643a" stroke-width="2"/>`;
      s += `<text x="${x}" y="${partY + 4}" class="tp-txt dark">${esc(p.label)}</text>`;
      s += `<text x="${x + w / 2 + 6}" y="${partY + 4}" class="tp-cap">directo</text>`;
      s += `<path d="M${x},${partY + 20} L${tx},${outTop - 10}" class="tp-comb" marker-end="url(#tp-ahc)"/>`;
    }
  });

  // Salida
  s += `<rect x="${cx - sw / 2}" y="${outTop}" width="${sw}" height="40" rx="6" fill="#2c5c5c"/>`;
  s += `<text x="${cx}" y="${outTop + 26}" class="tp-txt">${esc(salida)}</text>`;
  s += `<text x="${cx - sw / 2 - 12}" y="${outTop + 26}" class="tp-cap" text-anchor="end">Salida</text>`;
  s += `<text x="${cx + sw / 2 + 12}" y="${outTop + 26}" class="tp-lbl">COMBINA</text>`;
  return s + "</svg>";
}

/** Tarjeta de la lección con la plantilla y un ejemplo del problema. */
function templateCard(example, caption) {
  return `
    <article class="card lesson-card">
      <h3>🧩 La plantilla de toda solución recursiva</h3>
      <div class="tp-grid">
        <div>
          <p>No hace falta imaginar todas las llamadas a la vez. Basta con seguir siempre la misma plantilla:</p>
          <ol class="tp-steps">
            <li><span class="pill in">Entrada</span> el problema que recibe la función.</li>
            <li><span class="pill divide">DIVIDE / TRANSFORMA</span> conviértelo en <strong>subproblemas más pequeños del mismo tipo</strong>. Lo que ya está resuelto va <strong>directo</strong> a la salida.</li>
            <li><span class="pill resuelve">RESUELVE 🎁</span> resuelve cada subproblema con una <strong>llamada recursiva</strong>. <em>Confía en la recursión</em>: asume que devuelve la respuesta correcta, sin rastrear lo que pasa adentro.</li>
            <li><span class="pill combina">COMBINA</span> junta los resultados para formar la <strong>Salida</strong>.</li>
          </ol>
          <p><span class="pill base">Caso base</span> si la entrada es tan pequeña que la respuesta es inmediata, se devuelve sin dividir. Así las llamadas terminan.</p>
          <p class="muted">Cada llamada recursiva repite este mismo esquema por dentro: así se forma el <strong>árbol de llamadas</strong>, que puedes ver abajo con el modo 🌀 Rastrear.</p>
        </div>
        <figure class="tp-figure">${templateSVG(example)}<figcaption>${caption}</figcaption></figure>
      </div>
    </article>`;
}

/** Tabla "la plantilla aplicada a este problema". */
function stageTable(rows) {
  return `<table class="stage-table">${rows.map(([cls, name, html]) =>
    `<tr><td><span class="pill ${cls}">${name}</span></td><td>${html}</td></tr>`).join("")}</table>`;
}

/* ---------- 4.3 Motor del visualizador: DIVIDE · RESUELVE · COMBINA ---------- */

const DC = {
  spec: null, input: null, root: null, nodes: [], steps: [], i: 0, timer: null,
  mode: "trust", stage: null, msg: "", flash: new Set(), glow: new Set(), focus: null,
  manual: [], // aperturas / cierres hechos por el usuario (se reaplican al retroceder)
};

/** Crea un nodo (una llamada) del árbol. */
function dcNode(fields) {
  const node = { id: DC.nodes.length, parts: [], ...fields };
  DC.nodes.push(node);
  return node;
}

function dcFinish(node, parent = null) {
  node.parent = parent;
  node.parts.forEach((p, k) => { p.k = k; });
  node.comb = node.parts.filter((p) => p.kind !== "pruned"); // partes que llegan a la salida
  node.subs = node.parts.filter((p) => p.kind === "sub").map((p) => p.node);
  node.subs.forEach((s) => dcFinish(s, node));
  node.count = 1 + node.subs.reduce((t, s) => t + s.count, 0);
}

const partOut = (p) => (p.kind === "direct" ? [p.value] : p.node.out);
const partKey = (node, p) => (p.kind === "sub" ? `in-${p.node.id}` : `part-${node.id}-${p.k}`);
const srcKey = (node, p) => (p.kind === "sub" ? `out-${p.node.id}` : `part-${node.id}-${p.k}`);

function isShown(node) {
  for (let p = node.parent; p; p = p.parent) if (!p.open) return false;
  return true;
}

/* --- Pasos --- */

function dcStep(stage, msg, f, extra = {}) {
  DC.steps.push({ stage, msg, f, flash: [], glow: [], focus: null, ...extra });
}

function dcEnterStep(node, isRoot, opens) {
  dcStep(isRoot ? null : "resuelve", DC.spec.msgEnter(node, isRoot),
    () => { node.vis = true; if (opens) node.open = true; },
    { flash: [`in-${node.id}`], focus: `in-${node.id}` });
}

function dcBaseStep(node) {
  dcStep("base", DC.spec.msgBase(node), () => { node.solved = true; },
    { flash: [`out-${node.id}`], focus: `out-${node.id}` });
}

function dcDivideStep(node) {
  dcStep("divide", DC.spec.msgDivide(node),
    () => { node.div = true; node.subs.forEach((s) => { s.vis = true; }); },
    { flash: node.parts.map((p) => partKey(node, p)) });
}

function dcCombineStep(node, k, acc) {
  const p = node.comb[k];
  const last = k === node.comb.length - 1;
  dcStep(p.kind === "direct" ? "directo" : "combina",
    DC.spec.msgCombine(node, p, acc, last, node === DC.root),
    () => { node.mk = k + 1; if (last) node.solved = true; },
    { glow: [srcKey(node, p)], flash: [`out-${node.id}`], focus: `out-${node.id}` });
}

/** 🎁 Confiar: la llamada principal divide, confía en sus llamadas recursivas y combina. */
function dcTrustSteps(root) {
  dcEnterStep(root, true, false);
  if (root.base) { dcBaseStep(root); return; }
  dcDivideStep(root);
  if (root.subs.length) {
    dcStep("resuelve", DC.spec.msgTrust(root), () => root.subs.forEach(dcComplete),
      { flash: root.subs.map((s) => `out-${s.id}`) });
  }
  let acc = [];
  root.comb.forEach((p, k) => { acc = acc.concat(partOut(p)); dcCombineStep(root, k, acc); });
}

/** 🌀 Rastrear: se entra en cada llamada en el orden real de ejecución. */
function dcTraceSteps(node, isRoot) {
  dcEnterStep(node, isRoot, true);
  if (node.base) { dcBaseStep(node); return; }
  dcDivideStep(node);
  let acc = [];
  node.comb.forEach((p, k) => {
    if (p.kind === "sub") dcTraceSteps(p.node, false);
    acc = acc.concat(partOut(p));
    dcCombineStep(node, k, acc);
  });
}

/** Deja una llamada (y todo lo que hay dentro) en su estado final. */
function dcComplete(node) {
  node.vis = true;
  node.solved = true;
  node.mk = node.comb.length;
  if (!node.base) { node.div = true; node.subs.forEach(dcComplete); }
}

/** Abrir una llamada: dentro está la misma plantilla. */
function dcExpand(node) {
  if (node.base || node.open || !node.vis) return false;
  node.open = true;
  if (!node.solved && !node.div) { node.div = true; node.subs.forEach((s) => { s.vis = true; }); }
  return true;
}

/** Cerrar una llamada: vuelve a ser una flecha RESUELVE en la que confiamos. */
function dcCollapse(node) {
  if (node === DC.root || node.base || !node.open) return false;
  node.open = false;
  return true;
}

/* --- Reproductor --- */

const DC_SPEEDS = { trust: [1700, 1200, 850, 550, 300], trace: [1000, 650, 420, 240, 110] };

function dcLoad(spec, input) {
  dcPause();
  DC.spec = spec;
  DC.input = input;
  DC.nodes = [];
  DC.root = spec.build(input);
  dcFinish(DC.root);
  DC.steps = [];
  DC.manual = [];
  if (DC.mode === "trust") dcTrustSteps(DC.root); else dcTraceSteps(DC.root, true);
  $("#viz-scrub").max = DC.steps.length;
  dcGo(1);
}

function dcResetState() {
  DC.nodes.forEach((n) => {
    n.vis = false; n.div = false; n.solved = false; n.mk = 0; n.open = n === DC.root;
  });
}

function dcShowStep(st) {
  DC.stage = st.stage;
  DC.msg = st.msg;
  DC.flash = new Set(st.flash);
  DC.glow = new Set(st.glow);
  DC.focus = st.focus;
  dcRender();
}

/** Ir a un paso: se reconstruye el estado desde el inicio (permite retroceder). */
function dcGo(target) {
  if (!DC.steps.length) return;
  target = Math.max(1, Math.min(target, DC.steps.length));
  dcResetState();
  for (let j = 0; j < target; j++) DC.steps[j].f();
  DC.manual.forEach(({ id, op }) => (op === "open" ? dcExpand(DC.nodes[id]) : dcCollapse(DC.nodes[id])));
  DC.i = target;
  dcShowStep(DC.steps[target - 1]);
}

function dcNext() {
  if (DC.i >= DC.steps.length) return false;
  const st = DC.steps[DC.i++];
  st.f();
  dcShowStep(st);
  return true;
}

function dcPlay() {
  if (!DC.steps.length) return;
  if (DC.i >= DC.steps.length) dcGo(1);
  $("#viz-play").textContent = "⏸";
  const tick = () => {
    if (!dcNext() || DC.i >= DC.steps.length) { dcPause(); return; }
    DC.timer = setTimeout(tick, DC_SPEEDS[DC.mode][+$("#viz-speed").value - 1]);
  };
  DC.timer = setTimeout(tick, DC_SPEEDS[DC.mode][+$("#viz-speed").value - 1]);
}

function dcPause() {
  clearTimeout(DC.timer);
  DC.timer = null;
  const b = $("#viz-play");
  if (b) b.textContent = "▶";
}

/* --- Dibujo --- */

function fx(key) {
  return `${DC.flash.has(key) ? "flash" : ""} ${DC.glow.has(key) ? "glow" : ""}`;
}

function dcOutInner(node) {
  const sp = DC.spec;
  if (node.out.length === 0) return `<span class="dc-empty">[ ]</span>`;
  let known = [];
  if (node.solved) known = node.out;
  else if (node.mk > 0) node.comb.slice(0, node.mk).forEach((p) => { known = known.concat(partOut(p)); });
  return known.map((v) => sp.itemHTML(v)).join("")
    + `<span class="dc-item slot">?</span>`.repeat(node.out.length - known.length);
}

function dcPartHTML(node, p) {
  if (p.kind === "sub") return dcNodeHTML(p.node);
  const key = `part-${node.id}-${p.k}`;
  if (p.kind === "direct") {
    return `<div class="dc-node dc-directcol">
      <div class="dc-direct ${fx(key)}" data-key="${key}">${DC.spec.itemHTML(p.value)}</div>
      <span class="dc-directlbl">directo</span></div>`;
  }
  return `<div class="dc-node"><div class="dc-pruned ${fx(key)}" data-key="${key}" title="${esc(p.why)}">✕ ${esc(p.label)}</div></div>`;
}

function dcNodeHTML(node) {
  const sp = DC.spec;
  const isRoot = node === DC.root;
  const opened = node.open && !isRoot && !node.base;
  let h = `<div class="dc-node ${opened ? "opened" : ""} ${isRoot ? "root" : ""}" data-id="${node.id}">`;

  // Entrada
  h += `<div class="dc-inwrap">`;
  h += `<div class="dc-cloud ${fx(`in-${node.id}`)} ${node.vis ? "" : "hid"}" data-key="in-${node.id}" title="${esc(sp.call(node))}">${sp.inputHTML(node)}</div>`;
  if (opened && node.vis) h += `<button class="dc-fold" data-close="${node.id}" title="Cerrar: volver a confiar">−</button>`;
  h += `</div>`;

  let showOut;
  if (node.base) {
    h += `<div class="dc-basearrow ${node.vis ? "" : "hid"}">caso base ↓</div>`;
    showOut = node.vis;
  } else if (node.open) {
    // DIVIDE: subproblemas y partes directas
    h += `<div class="dc-kids ${node.div ? "" : "hid"}">${node.parts.map((p) => dcPartHTML(node, p)).join("")}</div>`;
    showOut = node.div;
  } else {
    // RESUELVE: llamada cerrada en la que confiamos
    h += `<div class="dc-trust ${node.solved ? "" : "wait"} ${node.vis ? "" : "hid"}" data-open="${node.id}" data-key="trust-${node.id}" title="RESUELVE: clic para abrir esta llamada">
      <div class="shaft"></div><div class="head"></div><span class="gift">🎁</span>
      ${node.count > 1 ? `<span class="cnt">🌀${node.count}</span>` : ""}</div>`;
    showOut = node.vis;
  }

  // Salida
  h += `<div class="dc-out ${isRoot ? "root" : ""} ${node.solved ? "done" : ""} ${fx(`out-${node.id}`)} ${showOut ? "" : "hid"}" data-key="out-${node.id}">${dcOutInner(node)}</div>`;
  return h + "</div>";
}

function dcRender() {
  const canvas = $("#viz-canvas");
  if (!canvas || !DC.root) return;
  canvas.innerHTML = `<svg class="dc-links" id="dc-links"><defs>
      <marker id="dc-ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#263238"/></marker>
      <marker id="dc-ahp" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#d64545"/></marker>
      <marker id="dc-ahc" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="3.4" markerHeight="3.4" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#e8643a"/></marker>
    </defs></svg>` + dcNodeHTML(DC.root);
  dcDrawLinks();
  dcUpdateSide();
  dcScrollToFocus();
}

function dcDrawLinks() {
  const canvas = $("#viz-canvas");
  const base = canvas.getBoundingClientRect();
  const box = (key) => {
    const el = canvas.querySelector(`[data-key="${key}"]`);
    if (!el || el.classList.contains("hid")) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left - base.left + r.width / 2, top: r.top - base.top, bot: r.bottom - base.top, l: r.left - base.left, w: r.width, h: r.height };
  };
  let paths = "";
  for (const n of DC.nodes) {
    if (n.base || !n.open || !n.div || !n.vis || !isShown(n)) continue;
    const src = box(`in-${n.id}`);
    if (!src) continue;

    // DIVIDE / TRANSFORMA: líneas en ángulo recto hacia cada parte
    const yMid = src.bot + 15;
    n.parts.forEach((p) => {
      const t = box(partKey(n, p));
      if (!t) return;
      const pruned = p.kind === "pruned";
      paths += `<path d="M${src.x},${src.bot} V${yMid} H${t.x} V${t.top - 4}" class="ln-div ${pruned ? "pruned" : ""}" marker-end="url(#${pruned ? "dc-ahp" : "dc-ah"})"/>`;
    });
    if (n === DC.root) {
      paths += `<text x="${src.x + 10}" y="${yMid - 4}" class="lbl">${DC.spec.divideLabel}</text>`;
      const firstTrust = n.subs.map((s) => box(`trust-${s.id}`)).find(Boolean);
      if (firstTrust) paths += `<text x="${firstTrust.l + firstTrust.w + 6}" y="${firstTrust.top + firstTrust.h / 2 + 18}" class="lbl">RESUELVE</text>`;
    }

    // COMBINA: flechas gruesas hacia la salida
    const out = box(`out-${n.id}`);
    const done = n.solved ? n.comb.length : n.mk;
    if (!out || done === 0) continue;
    n.comb.slice(0, done).forEach((p, i) => {
      const s = box(srcKey(n, p));
      if (!s) return;
      const tx = out.l + (out.w * (i + 1)) / (n.comb.length + 1);
      const y0 = s.bot + 4, yEnd = out.top - 6, yBend = yEnd - 22;
      const d = yBend - y0 > 16 ? `M${s.x},${y0} V${yBend} L${tx},${yEnd}` : `M${s.x},${y0} L${tx},${yEnd}`;
      paths += `<path d="${d}" class="ln-comb ${DC.glow.has(srcKey(n, p)) ? "hot" : ""}" marker-end="url(#dc-ahc)"/>`;
    });
    if (n === DC.root) paths += `<text x="${out.l + out.w + 18}" y="${out.top + out.h / 2 + 4}" class="lbl">COMBINA</text>`;
  }
  $("#dc-links").insertAdjacentHTML("beforeend", paths);
}

function hlPseudo(t) {
  const e = t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const i = e.indexOf("#");
  const code = i >= 0 ? e.slice(0, i) : e;
  const com = i >= 0 ? `<span class="com">${e.slice(i)}</span>` : "";
  return code
    .replace(/"[^"]*"/g, (m) => `<span class="str">${m}</span>`)
    .replace(/\b(si no|si|para cada|en|devolver)\b/g, '<span class="kw">$1</span>')
    .replace(/\b(aplanar|completar)\b(?=\()/g, '<span class="fn">$1</span>') + com;
}

function dcUpdateSide() {
  const group = DC.stage === "directo" ? "combina" : DC.stage;
  ["divide", "resuelve", "combina", "base"].forEach((s) => $(`#st-${s}`).classList.toggle("on", group === s));
  $("#viz-code").innerHTML = DC.spec.code.map((l) => {
    const on = DC.stage && l.s === DC.stage ? `on-${group}` : "";
    return `<span class="ln ${on}">${hlPseudo(l.t)}</span>`;
  }).join("");
  $("#viz-msg").innerHTML = DC.msg;

  const shown = DC.nodes.filter((n) => n.vis && isShown(n) && (n.open || n.base)).length;
  $("#viz-calls").textContent = `${shown}/${DC.root.count}`;
  $("#viz-counter").textContent = `${DC.i} / ${DC.steps.length}`;
  $("#viz-scrub").value = DC.i;
  const atStart = DC.i <= 1, atEnd = DC.i >= DC.steps.length;
  $("#viz-first").disabled = $("#viz-prev").disabled = atStart;
  $("#viz-next").disabled = $("#viz-last").disabled = atEnd;
}

/** Mantiene a la vista lo que acaba de cambiar. */
function dcScrollToFocus() {
  if (!DC.focus) return;
  const wrap = $("#viz-wrap");
  const el = $(`[data-key="${DC.focus}"]`, $("#viz-canvas"));
  if (!el || !wrap) return;
  const r = el.getBoundingClientRect(), w = wrap.getBoundingClientRect();
  if (r.left < w.left || r.right > w.right || r.top < w.top || r.bottom > w.bottom) {
    wrap.scrollTo({
      left: wrap.scrollLeft + r.left - w.left - w.width / 2 + r.width / 2,
      top: wrap.scrollTop + r.top - w.top - w.height / 2 + r.height / 2,
      behavior: "smooth",
    });
  }
}

/* ---------- 4.4 El aplanador con la plantilla ---------- */

const FlattenSpec = {
  divideLabel: "DIVIDE",
  code: [
    { t: "aplanar(A):" },
    { t: "  si A está vacío: devolver []", s: "base" },
    { t: "  salida ← []" },
    { t: "  para cada x en A:      # DIVIDE", s: "divide" },
    { t: "    si x es número:" },
    { t: "      agregar x a salida # directo", s: "directo" },
    { t: "    si no:" },
    { t: "      R ← aplanar(x)     # 🎁", s: "resuelve" },
    { t: "      agregar R a salida # COMBINA", s: "combina" },
    { t: "  devolver salida" },
  ],
  build(input) {
    const make = (arr) => {
      const node = dcNode({ arr, base: arr.length === 0 });
      if (node.base) { node.out = []; return node; }
      node.parts = arr.map((el) => (Array.isArray(el) ? { kind: "sub", node: make(el) } : { kind: "direct", value: el }));
      node.out = [];
      node.parts.forEach((p) => { node.out = node.out.concat(partOut(p)); });
      return node;
    };
    return make(input);
  },
  call: (n) => `aplanar(${show(n.arr)})`,
  inputHTML: (n) => `<span class="dc-in-txt">${esc(show(n.arr, 60))}</span>`,
  itemHTML: (v) => `<span class="dc-item">${v}</span>`,

  msgEnter(n, isRoot) {
    return isRoot
      ? `Llamamos a <code>aplanar(${esc(show(n.arr, 60))})</code>. Esta es la <b>Entrada</b>.`
      : `<b>RESUELVE</b> 🎁: entramos en la llamada recursiva <code>aplanar(${esc(show(n.arr, 60))})</code>. Por dentro sigue la misma plantilla.`;
  },
  msgBase: () => `<b>Caso base</b>: el arreglo está vacío. No hay nada que dividir: devuelve <code>[]</code>.`,
  msgDivide(n) {
    const nums = n.parts.filter((p) => p.kind === "direct").map((p) => p.value);
    const subs = n.subs.map((s) => `<code>${esc(show(s.arr, 30))}</code>`);
    let m = `<b>DIVIDE</b>: separamos los ${n.arr.length} elementos. `;
    if (nums.length) m += `${nums.length === 1 ? "El número" : "Los números"} <b>${nums.join(", ")}</b> ya ${nums.length === 1 ? "está resuelto y va" : "están resueltos y van"} <b>directo</b> a la salida. `;
    m += subs.length
      ? `${subs.length === 1 ? "El sub-arreglo" : "Los sub-arreglos"} ${subs.join(", ")} ${subs.length === 1 ? "es un subproblema" : "son subproblemas"} más ${subs.length === 1 ? "pequeño" : "pequeños"}.`
      : "No hay sub-arreglos: no hace falta ninguna llamada recursiva.";
    return m;
  },
  msgTrust(n) {
    const list = n.subs.map((s) => `<code>aplanar(${esc(show(s.arr, 30))})</code> → <code>${esc(show(s.out, 40))}</code>`).join(", ");
    return `<b>RESUELVE</b> 🎁: confiamos en la recursión, sin mirar adentro: ${list}. Haz clic en una flecha 🎁 para abrir esa llamada.`;
  },
  msgCombine(n, p, acc, last, isRoot) {
    let m = p.kind === "direct"
      ? `<b>COMBINA</b>: el número <b>${p.value}</b> va directo a la salida → <code>${esc(show(acc))}</code>.`
      : `<b>COMBINA</b>: agregamos <code>${esc(show(p.node.out, 50))}</code>, lo que devolvió <code>aplanar(${esc(show(p.node.arr, 30))})</code> → <code>${esc(show(acc))}</code>.`;
    if (last) m += isRoot ? " ✅ Esa es la <b>Salida</b> final." : " Esta llamada termina y entrega su salida.";
    return m;
  },
};

/* ---------- 4.5 Los paréntesis con la plantilla ---------- */

const ParenSpec = {
  divideLabel: "TRANSFORMA",
  code: [
    { t: "completar(s, ab, ce):" },
    { t: "  si largo(s) = 2n: devolver [s]", s: "base" },
    { t: "  opciones ← []", s: "divide" },
    { t: "  si ab < n:  opciones += s+\"(\"", s: "divide" },
    { t: "  si ce < ab: opciones += s+\")\"", s: "divide" },
    { t: "  salida ← []" },
    { t: "  para cada t en opciones:" },
    { t: "    R ← completar(t, …)  # 🎁", s: "resuelve" },
    { t: "    agregar R a salida   # COMBINA", s: "combina" },
    { t: "  devolver salida" },
  ],
  build({ n, showPruned }) {
    this.n = n;
    const make = (s, a, c) => {
      const node = dcNode({ s, a, c, base: s.length === 2 * n });
      if (node.base) { node.out = [s]; return node; }
      if (a < n) node.parts.push({ kind: "sub", node: make(s + "(", a + 1, c) });
      else if (showPruned) node.parts.push({ kind: "pruned", label: `"${s}("`, why: `No se puede agregar "(": ya se abrieron los ${n}` });
      if (c < a) node.parts.push({ kind: "sub", node: make(s + ")", a, c + 1) });
      else if (showPruned) node.parts.push({ kind: "pruned", label: `"${s})"`, why: `No se puede agregar ")": cerrados (${c}) no es menor que abiertos (${a})` });
      node.out = [];
      node.parts.forEach((p) => { if (p.kind === "sub") node.out = node.out.concat(p.node.out); });
      return node;
    };
    return make("", 0, 0);
  },
  call: (n) => `completar("${n.s}", ${n.a}, ${n.c})`,
  inputHTML: (n) => `<span class="dc-in-txt">"${esc(n.s)}"</span><span class="dc-in-sub">ab=${n.a} · ce=${n.c}</span>`,
  itemHTML: (v) => `<span class="dc-item">${esc(v)}</span>`,

  msgEnter(node, isRoot) {
    return isRoot
      ? `Llamamos a <code>completar("", 0, 0)</code> con n = ${this.n}: ¿de cuántas formas se puede completar la cadena vacía? Esta es la <b>Entrada</b>.`
      : `<b>RESUELVE</b> 🎁: entramos en <code>${esc(this.call(node))}</code>. Por dentro sigue la misma plantilla.`;
  },
  msgBase(node) {
    return `<b>Caso base</b>: "${esc(node.s)}" ya tiene 2·n = ${2 * this.n} caracteres. No hay nada que transformar: devuelve <code>["${esc(node.s)}"]</code>.`;
  },
  msgDivide(node) {
    const { s, a, c } = node, n = this.n;
    const open = a < n ? `<b>"("</b> sí (abiertos ${a} &lt; ${n})` : `<b>"("</b> no (ya hay ${n} abiertos) ✕`;
    const close = c < a ? `<b>")"</b> sí (cerrados ${c} &lt; abiertos ${a})` : `<b>")"</b> no (cerrados ${c} no es menor que abiertos ${a}) ✕`;
    const k = node.subs.length;
    return `<b>TRANSFORMA</b>: desde "${esc(s)}" probamos agregar un carácter: ${open}; ${close}. → ${k} subproblema${k === 1 ? "" : "s"}.`;
  },
  msgTrust(node) {
    const list = node.subs.map((s) => `<code>completar("${esc(s.s)}")</code> → ${s.out.length} cadena${s.out.length === 1 ? "" : "s"}`).join(", ");
    return `<b>RESUELVE</b> 🎁: confiamos en que cada llamada devuelve todas sus formas de terminar: ${list}. Haz clic en una flecha 🎁 para abrir una.`;
  },
  msgCombine(node, p, acc, last, isRoot) {
    const k = p.node.out.length;
    let m = `<b>COMBINA</b>: agregamos ${k === 1 ? "la cadena" : `las ${k} cadenas`} de <code>completar("${esc(p.node.s)}")</code> a la salida → ${acc.length} en total.`;
    if (last) m += isRoot ? ` ✅ Esas son todas las combinaciones para n = ${this.n}.` : " Esta llamada termina y entrega su lista.";
    return m;
  },
};

/* ===================== 5. EJERCICIOS ===================== */

/** Solución de referencia del ejercicio 2 (para calcular resultados esperados). */
function refParentesis(n) {
  const res = [];
  const go = (s, o, c) => {
    if (s.length === 2 * n) { res.push(s); return; }
    if (o < n) go(s + "(", o + 1, c);
    if (c < o) go(s + ")", o, c + 1);
  };
  go("", 0, 0);
  return res;
}

function refAplanar(arr) {
  const out = [];
  for (const el of arr) Array.isArray(el) ? out.push(...refAplanar(el)) : out.push(el);
  return out;
}

/** Números de Catalan calculados con programación dinámica (tabulación). */
function catalanDP(max) {
  const C = [1];
  for (let i = 1; i <= max; i++) {
    C[i] = 0;
    for (let j = 0; j < i; j++) C[i] += C[j] * C[i - 1 - j];
  }
  return C;
}

/** Tarjeta de preguntas de comprobación. */
function quizHTML(questions) {
  return `
    <article class="card lesson-card quiz">
      <h3>✅ Comprueba lo que aprendiste</h3>
      ${questions.map(({ q, options, correct, explain }, qi) => `
        <div class="quiz-q" data-correct="${correct}">
          <p><b>${qi + 1}.</b> ${q}</p>
          <div class="quiz-options">
            ${options.map((o, i) => `<button class="quiz-opt" data-i="${i}">${o}</button>`).join("")}
          </div>
          <div class="quiz-feedback hidden" data-explain="${esc(explain)}"></div>
        </div>`).join("")}
    </article>`;
}

const EXERCISES = [
  /* ------------------------------------------------------------------
     EJERCICIO 1
     ------------------------------------------------------------------ */
  {
    id: "aplanar",
    num: 1,
    title: "Aplanador de arreglos anidados",
    subtitle: "Array Flattener · Recursión",
    tags: [{ text: "Recursión" }, { text: "Fácil", cls: "easy" }],
    summary: "Convierte un arreglo con niveles de anidación desconocidos en un arreglo plano de un solo nivel.",
    fnName: "aplanar",
    forbidFlat: true,

    lesson: () => `
      ${templateCard(
        {
          entrada: "[1, [2, 3], 4, [5]]",
          parts: [
            { type: "direct", label: "1" },
            { type: "sub", in: "[2, 3]", out: "[2, 3]" },
            { type: "direct", label: "4" },
            { type: "sub", in: "[5]", out: "[5]" },
          ],
          salida: "[1, 2, 3, 4, 5]",
        },
        "Ejemplo: <code>aplanar([1, [2, 3], 4, [5]])</code>"
      )}
      <article class="card lesson-card">
        <h3>📦 La plantilla aplicada a este problema</h3>
        ${stageTable([
          ["in", "Entrada", "Un arreglo con números y sub-arreglos, por ejemplo <code>[1, [2, 3], 4]</code>."],
          ["base", "Caso base", "Un arreglo vacío <code>[]</code> ya está aplanado: se devuelve <code>[]</code>."],
          ["divide", "DIVIDE", "Separar los elementos. Cada <strong>número</strong> ya está resuelto y va <strong>directo</strong> a la salida; cada <strong>sub-arreglo</strong> es un subproblema más pequeño."],
          ["resuelve", "RESUELVE 🎁", "Llamar a <code>aplanar(subArreglo)</code> y confiar en que devuelve su versión plana, sin importar qué tan profundo sea."],
          ["combina", "COMBINA", "Juntar, en el orden original, los números y los arreglos que devolvieron las llamadas."],
          ["in", "Salida", "Un arreglo de un solo nivel."],
        ])}
        <p class="note">💡 En JavaScript, <code>Array.isArray(x)</code> te dice si <code>x</code> es un subproblema. Para agregar un arreglo completo a la salida puedes usar <code>salida.push(...otroArreglo)</code>.</p>
        <p class="muted">⏱ Complejidad: <strong>O(N)</strong>, donde N es la cantidad total de elementos: cada uno se visita una sola vez.</p>
      </article>
      ${quizHTML([
        {
          q: "En <code>aplanar([1, [2, 3], 4])</code>, después de DIVIDE, ¿qué partes necesitan una llamada recursiva (RESUELVE)?",
          options: ["Solo <code>[2, 3]</code>", "<code>1</code> y <code>4</code>", "Las tres partes"],
          correct: 0,
          explain: "Los números ya están resueltos y van directo a la salida; solo el sub-arreglo <code>[2, 3]</code> es un subproblema.",
        },
        {
          q: "Confía en la recursión: si <code>aplanar([2, [3]])</code> devuelve <code>[2, 3]</code>, ¿qué hace COMBINA en <code>aplanar([1, [2, [3]]])</code>?",
          options: ["Une 1 con [2, 3] en orden → [1, 2, 3]", "Vuelve a recorrer [2, [3]] por dentro", "Ordena los números de menor a mayor"],
          correct: 0,
          explain: "COMBINA solo junta los resultados: no necesita saber cómo se resolvió el subproblema por dentro.",
        },
      ])}`,

    viz: {
      spec: FlattenSpec,
      inputHTML: `
        <input type="text" class="text-input mono" id="viz-arr" value="[1, [2, [3, 4]], 5]" aria-label="Arreglo a visualizar">
        <button class="btn primary small" id="viz-go">Visualizar</button>
        <div class="preset-chips">
          <span class="chip" data-preset="[1, [2, [3, 4]], 5]">[1, [2, [3, 4]], 5]</span>
          <span class="chip" data-preset="[[1, 2], 3, [4, [5]]]">[[1, 2], 3, [4, [5]]]</span>
          <span class="chip" data-preset="[[[7]], [], 8]">[[[7]], [], 8]</span>
        </div>`,
      bind(root, run) {
        $$(".chip", root).forEach((c) => c.addEventListener("click", () => { $("#viz-arr").value = c.dataset.preset; run(); }));
        $("#viz-arr").addEventListener("keydown", (e) => { if (e.key === "Enter") run(); });
      },
      read() {
        const r = parseNestedInput($("#viz-arr").value);
        if (r.error) return r;
        const st = nestedStats(r.value);
        if (st.count > 20 || st.maxDepth > 5) return { error: "Para visualizar usa un arreglo pequeño (máx. 20 elementos y 5 niveles)." };
        return r;
      },
    },

    statement: `
      <h3>Ejercicio 1 · Aplanador de arreglos anidados</h3>
      <p>En el desarrollo web es muy común recibir datos de una API con <strong>listas dentro de otras listas</strong> a profundidades desconocidas.</p>
      <p>Escribe una <strong>función recursiva</strong> <code>aplanar(arr)</code> que tome un arreglo con múltiples niveles de anidación y devuelva un único arreglo plano de un solo nivel.</p>
      <div class="io">
        <b>Entrada</b><span>Un arreglo con números enteros y otros sub-arreglos anidados.</span>
        <b>Salida</b><span>Un arreglo unidimensional con todos los números en el mismo orden.</span>
      </div>
      <h4>Sigue la plantilla</h4>
      <div class="io">
        <b>Caso base</b><span>arreglo vacío → <code>[]</code></span>
        <b>DIVIDE</b><span>separa los elementos: números directo, sub-arreglos como subproblemas</span>
        <b>RESUELVE 🎁</b><span><code>aplanar(subArreglo)</code></span>
        <b>COMBINA</b><span>une todo en orden en la salida</span>
      </div>
      <h4>Ejemplos</h4>
<pre class="code">${highlight(`aplanar([1, [2, [3, [4]], 5]])
// → [1, 2, 3, 4, 5]

aplanar([[1, 2], [3, [4, [5, [6]]]]])
// → [1, 2, 3, 4, 5, 6]

aplanar([])
// → []`)}</pre>
      <h4>Restricciones</h4>
      <ul class="restrictions">
        <li>No uses los métodos nativos <code>.flat()</code> ni <code>.flatMap()</code>.</li>
        <li>La solución debe ser <strong>recursiva</strong>.</li>
        <li>Respeta el orden original de los números.</li>
      </ul>`,

    starter: `/**
 * Aplana un arreglo con cualquier nivel de anidación.
 * @param {Array} arr - Ej: [1, [2, [3, 4]], 5]
 * @returns {number[]} - Ej: [1, 2, 3, 4, 5]
 */
function aplanar(arr) {
  // CASO BASE: ¿cuándo la respuesta es inmediata?

  const salida = [];

  // DIVIDE: recorre los elementos de arr
  //   - un número va directo a la salida
  //   - un sub-arreglo es un subproblema:
  //       RESUELVE con una llamada recursiva (confía en ella 🎁)
  //       y COMBINA su resultado con la salida

  return salida;
}
`,

    solution: `function aplanar(arr) {
  // CASO BASE: un arreglo vacío ya está aplanado
  if (arr.length === 0) return [];

  const salida = [];

  // DIVIDE: separamos los elementos
  for (const x of arr) {
    if (Array.isArray(x)) {
      const plano = aplanar(x);   // RESUELVE: confiamos en la recursión
      salida.push(...plano);      // COMBINA
    } else {
      salida.push(x);             // directo a la salida
    }
  }

  return salida;
}`,

    hints: [
      "<b>DIVIDE</b>: recorre <code>arr</code> con <code>for (const x of arr)</code>. Con <code>Array.isArray(x)</code> sabes si <code>x</code> es un subproblema (sub-arreglo) o un número.",
      "Un número ya está resuelto: va <b>directo</b> a la salida con <code>salida.push(x)</code>.",
      "Un sub-arreglo: <b>RESUELVE</b> con <code>const plano = aplanar(x)</code> (confía en que devuelve el arreglo plano) y <b>COMBINA</b> con <code>salida.push(...plano)</code>. No olvides <code>return salida</code>.",
    ],

    tests: [
      { input: [1, [2, [3, [4]], 5]], label: "Ejemplo del enunciado" },
      { input: [[1, 2], [3, [4, [5, [6]]]]], label: "Varios niveles" },
      { input: [], label: "Arreglo vacío" },
      { input: [1, 2, 3], label: "Ya está plano" },
      { input: [[[[[[[42]]]]]]], label: "Anidación muy profunda" },
      { input: [[], [[]], [1, []], [[2]]], label: "Sub-arreglos vacíos" },
      { input: [0, [-1, [2, [-3]]], 4], label: "Ceros y negativos" },
      { input: [[1, [2]], 3, [[4, 5], [6, [7, [8, 9]]]], 10], label: "Caso grande" },
    ].map((t) => ({ ...t, expected: refAplanar(t.input) })),

    formatInput: (input) => `aplanar(${show(input)})`,
    check: (out, expected) => Array.isArray(out) && JSON.stringify(out) === JSON.stringify(expected),
    reference: refAplanar,

    custom: {
      placeholder: "[1, [2, [3]], 4]",
      defaultValue: "[1, [2, [3]], 4]",
      parse: parseNestedInput,
    },
  },

  /* ------------------------------------------------------------------
     EJERCICIO 2
     ------------------------------------------------------------------ */
  {
    id: "parentesis",
    num: 2,
    title: "Generador de paréntesis balanceados",
    subtitle: "Recursión con backtracking",
    tags: [{ text: "Backtracking" }, { text: "Programación dinámica" }, { text: "Media", cls: "medium" }],
    summary: "Genera todas las combinaciones de n pares de paréntesis correctamente abiertos y cerrados.",
    fnName: "generarParentesis",
    forbidFlat: false,

    lesson: () => {
      const C = catalanDP(8);
      return `
      ${templateCard(
        {
          entrada: 'completar("(", 1, 0)',
          parts: [
            { type: "sub", in: '"(("', out: '["(())"]' },
            { type: "sub", in: '"()"', out: '["()()"]' },
          ],
          salida: '["(())", "()()"]',
        },
        "Ejemplo con n = 2: ¿de cuántas formas se puede completar <code>\"(\"</code>?"
      )}
      <article class="card lesson-card">
        <h3>🔤 La plantilla aplicada a este problema</h3>
        <p>Construimos la cadena de izquierda a derecha con una función auxiliar <code>completar(actual, abiertos, cerrados)</code> que devuelve <strong>todas las formas de terminar</strong> <code>actual</code>. Así, <code>generarParentesis(n)</code> es simplemente <code>completar("", 0, 0)</code>.</p>
        ${stageTable([
          ["in", "Entrada", "La cadena a medio construir y cuántos <code>\"(\"</code> y <code>\")\"</code> tiene."],
          ["base", "Caso base", "Si la cadena mide <code>2·n</code>, está completa: se devuelve <code>[actual]</code>."],
          ["divide", "TRANSFORMA", "Agregar un carácter: <code>actual + \"(\"</code> si <code>abiertos &lt; n</code>, y <code>actual + \")\"</code> si <code>cerrados &lt; abiertos</code>. Las opciones que no cumplen se <strong>podan</strong> ✕ (backtracking)."],
          ["resuelve", "RESUELVE 🎁", "Llamar a <code>completar(...)</code> con cada subproblema y confiar en que devuelve todas sus formas de terminar."],
          ["combina", "COMBINA", "Juntar las listas de los subproblemas en una sola lista."],
          ["in", "Salida", "La lista de cadenas válidas."],
        ])}
        <p class="note">💡 Como las cadenas son inmutables, <code>actual + "("</code> crea una cadena nueva: al volver de la llamada, <code>actual</code> sigue igual y se puede probar la otra opción (el retroceso es automático).</p>
        <div class="note dp">
          <strong>🔗 Conexión con programación dinámica:</strong> ¿cuántas combinaciones hay? Es el <strong>número de Catalan</strong> C(n).
          Toda combinación se escribe como <code>"(" A ")" B</code>, donde A tiene i pares y B tiene n−1−i pares, por lo que
          <code>C(n) = Σ C(i) · C(n−1−i)</code> con <code>C(0) = 1</code>. Reutilizando los valores ya calculados (tabulación):
          <table class="catalan-table">
            <tr><th>n</th>${C.map((_, i) => `<th>${i}</th>`).join("")}</tr>
            <tr><th>C(n)</th>${C.map((v) => `<td>${v}</td>`).join("")}</tr>
          </table>
          Úsalo para comprobar que tu función devuelve la cantidad correcta.
        </div>
      </article>
      ${quizHTML([
        {
          q: 'Con <code>n = 2</code>, ¿qué subproblemas genera TRANSFORMA desde <code>completar("()", 1, 1)</code>?',
          options: ['Solo <code>"()("</code>', 'Solo <code>"())"</code>', "Los dos"],
          correct: 0,
          explain: 'abiertos = 1 &lt; 2, así que <code>"("</code> está permitido. cerrados = 1 no es menor que abiertos = 1, así que <code>")"</code> se poda.',
        },
        {
          q: 'Con <code>n = 2</code>: <code>completar("((", 2, 0)</code> devuelve <code>["(())"]</code> y <code>completar("()", 1, 1)</code> devuelve <code>["()()"]</code>. ¿Qué devuelve <code>completar("(", 1, 0)</code>?',
          options: ['<code>["(())", "()()"]</code>', '<code>["(())"]</code>', '<code>["(", "(())", "()()"]</code>'],
          correct: 0,
          explain: "Confía en la recursión: COMBINA solo junta las listas de sus dos subproblemas.",
        },
      ])}`;
    },

    viz: {
      spec: ParenSpec,
      inputHTML: `
        <label class="checkbox">n =
          <select class="text-input" id="viz-n">
            <option value="1">1</option><option value="2">2</option>
            <option value="3" selected>3</option><option value="4">4</option>
          </select>
        </label>
        <label class="checkbox"><input type="checkbox" id="viz-pruned" checked> Mostrar ramas podadas</label>
        <button class="btn primary small" id="viz-go">Visualizar</button>`,
      bind() {
        $("#viz-n").addEventListener("change", runVisualization);
        $("#viz-pruned").addEventListener("change", runVisualization);
      },
      read() {
        return { value: { n: +$("#viz-n").value, showPruned: $("#viz-pruned").checked } };
      },
    },

    statement: `
      <h3>Ejercicio 2 · Paréntesis balanceados</h3>
      <p>Dado un número entero positivo <code>n</code>, escribe una <strong>función recursiva</strong> <code>generarParentesis(n)</code> que genere todas las combinaciones posibles de <code>n</code> pares de paréntesis que estén correctamente abiertos y cerrados.</p>
      <div class="io">
        <b>Entrada</b><span>Un número entero <code>n</code> (1 ≤ n ≤ 8).</span>
        <b>Salida</b><span>Un arreglo de cadenas (strings) con todas las combinaciones válidas.</span>
      </div>
      <h4>Sigue la plantilla</h4>
      <p>Usa una función auxiliar <code>completar(actual, abiertos, cerrados)</code> que devuelva la lista de formas de terminar <code>actual</code>:</p>
      <div class="io">
        <b>Caso base</b><span>largo <code>2·n</code> → <code>[actual]</code></span>
        <b>TRANSFORMA</b><span><code>actual + "("</code> y/o <code>actual + ")"</code>, según las reglas</span>
        <b>RESUELVE 🎁</b><span><code>completar(...)</code> de cada subproblema</span>
        <b>COMBINA</b><span>junta las listas en una sola</span>
      </div>
      <h4>Ejemplos</h4>
<pre class="code">${highlight(`generarParentesis(1)
// → ["()"]

generarParentesis(3)
// → ["((()))", "(()())", "(())()", "()(())", "()()()"]`)}</pre>
      <h4>Restricciones</h4>
      <ul class="restrictions">
        <li>La solución debe ser <strong>recursiva</strong>.</li>
        <li>No debe haber combinaciones repetidas.</li>
        <li>El orden del arreglo no importa.</li>
      </ul>`,

    starter: `/**
 * Genera todas las combinaciones de n pares de paréntesis balanceados.
 * @param {number} n - Cantidad de pares (1 <= n <= 8)
 * @returns {string[]} - Ej: n = 2 → ["(())", "()()"]
 */
function generarParentesis(n) {
  // Devuelve todas las formas de completar "actual" hasta tener 2·n caracteres
  function completar(actual, abiertos, cerrados) {
    // CASO BASE: ¿la cadena ya está completa?

    // DIVIDE / TRANSFORMA: ¿qué carácter se puede agregar?

    // RESUELVE (confía en la recursión 🎁) y COMBINA los resultados

  }

  return completar("", 0, 0);
}
`,

    solution: `function generarParentesis(n) {
  // Devuelve todas las formas de completar "actual" hasta tener 2·n caracteres
  function completar(actual, abiertos, cerrados) {
    // CASO BASE: la cadena ya está completa
    if (actual.length === 2 * n) return [actual];

    // DIVIDE / TRANSFORMA: subproblemas con un carácter más
    const subproblemas = [];
    if (abiertos < n) subproblemas.push([actual + "(", abiertos + 1, cerrados]);
    if (cerrados < abiertos) subproblemas.push([actual + ")", abiertos, cerrados + 1]);

    const salida = [];
    for (const [s, a, c] of subproblemas) {
      const resultado = completar(s, a, c); // RESUELVE: confiamos en la recursión
      salida.push(...resultado);            // COMBINA
    }
    return salida;
  }

  return completar("", 0, 0);
}`,

    hints: [
      "<b>Caso base</b>: si <code>actual.length === 2 * n</code>, la cadena está completa: devuelve <code>[actual]</code> (una lista con una sola cadena).",
      "<b>TRANSFORMA</b>: los subproblemas son <code>actual + \"(\"</code> (si <code>abiertos &lt; n</code>) y <code>actual + \")\"</code> (si <code>cerrados &lt; abiertos</code>).",
      "<b>RESUELVE y COMBINA</b>: crea <code>const salida = []</code>; para cada subproblema llama a <code>completar(...)</code> y agrega su resultado con <code>salida.push(...resultado)</code>. Al final, <code>return salida</code>.",
    ],

    tests: [1, 2, 3, 4, 5, 6, 8].map((n) => ({ input: n, label: `n = ${n}`, expected: refParentesis(n) })),

    formatInput: (n) => `generarParentesis(${n})`,
    check: (out, expected) => {
      if (!Array.isArray(out) || out.length !== expected.length) return false;
      const a = [...out].sort();
      const b = [...expected].sort();
      return a.every((v, i) => v === b[i]);
    },
    reference: refParentesis,
    describeOutput: (out) => Array.isArray(out) && out.length > 14
      ? `${out.length} combinaciones: ${show(out.slice(0, 6))} …`
      : show(out),

    custom: {
      placeholder: "Un número entre 1 y 8",
      defaultValue: "3",
      parse(text) {
        const n = Number(text.trim());
        if (!Number.isInteger(n) || n < 1 || n > 8) return { error: "Ingresa un número entero entre 1 y 8." };
        return { value: n };
      },
    },
  },
];

/* ===================== 6. INTERFAZ ===================== */

let current = null; // ejercicio abierto

/* ---------- 6.1 Inicio ---------- */

function renderHome() {
  $("#exercise-cards").innerHTML = EXERCISES.map((ex) => {
    const p = Progress.get(ex.id);
    const status = p.solved
      ? `<span class="status solved">✓ Resuelto</span>`
      : p.lessonDone
        ? `<span class="status learned">Lección vista</span>`
        : `<span class="status">Nuevo</span>`;
    return `
      <a class="ex-card" href="#/ejercicio/${ex.id}">
        <div class="ex-card-top"><span class="ex-card-num">Ejercicio ${ex.num}</span>${status}</div>
        <h3>${ex.title}</h3>
        <p>${ex.summary}</p>
        <div class="tags">${ex.tags.map((t) => `<span class="tag ${t.cls || ""}">${t.text}</span>`).join("")}</div>
        <span class="go">${p.solved ? "Repasar" : p.lessonDone ? "Continuar" : "Comenzar"} →</span>
      </a>`;
  }).join("");
}

function updateGlobalProgress() {
  const solved = EXERCISES.filter((ex) => Progress.get(ex.id).solved).length;
  $("#progress-text").textContent = `${solved} / ${EXERCISES.length} resueltos`;
  $("#progress-fill").style.width = `${(solved / EXERCISES.length) * 100}%`;
}

/* ---------- 6.2 Pestañas ---------- */

function setTab(tab) {
  const p = Progress.get(current.id);
  if (tab === "practice" && !p.lessonDone) {
    toast("Primero revisa la lección y pulsa “Entendido” 🙂");
    return;
  }
  $$(".step-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  $("#tab-learn").classList.toggle("hidden", tab !== "learn");
  $("#tab-practice").classList.toggle("hidden", tab !== "practice");
  if (tab === "practice") {
    dcPause();
    if (current.type !== "interactive") updateGutter();
  } else {
    dcRender(); // las flechas se calculan con el diagrama visible
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function updateTabsState() {
  const p = Progress.get(current.id);
  const btn = $("#tab-btn-practice");
  btn.classList.toggle("locked", !p.lessonDone);
  $("#practice-lock").classList.toggle("hidden", p.lessonDone);
  $('.step-tab[data-tab="learn"]').classList.toggle("done", p.lessonDone);
  btn.classList.toggle("done", p.solved);
}

/* ---------- 6.3 Controles del visualizador ---------- */

const MODE_HELP = {
  trust: "🎁 <b>Confiar</b>: solo se ejecuta la llamada principal. Cada llamada recursiva es una flecha RESUELVE que entrega su resultado; haz clic en una para abrirla.",
  trace: "🌀 <b>Rastrear</b>: se abren todas las llamadas, en el orden en que la computadora las ejecuta.",
};

function setMode(mode) {
  DC.mode = mode;
  $$("#viz-mode button").forEach((b) => b.classList.toggle("on", b.dataset.v === mode));
  $("#viz-mode-help").innerHTML = MODE_HELP[mode];
}

function initVizControls() {
  $("#viz-first").addEventListener("click", () => { dcPause(); dcGo(1); });
  $("#viz-prev").addEventListener("click", () => { dcPause(); dcGo(DC.i - 1); });
  $("#viz-next").addEventListener("click", () => { dcPause(); dcNext(); });
  $("#viz-last").addEventListener("click", () => { dcPause(); dcGo(DC.steps.length); });
  $("#viz-play").addEventListener("click", () => (DC.timer ? dcPause() : dcPlay()));
  $("#viz-scrub").addEventListener("input", (e) => { dcPause(); dcGo(+e.target.value); });
  $("#viz-speed").addEventListener("input", () => { if (DC.timer) { dcPause(); dcPlay(); } });

  $("#viz-mode").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || b.dataset.v === DC.mode) return;
    setMode(b.dataset.v);
    if (DC.spec) dcLoad(DC.spec, DC.input);
  });

  $("#viz-expand").addEventListener("click", () => {
    let changed = true;
    while (changed) { // abrir de arriba hacia abajo hasta que no quede nada cerrado a la vista
      changed = false;
      for (const n of DC.nodes) {
        if (isShown(n) && dcExpand(n)) { DC.manual.push({ id: n.id, op: "open" }); changed = true; }
      }
    }
    dcPause();
    DC.flash = new Set();
    DC.glow = new Set();
    dcRender();
  });

  $("#viz-collapse").addEventListener("click", () => {
    DC.nodes.forEach((n) => { if (dcCollapse(n)) DC.manual.push({ id: n.id, op: "close" }); });
    dcPause();
    DC.flash = new Set();
    DC.glow = new Set();
    dcRender();
  });

  // Abrir / cerrar una llamada haciendo clic en el diagrama
  $("#viz-canvas").addEventListener("click", (e) => {
    const o = e.target.closest("[data-open]");
    if (o) {
      const n = DC.nodes[+o.dataset.open];
      if (dcExpand(n)) {
        DC.manual.push({ id: n.id, op: "open" });
        dcPause();
        DC.flash = new Set(n.parts.map((p) => partKey(n, p)));
        DC.glow = new Set();
        DC.focus = `in-${n.id}`;
        dcRender();
      }
      return;
    }
    const c = e.target.closest("[data-close]");
    if (c) {
      const n = DC.nodes[+c.dataset.close];
      if (dcCollapse(n)) {
        DC.manual.push({ id: n.id, op: "close" });
        dcPause();
        DC.flash = new Set([`out-${n.id}`]);
        DC.glow = new Set();
        dcRender();
      }
    }
  });

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (current && !$("#tab-learn").classList.contains("hidden")) dcRender(); }, 120);
  });

  setMode(DC.mode);
}

function runVisualization() {
  const viz = current.viz;
  const r = viz.read();
  const errBox = $("#viz-error");
  if (r.error) {
    errBox.textContent = r.error;
    errBox.classList.remove("hidden");
    return;
  }
  errBox.classList.add("hidden");
  dcLoad(viz.spec, r.value);
}

/* ---------- 6.4 Lección ---------- */

function renderLesson(ex) {
  $("#lesson-content").innerHTML = ex.lesson();

  // Preguntas de comprobación
  $$(".quiz-q", $("#lesson-content")).forEach((qBox) => {
    const correct = +qBox.dataset.correct;
    const fb = $(".quiz-feedback", qBox);
    $$(".quiz-opt", qBox).forEach((btn) => btn.addEventListener("click", () => {
      $$(".quiz-opt", qBox).forEach((b) => b.classList.remove("right", "wrong"));
      const ok = +btn.dataset.i === correct;
      btn.classList.add(ok ? "right" : "wrong");
      fb.innerHTML = ok
        ? `🎉 ¡Correcto! ${fb.dataset.explain}`
        : "Mmm, no exactamente. Piensa en las etapas de la plantilla e inténtalo otra vez.";
      fb.classList.remove("hidden");
    }));
  });

  // Visualizador (solo en los ejercicios de código)
  $(".visualizer").classList.toggle("hidden", !ex.viz);
  if (ex.viz) {
    const inputBox = $("#viz-input");
    inputBox.innerHTML = ex.viz.inputHTML;
    ex.viz.bind(inputBox, runVisualization);
    $("#viz-go").addEventListener("click", runVisualization);
    runVisualization();
  } else {
    dcPause();
    DC.root = null;
  }

  $("#btn-understood").textContent = Progress.get(ex.id).lessonDone
    ? "Ir al ejercicio →"
    : "Entendido, ¡ir al ejercicio! →";
}

/* ---------- 6.5 Práctica ---------- */

const codeEl = () => $("#code");

function updateGutter() {
  const lines = codeEl().value.split("\n").length;
  $("#gutter").innerHTML = Array.from({ length: lines }, (_, i) => i + 1).join("<br>");
  $("#gutter").scrollTop = codeEl().scrollTop;
}

function renderPractice(ex) {
  const p = Progress.get(ex.id);
  $("#statement").innerHTML = ex.statement;
  codeEl().value = p.code ?? ex.starter;
  updateGutter();

  // Pistas ya vistas
  $("#hints").innerHTML = "";
  for (let i = 0; i < p.hints; i++) addHint(ex, i);
  updateHintButton(ex);

  $("#solution-box").classList.add("hidden");
  $("#results").innerHTML = `<p class="muted">Ejecuta las pruebas para ver si tu solución es correcta.</p>`;
  $("#console-box").classList.add("hidden");

  $("#custom-input").value = ex.custom.defaultValue;
  $("#custom-input").placeholder = ex.custom.placeholder;
  $("#custom-out").innerHTML = "";
}

function addHint(ex, i) {
  const div = document.createElement("div");
  div.className = "hint";
  div.innerHTML = `<b>Pista ${i + 1} de ${ex.hints.length}:</b> ${ex.hints[i]}`;
  $("#hints").appendChild(div);
}

function updateHintButton(ex) {
  const shown = Progress.get(ex.id).hints;
  const btn = $("#btn-hint");
  btn.disabled = shown >= ex.hints.length;
  btn.textContent = shown >= ex.hints.length ? "💡 Sin más pistas" : `💡 Pista (${shown}/${ex.hints.length})`;
}

function initEditor() {
  const ta = codeEl();
  ta.addEventListener("input", () => {
    updateGutter();
    if (current) Progress.set(current.id, { code: ta.value });
  });
  ta.addEventListener("scroll", () => { $("#gutter").scrollTop = ta.scrollTop; });
  ta.addEventListener("keydown", (e) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const { selectionStart: s, selectionEnd: end } = ta;
      ta.setRangeText("  ", s, end, "end");
      ta.dispatchEvent(new Event("input"));
    } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      runTests();
    } else if (e.key === "Enter") {
      // Mantener la sangría de la línea actual
      e.preventDefault();
      const s = ta.selectionStart;
      const lineStart = ta.value.lastIndexOf("\n", s - 1) + 1;
      const indent = ta.value.slice(lineStart, s).match(/^\s*/)[0];
      const extra = /[{([]\s*$/.test(ta.value.slice(lineStart, s)) ? "  " : "";
      ta.setRangeText("\n" + indent + extra, s, ta.selectionEnd, "end");
      ta.dispatchEvent(new Event("input"));
    }
  });

  $("#btn-run").addEventListener("click", runTests);

  $("#btn-hint").addEventListener("click", () => {
    const p = Progress.get(current.id);
    if (p.hints >= current.hints.length) return;
    addHint(current, p.hints);
    Progress.set(current.id, { hints: p.hints + 1 });
    updateHintButton(current);
  });

  $("#btn-reset").addEventListener("click", () => {
    if (!confirm("¿Reiniciar el editor? Se perderá tu código actual.")) return;
    ta.value = current.starter;
    ta.dispatchEvent(new Event("input"));
  });

  $("#btn-solution").addEventListener("click", () => {
    const box = $("#solution-box");
    if (!box.classList.contains("hidden")) { box.classList.add("hidden"); return; }
    if (!confirm("¿Seguro que quieres ver la solución? Intenta resolverlo antes; las pistas pueden ayudarte.")) return;
    box.innerHTML = `
      <h3>Solución de referencia <button class="btn secondary small" id="btn-copy-sol">Copiar al editor</button></h3>
      <pre class="code"><code>${highlight(current.solution)}</code></pre>`;
    box.classList.remove("hidden");
    $("#btn-copy-sol").addEventListener("click", () => {
      if (!confirm("Esto reemplazará tu código actual. ¿Continuar?")) return;
      ta.value = current.solution;
      ta.dispatchEvent(new Event("input"));
      toast("Solución copiada al editor");
    });
  });

  $("#btn-custom").addEventListener("click", runCustom);
  $("#custom-input").addEventListener("keydown", (e) => { if (e.key === "Enter") runCustom(); });
}

function preCheck(ex, code) {
  if (ex.forbidFlat && /\.\s*flat(Map)?\s*\(/.test(code.replace(/\/\/.*$/gm, ""))) {
    return "Tu código usa .flat() o .flatMap(), que no están permitidos en este ejercicio. ¡Hazlo con recursión!";
  }
  return null;
}

function renderLogs(logs) {
  const box = $("#console-box");
  if (logs && logs.length) {
    $("#console-out").textContent = logs.join("\n");
    box.classList.remove("hidden");
  } else box.classList.add("hidden");
}

async function runTests() {
  const ex = current;
  const code = codeEl().value;
  const results = $("#results");
  const forbidden = preCheck(ex, code);
  if (forbidden) {
    results.innerHTML = `<div class="summary fail">⛔ ${esc(forbidden)}</div>`;
    return;
  }

  const btn = $("#btn-run");
  btn.disabled = true;
  btn.textContent = "Ejecutando…";
  results.innerHTML = `<p class="muted">Ejecutando pruebas…</p>`;

  const res = await runUserCode({
    code, fnName: ex.fnName, forbidFlat: ex.forbidFlat, inputs: ex.tests.map((t) => t.input),
  });

  btn.disabled = false;
  btn.textContent = "▶ Ejecutar pruebas";

  if (res.timeout) {
    results.innerHTML = `<div class="summary fail">⏱ Tu código tardó demasiado (más de 3 s). ¿Hay un ciclo o una recursión que nunca termina? Revisa tu caso base.</div>`;
    renderLogs([]);
    return;
  }
  if (res.compileError) {
    results.innerHTML = `<div class="summary fail">⚠ Error en el código: <span class="mono">${esc(res.compileError)}</span></div>`;
    renderLogs(res.logs);
    return;
  }

  let passed = 0;
  const rows = ex.tests.map((t, i) => {
    const r = res.results[i];
    const ok = r.ok && !r.undef && ex.check(r.output, t.expected);
    if (ok) passed++;
    const describe = ex.describeOutput || show;
    let obtained;
    if (!r.ok) {
      obtained = `<span class="err">${esc(r.error)}</span>${r.overflow ? `<br><span class="muted">La pila de llamadas se desbordó: probablemente falta un caso base o la recursión no se acerca a él.</span>` : ""}`;
    } else if (r.undef) {
      obtained = `<code>undefined</code> <span class="muted">— ¿olvidaste el <code>return</code>?</span>`;
    } else {
      obtained = `<code>${esc(describe(r.output))}</code>`;
    }
    return `
      <details class="test-row ${ok ? "pass" : "fail"}" ${ok ? "" : "open"}>
        <summary><span class="icon">${ok ? "✓" : "✗"}</span> Prueba ${i + 1}: ${esc(t.label)}</summary>
        <div class="test-detail">
          <b>Llamada</b><code>${esc(ex.formatInput(t.input))}</code>
          <b>Esperado</b><code>${esc(describe(t.expected))}</code>
          <b>Obtenido</b><span>${obtained}</span>
        </div>
      </details>`;
  });

  const all = passed === ex.tests.length;
  let summary = all
    ? `<div class="summary ok">🎉 ¡Excelente! Pasaste las ${passed} pruebas.</div>`
    : `<div class="summary fail">${passed} de ${ex.tests.length} pruebas superadas. ¡Sigue intentándolo!</div>`;

  if (all && !looksRecursive(code, ex.fnName)) {
    summary += `<div class="summary warn">⚠ Tus pruebas pasan, pero no detectamos una llamada recursiva. El objetivo del ejercicio es practicar recursión: ¡intenta resolverlo así!</div>`;
  } else if (all) {
    markSolved(ex);
  }

  results.innerHTML = summary + rows.join("");
  renderLogs(res.logs);
}

async function runCustom() {
  const ex = current;
  const out = $("#custom-out");
  const parsed = ex.custom.parse($("#custom-input").value);
  if (parsed.error) {
    out.innerHTML = `<div class="summary fail">${esc(parsed.error)}</div>`;
    return;
  }
  const code = codeEl().value;
  const forbidden = preCheck(ex, code);
  if (forbidden) {
    out.innerHTML = `<div class="summary fail">⛔ ${esc(forbidden)}</div>`;
    return;
  }

  out.innerHTML = `<p class="muted">Ejecutando…</p>`;
  const res = await runUserCode({ code, fnName: ex.fnName, forbidFlat: ex.forbidFlat, inputs: [parsed.value] });
  renderLogs(res.logs);

  if (res.timeout) { out.innerHTML = `<div class="summary fail">⏱ Tiempo agotado: revisa tu caso base.</div>`; return; }
  if (res.compileError) { out.innerHTML = `<div class="summary fail">⚠ ${esc(res.compileError)}</div>`; return; }

  const r = res.results[0];
  const expected = ex.reference(parsed.value);
  const describe = ex.describeOutput || show;
  const ok = r.ok && !r.undef && ex.check(r.output, expected);
  const obtained = !r.ok ? `<span class="err">${esc(r.error)}</span>`
    : r.undef ? "<code>undefined</code>"
      : `<code>${esc(describe(r.output))}</code>`;

  out.innerHTML = `
    <div class="test-row ${ok ? "pass" : "fail"}">
      <div class="test-detail">
        <b>Llamada</b><code>${esc(ex.formatInput(parsed.value))}</code>
        <b>Tu salida</b><span>${obtained}</span>
        <b>Esperado</b><code>${esc(describe(expected))}</code>
        <b>Resultado</b><span>${ok ? "✓ Coincide" : "✗ No coincide"}</span>
      </div>
    </div>`;
}

/* ---------- 6.6 Abrir un ejercicio ---------- */

/** Marca un ejercicio como resuelto (pruebas superadas o actividad completada). */
function markSolved(ex) {
  if (Progress.get(ex.id).solved) return;
  Progress.set(ex.id, { solved: true });
  updateGlobalProgress();
  if (current === ex) updateTabsState();
  toast("¡Ejercicio resuelto! 🎉");
}

function openExercise(ex) {
  current = ex;
  $("#ex-number").textContent = ex.num;
  $("#ex-title").textContent = ex.title;
  $("#ex-subtitle").textContent = ex.subtitle;
  renderLesson(ex);

  // Ejercicios de código: editor y pruebas. Ejercicios interactivos: actividad sin código.
  const interactive = ex.type === "interactive";
  $(".practice-grid").classList.toggle("hidden", interactive);
  $("#activity").classList.toggle("hidden", !interactive);
  $("#activity").innerHTML = "";
  if (interactive) ex.activity.mount($("#activity"), { solved: () => markSolved(ex) });
  else renderPractice(ex);

  updateTabsState();
  setTab("learn");
}

/* ===================== 7. ENRUTADOR ===================== */

function route() {
  const match = location.hash.match(/^#\/ejercicio\/([\w-]+)/);
  const ex = match && EXERCISES.find((e) => e.id === match[1]);
  dcPause();

  if (ex) {
    $("#view-home").classList.add("hidden");
    $("#view-exercise").classList.remove("hidden");
    openExercise(ex);
  } else {
    current = null;
    $("#view-exercise").classList.add("hidden");
    $("#view-home").classList.remove("hidden");
    renderHome();
  }
  window.scrollTo(0, 0);
}

document.addEventListener("DOMContentLoaded", () => {
  initVizControls();
  initEditor();

  $$(".step-tab").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));
  $("#btn-understood").addEventListener("click", () => {
    Progress.set(current.id, { lessonDone: true });
    updateTabsState();
    setTab("practice");
  });

  updateGlobalProgress();
  window.addEventListener("hashchange", route);
  route();
});
