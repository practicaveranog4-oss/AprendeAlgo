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
/** Resalta código de Python (enunciados, soluciones). */
function highlightPy(code) {
  const re = /(#.*$)|('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")|\b(def|return|if|elif|else|for|in|while|and|or|not|True|False|None|pass)\b|\b(\d+)\b/gm;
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
  if (!Array.isArray(v)) return "La entrada debe ser una lista, por ejemplo [1, [2, 3]].";
  if (depth > 50) return "La lista es demasiado profunda.";
  for (const el of v) {
    if (Array.isArray(el)) {
      const err = validateNested(el, depth + 1);
      if (err) return err;
    } else if (!Number.isInteger(el)) {
      return `Solo se permiten números enteros y listas (se encontró ${JSON.stringify(el)}).`;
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
  try { value = JSON.parse(text); } catch { return { error: "No es una lista válida. Usa el formato [1, [2, [3]], 4]." }; }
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
          ["base", "Caso base", "Una lista vacía <code>[]</code> ya está aplanada: se devuelve <code>[]</code>."],
          ["divide", "DIVIDE", "Separar los elementos. Cada <strong>número</strong> ya está resuelto y va <strong>directo</strong> a la salida; cada <strong>sub-arreglo</strong> es un subproblema más pequeño."],
          ["resuelve", "RESUELVE 🎁", "Llamar a <code>aplanar(subArreglo)</code> y confiar en que devuelve su versión plana, sin importar qué tan profundo sea."],
          ["combina", "COMBINA", "Juntar, en el orden original, los números y los arreglos que devolvieron las llamadas."],
          ["in", "Salida", "Un arreglo de un solo nivel."],
        ])}
        <p class="note">💡 En Python, <code>isinstance(x, list)</code> te dice si <code>x</code> es una sub-lista (un subproblema). Para agregar todos los elementos de otra lista a la salida usa <code>salida.extend(otra_lista)</code>; para agregar un solo número, <code>salida.append(x)</code>.</p>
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
      // En el árbol, cada llamada muestra la lista que recibe (casillas; las sub-listas son cajas azules)
      fmtNode: (args) => `<span class="mt-fn">aplanar</span>${dataHTML(args[0])}<span class="dv-type">lista</span>`,
      edge: () => "sub-lista",
      legend: "Cada nodo es una llamada y muestra la <b>lista</b> que recibe. DIVIDE la recorre <b>elemento por elemento</b> (no la parte a la mitad): los números bajan <b>directo</b> a la salida y cada <b>sub-lista</b> (caja azul) es una llamada nueva, más chica. COMBINA junta todo en orden.",
      fmtRet: (v) => `<code>${esc(show(v, 50))}</code>`,
    },

    statement: `
      <h3>Ejercicio 1 · Aplanador de arreglos anidados</h3>
      <p>En el desarrollo web es muy común recibir datos de una API con <strong>listas dentro de otras listas</strong> a profundidades desconocidas.</p>
      <p>Arma con bloques de Python una <strong>función recursiva</strong> <code>aplanar(arr)</code> que tome una lista con múltiples niveles de anidación y devuelva una única lista plana de un solo nivel.</p>
      <div class="io">
        <b>Entrada</b><span>Una lista con números enteros y otras sub-listas anidadas.</span>
        <b>Salida</b><span>Una lista de un solo nivel con todos los números en el mismo orden.</span>
      </div>
      <h4>Sigue la plantilla</h4>
      <div class="io">
        <b>Caso base</b><span>lista vacía → <code>return []</code></span>
        <b>DIVIDE</b><span><code>for x in arr</code>: los números van directo, las sub-listas son subproblemas</span>
        <b>RESUELVE 🎁</b><span><code>plano = aplanar(x)</code></span>
        <b>COMBINA</b><span><code>salida.extend(plano)</code> o <code>salida.append(x)</code>, en orden</span>
      </div>
      <h4>Ejemplos</h4>
<pre class="code">${highlightPy(`aplanar([1, [2, [3, [4]], 5]])
# → [1, 2, 3, 4, 5]

aplanar([[1, 2], [3, [4, [5, [6]]]]])
# → [1, 2, 3, 4, 5, 6]

aplanar([])
# → []`)}</pre>
      <h4>Restricciones</h4>
      <ul class="restrictions">
        <li>La solución debe ser <strong>recursiva</strong>: <code>aplanar</code> se llama a sí misma.</li>
        <li>Respeta el orden original de los números.</li>
      </ul>
      <p class="muted">👀 Mientras armas los bloques, abajo se arma la animación de tu programa.</p>`,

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

    // Punto de partida de la práctica (bloques de Python)
    starterPy: `def aplanar(arr):
    salida = []
    return salida`,

    // Programa en Python: animación de la lección y solución de referencia (se muestra como bloques)
    python: `def aplanar(arr):
    if len(arr) == 0:
        return []
    salida = []
    for x in arr:
        if isinstance(x, list):
            plano = aplanar(x)
            salida.extend(plano)
        else:
            salida.append(x)
    return salida`,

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
      "<b>DIVIDE</b>: recorre <code>arr</code> con el bloque <code>for x in arr:</code>. Con <code>isinstance(x, list)</code> (en <b>Listas</b>) sabes si <code>x</code> es un subproblema (sub-lista) o un número; úsalo dentro de un <code>if … else</code>.",
      "Un número ya está resuelto: va <b>directo</b> a la salida con <code>salida.append(x)</code>.",
      "Una sub-lista: <b>RESUELVE</b> con <code>plano = aplanar(x)</code> (confía en que devuelve la lista plana) y <b>COMBINA</b> con <code>salida.extend(plano)</code>. El <code>return salida</code> va al final, fuera del <code>for</code>.",
    ],

    tests: [
      { input: [1, [2, [3, [4]], 5]], label: "Ejemplo del enunciado" },
      { input: [[1, 2], [3, [4, [5, [6]]]]], label: "Varios niveles" },
      { input: [], label: "Lista vacía" },
      { input: [1, 2, 3], label: "Ya está plano" },
      { input: [[[[[[[42]]]]]]], label: "Anidación muy profunda" },
      { input: [[], [[]], [1, []], [[2]]], label: "Sub-listas vacías" },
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
      // En el árbol, cada llamada muestra la cadena construida: fichas llenas + casillas que faltan
      fmtNode: (args) => {
        const n = args[0], s = typeof args[1] === "string" ? args[1] : "";
        const slots = [...Array(Math.max(2 * n, s.length)).keys()].map((i) =>
          i < s.length ? `<span class="dv-ch">${esc(s[i])}</span>` : `<span class="dv-ch slot">·</span>`).join("");
        return `<span class="mt-fn">generar_parentesis</span><span class="dv-str">${slots}</span>${mountainSVG(s, n, 6)}`
          + `<span class="dv-type">cadena · ${s.length ? `${s.length} de ${2 * n} pasos` : `vacía, faltan ${2 * n} pasos`}</span>`;
      },
      edge: (p, c) => ((c[1] || "").endsWith("(") ? "⬆ agrega (" : "⬇ agrega )"),
      legend: "Cada nodo es una llamada y muestra la <b>cadena</b> construida hasta ahora: las casillas punteadas son los pasos que faltan (por eso la raíz empieza vacía). El árbol no divide a la mitad: <b>se ramifica</b> en ⬆ agregar <code>(</code> y ⬇ agregar <code>)</code>, y cada hijo tiene un carácter más. Las hojas son cadenas completas (caso base) y COMBINA junta las listas que devuelven.",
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
      <p>Arma con bloques de Python una <strong>función recursiva</strong> <code>generar_parentesis(n)</code> que devuelva todas las cadenas con <code>n</code> pares de paréntesis bien balanceados.</p>
      <p>Piénsalo como caminos de montaña: <code>(</code> sube y <code>)</code> baja; el camino nunca baja del suelo y termina en el suelo.</p>
      <div class="io">
        <b>Entrada</b><span>Un número entero <code>n</code> (1 ≤ n ≤ 8).</span>
        <b>Salida</b><span>Una lista con todas las cadenas válidas (el orden no importa).</span>
      </div>
      <h4>La receta</h4>
      <p>La función recibe también el camino construido hasta ahora: <code>generar_parentesis(n, actual="", abiertos=0, cerrados=0)</code>.</p>
      <div class="io">
        <b>Caso base</b><span><code>len(actual) == 2 * n</code> → <code>return [actual]</code></span>
        <b>⬆ Subir</b><span>si <code>abiertos &lt; n</code>: llama con <code>actual + "("</code></span>
        <b>⬇ Bajar</b><span>si <code>cerrados &lt; abiertos</code>: llama con <code>actual + ")"</code></span>
        <b>Juntar</b><span><code>salida.extend(...)</code> con la lista que devuelve cada llamada</span>
      </div>
      <p class="muted">👀 Mientras armas los bloques, abajo se arma la animación de tu programa.</p>
      <h4>Ejemplos</h4>
<pre class="code">${highlightPy(`generar_parentesis(1)
# → ["()"]

generar_parentesis(2)
# → ["(())", "()()"]`)}</pre>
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

    starterPy: `def generar_parentesis(n, actual="", abiertos=0, cerrados=0):
    salida = []
    return salida`,

    python: `def generar_parentesis(n, actual="", abiertos=0, cerrados=0):
    if len(actual) == 2 * n:
        return [actual]
    salida = []
    if abiertos < n:
        sube = generar_parentesis(n, actual + "(", abiertos + 1, cerrados)
        salida.extend(sube)
    if cerrados < abiertos:
        baja = generar_parentesis(n, actual + ")", abiertos, cerrados + 1)
        salida.extend(baja)
    return salida`,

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
      "<b>Caso base</b>: <code>if len(actual) == 2 * n:</code> el camino está completo: <code>return [actual]</code> (una lista con un solo camino).",
      "<b>Subir</b>: <code>if abiertos &lt; n:</code> guarda <code>sube = generar_parentesis(n, actual + \"(\", abiertos + 1, cerrados)</code>. Usa el bloque de llamada con 4 huecos.",
      "<b>Juntar</b>: agrega lo que devuelve cada llamada con <code>salida.extend(sube)</code>. Para <b>bajar</b> usa <code>if cerrados &lt; abiertos:</code> y <code>actual + \")\"</code>, con <code>cerrados + 1</code>.",
    ],

    tests: [1, 2, 3, 4, 5, 6, 8].map((n) => ({ input: n, label: `n = ${n}`, expected: refParentesis(n) })),

    formatInput: (n) => `generar_parentesis(${n})`,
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
  { icon: "🔁", title: "Algoritmos recursivos", focus: "Caso base + llamada recursiva (divide y vencerás)", ids: ["aplanar", "parentesis", "quicksort"], lab: true, carousel: true, congrats: true },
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

/** Tarjeta del Laboratorio (no es un ejercicio: no cuenta como resuelto). */
function labCard() {
  return `
    <a class="ex-card lab-card" href="#/laboratorio">
      <div class="ex-card-top"><span class="ex-card-num">Laboratorio</span><span class="status lab">Para explorar</span></div>
      <h3>🔬 Visualizador de algoritmos recursivos</h3>
      <p>No es un ejercicio: elige entre ${RECURSIVE_CLASSICS.length} algoritmos clásicos (factorial, Fibonacci, MergeSort, Torres de Hanoi…), cambia sus bloques de Python y mira cómo se ejecutan.</p>
      <div class="tags"><span class="tag">Recursión</span><span class="tag">Visualización</span></div>
      <span class="go">Explorar →</span>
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
        ${c.carousel ? `
        <div class="carousel-wrap">
          <button class="car-btn prev" type="button" data-car="-1" aria-label="Ver los ejercicios anteriores">‹</button>
          <div class="cards carousel">${list.map(exerciseCard).join("")}${c.lab ? labCard() : ""}</div>
          <button class="car-btn next" type="button" data-car="1" aria-label="Ver más ejercicios">›</button>
        </div>
        <p class="car-hint">↔ Desliza hacia el lado (o usa las flechas) para ver todos los ejercicios.</p>`
        : `<div class="cards">${list.map(exerciseCard).join("")}${c.lab ? labCard() : ""}</div>`}
      </section>`;
  }).join("");
  setupCarousels();
}

/* ---------- Carrusel: los ejercicios se agregan hacia el lado ---------- */

function updateCarouselButtons(track) {
  const wrap = track.closest(".carousel-wrap");
  const max = track.scrollWidth - track.clientWidth - 2;
  wrap.querySelector(".prev").disabled = track.scrollLeft <= 2;
  wrap.querySelector(".next").disabled = track.scrollLeft >= max;
  wrap.classList.toggle("no-scroll", max <= 0);
}

function setupCarousels() {
  $$(".carousel").forEach((track) => {
    updateCarouselButtons(track);
    track.addEventListener("scroll", () => updateCarouselButtons(track), { passive: true });
    // Arrastrar con el mouse para deslizar (en pantallas táctiles ya se desliza con el dedo)
    let down = null, moved = false;
    track.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      down = { x: e.clientX, left: track.scrollLeft };
      moved = false;
    });
    track.addEventListener("pointermove", (e) => {
      if (!down) return;
      const dx = e.clientX - down.x;
      if (Math.abs(dx) > 6) { moved = true; track.classList.add("dragging"); }
      if (moved) track.scrollLeft = down.left - dx;
    });
    const up = () => { down = null; setTimeout(() => track.classList.remove("dragging"), 0); };
    track.addEventListener("pointerup", up);
    track.addEventListener("pointerleave", up);
    // Si se arrastró, el clic no abre la tarjeta
    track.addEventListener("click", (e) => { if (moved) { e.preventDefault(); moved = false; } }, true);
  });
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-car]");
  if (!b) return;
  const track = b.closest(".carousel-wrap").querySelector(".carousel");
  const card = track.firstElementChild;
  const step = card ? card.getBoundingClientRect().width + 19 : 340;
  track.scrollBy({ left: +b.dataset.car * step, behavior: "smooth" });
});
window.addEventListener("resize", () => $$(".carousel").forEach(updateCarouselButtons));

/* ---------- Felicitaciones al aprobar un ejercicio (categorías con congrats) ---------- */

function showCongrats(ex) {
  const cat = CATEGORIES.find((c) => c.ids.includes(ex.id));
  const ids = cat ? cat.ids : [];
  const next = EXERCISES.find((e) => e.id === ids[ids.indexOf(ex.id) + 1]);
  const done = ids.filter((id) => Progress.get(id).solved).length;
  const confetti = Array.from({ length: 28 }, (_, i) =>
    `<i style="--x:${Math.round(Math.random() * 100)}%;--d:${(Math.random() * 0.8).toFixed(2)}s;--c:${["#6d5df5", "#f59e0b", "#22c55e", "#ef4444", "#3b82f6"][i % 5]}"></i>`).join("");
  const box = document.createElement("div");
  box.className = "congrats";
  box.innerHTML = `
    <div class="congrats-card" role="dialog" aria-modal="true" aria-labelledby="congrats-title">
      <div class="congrats-confetti">${confetti}</div>
      <div class="congrats-icon">🏆</div>
      <h2 id="congrats-title">¡Felicitaciones!</h2>
      <p>Aprobaste el <b>Ejercicio ${ex.num}: ${esc(ex.title)}</b>.</p>
      <p class="muted">Usaste la recursión: un caso base, subproblemas más chicos del mismo tipo y confianza en que la llamada recursiva entrega su parte. 🎁</p>
      ${cat ? `<p class="congrats-count">${cat.icon} ${esc(cat.title)}: <b>${done} de ${ids.length}</b> aprobados</p>` : ""}
      <div class="congrats-btns">
        <button class="btn secondary" type="button" data-congrats="close">Seguir aquí</button>
        ${next ? `<a class="btn primary" href="#/ejercicio/${next.id}" data-congrats="close">Siguiente: ${esc(next.title)} →</a>`
          : `<a class="btn primary" href="#/" data-congrats="close">Volver a los ejercicios</a>`}
      </div>
    </div>`;
  document.body.appendChild(box);
  const close = () => box.remove();
  box.addEventListener("click", (e) => { if (e.target === box || e.target.closest("[data-congrats]")) close(); });
  document.addEventListener("keydown", function onKey(e) { if (e.key === "Escape") { close(); document.removeEventListener("keydown", onKey); } });
  box.querySelector(".btn.primary").focus();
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

function motorFor(ex, root, extra = {}) {
  const m = ex.motor;
  const o = { fnName: ex.fnName, fmtCall: m.fmtCall, fmtRet: m.fmtRet, fmtItem: m.fmtItem, watch: m.watch, style: m.style, parts: m.parts, fmtNode: m.fmtNode, edge: m.edge, legend: m.legend, ...extra };
  Object.keys(o).forEach((k) => o[k] === undefined && delete o[k]); // lo que no se indica usa el valor por defecto del motor
  return new MotorView(root, o);
}

/** Lección: la animación se genera desde el código de la solución de referencia
    o, si el ejercicio la tiene en Python, desde los bloques de Python que están al lado
    (el algoritmo del ejercicio u otro algoritmo recursivo elegido con los botones). */
function runLessonMotor() {
  if (!current.python || !pyLesson || !lessonAlgo) {
    motorLesson.run(current.solution, { args: motorArgs(current, "lx"), start: "begin", forbidFlat: current.forbidFlat });
    return;
  }
  const on = $("[data-lx].on");
  const args = lessonAlgo.examples[on ? +on.dataset.lx : lessonAlgo.defaultIndex].args;
  const g = pyGen(pyLesson.program(), pyLesson.mainName);
  pyLesson.markBad(g.missing || []);
  if (g.error) { motorLesson.notice(`✏️ ${g.error}`, "bad"); return; }
  if (g.missing.length) { motorLesson.notice("✏️ Hay un bloque con un hueco vacío (marcado en rojo): complétalo para ver la animación.", "bad"); return; }
  motorLesson.o.fnName = g.fnName;
  motorLesson.run(g.js, { args, start: "begin", pyLines: g.pyLines, lineMap: g.lineMap });
}

document.addEventListener("click", (e) => {
  if (e.target.closest("#pyb-reset") && pyLesson && lessonAlgo) pyLesson.load(lessonAlgo.python).then(() => runLessonMotor());
  if (e.target.closest("#pyb-view") && pyLesson) togglePyView(pyLesson, $("#pyb-view"));
});

/** Alterna un área de bloques entre bloques y Python puro, y actualiza el texto del botón. */
function togglePyView(blocks, btn, on = !blocks.pyOn) {
  blocks.showPython(on);
  btn.textContent = on ? "🧱 Ver bloques" : "🐍 Ver Python";
  btn.classList.toggle("on", on);
}

/* Bloques de Python de la lección (ejercicios con python) */
let pyLesson = null, lessonAlgo = null;

/** El algoritmo del ejercicio (los demás clásicos están en el Laboratorio). */
function lessonAlgos(ex) {
  return [{
    id: "ex", name: ex.algoName || ex.title, icon: "⭐", idea: null, python: ex.python,
    examples: ex.motor.examples, defaultIndex: ex.motor.defaultIndex, motor: ex.motor,
  }];
}

function setupPyLesson(ex) {
  const box = $("#pyb");
  const py = ex.motor && ex.python;
  box.classList.toggle("on", !!py);
  pyLesson = null;
  lessonAlgo = null;
  if (!py) return;
  const old = $("#pyb-ws").nextElementSibling;
  if (old && old.classList.contains("pyb-pytext")) old.remove(); // vista de Python del ejercicio anterior
  $("#pyb-view").textContent = "🐍 Ver Python";
  $("#pyb-view").classList.remove("on");
  const ws = $("#pyb-ws");
  ws.classList.remove("hidden");
  ws.innerHTML = `<p class="muted small pyb-loading">Cargando los bloques…</p>`;
  pyLesson = new PyBlocks(ws, { onChange: () => runLessonMotor() });
  selectLessonAlgo(ex, "ex");
}

/** Carga un algoritmo: sus bloques, sus entradas de ejemplo y un motor con su forma de dibujar. */
function selectLessonAlgo(ex, id) {
  const algo = lessonAlgos(ex).find((a) => a.id === id);
  if (!algo || !pyLesson) return;
  lessonAlgo = algo;
  $("#viz-input").innerHTML = algo.examples.map((e, i) =>
    `<button class="chip ${i === algo.defaultIndex ? "on" : ""}" data-lx="${i}">${esc(e.label)}</button>`).join("");

  const mode = motorLesson ? motorLesson.mode : "trust";
  if (motorLesson) motorLesson.pause();
  const m = algo.motor || {};
  const o = {
    fnName: ex.fnName, fmtCall: m.fmtCall, fmtRet: m.fmtRet, fmtItem: m.fmtItem, watch: m.watch, parts: m.parts,
    fmtNode: m.fmtNode, edge: m.edge, legend: m.legend,
    lang: "py", hideCode: true, mode,
    onLine: (line, bid, py) => { if (pyLesson) pyLesson.highlight(bid, py); },
  };
  Object.keys(o).forEach((k) => o[k] === undefined && delete o[k]);
  motorLesson = new MotorView($("#motor-lesson"), o);

  pyLesson.mainName = pyToBlocks(algo.python).find((b) => b.type === "py_def").fields.NAME;
  const mine = pyLesson;
  pyLesson.load(algo.python).then((ok) => {
    if (pyLesson !== mine || lessonAlgo !== algo) return;
    if (!ok) $("#motor-lesson .mt").classList.remove("nocode"); // sin bloques: el Python se ve en el panel de código
    runLessonMotor();
  });
}

/** Práctica: la animación se genera desde el código del estudiante, mientras escribe. */
function runLiveMotor() {
  if (!current || current.type === "interactive" || !motorLive) return;
  const args = motorArgs(current, "px");
  const expected = current.reference(...args);
  const prog = practiceProgram();
  if (prog.problem) { motorLive.notice(`✏️ ${prog.problem}`, "bad"); return; }
  motorLive.o.fnName = prog.fnName;
  motorLive.run(prog.code, {
    args, start: "end", forbidFlat: current.forbidFlat, pyLines: prog.pyLines, lineMap: prog.lineMap,
    after: (t) => {
      if (!t.ret || t.ret.undef) return prog.py
        ? "<br>⚠ Tu función devolvió <code>None</code>: ¿falta un bloque <code>return</code>?"
        : "<br>⚠ Tu función devolvió <code>undefined</code>: ¿falta un <code>return</code>?";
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
    const py = !!ex.python;
    if (!py) motorLesson = motorFor(ex, $("#motor-lesson"));
    setupPyLesson(ex);
    if (!py) runLessonMotor();
  }

  $("#btn-understood").textContent = Progress.get(ex.id).lessonDone
    ? "Ir al ejercicio →"
    : "Entendido, ¡ir al ejercicio! →";
}

/* ---------- 6.5 Práctica ---------- */

const codeEl = () => $("#code");

/* Ejercicios con starterPy: el estudiante arma su solución con bloques de Python */
const isPyEx = (ex) => !!(ex && ex.starterPy);
let pracBlocks = null;

/** Programa de la práctica listo para ejecutar: { code, fnName, py, pyLines, lineMap, problem }. */
function practiceProgram(ex = current) {
  if (!isPyEx(ex)) return { code: codeEl().value, fnName: ex.fnName, py: false };
  if (!pracBlocks) return { problem: "Los bloques todavía se están cargando…", py: true };
  const prefer = pyToBlocks(ex.starterPy)[0].fields.NAME;
  const g = pyGen(pracBlocks.program(), prefer);
  pracBlocks.markBad(g.missing || []);
  if (g.error) return { problem: g.error, py: true };
  if (g.missing.length) return { problem: "Hay un bloque con un hueco vacío (marcado en rojo): complétalo.", py: true };
  return { code: g.js, fnName: g.fnName, py: true, pyLines: g.pyLines, lineMap: g.lineMap };
}

/** Muestra los bloques de la práctica (los guardados o el punto de partida). */
function setupPracticeBlocks(ex) {
  const py = isPyEx(ex);
  $("#prac-ws").classList.toggle("hidden", !py);
  $("#js-editor").classList.toggle("hidden", py);
  $("#file-name").textContent = py ? "solucion.py · bloques" : "solucion.js";
  $("#kbd-hint").innerHTML = py ? "🧱 Arrastra bloques desde las categorías de la izquierda" : "<kbd>Ctrl</kbd> + <kbd>Enter</kbd> para ejecutar";
  $("#btn-toggle-statement").classList.toggle("hidden", !py);
  $("#btn-pyview").classList.toggle("hidden", !py);
  if (!py) return;
  if (!pracBlocks) {
    pracBlocks = new PyBlocks($("#prac-ws"), {
      onChange: (prog) => {
        if (!isPyEx(current)) return;
        Progress.set(current.id, { py: prog });
        scheduleLiveMotor();
      },
    });
  }
  pracBlocks.mainName = pyToBlocks(ex.starterPy)[0].fields.NAME;
  if (pracBlocks.pyOn) togglePyView(pracBlocks, $("#btn-pyview"), false);
  const saved = Progress.get(ex.id).py;
  const done = saved && saved.length ? pracBlocks.loadBlocks(saved) : pracBlocks.load(ex.starterPy);
  done.then(() => { if (current === ex) runLiveMotor(); });
}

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
  setupPracticeBlocks(ex);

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

  $("#btn-pyview").addEventListener("click", () => { if (pracBlocks) togglePyView(pracBlocks, $("#btn-pyview")); });

  $("#btn-toggle-statement").addEventListener("click", () => {
    const grid = $(".practice-grid");
    const hide = !grid.classList.contains("no-statement");
    grid.classList.toggle("no-statement", hide);
    $("#btn-toggle-statement").textContent = hide ? "📖 Mostrar enunciado" : "📕 Ocultar enunciado";
  });

  $("#btn-reset").addEventListener("click", () => {
    if (isPyEx(current)) {
      if (!confirm("¿Reiniciar los bloques? Se perderá tu programa actual.")) return;
      Progress.set(current.id, { py: null });
      pracBlocks.load(current.starterPy).then(() => runLiveMotor());
      return;
    }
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
    const py = isPyEx(current);
    box.innerHTML = `
      <h3>Solución de referencia <button class="btn secondary small" id="btn-copy-sol">${py ? "Cargar en los bloques" : "Copiar al editor"}</button></h3>
      <pre class="code"><code>${py ? highlightPy(current.python) : highlight(current.solution)}</code></pre>`;
    box.classList.remove("hidden");
    $("#btn-copy-sol").addEventListener("click", () => {
      if (py) {
        if (!confirm("Esto reemplazará tus bloques actuales. ¿Continuar?")) return;
        pracBlocks.load(current.python).then(() => {
          Progress.set(current.id, { py: pracBlocks.program() });
          runLiveMotor();
        });
        toast("Solución cargada en los bloques");
        return;
      }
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
  const results = $("#results");
  const prog = practiceProgram(ex);
  if (prog.problem) {
    results.innerHTML = `<div class="summary fail">✏️ ${prog.problem}</div>`;
    return;
  }
  const code = prog.code;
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
    code, fnName: prog.fnName, forbidFlat: ex.forbidFlat, inputs: ex.tests.map((t) => t.input),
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
      obtained = prog.py
        ? `<code>None</code> <span class="muted">— ¿olvidaste el bloque <code>return</code>?</span>`
        : `<code>undefined</code> <span class="muted">— ¿olvidaste el <code>return</code>?</span>`;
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

  if (all && !looksRecursive(code, prog.fnName)) {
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
  const prog = practiceProgram(ex);
  if (prog.problem) { out.innerHTML = `<div class="summary fail">✏️ ${prog.problem}</div>`; return; }
  const code = prog.code;
  const forbidden = preCheck(ex, code);
  if (forbidden) {
    out.innerHTML = `<div class="summary fail">⛔ ${esc(forbidden)}</div>`;
    return;
  }

  out.innerHTML = `<p class="muted">Ejecutando…</p>`;
  const res = await runUserCode({ code, fnName: prog.fnName, forbidFlat: ex.forbidFlat, inputs: [parsed.value] });
  renderLogs(res.logs);

  if (res.timeout) { out.innerHTML = `<div class="summary fail">⏱ Tiempo agotado: revisa tu caso base.</div>`; return; }
  if (res.compileError) { out.innerHTML = `<div class="summary fail">⚠ ${esc(res.compileError)}</div>`; return; }

  const r = res.results[0];
  const expected = ex.reference(parsed.value);
  const describe = ex.describeOutput || show;
  const ok = r.ok && !r.undef && ex.check(r.output, expected);
  const obtained = !r.ok ? `<span class="err">${esc(r.error)}</span>`
    : r.undef ? `<code>${prog.py ? "None" : "undefined"}</code>`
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
  // Felicitaciones cada vez que se aprueba un ejercicio de una categoría con "congrats" (recursivos)
  const cat = CATEGORIES.find((c) => c.ids.includes(ex.id));
  const congrats = cat && cat.congrats;
  if (Progress.get(ex.id).solved) { if (congrats) showCongrats(ex); return; }
  Progress.set(ex.id, { solved: true });
  updateGlobalProgress();
  if (current === ex) updateTabsState();
  if (congrats) showCongrats(ex);
  else toast("¡Ejercicio resuelto! 🎉");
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
    motorLive = motorFor(ex, $("#motor-live"), isPyEx(ex) ? {
      lang: "py", hideCode: true,
      onLine: (line, id, py) => { if (pracBlocks) pracBlocks.highlight(id, py); },
    } : {});
  }

  updateTabsState();
  setTab("learn");
}

/* ===================== 7. ENRUTADOR ===================== */

function route() {
  const match = location.hash.match(/^#\/ejercicio\/([\w-]+)/);
  const ex = match && EXERCISES.find((e) => e.id === match[1]);
  const lab = location.hash.startsWith("#/laboratorio");
  if (motorLesson) motorLesson.pause();
  if (motorLive) motorLive.pause();
  Lab.pause();
  $("#view-lab").classList.toggle("hidden", !lab);

  if (lab) {
    current = null;
    $("#view-home").classList.add("hidden");
    $("#view-exercise").classList.add("hidden");
    Lab.open();
  } else if (ex) {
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
