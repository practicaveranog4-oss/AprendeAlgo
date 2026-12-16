/* =========================================================
   AprendeAlgo — Motor de animaciones a partir del código
   ---------------------------------------------------------
   Toma el código de una función recursiva "simple", la ejecuta
   registrando cada llamada (sus argumentos y lo que devuelve) y
   cada línea que se ejecuta (con el valor de sus variables).
   Con eso arma el árbol de llamadas animado, paso a paso.

   Nada de la animación está hecho a mano: cambia el código y
   cambia la animación. Cada ejercicio solo agrega "extras":
   cómo dibujar sus argumentos, sus resultados y sus partes.
   ========================================================= */

/* ---------- 1. Trazador (se ejecuta dentro de un Web Worker) ---------- */

/**
 * Ejecuta fnName(...args) registrando cada llamada y cada línea ejecutada.
 * Se serializa al Worker, por eso no usa nada externo.
 */
function tracerCore(d) {
  const { code, fnName, args, maxCalls, maxDepth, maxEvents, forbidFlat } = d;
  const nodes = [], events = [], stack = [], logs = [];
  const copy = (v) => {
    if (v === undefined) return { undef: true };
    try { return { v: JSON.parse(JSON.stringify(v)) }; } catch { return { v: String(v) }; }
  };
  const con = {
    log: (...a) => { if (logs.length < 60) logs.push(a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" ")); },
  };
  con.info = con.warn = con.error = con.log;
  class Limit extends Error {}

  /* --- Instrumentación: después de cada instrucción se anota la línea y las variables --- */
  const names = new Set();
  const header = code.match(new RegExp(`function\\s+${fnName}\\s*\\(([^)]*)\\)`)) ||
    code.match(new RegExp(`${fnName}\\s*=\\s*(?:function\\s*)?\\(([^)]*)\\)\\s*=>?`));
  if (header) header[1].split(",").forEach((p) => { const m = p.match(/^\s*([A-Za-z_$][\w$]*)/); if (m) names.add(m[1]); });
  const params = [...names];
  for (const m of code.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
  // "let a, b, c;" (lo usa el código generado desde los bloques de Python)
  for (const m of code.matchAll(/\b(?:let|var)\s+([A-Za-z_$][\w$]*(?:\s*,\s*[A-Za-z_$][\w$]*)+)\s*;/g)) {
    m[1].split(",").forEach((k) => names.add(k.trim()));
  }
  for (const m of code.matchAll(/\b(?:const|let|var)\s*[[{]([^\]}]*)[\]}]/g)) {
    m[1].split(",").forEach((p) => { const k = p.match(/^\s*(?:\.\.\.)?([A-Za-z_$][\w$]*)/); if (k) names.add(k[1]); });
  }
  names.delete(fnName);
  const snap = `(() => { const o = {}; ${[...names].map((n) => `try { if (typeof ${n} !== "function") o[${JSON.stringify(n)}] = ${n}; } catch (e) {}`).join(" ")} return o; })()`;

  const splitComment = (line) => {
    let q = null;
    for (let i = 0; i < line.length - 1; i++) {
      const ch = line[i];
      if (q) { if (ch === "\\") i++; else if (ch === q) q = null; }
      else if (ch === '"' || ch === "'" || ch === "`") q = ch;
      else if (ch === "/" && line[i + 1] === "/") return [line.slice(0, i), line.slice(i)];
    }
    return [line, ""];
  };
  const srcLines = code.split("\n");
  const instrumented = srcLines.map((line, i) => {
    const [c, comment] = splitComment(line);
    const t = c.trimEnd();
    if (!t.trim()) return line;
    const probe = ` __s(${i + 1}, ${snap});`;
    const head = t.trim();
    // "if (...) x;" seguido de "else" (sin llaves): una anotación ahí separaría el if de su else
    const nextLine = srcLines.slice(i + 1).find((l) => l.trim());
    const beforeElse = nextLine && /^\s*else\b/.test(nextLine) && !/\}\s*;?$/.test(t);
    if (/;$/.test(t) && !beforeElse && !/^(return|throw|break|continue|for)\b/.test(head)) return t + probe + (comment ? " " + comment : "");
    // "return …;" en su propia línea (después de "{", ";" o "}"): se anota antes de devolver
    const prevLine = srcLines.slice(0, i).reverse().find((l) => splitComment(l)[0].trim());
    if (/^return\b.*;$/.test(head) && (!prevLine || /[{;}]$/.test(splitComment(prevLine)[0].trim()))) {
      return t.replace(/^(\s*)/, `$1__s(${i + 1}, ${snap}); `) + (comment ? " " + comment : "");
    }
    if (/(\)|\belse|=>)\s*\{$/.test(t) && !/^switch\b/.test(head)) return t + probe + (comment ? " " + comment : "");
    return line;
  }).join("\n");

  const probe = (line, vars) => {
    if (!stack.length) return;
    if (events.length >= maxEvents) throw new Limit("events");
    const id = stack[stack.length - 1];
    const v = copy(vars).v || {};
    const node = nodes[id];
    // La primera anotación (al entrar) se guarda en la llamada: no es un paso aparte
    if (!node.vars0) { node.vars0 = v; node.line0 = line; return; }
    events.push(["l", id, line, v]);
  };

  const wrap = (f) => function (...a) {
    if (nodes.length >= maxCalls) throw new Limit("calls");
    if (stack.length >= maxDepth) throw new Limit("depth");
    const parent = stack.length ? stack[stack.length - 1] : null;
    const node = { id: nodes.length, parent, depth: stack.length, args: a.map((x) => copy(x).v), kids: [] };
    if (parent !== null) nodes[parent].kids.push(node.id);
    nodes.push(node);
    events.push(["c", node.id]);
    stack.push(node.id);
    try {
      const r = f.apply(this, a);
      node.ret = copy(r);
      events.push(["r", node.id]);
      return r;
    } catch (e) {
      if (!(e instanceof Limit)) { node.err = `${e.name}: ${e.message}`; events.push(["e", node.id]); }
      throw e;
    } finally {
      stack.pop();
    }
  };

  const saved = { flat: Array.prototype.flat, flatMap: Array.prototype.flatMap };
  if (forbidFlat) {
    const blocked = () => { throw new Error("No está permitido usar .flat() ni .flatMap() en este ejercicio."); };
    Array.prototype.flat = blocked;
    Array.prototype.flatMap = blocked;
  }
  const out = { nodes, events, logs, params };
  try {
    // "const f = ..." no se puede reasignar: se cambia por "var" para poder envolverla
    const fix = (src) => src.replace(new RegExp(`\\b(?:const|let)\\s+${fnName}\\b`), `var ${fnName}`);
    const build = (src) => new Function("__wrap", "__s", "console",
      `"use strict";\n${fix(src)}\n;if (typeof ${fnName} !== "function") return null;\n${fnName} = __wrap(${fnName});\nreturn ${fnName};`
    )(wrap, probe, con);
    let fn;
    try {
      fn = build(instrumented);
    } catch {
      try { fn = build(code); out.noLines = true; } // si la instrumentación falla, solo se siguen las llamadas
      catch (e) { out.compileError = `${e.name}: ${e.message}`; return out; }
    }
    if (!fn) { out.compileError = `No se encontró la función "${fnName}". No cambies su nombre.`; return out; }
    try {
      const r = fn(...JSON.parse(JSON.stringify(args)));
      out.ret = copy(r);
    } catch (e) {
      if (e instanceof Limit) out.limit = e.message;
      else if (e instanceof RangeError) out.limit = "depth";
      else out.error = `${e.name}: ${e.message}`;
    }
    return out;
  } finally {
    Array.prototype.flat = saved.flat;
    Array.prototype.flatMap = saved.flatMap;
  }
}

const TRACER_SRC = `const tracerCore = ${tracerCore.toString()};
self.onmessage = (e) => self.postMessage(tracerCore(e.data));`;
let tracerURL = null;

/** Traza el código en un Worker con tiempo límite (un bucle infinito no congela la página). */
function traceCode(payload, timeout = 1500) {
  const data = { maxCalls: 250, maxDepth: 40, maxEvents: 2500, ...payload };
  return new Promise((resolve) => {
    let worker;
    try {
      tracerURL = tracerURL || URL.createObjectURL(new Blob([TRACER_SRC], { type: "text/javascript" }));
      worker = new Worker(tracerURL);
    } catch {
      resolve(tracerCore(data));
      return;
    }
    const timer = setTimeout(() => { worker.terminate(); resolve({ timeout: true, nodes: [], events: [] }); }, timeout);
    worker.onmessage = (e) => { clearTimeout(timer); worker.terminate(); resolve(e.data); };
    worker.onerror = (e) => { e.preventDefault(); clearTimeout(timer); worker.terminate(); resolve(tracerCore(data)); };
    worker.postMessage(data);
  });
}

/* ---------- 2. Dibujo de valores (extras por defecto) ---------- */

/** Un valor en una línea, recortado si es muy largo. */
function shortValue(v, max = 40) {
  let s;
  try { s = JSON.stringify(v); } catch { s = String(v); }
  if (s === undefined) s = "undefined";
  s = s.replace(/,/g, ", ");
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Un valor escrito como en Python: True, False, None, 'texto'. */
function pyRepr(v) {
  if (v === null || v === undefined) return "None";
  if (v === true) return "True";
  if (v === false) return "False";
  if (Array.isArray(v)) return `[${v.map(pyRepr).join(", ")}]`;
  if (typeof v === "string") return `'${v.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
  if (typeof v === "object") return `{${Object.entries(v).map(([k, x]) => `'${k}': ${pyRepr(x)}`).join(", ")}}`;
  return String(v);
}
/* ---------- Dibujo del dato según su tipo (en lugar de una nube) ---------- */

/** Una lista se ve como casillas, una cadena como letras en fichas y un número como un número. */
function dataHTML(v, depth = 0) {
  if (Array.isArray(v)) {
    if (!v.length) return `<span class="dv-list empty"><span class="dv-empty">vacía</span></span>`;
    const shown = v.slice(0, 10).map((x) => `<span class="dv-cell">${dataHTML(x, depth + 1)}</span>`).join("");
    return `<span class="dv-list ${depth ? "nested" : ""}">${shown}${v.length > 10 ? `<span class="dv-more">+${v.length - 10}</span>` : ""}</span>`;
  }
  if (typeof v === "string") {
    if (!v.length) return `<span class="dv-str empty"><span class="dv-empty">"" vacía</span></span>`;
    return `<span class="dv-str">${[...v].slice(0, 16).map((c) => `<span class="dv-ch">${esc(c)}</span>`).join("")}${v.length > 16 ? `<span class="dv-more">…</span>` : ""}</span>`;
  }
  if (typeof v === "number") return depth ? esc(String(v)) : `<span class="dv-num">${esc(String(v))}</span>`;
  return `<span class="dv-num">${esc(pyRepr(v))}</span>`;
}

/** Nombre del tipo de dato, para la etiqueta del nodo. */
function dataType(v) {
  if (Array.isArray(v)) return "lista";
  if (typeof v === "string") return "cadena";
  if (typeof v === "number") return "número";
  if (typeof v === "boolean") return "booleano";
  return "";
}

function shortPy(v, max = 40) {
  const s = pyRepr(v);
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

/* ---------- 3. Vista del motor ---------- */

const MOTOR_SPEEDS = [1500, 1050, 700, 430, 220];

class MotorView {
  /**
   * @param {HTMLElement} root  contenedor
   * @param {object} o  {
   *   fnName, fmtCall(args), fmtRet(value),
   *   watch: ["salida"]  variable que se muestra dentro de cada llamada,
   *   style: "tpl" (por defecto) | "tree"
   *     "tpl" = la plantilla: cada llamada es una nube con flechas DIVIDE / RESUELVE / COMBINA,
   *     con los modos 🎁 Confiar (las llamadas recursivas quedan cerradas y solo entregan su
   *     resultado) y 🌀 Rastrear (se abren todas). Sirve para cualquier función recursiva.
   *   mode: "trust" (por defecto) | "trace" | "hide" (🙈 oculta las llamadas recursivas),
   *   parts(args) → [{ direct: valor } | { sub: true }]  partes que van directo (opcional),
   *   fmtItem(valor)  cómo dibujar cada elemento de la salida (opcional),
   *   lang: "js" | "py"  cómo se escriben los valores (py: True, None, 'texto'),
   *   hideCode: true  oculta el panel de código (el código se ve en los bloques),
   *   onLine(línea)  avisa qué línea del código se está ejecutando (para resaltar su bloque),
   *   fmtNode(args)  cómo se dibuja el dato de cada llamada en el árbol (por defecto, según su tipo),
   *   edge(argsPadre, argsHijo, k)  texto de la rama que va a cada subproblema (ej. "+ (" o "mitad izq."),
   *   legend  explicación breve de cómo leer el árbol
   * }
   */
  constructor(root, o) {
    this.root = root;
    this.o = { watch: [], style: "tpl", mode: "trust", ...o };
    this.mode = this.o.mode;
    this.open = new Set();
    this.trace = null;
    this.s = 0;
    this.timer = null;
    const tpl = this.o.style === "tpl";
    root.innerHTML = `
      <div class="mt ${o.compact ? "compact" : ""} ${o.hideCode ? "nocode" : ""}">
        <div class="mt-bar">
          ${tpl ? `<div class="mt-modes" role="group" aria-label="Cómo ver la recursión">
            <button data-mode="hide" title="Oculta las llamadas recursivas: solo se ve la llamada principal y lo que devuelve">🙈 Ocultar recursión</button>
            <button data-mode="trust" title="Las llamadas recursivas quedan cerradas: solo entregan su resultado">🎁 Confiar</button>
            <button data-mode="trace" title="Se abren todas las llamadas, en el orden en que se ejecutan">🌀 Rastrear</button>
          </div>` : ""}
          <div class="mt-play">
            <button class="icon-btn" data-m="first" title="Ir al inicio">⏮</button>
            <button class="icon-btn" data-m="prev" title="Paso anterior">◀</button>
            <button class="icon-btn play" data-m="play" title="Reproducir / pausar">▶</button>
            <button class="icon-btn" data-m="next" title="Paso siguiente">▶▏</button>
            <button class="icon-btn" data-m="last" title="Ir al final">⏭</button>
          </div>
          <label class="speed" title="Velocidad">⏩ <input type="range" class="mt-speed" min="1" max="5" value="3" aria-label="Velocidad"></label>
        </div>
        <div class="mt-scrubrow">
          <input type="range" class="scrub" min="0" max="0" value="0" aria-label="Paso">
          <span class="mt-chip">👣 <b class="mt-step">0 / 0</b></span>
          <span class="mt-chip">📞 <b class="mt-calls">0</b> llamadas</span>
          <span class="mt-chip">🪜 <b class="mt-depth">0</b> niveles</span>
        </div>
        <div class="viz-msg mt-msg"></div>
        ${o.legend ? `<div class="mt-legend">🌳 <span>${o.legend}</span></div>` : ""}
        <div class="mt-wrap"><div class="mt-tree"></div></div>
        <div class="mt-info">
          <div class="mt-panel mt-codep"><h5>📄 Código <span class="muted mt-code-who"></span></h5><pre class="mt-code"></pre></div>
          <div class="mt-panel"><h5>🔎 Variables <span class="muted mt-vars-who"></span></h5><div class="mt-vars"></div></div>
          <div class="mt-panel mt-stack"><h5>📚 Pila de llamadas</h5><div class="mt-stack-list"></div></div>
        </div>
      </div>`;
    const q = (s) => root.querySelector(s);
    this.el = {
      msg: q(".mt-msg"), tree: q(".mt-tree"), wrap: q(".mt-wrap"), scrub: q(".scrub"), speed: q(".mt-speed"),
      calls: q(".mt-calls"), depth: q(".mt-depth"), step: q(".mt-step"), stack: q(".mt-stack-list"), play: q('[data-m="play"]'),
      code: q(".mt-code"), codeWho: q(".mt-code-who"), vars: q(".mt-vars"), varsWho: q(".mt-vars-who"),
    };
    root.querySelector(".mt-bar").addEventListener("click", (e) => {
      const md = e.target.closest("[data-mode]");
      if (md) { this.setMode(md.dataset.mode); return; }
      const b = e.target.closest("[data-m]");
      if (!b || !this.trace) return;
      const m = b.dataset.m;
      if (m === "play") { this.timer ? this.pause() : this.play(); return; }
      this.pause();
      if (m === "first") this.go(0);
      if (m === "prev") this.go(this.s - 1);
      if (m === "next") this.go(this.s + 1);
      if (m === "last") this.go(this.E);
    });
    this.el.scrub.addEventListener("input", () => { this.pause(); this.go(+this.el.scrub.value); });
    this.el.speed.addEventListener("input", () => { if (this.timer) { this.pause(); this.play(); } });
    // Abrir (clic en 🎁 o en la nube) o cerrar (−) una llamada
    this.el.tree.addEventListener("click", (e) => {
      const f = e.target.closest("[data-fold]"), o = e.target.closest("[data-open]");
      if (!this.trace || (!f && !o)) return;
      const id = +(f ? f.dataset.fold : o.dataset.open);
      if (f) this.close(id); else this.openCall(id);
    });
    window.addEventListener("resize", () => { if (this.trace && this.o.style === "tpl") this.drawLinks(); });
    this.paintModes();
  }

  /** Cantidad de pasos visibles (en modo Confiar se saltan los de las llamadas cerradas). */
  get E() { return this.trace ? this.vis.length : 0; }

  paintModes() {
    this.root.querySelectorAll("[data-mode]").forEach((b) => b.classList.toggle("on", b.dataset.mode === this.mode));
  }

  /** ¿Se dibuja esta llamada? Sí, si todas sus llamadas de arriba están abiertas. */
  shown(id) {
    if (this.mode === "hide") return id === 0;
    for (let p = this.trace.nodes[id].parent; p !== null; p = this.trace.nodes[p].parent) if (!this.open.has(p)) return false;
    return true;
  }

  /** Recalcula qué eventos se ven: las líneas solo de las llamadas abiertas; entrar y devolver, de las dibujadas. */
  refilter() {
    const t = this.trace, keep = this.s ? this.vis[this.s - 1] : -1;
    if (this.o.style !== "tpl") { this.vis = t.events.map((_, i) => i); return; }
    const vis = new Map();
    this.vis = [];
    t.events.forEach((ev, i) => {
      const id = ev[1];
      if (!vis.has(id)) vis.set(id, this.shown(id));
      if (vis.get(id) && (ev[0] !== "l" || this.open.has(id))) this.vis.push(i);
    });
    this.s = this.vis.filter((i) => i <= keep).length;
  }

  setMode(m) {
    if (m === this.mode && this.trace) return;
    this.mode = m;
    this.paintModes();
    if (!this.trace) return;
    this.pause();
    this.open = new Set(m === "trace" ? this.trace.nodes.map((n) => n.id) : [0]);
    this.rebuild();
  }

  openCall(id) {
    if (this.open.has(id) || this.mode === "hide") return;
    this.pause();
    this.open.add(id);
    this.rebuild();
  }

  close(id) {
    if (!id || !this.open.has(id)) return;
    this.pause();
    this.open.delete(id);
    this.rebuild();
  }

  /** Vuelve a dibujar el árbol (tras abrir o cerrar llamadas) conservando el momento de la ejecución. */
  rebuild() {
    this.refilter();
    this.el.tree.innerHTML = this.nodeHTML(this.trace.nodes[0], true) + (this.o.style === "tpl" ? `<svg class="mt-links"></svg>` : "");
    this.el.scrub.max = this.E;
    this.go(this.s);
  }

  sv(v, max) { return this.o.lang === "py" ? shortPy(v, max) : shortValue(v, max); }
  /** El dato de una llamada, dibujado según su tipo (lista, cadena, número…). */
  node(args) {
    if (this.o.fmtNode) return this.o.fmtNode(args);
    const names = (this.trace && this.trace.params) || [];
    const fn = `<span class="mt-fn">${esc(this.o.fnName)}</span>`;
    if (args.length === 1) return `${fn}${dataHTML(args[0])}<span class="dv-type">${dataType(args[0])}</span>`;
    return `${fn}<span class="dv-args">${args.map((a, i) => `<span class="dv-arg"><i>${esc(names[i] || "")}</i>${dataHTML(a)}</span>`).join("")}</span>`;
  }

  call(args) { return this.o.fmtCall ? this.o.fmtCall(args) : `${this.o.fnName}(${args.map((a) => esc(this.sv(a, 30))).join(", ")})`; }
  ret(r) { return r.undef ? `<span class="mt-undef">${this.o.lang === "py" ? "None ⚠" : "undefined ⚠"}</span>` : this.o.fmtRet ? this.o.fmtRet(r.v) : esc(this.sv(r.v, 50)); }
  val(v) { return v === undefined ? "<i>sin valor</i>" : `<code>${esc(this.sv(v, 46))}</code>`; }
  /** Línea que se muestra (si el código viene de los bloques, la línea de Python). */
  shownLine(line) { return this.lineMap ? (this.lineMap[line] || {}).py : line; }

  /** Muestra un mensaje en lugar del árbol (errores, código incompleto…). */
  notice(html, kind = "") {
    this.pause();
    if (this.o.onLine) this.o.onLine(null);
    this.trace = null;
    this.el.msg.className = `viz-msg mt-msg ${kind}`;
    this.el.msg.innerHTML = html;
    this.el.tree.innerHTML = "";
    this.el.stack.innerHTML = "";
    this.el.vars.innerHTML = "";
    this.el.scrub.max = 0;
    this.el.calls.textContent = "0";
    this.el.depth.textContent = "0";
    this.el.step.textContent = "0 / 0";
  }

  /**
   * Ejecuta el código y arma la animación.
   * opts: { args, start: "begin" | "end", forbidFlat, after(trace) → html extra }
   */
  async run(code, opts) {
    this.pause();
    // opts.pyLines + opts.lineMap: el código se escribió en Python (bloques) y se ejecuta traducido
    this.lineMap = opts.lineMap || null;
    this.lines = opts.pyLines || code.split("\n");
    this.el.code.innerHTML = this.lines.map((l, i) => `<span class="ln" data-ln="${i + 1}"><i>${i + 1}</i>${esc(l) || " "}</span>`).join("");
    const t = await traceCode({ code, fnName: this.o.fnName, args: opts.args, forbidFlat: opts.forbidFlat });
    if (t.timeout) return this.notice("⏱ El código tardó demasiado (¿un bucle infinito?). La animación se detuvo.", "bad");
    if (t.compileError) return this.notice(`✏️ Aún no se puede ejecutar el código: <code>${esc(t.compileError)}</code>`, "bad");
    if (!t.nodes.length) {
      return this.notice(t.error ? `💥 Error: <code>${esc(t.error)}</code>` : `No se llamó a <code>${this.o.fnName}</code>.`, "bad");
    }
    this.trace = t;
    this.after = opts.after;
    t.maxDepth = Math.max(...t.nodes.map((n) => n.depth)) + 1;
    for (let i = t.nodes.length - 1; i >= 0; i--) {
      const n = t.nodes[i];
      n.count = 1 + n.kids.reduce((a, k) => a + t.nodes[k].count, 0);
    }
    this.open = new Set(this.mode === "trace" ? t.nodes.map((n) => n.id) : [0]);
    this.s = 0;
    this.vis = [];
    // Partes de cada llamada (plantilla): números que van directo y subproblemas
    t.nodes.forEach((n) => {
      n.parts = null;
      if (this.o.style !== "tpl" || !this.o.parts) return;
      const p = this.o.parts(n.args);
      if (p && p.filter((x) => x.sub).length === n.kids.length) {
        let j = 0;
        n.parts = p.map((x) => (x.sub ? { sub: n.kids[j++] } : x));
      }
    });
    this.refilter();
    this.el.tree.innerHTML = this.nodeHTML(t.nodes[0], true) + (this.o.style === "tpl" ? `<svg class="mt-links"></svg>` : "");
    this.el.scrub.max = this.E;
    this.go(opts.start === "end" ? this.E : 0);
    if (opts.autoplay) this.play();
  }

  nodeHTML(n, isRoot = false) {
    const t = this.trace;
    if (this.o.style === "tpl") {
      if (isRoot && this.mode === "hide" && n.kids.length) {
        // 🙈 Recursión oculta: solo la llamada principal, como una caja que entrega su resultado
        return `<div class="mt-node tpl root hidden-rec" data-id="${n.id}">
          <div class="mt-head"><div class="mt-call tp-data"><span class="mt-num">#${n.id + 1}</span>${this.node(n.args)}</div></div>
          <div class="mt-hidebox">🙈 <b>Recursión oculta</b><span>${n.count - 1} llamada${n.count === 2 ? "" : "s"} a sí misma que no se muestra${n.count === 2 ? "" : "n"}</span></div>
          <div class="mt-out root"></div></div>`;
      }
      const open = this.open.has(n.id) || isRoot;
      const head = `<div class="mt-head">${isRoot ? `<span class="mt-cap in">Entrada</span>` : ""}<div class="mt-call tp-data" ${!isRoot && !open ? `data-open="${n.id}" title="Clic para abrir esta llamada"` : ""}><span class="mt-num">#${n.id + 1}</span>${this.node(n.args)}</div>${!isRoot && open && n.kids.length ? `<button class="mt-fold" data-fold="${n.id}" title="Cerrar: volver a confiar en esta llamada">−</button>` : ""}</div>`;
      const out = isRoot ? `<div class="mt-outwrap"><span class="mt-cap out">Salida</span><div class="mt-out root"></div></div>` : `<div class="mt-out"></div>`;
      if (!n.kids.length) {
        return `<div class="mt-node tpl leaf ${isRoot ? "root" : ""}" data-id="${n.id}">${head}<div class="mt-base" title="Esta llamada no necesita subproblemas: responde sin llamar a nadie">responde directo ↓</div>${out}</div>`;
      }
      if (!open) {
        // 🎁 RESUELVE: la llamada queda cerrada y solo entrega su resultado
        return `<div class="mt-node tpl closed" data-id="${n.id}">${head}
          <div class="mt-trust" data-open="${n.id}" title="RESUELVE: confiamos en esta llamada. Clic para abrirla">
            <div class="shaft"></div><div class="head"></div><span class="gift">🎁</span>
            ${n.count > 1 ? `<span class="cnt">🌀${n.count}</span>` : ""}
          </div>${out}</div>`;
      }
      const parts = n.parts
        ? n.parts.map((p, k) => (p.sub !== undefined
          ? this.nodeHTML(t.nodes[p.sub])
          : `<div class="mt-part mt-direct" data-part="${n.id}-${k}"><span class="dc-item">${esc(this.sv(p.direct, 12))}</span><span class="mt-direct-lbl">directo</span></div>`)).join("")
        : n.kids.map((k) => this.nodeHTML(t.nodes[k])).join("");
      return `<div class="mt-node tpl opened ${isRoot ? "root" : ""}" data-id="${n.id}">${head}
        ${parts ? `<div class="mt-kids">${parts}</div>` : ""}${out}</div>`;
    }
    const kids = n.kids.map((k) => this.nodeHTML(t.nodes[k])).join("");
    return `<div class="mt-node" data-id="${n.id}">
      <div class="mt-call"><span class="mt-num">#${n.id + 1}</span>${this.call(n.args)}</div>
      <div class="mt-watch"></div>
      ${kids ? `<div class="mt-kids">${kids}</div>` : ""}
      <div class="mt-ret">${n.ret ? `<span class="mt-ret-lbl">${n.kids.length ? "COMBINA → devuelve" : "responde directo"}</span>${this.ret(n.ret)}` : n.err ? `💥 ${esc(n.err)}` : ""}</div>
    </div>`;
  }

  /** Estado de la ejecución justo después del paso s. */
  stateAt(s) {
    const t = this.trace;
    const st = { called: new Set(), done: new Set(), failed: new Set(), stack: [], vars: {}, prevVars: {}, line: {} };
    for (let k = 0; k < s; k++) {
      const [type, id, line, v] = t.events[k];
      if (type === "c") {
        st.called.add(id);
        st.stack.push(id);
        st.vars[id] = t.nodes[id].vars0 || {};
        st.line[id] = t.nodes[id].line0;
      } else if (type === "l") {
        st.prevVars[id] = st.vars[id];
        st.vars[id] = v;
        st.line[id] = line;
      } else {
        (type === "r" ? st.done : st.failed).add(id);
        st.stack.pop();
      }
    }
    return st;
  }

  go(s) {
    const t = this.trace;
    if (!t) return;
    this.s = Math.max(0, Math.min(this.E, s));
    const real = this.s ? this.vis[this.s - 1] + 1 : 0;
    const st = this.stateAt(real);
    this.st = st;
    const cur = this.s ? t.events[real - 1] : null;
    const w = this.o.watch[0];

    this.el.tree.querySelectorAll(".mt-node").forEach((el) => {
      const id = +el.dataset.id;
      const n = t.nodes[id];
      el.classList.toggle("pending", !st.called.has(id));
      el.classList.toggle("waiting", st.stack.includes(id) && st.stack[st.stack.length - 1] !== id);
      el.classList.toggle("active", st.stack[st.stack.length - 1] === id);
      el.classList.toggle("done", st.done.has(id));
      el.classList.toggle("base", st.done.has(id) && !n.kids.length);
      el.classList.toggle("failed", st.failed.has(id));
      el.classList.toggle("cur", !!cur && cur[1] === id);
      // La variable vigilada (ej. "salida") se ve crecer dentro de cada llamada
      const live = w && st.vars[id] ? st.vars[id][w] : undefined;
      if (this.o.style === "tpl") {
        const box = el.querySelector(":scope > .mt-out, :scope > .mt-outwrap > .mt-out");
        const closed = n.kids.length && !this.open.has(id) && id !== 0;
        const v = st.done.has(id) && n.ret && !n.ret.undef ? n.ret.v : closed ? undefined : live;
        const item = (x, max) => (this.o.fmtItem ? `<span class="dc-item rich">${this.o.fmtItem(x)}</span>` : `<span class="dc-item">${esc(this.sv(x, max))}</span>`);
        box.innerHTML = Array.isArray(v)
          ? (v.length ? v.slice(0, 12).map((x) => item(x, 12)).join("") + (v.length > 12 ? `<span class="dc-more">+${v.length - 12}</span>` : "") : `<span class="dc-empty">[ ]</span>`)
          : v === undefined ? `<span class="dc-item slot">?</span>` : item(v, 20);
        const gift = el.querySelector(":scope > .mt-trust");
        if (gift) gift.classList.toggle("wait", !st.done.has(id));
        box.classList.toggle("done", st.done.has(id));
        box.classList.toggle("flash", !!cur && cur[1] === id && (cur[0] === "r" || (cur[0] === "l" && !same(st.prevVars[id] && st.prevVars[id][w], live))));
      } else {
        const wb = el.querySelector(":scope > .mt-watch");
        wb.innerHTML = w && live !== undefined && !st.done.has(id) ? `<span>${w} =</span> ${this.o.fmtRet ? this.o.fmtRet(live) : esc(this.sv(live))}` : "";
      }
    });

    this.message(cur, st);
    this.side(cur, st);
    if (this.o.style === "tpl") this.drawLinks();

    this.el.scrub.value = this.s;
    this.el.calls.textContent = st.called.size;
    this.el.depth.textContent = t.maxDepth;
    this.el.step.textContent = `${this.s} / ${this.E}`;
    this.root.querySelector('[data-m="prev"]').disabled = this.s === 0;
    this.root.querySelector('[data-m="next"]').disabled = this.s === this.E;

    // Mantener a la vista la llamada actual
    if (cur && this.timer) {
      const el = this.el.tree.querySelector(`.mt-node[data-id="${cur[1]}"] .mt-call`);
      const wr = this.el.wrap;
      if (el) {
        const a = el.getBoundingClientRect(), b = wr.getBoundingClientRect();
        if (a.left < b.left + 20 || a.right > b.right - 20) wr.scrollLeft += a.left - b.left - b.width / 2 + a.width / 2;
        if (a.top < b.top + 10 || a.bottom > b.bottom - 10) wr.scrollTop += a.top - b.top - b.height / 3;
      }
    }
  }

  /** Mensaje que explica el paso actual. */
  message(cur, st) {
    const t = this.trace;
    const msg = this.el.msg;
    msg.className = "viz-msg mt-msg";
    if (!cur) {
      msg.innerHTML = `▶ Pulsa <b>reproducir</b> o <b>paso siguiente</b> para ver, línea por línea, cómo se ejecuta <code>${this.o.fnName}</code>.`;
      return;
    }
    const n = t.nodes[cur[1]];
    const who = `<b>#${n.id + 1}</b> ${this.call(n.args)}`;
    if (cur[0] === "c") {
      const closed = this.o.style === "tpl" && n.kids.length && !this.open.has(n.id);
      msg.innerHTML = n.parent === null
        ? `📥 <b>Entrada:</b> empieza la llamada ${who}.`
        : closed
          ? `🎁 <b>RESUELVE:</b> la llamada #${n.parent + 1} le pasa un subproblema más pequeño a ${who}. <b>Confiamos</b> en que devuelve la respuesta correcta, sin mirar adentro <span class="muted">(clic en 🎁 para abrirla)</span>.`
          : `🎁 La llamada #${n.parent + 1} necesita resolver un subproblema más pequeño: llama a ${who} y espera su respuesta.`;
    } else if (cur[0] === "l") {
      const ln = this.shownLine(cur[2]);
      const code = (this.lines[ln - 1] || "").trim().replace(this.lineMap ? /\s+#.*$/ : /\s*\/\/.*$/, "");
      const prev = st.prevVars[n.id] || {}, now = st.vars[n.id] || {};
      const changes = Object.keys(now).filter((k) => !same(prev[k], now[k]))
        .map((k) => prev[k] === undefined ? `<b>${k}</b> = ${this.val(now[k])}` : `<b>${k}</b>: ${this.val(prev[k])} → ${this.val(now[k])}`);
      msg.innerHTML = `📍 En ${who}, línea ${ln}: <code>${esc(code)}</code>${changes.length ? `<br>${changes.join(" · ")}` : ""}`;
    } else if (cur[0] === "r" && this.o.style === "tpl" && n.kids.length && !this.open.has(n.id)) {
      msg.innerHTML = `🎁 ${who} entregó ${this.ret(n.ret)} a la llamada #${n.parent + 1}. Confiamos en el resultado: no hizo falta rastrear ${n.count === 2 ? "la llamada" : `las ${n.count - 1} llamadas`} que hizo por dentro.`;
    } else if (cur[0] === "r") {
      msg.innerHTML = n.kids.length
        ? `🧩 <b>COMBINA:</b> ${who} ya tiene ${n.kids.length === 1 ? "la respuesta de su subproblema" : `las respuestas de sus ${n.kids.length} subproblemas`} y devuelve ${this.ret(n.ret)}${n.parent !== null ? ` a la llamada #${n.parent + 1}` : ". ¡Terminó!"}`
        : `🟢 ${who} <b>responde directo</b>, sin llamar a nadie (no necesita subproblemas): devuelve ${this.ret(n.ret)}.`;
      if (this.s === this.E && this.after) msg.innerHTML += this.after(t);
    } else {
      msg.className += " bad";
      msg.innerHTML = `💥 ${who} lanzó un error: <code>${esc(n.err)}</code>`;
    }
    if (this.s === this.E) {
      if (t.limit === "calls" || t.limit === "events") { msg.className = "viz-msg mt-msg bad"; msg.innerHTML = `✋ La animación se cortó: la ejecución es demasiado larga para dibujarla. Prueba con una entrada más pequeña.`; }
      if (t.limit === "depth") { msg.className = "viz-msg mt-msg bad"; msg.innerHTML = `🌀 Las llamadas nunca terminan (más de ${t.maxDepth} niveles). ¿Falta el <b>caso base</b>, o los subproblemas no se hacen más pequeños?`; }
    }
  }

  /** Panel lateral: línea de código, variables y pila de la llamada actual. */
  side(cur, st) {
    const t = this.trace;
    const id = cur ? (st.stack.length ? st.stack[st.stack.length - 1] : cur[1]) : null;
    const line = cur && cur[0] === "l" ? cur[2] : id !== null ? st.line[id] : null;
    const shown = line == null ? null : this.shownLine(line);
    this.el.code.querySelectorAll(".ln").forEach((l) => l.classList.toggle("on", +l.dataset.ln === shown));
    const lm = this.lineMap && line != null ? this.lineMap[line] || {} : {};
    if (this.o.onLine) this.o.onLine(line == null ? null : line, lm.id || null, lm.py || null);
    const on = this.el.code.querySelector(".ln.on");
    if (on) this.el.code.scrollTop = on.offsetTop - this.el.code.clientHeight / 2;
    this.el.codeWho.textContent = id !== null ? `· llamada #${id + 1}` : "";
    this.el.varsWho.textContent = id !== null ? `· llamada #${id + 1}` : "";
    if (id === null || !st.vars[id]) {
      this.el.vars.innerHTML = `<p class="muted small">Aquí aparecen las variables de la llamada que se está ejecutando.</p>`;
    } else {
      const now = st.vars[id], prev = cur && cur[0] === "l" && cur[1] === id ? st.prevVars[id] || {} : now;
      this.el.vars.innerHTML = Object.keys(now).map((k) =>
        `<div class="mt-var ${!same(prev[k], now[k]) ? "changed" : ""}"><span>${k}${t.params.includes(k) ? " <i>(parámetro)</i>" : ""}</span>${this.val(now[k])}</div>`).join("") ||
        `<p class="muted small">Sin variables.</p>`;
    }
    this.el.stack.innerHTML = st.stack.length
      ? st.stack.slice().reverse().map((sid, k) => `<div class="mt-frame ${k === 0 ? "top" : ""}"><span>#${sid + 1}</span>${this.call(t.nodes[sid].args)}</div>`).join("")
      : `<p class="muted small">${this.s ? "vacía: todas las llamadas terminaron" : "vacía"}</p>`;
  }

  /** Plantilla: flechas DIVIDE (de la entrada a cada parte) y COMBINA (de cada parte a la salida). */
  drawLinks() {
    const t = this.trace, st = this.st;
    const svg = this.el.tree.querySelector(".mt-links");
    if (!svg || !st) return;
    if (this.mode === "hide") { svg.innerHTML = ""; return; }
    const base = this.el.tree.getBoundingClientRect();
    svg.setAttribute("width", this.el.tree.scrollWidth);
    svg.setAttribute("height", this.el.tree.scrollHeight);
    // El centro sale del rectángulo y el tamaño de offsetWidth: así la animación "pop" (scale) no mueve las flechas
    const box = (el) => {
      const r = el.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
      return { l: r.left - base.left + r.width / 2 - w / 2, t: r.top - base.top + r.height / 2 - h / 2, w, h };
    };
    const w = this.o.watch[0];
    let h = `<defs><marker id="mt-ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="ah-div"/></marker>
      <marker id="mt-ahc" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3" markerHeight="3" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#e8643a"/></marker></defs>`;
    let labels = false;
    t.nodes.forEach((n) => {
      if (!st.called.has(n.id) || !this.open.has(n.id) || !this.shown(n.id)) return;
      const el = this.el.tree.querySelector(`.mt-node[data-id="${n.id}"]`);
      const parts = n.parts || n.kids.map((k) => ({ sub: k }));
      if (!el || !parts.length) return;
      const call = box(el.querySelector(":scope > .mt-head > .mt-call, :scope > .mt-call"));
      const out = box(el.querySelector(":scope > .mt-out, :scope > .mt-outwrap > .mt-out"));
      const live = (st.done.has(n.id) && n.ret && !n.ret.undef) ? n.ret.v : st.vars[n.id] && st.vars[n.id][w];
      const len = Array.isArray(live) ? live.length : 0;
      const busY = call.t + call.h + 14;
      let cum = 0;
      parts.forEach((p, k) => {
        const pel = p.sub !== undefined
          ? this.el.tree.querySelector(`.mt-node[data-id="${p.sub}"]`)
          : el.querySelector(`[data-part="${n.id}-${k}"]`);
        if (!pel) return;
        const top = box(p.sub !== undefined ? pel.querySelector(":scope > .mt-head > .mt-call, :scope > .mt-call") : pel);
        const bottom = box(p.sub !== undefined ? pel.querySelector(":scope > .mt-out, :scope > .mt-outwrap > .mt-out") : pel);
        const x = top.l + top.w / 2;
        // Texto de la rama: qué subproblema es (ej. "+ (" o "mitad izq.")
        if (this.o.edge && p.sub !== undefined && st.called.has(p.sub)) {
          const lab = this.o.edge(n.args, t.nodes[p.sub].args, k);
          if (lab) h += `<text x="${x}" y="${top.t - 7}" class="lbl edge" text-anchor="middle">${esc(lab)}</text>`;
        }
        const shown = p.sub === undefined || st.called.has(p.sub);
        if (shown) h += `<path d="M${call.l + call.w / 2},${call.t + call.h} V${busY} H${x} V${top.t - 4}" class="ln-div" marker-end="url(#mt-ah)"/>`;
        // ¿Esta parte ya llegó a la salida?
        const size = p.sub !== undefined ? (t.nodes[p.sub].ret && Array.isArray(t.nodes[p.sub].ret.v) ? t.nodes[p.sub].ret.v.length : 1) : 1;
        cum += size;
        const combined = (p.sub === undefined || st.done.has(p.sub)) && (n.parts ? len >= cum : st.done.has(p.sub));
        if (combined) {
          const tx = out.l + (out.w * (k + 1)) / (parts.length + 1);
          h += `<path d="M${bottom.l + bottom.w / 2},${bottom.t + bottom.h + 2} L${tx},${out.t - 6}" class="ln-comb" marker-end="url(#mt-ahc)"/>`;
        }
      });
      if (!labels && n.parent === null) {
        labels = true;
        h += `<text x="${call.l + call.w / 2 + 8}" y="${busY - 4}" class="lbl">DIVIDE</text>`;
        h += `<text x="${out.l + out.w + 10}" y="${out.t + out.h / 2 + 4}" class="lbl">COMBINA</text>`;
        const gift = n.kids.map((k) => this.el.tree.querySelector(`.mt-node[data-id="${k}"] > .mt-trust`)).find(Boolean);
        if (gift && st.called.has(+gift.dataset.open)) { const g = box(gift); h += `<text x="${g.l + g.w + 6}" y="${g.t + g.h / 2 + 16}" class="lbl">RESUELVE</text>`; }
      }
    });
    svg.innerHTML = h;
  }

  play() {
    if (!this.trace) return;
    if (this.s >= this.E) this.go(0);
    this.el.play.textContent = "⏸";
    const tick = () => {
      if (this.s >= this.E) { this.pause(); return; }
      this.go(this.s + 1);
      this.timer = setTimeout(tick, MOTOR_SPEEDS[+this.el.speed.value - 1]);
    };
    this.timer = setTimeout(tick, 150);
  }

  pause() {
    clearTimeout(this.timer);
    this.timer = null;
    if (this.el) this.el.play.textContent = "▶";
  }
}
