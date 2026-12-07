/* =========================================================
   AprendeAlgo — lógica de la aplicación
   ---------------------------------------------------------
   1. Utilidades
   2. Progreso guardado (localStorage)
   3. Ejecutor del código del usuario (Web Worker con tiempo límite)
   4. Visualizaciones (aplanador y árbol de paréntesis)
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

/* ---------- 4.1 Aplanador de arreglos ---------- */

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

const FlattenViz = {
  buildSteps(input) {
    const steps = [];
    const stack = [];
    const done = [];
    const snap = (extra) => steps.push({
      stack: stack.map((f) => ({ ...f, res: [...f.res] })),
      done: [...done],
      ...extra,
    });

    function rec(arr, path) {
      const frame = { path, label: show(arr, 40), res: [] };
      stack.push(frame);
      snap({
        frame: path,
        cur: path,
        msg: stack.length === 1
          ? `Llamamos a <code>aplanar(${esc(show(arr, 60))})</code> con el arreglo completo. Creamos un <code>resultado</code> vacío.`
          : `Nueva <strong>llamada recursiva</strong>: <code>aplanar(${esc(show(arr, 60))})</code>. La pila crece (profundidad ${stack.length}) y esta llamada tiene su propio <code>resultado</code>.`,
      });
      if (arr.length === 0) {
        snap({ frame: path, cur: path, msg: "Este arreglo está <strong>vacío</strong>: no hay nada que recorrer, así que devolverá <code>[]</code>." });
      }
      arr.forEach((el, i) => {
        const p = `${path}.${i}`;
        if (Array.isArray(el)) {
          snap({ frame: path, cur: p, msg: `El elemento en la posición ${i} es un <strong>arreglo</strong> → no sabemos qué hay dentro, así que llamamos a <code>aplanar</code> otra vez (caso recursivo).` });
          const childRes = rec(el, p);
          frame.res.push(...childRes);
          snap({ frame: path, cur: p, msg: `La llamada devolvió <code>${esc(show(childRes, 60))}</code>. Agregamos esos números al <code>resultado</code> de este nivel y seguimos con el siguiente elemento.` });
        } else {
          frame.res.push(el);
          done.push(p);
          snap({ frame: path, cur: p, msg: `<strong>${el}</strong> es un número → lo agregamos directamente al <code>resultado</code> (caso base).` });
        }
      });
      const isRoot = stack.length === 1;
      snap({
        frame: path,
        cur: path,
        returning: true,
        final: isRoot ? [...frame.res] : null,
        msg: isRoot
          ? `Terminamos de recorrer el arreglo principal. Resultado final: <code>${esc(show(frame.res))}</code> ✅`
          : `Esta llamada terminó: devuelve <code>${esc(show(frame.res, 60))}</code> y se quita de la pila.`,
      });
      stack.pop();
      return frame.res;
    }

    rec(input, "r");
    return steps;
  },

  renderNested(v, path, depth) {
    if (!Array.isArray(v)) return `<span class="num" data-path="${path}">${v}</span>`;
    const items = v.map((el, i) => this.renderNested(el, `${path}.${i}`, depth + 1)).join('<span class="comma">,</span>');
    return `<span class="arr d${depth % 5}" data-path="${path}"><span class="br">[</span>${items}<span class="br">]</span></span>`;
  },

  setup(stage, input) {
    stage.innerHTML = `
      <div class="flat-grid">
        <div class="viz-panel">
          <h4>Arreglo de entrada</h4>
          <div class="arr-view">${this.renderNested(input, "r", 0)}</div>
        </div>
        <div class="viz-panel">
          <h4>Pila de llamadas (la de arriba se está ejecutando)</h4>
          <div class="stack" id="flat-stack"></div>
          <div id="flat-final"></div>
        </div>
      </div>`;
  },

  render(step, stage) {
    const inStack = new Set(step.stack.map((f) => f.path));
    const done = new Set(step.done);
    $$("[data-path]", stage).forEach((el) => {
      const p = el.dataset.path;
      el.classList.toggle("in-stack", inStack.has(p));
      el.classList.toggle("frame-active", p === step.frame && el.classList.contains("arr"));
      el.classList.toggle("current", p === step.cur && p !== step.frame);
      el.classList.toggle("done", done.has(p));
    });

    const frames = [...step.stack].reverse();
    $("#flat-stack", stage).innerHTML = frames.length
      ? frames.map((f, i) => `
        <div class="frame ${i === 0 ? (step.returning ? "returning" : "top") : ""}">
          <span class="frame-depth">nivel ${frames.length - i}</span>
          <div class="frame-call">aplanar(${esc(f.label)})</div>
          <div class="frame-res">resultado = <b>${esc(show(f.res, 50))}</b></div>
        </div>`).join("")
      : `<div class="stack-empty">La pila está vacía.</div>`;

    $("#flat-final", stage).innerHTML = step.final
      ? `<div class="final-result">✅ Devuelve: ${esc(show(step.final))}</div>`
      : "";
  },
};

/* ---------- 4.2 Árbol de decisiones de paréntesis ---------- */

const ParenViz = {
  buildSteps({ n, showPruned }) {
    const nodes = [];
    const steps = [];
    const sols = [];
    const q = (s) => `"${s}"`;

    const add = (s, open, close, parent, ch, type) => {
      const id = nodes.length;
      nodes.push({ id, s, open, close, parent, ch, type, children: [] });
      if (parent !== null) nodes[parent].children.push(id);
      return id;
    };
    const snap = (active, msg, extra = {}) =>
      steps.push({ active, visible: nodes.length, sols: [...sols], msg, ...extra });

    function rec(s, open, close, parent, ch, reason) {
      const id = add(s, open, close, parent, ch, "node");
      snap(id, reason);

      if (s.length === 2 * n) {
        nodes[id].type = "solution";
        sols.push(s);
        snap(id, `${q(s)} ya tiene longitud 2·n = ${2 * n} → <strong>¡combinación válida!</strong> La guardamos y regresamos (caso base).`);
        return;
      }

      // Opción 1: agregar "("
      if (open < n) {
        rec(s + "(", open + 1, close, id, "(",
          `Desde ${q(s)} agregamos <strong>"("</strong> porque abiertos (${open}) &lt; n (${n}).`);
        snap(id, `<strong>Backtracking:</strong> volvemos a ${q(s)} para probar la siguiente opción.`);
      } else if (showPruned) {
        const pid = add(s + "(", open, close, id, "(", "pruned");
        snap(id, `No podemos agregar "(" a ${q(s)}: ya usamos los ${n} paréntesis de apertura. <strong>Rama podada ✕</strong>`, { flash: pid });
      }

      // Opción 2: agregar ")"
      if (close < open) {
        rec(s + ")", open, close + 1, id, ")",
          `Desde ${q(s)} agregamos <strong>")"</strong> porque cerrados (${close}) &lt; abiertos (${open}).`);
        snap(id, `<strong>Backtracking:</strong> ya probamos ambas opciones desde ${q(s)}; regresamos.`);
      } else if (showPruned) {
        const pid = add(s + ")", open, close, id, ")", "pruned");
        snap(id, `No podemos agregar ")" a ${q(s)}: cerrados (${close}) no es menor que abiertos (${open}); estaríamos cerrando algo que nunca se abrió. <strong>Rama podada ✕</strong>`, { flash: pid });
      }
    }

    rec("", 0, 0, null, "", `Comenzamos con la cadena vacía. abiertos = 0, cerrados = 0, n = ${n}.`);
    steps.push({
      active: 0, visible: nodes.length, sols: [...sols], end: true,
      msg: `¡Listo! Exploramos todo el árbol y encontramos <strong>${sols.length}</strong> combinaciones válidas ✅`,
    });

    // --- Posiciones del árbol ---
    const GAP = 12, LEVEL = 70, TOP = 30;
    let cursor = 16, maxDepth = 0;
    const place = (id, depth) => {
      const nd = nodes[id];
      nd.w = nd.type === "pruned" ? 28 : Math.max(36, nd.s.length * 8.5 + 18);
      nd.y = TOP + depth * LEVEL;
      maxDepth = Math.max(maxDepth, depth);
      if (!nd.children.length) {
        nd.x = cursor + nd.w / 2;
        cursor += nd.w + GAP;
      } else {
        nd.children.forEach((c) => place(c, depth + 1));
        nd.x = (nodes[nd.children[0]].x + nodes[nd.children[nd.children.length - 1]].x) / 2;
      }
    };
    place(0, 0);

    this.data = { nodes, n, width: cursor + 4, height: TOP + maxDepth * LEVEL + 30 };
    return steps;
  },

  setup(stage) {
    const { nodes, width, height } = this.data;
    const edges = nodes.filter((nd) => nd.parent !== null).map((nd) => {
      const p = nodes[nd.parent];
      const mx = (p.x + nd.x) / 2 + (nd.x < p.x ? -9 : nd.x > p.x ? 9 : 10);
      const my = (p.y + nd.y) / 2 + 4;
      return `<g class="tedge t-${nd.type}" data-id="${nd.id}">
        <line x1="${p.x}" y1="${p.y + 15}" x2="${nd.x}" y2="${nd.y - 15}"/>
        <text x="${mx}" y="${my}">${nd.ch}</text></g>`;
    }).join("");
    const nodeSvg = nodes.map((nd) => `
      <g class="tnode t-${nd.type}" data-id="${nd.id}" transform="translate(${nd.x},${nd.y})">
        <title>${esc(nd.type === "pruned" ? `"${nd.s}" no es válido` : `"${nd.s}"  abiertos=${nd.open} cerrados=${nd.close}`)}</title>
        <rect x="${-nd.w / 2}" y="-15" width="${nd.w}" height="30" rx="9"/>
        <text y="5">${nd.type === "pruned" ? "✕" : esc(nd.s === "" ? '""' : nd.s)}</text>
      </g>`).join("");

    stage.innerHTML = `
      <div class="tree-layout">
        <div>
          <div class="tree-scroll" id="tree-scroll">
            <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${edges}${nodeSvg}</svg>
          </div>
          <div class="legend">
            <span><i class="l-active"></i>Estado actual</span>
            <span><i class="l-path"></i>Camino desde la raíz</span>
            <span><i class="l-sol"></i>Combinación válida</span>
            <span><i class="l-pruned"></i>Rama podada</span>
          </div>
        </div>
        <div class="side-panel">
          <div class="viz-panel">
            <h4>Estado actual</h4>
            <div class="state-box" id="paren-state"></div>
          </div>
          <div class="viz-panel">
            <h4 id="sol-title">Soluciones</h4>
            <div class="sol-list" id="sol-list"></div>
          </div>
        </div>
      </div>`;
  },

  render(step, stage) {
    const { nodes, n } = this.data;
    const path = new Set();
    for (let id = step.active; id !== null; id = nodes[id].parent) path.add(id);

    $$(".tnode, .tedge", stage).forEach((el) => {
      const id = +el.dataset.id;
      el.classList.toggle("hide", id >= step.visible);
      el.classList.toggle("on-path", path.has(id) && !step.end);
      if (el.classList.contains("tnode")) {
        el.classList.toggle("active", id === step.active && !step.end);
        el.classList.toggle("flash", id === step.flash);
      }
    });

    const a = nodes[step.active];
    $("#paren-state", stage).innerHTML = `
      <span>cadena</span><span>"${esc(a.s)}"</span>
      <span>abiertos</span><span>${a.open} / ${n}</span>
      <span>cerrados</span><span>${a.close} / ${n}</span>
      <span>longitud</span><span>${a.s.length} / ${2 * n}</span>`;

    $("#sol-title", stage).textContent = `Soluciones (${step.sols.length})`;
    $("#sol-list", stage).innerHTML = step.sols.length
      ? step.sols.map((s) => `<span class="sol-chip">${s}</span>`).join("")
      : `<span class="muted">Aún ninguna.</span>`;

    // Mantener visible el nodo activo
    const box = $("#tree-scroll", stage);
    const target = nodes[step.flash ?? step.active];
    if (box && target) {
      const left = target.x - box.clientWidth / 2;
      const top = target.y - box.clientHeight / 2;
      box.scrollTo({ left, top, behavior: "smooth" });
    }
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
      <div class="lesson-grid">
        <article class="card">
          <h3>🧠 Idea clave: la recursión</h3>
          <p>Una <strong>función recursiva</strong> es una función que <em>se llama a sí misma</em> para resolver una versión más pequeña del mismo problema. Siempre necesita dos piezas:</p>
          <ul class="rules">
            <li><span class="pill base">Caso base</span><span>Una situación tan simple que se resuelve directamente, sin volver a llamar a la función.</span></li>
            <li><span class="pill rec">Caso recursivo</span><span>La función se llama a sí misma con un problema más pequeño, acercándose cada vez al caso base.</span></li>
          </ul>
          <p class="muted">Cada llamada se guarda en la <strong>pila de llamadas</strong>: cuando una termina, devuelve su resultado a la que la llamó.</p>
        </article>
        <article class="card">
          <h3>📦 Aplicado a este problema</h3>
          <p>Imagina el arreglo como <strong>cajas dentro de cajas</strong>. Recorremos sus elementos uno por uno:</p>
          <ol>
            <li>Si el elemento es un <strong>número</strong> → lo agregamos al resultado. <span class="pill base">Caso base</span></li>
            <li>Si es un <strong>arreglo</strong> → no sabemos qué tan profundo es… ¡y no importa! Le pedimos a la <em>misma función</em> que lo aplane y agregamos lo que devuelve. <span class="pill rec">Caso recursivo</span></li>
          </ol>
          <p>Cada llamada solo se preocupa de <strong>un nivel</strong>; la recursión se encarga de los niveles más profundos.</p>
        </article>
      </div>
      <article class="card lesson-card">
        <h3>📝 Pseudocódigo</h3>
<pre class="code pseudo">función aplanar(arreglo):
    resultado ← lista vacía
    para cada elemento en arreglo:
        si elemento es un arreglo:
<span class="hl-rec">            agregar cada valor de aplanar(elemento) a resultado     ← llamada recursiva</span>
        si no:
<span class="hl-base">            agregar elemento a resultado                            ← caso base</span>
    devolver resultado</pre>
        <p class="note">💡 En JavaScript puedes saber si algo es un arreglo con <code>Array.isArray(x)</code>. Para unir arreglos puedes usar un ciclo con <code>push</code>, o <code>resultado.push(...otroArreglo)</code>.</p>
        <p class="muted">⏱ Complejidad: <strong>O(N)</strong> en tiempo, donde N es la cantidad total de elementos (cada elemento se visita una vez).</p>
      </article>
      ${quizHTML({
        q: "Para la entrada <code>[1, [2, 3]]</code>, ¿cuántas veces se llama a <code>aplanar</code> en total?",
        options: ["1 vez", "2 veces", "3 veces"],
        correct: 1,
        explain: "Una llamada para el arreglo principal y otra para el sub-arreglo <code>[2, 3]</code>. Los números no generan llamadas: son el caso base.",
      })}`,

    viz: {
      engine: FlattenViz,
      inputHTML: `
        <input type="text" class="text-input mono" id="viz-arr" value="[1, [2, [3, [4]], 5]]" aria-label="Arreglo a visualizar">
        <button class="btn primary small" id="viz-go">Visualizar</button>
        <div class="preset-chips">
          <span class="chip" data-preset="[1, [2, [3, [4]], 5]]">[1, [2, [3, [4]], 5]]</span>
          <span class="chip" data-preset="[[1, 2], [3, [4, 5]]]">[[1, 2], [3, [4, 5]]]</span>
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
        if (st.count > 24 || st.maxDepth > 6) return { error: "Para visualizar usa un arreglo pequeño (máx. 24 elementos y 6 niveles)." };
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
  // Escribe tu solución aquí

}
`,

    solution: `function aplanar(arr) {
  const resultado = [];

  for (const elemento of arr) {
    if (Array.isArray(elemento)) {
      // Caso recursivo: aplanamos el sub-arreglo
      const plano = aplanar(elemento);
      for (const valor of plano) {
        resultado.push(valor);
      }
    } else {
      // Caso base: es un número
      resultado.push(elemento);
    }
  }

  return resultado;
}`,

    hints: [
      "Empieza creando un arreglo vacío <code>resultado</code> y recorre <code>arr</code> con un ciclo <code>for...of</code>.",
      "Dentro del ciclo pregunta <code>Array.isArray(elemento)</code>. Si es falso, es un número: haz <code>resultado.push(elemento)</code>.",
      "Si es un arreglo, llama a <code>aplanar(elemento)</code>: te devolverá un arreglo ya plano. Agrega cada uno de sus valores a <code>resultado</code>. No olvides <code>return resultado</code> al final.",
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
      <div class="lesson-grid">
        <article class="card">
          <h3>🧠 Idea clave: backtracking</h3>
          <p>El <strong>backtracking</strong> (vuelta atrás) es una forma de recursión que <em>construye la respuesta paso a paso</em>. En cada paso:</p>
          <ol>
            <li><strong>Elige</strong> una opción (agregar un carácter).</li>
            <li><strong>Explora</strong> recursivamente lo que sigue.</li>
            <li><strong>Retrocede</strong> y prueba la siguiente opción.</li>
          </ol>
          <p>Si una opción ya no puede llevar a una respuesta válida, <strong>no la exploramos</strong> (la <em>podamos</em>). Así evitamos generar combinaciones inválidas.</p>
        </article>
        <article class="card">
          <h3>🔤 Aplicado a este problema</h3>
          <p>Construimos la cadena de izquierda a derecha, contando cuántos paréntesis llevamos <code>abiertos</code> y <code>cerrados</code>:</p>
          <ul class="rules">
            <li><span class="pill rec">Agregar "("</span><span>solo si <code>abiertos &lt; n</code> (aún quedan por abrir).</span></li>
            <li><span class="pill rec">Agregar ")"</span><span>solo si <code>cerrados &lt; abiertos</code> (hay algo abierto que cerrar).</span></li>
            <li><span class="pill base">Caso base</span><span>cuando la cadena mide <code>2·n</code>, es válida: la guardamos.</span></li>
          </ul>
          <p class="muted">Con estas dos reglas, <em>toda</em> cadena que llega a medir 2·n está balanceada.</p>
        </article>
      </div>
      <article class="card lesson-card">
        <h3>📝 Pseudocódigo</h3>
<pre class="code pseudo">función generar(n):
    resultado ← lista vacía
    construir("", 0, 0)
    devolver resultado

    función construir(actual, abiertos, cerrados):
<span class="hl-base">        si longitud(actual) = 2·n:  agregar actual a resultado; regresar   ← caso base</span>
<span class="hl-rec">        si abiertos &lt; n:          construir(actual + "(", abiertos + 1, cerrados)</span>
<span class="hl-rec">        si cerrados &lt; abiertos:   construir(actual + ")", abiertos, cerrados + 1)</span></pre>
        <p class="note">💡 Puedes definir una función auxiliar <em>dentro</em> de <code>generarParentesis</code> para que tenga acceso a <code>n</code> y a <code>resultado</code>. Como las cadenas son inmutables, <code>actual + "("</code> crea una nueva: al regresar de la llamada, <code>actual</code> sigue igual (¡el retroceso es automático!).</p>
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
      ${quizHTML({
        q: 'Con <code>n = 2</code> y la cadena actual <code>"()"</code>, ¿qué carácter puedes agregar?',
        options: ['Solo "("', 'Solo ")"', "Ambos"],
        correct: 0,
        explain: 'abiertos = 1 &lt; 2, así que "(" está permitido. cerrados = 1 no es menor que abiertos = 1, así que ")" se poda.',
      })}`;
    },

    viz: {
      engine: ParenViz,
      inputHTML: `
        <label class="checkbox">n =
          <select class="text-input" id="viz-n">
            <option value="1">1</option><option value="2">2</option>
            <option value="3" selected>3</option><option value="4">4</option>
          </select>
        </label>
        <label class="checkbox"><input type="checkbox" id="viz-pruned" checked> Mostrar ramas podadas</label>
        <button class="btn primary small" id="viz-go">Visualizar</button>`,
      bind(root, run) {
        $("#viz-n").addEventListener("change", run);
        $("#viz-pruned").addEventListener("change", run);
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
  const resultado = [];

  // Escribe tu solución aquí (puedes crear una función auxiliar recursiva)

  return resultado;
}
`,

    solution: `function generarParentesis(n) {
  const resultado = [];

  function construir(actual, abiertos, cerrados) {
    // Caso base: la cadena está completa
    if (actual.length === 2 * n) {
      resultado.push(actual);
      return;
    }
    // Opción 1: abrir un paréntesis si aún quedan
    if (abiertos < n) {
      construir(actual + "(", abiertos + 1, cerrados);
    }
    // Opción 2: cerrar uno si hay alguno abierto
    if (cerrados < abiertos) {
      construir(actual + ")", abiertos, cerrados + 1);
    }
  }

  construir("", 0, 0);
  return resultado;
}`,

    hints: [
      "Crea dentro de <code>generarParentesis</code> una función auxiliar <code>construir(actual, abiertos, cerrados)</code> y llámala con <code>construir(\"\", 0, 0)</code>.",
      "Caso base: si <code>actual.length === 2 * n</code>, agrega <code>actual</code> a <code>resultado</code> y usa <code>return</code>.",
      "Caso recursivo: si <code>abiertos &lt; n</code> llama a <code>construir(actual + \"(\", abiertos + 1, cerrados)</code>; si <code>cerrados &lt; abiertos</code> llama a <code>construir(actual + \")\", abiertos, cerrados + 1)</code>.",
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

/** HTML de una pregunta rápida de comprobación. */
function quizHTML({ q, options, correct, explain }) {
  return `
    <article class="card lesson-card quiz" data-correct="${correct}">
      <h3>✅ Comprueba lo que aprendiste</h3>
      <p>${q}</p>
      <div class="quiz-options">
        ${options.map((o, i) => `<button class="quiz-opt" data-i="${i}">${o}</button>`).join("")}
      </div>
      <div class="quiz-feedback hidden" data-explain="${esc(explain)}"></div>
    </article>`;
}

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
    Player.pause();
    updateGutter();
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

/* ---------- 6.3 Reproductor de pasos ---------- */

const SPEEDS = [1600, 1100, 750, 450, 220];

const Player = {
  steps: [],
  idx: 0,
  timer: null,
  engine: null,

  load(engine, steps) {
    this.pause();
    this.engine = engine;
    this.steps = steps;
    this.idx = 0;
    const scrub = $("#viz-scrub");
    scrub.max = Math.max(0, steps.length - 1);
    this.go(0);
  },

  go(i) {
    if (!this.steps.length) return;
    this.idx = Math.max(0, Math.min(i, this.steps.length - 1));
    const step = this.steps[this.idx];
    this.engine.render(step, $("#viz-stage"));
    $("#viz-msg").innerHTML = step.msg;
    $("#viz-counter").textContent = `${this.idx + 1} / ${this.steps.length}`;
    $("#viz-scrub").value = this.idx;
    const atStart = this.idx === 0;
    const atEnd = this.idx === this.steps.length - 1;
    $("#viz-first").disabled = $("#viz-prev").disabled = atStart;
    $("#viz-last").disabled = $("#viz-next").disabled = atEnd;
  },

  play() {
    if (!this.steps.length) return;
    if (this.idx >= this.steps.length - 1) this.go(0);
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      if (this.idx >= this.steps.length - 1) { this.pause(); return; }
      this.go(this.idx + 1);
    }, SPEEDS[+$("#viz-speed").value - 1]);
    $("#viz-play").textContent = "⏸";
  },

  pause() {
    clearInterval(this.timer);
    this.timer = null;
    $("#viz-play").textContent = "▶";
  },

  toggle() { this.timer ? this.pause() : this.play(); },
};

function initPlayerControls() {
  $("#viz-first").addEventListener("click", () => { Player.pause(); Player.go(0); });
  $("#viz-prev").addEventListener("click", () => { Player.pause(); Player.go(Player.idx - 1); });
  $("#viz-next").addEventListener("click", () => { Player.pause(); Player.go(Player.idx + 1); });
  $("#viz-last").addEventListener("click", () => { Player.pause(); Player.go(Player.steps.length - 1); });
  $("#viz-play").addEventListener("click", () => Player.toggle());
  $("#viz-scrub").addEventListener("input", (e) => { Player.pause(); Player.go(+e.target.value); });
  $("#viz-speed").addEventListener("input", () => { if (Player.timer) Player.play(); });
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
  const steps = viz.engine.buildSteps(r.value);
  viz.engine.setup($("#viz-stage"), r.value);
  Player.load(viz.engine, steps);
}

/* ---------- 6.4 Lección ---------- */

function renderLesson(ex) {
  $("#lesson-content").innerHTML = ex.lesson();

  // Mini quiz
  $$(".quiz", $("#lesson-content")).forEach((quiz) => {
    const correct = +quiz.dataset.correct;
    const fb = $(".quiz-feedback", quiz);
    $$(".quiz-opt", quiz).forEach((btn) => btn.addEventListener("click", () => {
      $$(".quiz-opt", quiz).forEach((b) => b.classList.remove("right", "wrong"));
      const ok = +btn.dataset.i === correct;
      btn.classList.add(ok ? "right" : "wrong");
      fb.innerHTML = ok
        ? `🎉 ¡Correcto! ${fb.dataset.explain}`
        : "Mmm, no exactamente. Vuelve a mirar la visualización e inténtalo otra vez.";
      fb.classList.remove("hidden");
    }));
  });

  // Visualizador
  const inputBox = $("#viz-input");
  inputBox.innerHTML = ex.viz.inputHTML;
  ex.viz.bind(inputBox, runVisualization);
  $("#viz-go").addEventListener("click", runVisualization);
  runVisualization();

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
    const p = Progress.get(ex.id);
    if (!p.solved) {
      Progress.set(ex.id, { solved: true });
      updateGlobalProgress();
      updateTabsState();
      toast("¡Ejercicio resuelto! 🎉");
    }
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

function openExercise(ex) {
  current = ex;
  $("#ex-number").textContent = ex.num;
  $("#ex-title").textContent = ex.title;
  $("#ex-subtitle").textContent = ex.subtitle;
  renderLesson(ex);
  renderPractice(ex);
  updateTabsState();
  setTab("learn");
}

/* ===================== 7. ENRUTADOR ===================== */

function route() {
  const match = location.hash.match(/^#\/ejercicio\/([\w-]+)/);
  const ex = match && EXERCISES.find((e) => e.id === match[1]);
  Player.pause();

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
  initPlayerControls();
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
