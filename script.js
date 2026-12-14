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
      <pattern id="tp-grid" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M18 0H0V18" fill="none" class="tp-gridln" stroke-width="1"/></pattern>
      <marker id="tp-ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="tp-ahd"/></marker>
      <marker id="tp-ahc" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3" markerHeight="3" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#e8643a"/></marker>
    </defs>
    <rect width="${W}" height="${H}" rx="12" class="tp-paper"/>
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
      s += `<rect x="${x - w / 2}" y="${partY - 16}" width="${w}" height="30" rx="8" class="tp-dirbox" stroke="#e8643a" stroke-width="2"/>`;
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
          <p class="muted">Cada llamada recursiva repite este mismo esquema por dentro: así se forma el <strong>árbol de llamadas</strong>, que abajo se genera automáticamente a partir del código.</p>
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

/* ---------- 4.3 Caminos de montaña (ejercicio 2) ---------- */

/** Dibuja una cadena de paréntesis como un camino: "(" sube y ")" baja. */
function mountainSVG(str, n, step = 9) {
  const W = Math.max(2 * n, str.length, 1) * step, H = n * step;
  let x = 0, y = H, low = H, pts = `0,${H}`;
  for (const ch of str) {
    x += step;
    y += ch === "(" ? -step : step;
    low = Math.max(low, y);
    pts += ` ${x},${y}`;
  }
  const below = low > H;
  const total = below ? low + 2 : H + 2;
  return `<svg class="mtn ${below ? "bad" : ""}" width="${W + 4}" height="${total + 2}" viewBox="-2 -2 ${W + 4} ${total + 2}" aria-label="${esc(str || "camino vacío")}">
    <line x1="0" y1="${H}" x2="${W}" y2="${H}" class="mtn-ground"/>
    ${str ? `<polyline points="${pts}" class="mtn-path"/>` : ""}
    <circle cx="${x}" cy="${y}" r="2.6" class="mtn-end"/>
  </svg>`;
}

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

    // Motor de animaciones: se dibuja con la plantilla (nubes, partes directas y flechas COMBINA)
    motor: {
      examples: [
        { label: "[1, [2, 3], 4]", args: [[1, [2, 3], 4]] },
        { label: "[1, [2, [3, 4]], 5]", args: [[1, [2, [3, 4]], 5]] },
        { label: "[[1, 2], [], [[3]]]", args: [[[1, 2], [], [[3]]]] },
      ],
      defaultIndex: 0,
      style: "tpl",
      watch: ["salida"],
      // DIVIDE: cada número va directo a la salida; cada sub-arreglo es un subproblema
      parts: (args) => (Array.isArray(args[0]) ? args[0].map((x) => (Array.isArray(x) ? { sub: true } : { direct: x })) : null),
      fmtCall: (args) => `<span class="dc-in-txt">aplanar(${esc(show(args[0], 50))})</span>`,
      fmtRet: (v) => `<code>${esc(show(v, 50))}</code>`,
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
      </ul>
      <p class="muted">👀 Mientras escribes, bajo el editor se arma la animación de tu código.</p>`,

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
    subtitle: "Recursión · Caminos de montaña",
    tags: [{ text: "Recursión" }, { text: "Backtracking" }, { text: "Media", cls: "medium" }],
    summary: "Genera todas las formas de ordenar n pares de paréntesis, pensándolas como caminos de montaña que suben y bajan.",
    fnName: "generarParentesis",
    forbidFlat: false,

    lesson: () => {
      const ex = (s, ok, why) => `
        <div class="mtn-card ${ok ? "ok" : "no"}">
          ${mountainSVG(s, 2, 16)}
          <code>${s}</code>
          <span>${ok ? "✅" : "❌"} ${why}</span>
        </div>`;
      return `
      <div class="lesson-grid">
        <article class="card lesson-card">
          <h3>⛰️ Paréntesis = caminos de montaña</h3>
          <p>Lee la cadena de izquierda a derecha: cada <code>(</code> es un paso que <b>sube</b> y cada <code>)</code> es un paso que <b>baja</b>.</p>
          <p>Una cadena está <b>balanceada</b> cuando el camino <b>nunca baja del suelo</b> y <b>termina en el suelo</b>.</p>
          <div class="mtn-row">
            ${ex("(())", true, "una montaña alta")}
            ${ex("()()", true, "dos cerros")}
            ${ex("())(", false, "baja del suelo")}
          </div>
          <p class="muted">Con <b>n</b> pares hay que dar n subidas y n bajadas: 2·n pasos en total.</p>
        </article>
        <article class="card lesson-card">
          <h3>🧩 La receta recursiva</h3>
          <p>Construimos el camino <b>paso a paso</b>. En cada paso solo hay dos opciones:</p>
          ${stageTable([
            ["divide", "⬆ Subir", "Agregar <code>(</code>, si todavía quedan subidas: <code>abiertos &lt; n</code>."],
            ["combina", "⬇ Bajar", "Agregar <code>)</code>, si estás sobre el suelo: <code>cerrados &lt; abiertos</code>."],
            ["resuelve", "Confía 🎁", "Cada opción deja <b>el mismo problema con un paso más</b>: lo resuelve la misma función. Al final se <b>juntan</b> las listas que devuelven."],
            ["base", "Caso base", "El camino ya tiene <code>2·n</code> pasos: está completo y se devuelve <code>[camino]</code>."],
          ])}
          <p class="note">💡 Una opción que no se puede tomar simplemente no se llama: así nunca se construyen caminos que bajen del suelo.</p>
          <p class="muted">¿Cuántos caminos hay? Con n = 1, 2, 3, 4… hay 1, 2, 5, 14… (los <b>números de Catalan</b>).</p>
        </article>
      </div>
      ${quizHTML([
        {
          q: "Con <code>n = 2</code> llevas el camino <code>()</code>: estás en el suelo. ¿Qué pasos puedes dar?",
          options: ["Solo subir <code>(</code>", "Solo bajar <code>)</code>", "Los dos"],
          correct: 0,
          explain: "Estás en el suelo (cerrados = abiertos), así que no puedes bajar. Aún queda una subida, así que puedes subir.",
        },
        {
          q: "Con <code>n = 2</code> llevas <code>((</code>. ¿Qué pasos puedes dar?",
          options: ["Solo bajar <code>)</code>", "Solo subir <code>(</code>", "Ninguno: ya terminó"],
          correct: 0,
          explain: "Ya usaste las 2 subidas, así que solo puedes bajar. Todavía faltan 2 pasos para llegar a 2·n = 4.",
        },
      ])}`;
    },

    // Motor de animaciones: cada llamada se dibuja como el camino construido hasta ahora
    motor: {
      examples: [
        { label: "n = 1", args: [1] },
        { label: "n = 2", args: [2] },
        { label: "n = 3", args: [3] },
      ],
      defaultIndex: 1,
      watch: ["salida"],
      // Cada cadena de la salida se dibuja como su camino de montaña
      fmtItem: (s) => (typeof s === "string" && s.length ? `${mountainSVG(s, s.length / 2, 5)}<code>${esc(s)}</code>` : esc(shortValue(s, 12))),
      fmtCall: (args) => {
        const n = args[0], s = typeof args[1] === "string" ? args[1] : "";
        return `<span class="mt-fn">generar</span><span class="mt-mtn">${mountainSVG(s, n)}<code>"${esc(s)}"</code></span>`;
      },
      fmtRet: (v) => {
        if (!Array.isArray(v)) return esc(shortValue(v));
        if (!v.length) return `<span class="mt-list"><i>lista vacía</i></span>`;
        const n = typeof v[0] === "string" ? v[0].length / 2 : 1;
        const shown = v.slice(0, 5).map((s) => `<span class="mt-mtn">${typeof s === "string" ? mountainSVG(s, n, 6) : ""}<code>${esc(shortValue(s, 12))}</code></span>`).join("");
        return `<span class="mt-list">${shown}${v.length > 5 ? `<i>+${v.length - 5} más</i>` : ""}</span>`;
      },
    },

    statement: `
      <h3>Ejercicio 2 · Paréntesis balanceados</h3>
      <p>Escribe una <strong>función recursiva</strong> <code>generarParentesis(n)</code> que devuelva todas las cadenas con <code>n</code> pares de paréntesis bien balanceados.</p>
      <p>Piénsalo como caminos de montaña: <code>(</code> sube y <code>)</code> baja; el camino nunca baja del suelo y termina en el suelo.</p>
      <div class="io">
        <b>Entrada</b><span>Un número entero <code>n</code> (1 ≤ n ≤ 8).</span>
        <b>Salida</b><span>Un arreglo con todas las cadenas válidas (el orden no importa).</span>
      </div>
      <h4>La receta</h4>
      <p>La función recibe también el camino construido hasta ahora: <code>generarParentesis(n, actual, abiertos, cerrados)</code>.</p>
      <div class="io">
        <b>Caso base</b><span><code>actual</code> mide <code>2·n</code> → <code>[actual]</code></span>
        <b>⬆ Subir</b><span>si <code>abiertos &lt; n</code>: llama con <code>actual + "("</code></span>
        <b>⬇ Bajar</b><span>si <code>cerrados &lt; abiertos</code>: llama con <code>actual + ")"</code></span>
        <b>Juntar</b><span>une las listas que devuelven las llamadas</span>
      </div>
      <p class="muted">👀 Mientras escribes, bajo el editor se arma la animación de tu código.</p>
      <h4>Ejemplos</h4>
<pre class="code">${highlight(`generarParentesis(1)
// → ["()"]

generarParentesis(2)
// → ["(())", "()()"]`)}</pre>
      <h4>Restricciones</h4>
      <ul class="restrictions">
        <li>La solución debe ser <strong>recursiva</strong>.</li>
        <li>No debe haber combinaciones repetidas.</li>
      </ul>`,

    starter: `/**
 * Genera todos los caminos de montaña con n subidas "(" y n bajadas ")".
 * @param {number} n - Cantidad de pares (1 <= n <= 8)
 * @returns {string[]} - Ej: n = 2 → ["(())", "()()"]
 */
function generarParentesis(n, actual = "", abiertos = 0, cerrados = 0) {
  // CASO BASE: ¿el camino ya tiene 2·n pasos?

  const salida = [];

  // ⬆ SUBIR: si todavía quedan subidas, llama con actual + "("

  // ⬇ BAJAR: si estás sobre el suelo, llama con actual + ")"

  return salida;
}
`,

    solution: `function generarParentesis(n, actual = "", abiertos = 0, cerrados = 0) {
  // CASO BASE: el camino ya tiene 2·n pasos
  if (actual.length === 2 * n) return [actual];

  const salida = [];

  // ⬆ SUBIR: si todavía quedan subidas
  if (abiertos < n) {
    salida.push(...generarParentesis(n, actual + "(", abiertos + 1, cerrados));
  }

  // ⬇ BAJAR: si estamos sobre el suelo
  if (cerrados < abiertos) {
    salida.push(...generarParentesis(n, actual + ")", abiertos, cerrados + 1));
  }

  return salida;
}`,

    hints: [
      "<b>Caso base</b>: si <code>actual.length === 2 * n</code>, el camino está completo: devuelve <code>[actual]</code>.",
      "<b>Subir</b>: <code>if (abiertos &lt; n)</code>, llama a <code>generarParentesis(n, actual + \"(\", abiertos + 1, cerrados)</code>.",
      "<b>Juntar</b>: agrega lo que devuelve cada llamada con <code>salida.push(...resultado)</code>. Para <b>bajar</b> usa <code>if (cerrados &lt; abiertos)</code> y <code>actual + \")\"</code>.",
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

/** Categorías de la portada: cada ejercicio va en la tabla de su categoría. */
const CATEGORIES = [
  { icon: "🔁", title: "Algoritmos recursivos", focus: "Caso base + llamada recursiva (divide y vencerás)", ids: ["aplanar", "parentesis", "quicksort"] },
  { icon: "🧮", title: "Programación dinámica", focus: "Subestructura óptima + función de recurrencia", ids: ["mochila", "gatos"] },
  { icon: "⏱️", title: "Algoritmos iterativos", focus: "Bucle invariante + complejidad temporal", ids: ["complejidad"] },
  { icon: "🧭", title: "Problemas NP-difíciles", focus: "Trilema: generalidad, exactitud y velocidad (elige dos)", ids: ["viajante"] },
];

function exerciseCard(ex) {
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
}

function renderHome() {
  const byId = Object.fromEntries(EXERCISES.map((ex) => [ex.id, ex]));
  const used = new Set(CATEGORIES.flatMap((c) => c.ids));
  const others = EXERCISES.filter((ex) => !used.has(ex.id)).map((ex) => ex.id);
  const groups = others.length ? [...CATEGORIES, { icon: "📚", title: "Otros ejercicios", focus: "", ids: others }] : CATEGORIES;
  $("#exercise-cards").innerHTML = groups.map((c) => {
    const list = c.ids.map((id) => byId[id]).filter(Boolean);
    if (!list.length) return "";
    const solved = list.filter((ex) => Progress.get(ex.id).solved).length;
    return `
      <section class="ex-cat">
        <header class="ex-cat-head">
          <div><h2>${c.icon} ${c.title}</h2>${c.focus ? `<p>${c.focus}</p>` : ""}</div>
          <span class="ex-cat-count">${solved} / ${list.length} resueltos</span>
        </header>
        <div class="cards">${list.map(exerciseCard).join("")}</div>
      </section>`;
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
  if (motorLesson) motorLesson.pause();
  if (tab === "practice" && current.type !== "interactive") {
    updateGutter();
    runLiveMotor();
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

/* ---------- 6.3 Motor de animaciones (lección y práctica) ---------- */

let motorLesson = null, motorLive = null, liveTimer = null;

/** Selector de entrada para el motor: botones con los ejemplos del ejercicio. */
function motorInputHTML(ex, name) {
  return ex.motor.examples.map((e, i) =>
    `<button class="chip ${i === ex.motor.defaultIndex ? "on" : ""}" data-${name}="${i}">${e.label}</button>`).join("");
}

function motorArgs(ex, name) {
  const on = $(`[data-${name}].on`);
  return ex.motor.examples[on ? +on.dataset[name] : ex.motor.defaultIndex].args;
}

function motorFor(ex, root) {
  const m = ex.motor;
  const o = { fnName: ex.fnName, fmtCall: m.fmtCall, fmtRet: m.fmtRet, fmtItem: m.fmtItem, watch: m.watch, style: m.style, parts: m.parts };
  Object.keys(o).forEach((k) => o[k] === undefined && delete o[k]); // lo que no se indica usa el valor por defecto del motor
  return new MotorView(root, o);
}

/** Lección: la animación se genera desde el código de la solución de referencia. */
function runLessonMotor() {
  motorLesson.run(current.solution, { args: motorArgs(current, "lx"), start: "begin", forbidFlat: current.forbidFlat });
}

/** Práctica: la animación se genera desde el código del estudiante, mientras escribe. */
function runLiveMotor() {
  if (!current || current.type === "interactive" || !motorLive) return;
  const args = motorArgs(current, "px");
  const expected = current.reference(...args);
  motorLive.run(codeEl().value, {
    args, start: "end", forbidFlat: current.forbidFlat,
    after: (t) => {
      if (!t.ret || t.ret.undef) return "<br>⚠ Tu función devolvió <code>undefined</code>: ¿falta un <code>return</code>?";
      return current.check(t.ret.v, expected)
        ? "<br>✅ <b>¡Resultado correcto para esta entrada!</b> Ejecuta las pruebas para comprobar todos los casos."
        : `<br>❌ Se esperaba ${current.motor.fmtRet(expected)}`;
    },
  });
}

function scheduleLiveMotor() {
  clearTimeout(liveTimer);
  liveTimer = setTimeout(runLiveMotor, 650);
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

  // Animación generada por el motor (solo en los ejercicios de código)
  $(".visualizer").classList.toggle("hidden", !ex.motor);
  if (motorLesson) motorLesson.pause();
  if (ex.motor) {
    $("#viz-input").innerHTML = motorInputHTML(ex, "lx");
    motorLesson = motorFor(ex, $("#motor-lesson"));
    runLessonMotor();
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
  // La solución se desbloquea solo después de ver todas las pistas
  const sol = $("#btn-solution");
  const locked = shown < ex.hints.length;
  sol.disabled = locked;
  sol.textContent = locked ? "🔒 Ver solución" : "👁 Ver solución";
  sol.title = locked ? `Se desbloquea al ver las ${ex.hints.length} pistas (llevas ${shown})` : "Ver la solución de referencia";
}

function initEditor() {
  const ta = codeEl();
  ta.addEventListener("input", () => {
    updateGutter();
    if (current) Progress.set(current.id, { code: ta.value });
    scheduleLiveMotor(); // la animación se arma mientras se escribe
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
    if (Progress.get(current.id).hints < current.hints.length) {
      toast(`Primero revisa las ${current.hints.length} pistas 💡`);
      return;
    }
    if (!confirm("¿Seguro que quieres ver la solución? Intenta resolverlo antes con las pistas que ya tienes.")) return;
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
  else {
    renderPractice(ex);
    $("#motor-live-input").innerHTML = motorInputHTML(ex, "px");
    motorLive = motorFor(ex, $("#motor-live"));
  }

  updateTabsState();
  setTab("learn");
}

/* ===================== 7. ENRUTADOR ===================== */

function route() {
  const match = location.hash.match(/^#\/ejercicio\/([\w-]+)/);
  const ex = match && EXERCISES.find((e) => e.id === match[1]);
  if (motorLesson) motorLesson.pause();
  if (motorLive) motorLive.pause();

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

/* ---------- Tema claro / oscuro ---------- */
const THEME_KEY = "aprendealgo-tema";

function currentTheme() {
  const t = document.documentElement.dataset.theme;
  if (t) return t;
  return window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function setTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem(THEME_KEY, t === "dark" ? "oscuro" : "claro"); } catch {}
  $$("[data-theme-set]").forEach((b) => b.classList.toggle("on", b.dataset.themeSet === t));
}

function initTheme() {
  setTheme(currentTheme());
  $$("[data-theme-set]").forEach((b) => b.addEventListener("click", () => setTheme(b.dataset.themeSet)));
}

document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  initEditor();

  // Elegir la entrada de la animación (lección y práctica)
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-lx], [data-px]");
    if (!b) return;
    const name = "lx" in b.dataset ? "lx" : "px";
    $$(`[data-${name}]`).forEach((x) => x.classList.toggle("on", x === b));
    name === "lx" ? runLessonMotor() : runLiveMotor();
  });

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
