/* =========================================================
   AprendeAlgo — Motor de animaciones a partir del código
   ---------------------------------------------------------
   Toma el código de una función recursiva "simple", la ejecuta
   registrando cada llamada (sus argumentos y lo que devuelve) y
   arma con eso el árbol de llamadas animado, paso a paso.

   Nada de la animación está hecho a mano: cambia el código y
   cambia la animación. Cada ejercicio solo agrega "extras":
   cómo dibujar sus argumentos y sus resultados.
   ========================================================= */

/* ---------- 1. Trazador (se ejecuta dentro de un Web Worker) ---------- */

/**
 * Ejecuta fnName(...args) envolviendo la función para registrar cada llamada.
 * Se serializa al Worker, por eso no usa nada externo.
 */
function tracerCore(d) {
  const { code, fnName, args, maxCalls, maxDepth, forbidFlat } = d;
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
  const out = { nodes, events, logs };
  try {
    // "const f = ..." no se puede reasignar: se cambia por "var" para poder envolverla
    const src = code.replace(new RegExp(`\\b(?:const|let)\\s+${fnName}\\b`), `var ${fnName}`);
    let fn;
    try {
      fn = new Function("__wrap", "console",
        `"use strict";\n${src}\n;if (typeof ${fnName} !== "function") return null;\n${fnName} = __wrap(${fnName});\nreturn ${fnName};`
      )(wrap, con);
    } catch (e) {
      out.compileError = `${e.name}: ${e.message}`;
      return out;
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
  const data = { maxCalls: 250, maxDepth: 40, ...payload };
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
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

/** Arreglos como cajas dentro de cajas (en vez de corchetes). */
function boxValue(v, depth = 0) {
  if (Array.isArray(v)) {
    if (!v.length) return `<span class="bx empty d${depth % 4}" title="arreglo vacío">vacío</span>`;
    return `<span class="bx d${depth % 4}">${v.map((x) => boxValue(x, depth + 1)).join("")}</span>`;
  }
  if (typeof v === "number") return `<span class="bx-n">${v}</span>`;
  return `<span class="bx-s">${esc(shortValue(v, 24))}</span>`;
}

/* ---------- 3. Vista del motor ---------- */

const MOTOR_SPEEDS = [1500, 1050, 700, 430, 220];

class MotorView {
  /**
   * @param {HTMLElement} root  contenedor
   * @param {object} o  { fnName, fmtCall(args), fmtRet(value), compact }
   */
  constructor(root, o) {
    this.root = root;
    this.o = o;
    this.trace = null;
    this.s = 0;
    this.timer = null;
    root.innerHTML = `
      <div class="mt ${o.compact ? "compact" : ""}">
        <aside class="mt-side">
          <div class="dc-row">
            <button class="icon-btn" data-m="first" title="Ir al inicio">⏮</button>
            <button class="icon-btn" data-m="prev" title="Paso anterior">◀</button>
            <button class="icon-btn play" data-m="play" title="Reproducir / pausar">▶</button>
            <button class="icon-btn" data-m="next" title="Paso siguiente">▶▏</button>
            <button class="icon-btn" data-m="last" title="Ir al final">⏭</button>
          </div>
          <div class="dc-row"><input type="range" class="scrub" min="0" max="0" value="0" aria-label="Paso"></div>
          <div class="dc-row"><label class="speed">⏩ Velocidad <input type="range" class="mt-speed" min="1" max="5" value="3"></label></div>
          <div class="mt-stats">
            <div><span>📞 Llamadas</span><b class="mt-calls">0</b></div>
            <div><span>🪜 Profundidad</span><b class="mt-depth">0</b></div>
            <div><span>👣 Paso</span><b class="mt-step">0 / 0</b></div>
          </div>
          <div class="mt-legend">
            <span><i class="lg call"></i> Entrada de la llamada</span>
            <span><i class="lg wait"></i> Esperando a sus subproblemas 🎁</span>
            <span><i class="lg base"></i> Responde directo, sin más llamadas</span>
            <span><i class="lg ret"></i> Salida: lo que devuelve (COMBINA)</span>
          </div>
          <div class="mt-stack"><h5>📚 Pila de llamadas</h5><div class="mt-stack-list"></div></div>
        </aside>
        <div class="mt-main">
          <div class="viz-msg mt-msg"></div>
          <div class="mt-wrap"><div class="mt-tree"></div></div>
        </div>
      </div>`;
    const q = (s) => root.querySelector(s);
    this.el = {
      msg: q(".mt-msg"), tree: q(".mt-tree"), wrap: q(".mt-wrap"), scrub: q(".scrub"), speed: q(".mt-speed"),
      calls: q(".mt-calls"), depth: q(".mt-depth"), step: q(".mt-step"), stack: q(".mt-stack-list"), play: q('[data-m="play"]'),
    };
    root.querySelector(".mt-side").addEventListener("click", (e) => {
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
  }

  get E() { return this.trace ? this.trace.events.length : 0; }

  call(args) { return this.o.fmtCall ? this.o.fmtCall(args) : `${this.o.fnName}(${args.map((a) => esc(shortValue(a, 30))).join(", ")})`; }
  ret(r) { return r.undef ? `<span class="mt-undef">undefined ⚠</span>` : this.o.fmtRet ? this.o.fmtRet(r.v) : esc(shortValue(r.v, 50)); }

  /** Muestra un mensaje en lugar del árbol (errores, código incompleto…). */
  notice(html, kind = "") {
    this.pause();
    this.trace = null;
    this.el.msg.className = `viz-msg mt-msg ${kind}`;
    this.el.msg.innerHTML = html;
    this.el.tree.innerHTML = "";
    this.el.stack.innerHTML = "";
    this.el.scrub.max = 0;
    this.el.calls.textContent = "0";
    this.el.depth.textContent = "0";
    this.el.step.textContent = "0 / 0";
  }

  /**
   * Ejecuta el código y arma la animación.
   * opts: { args, start: "begin" | "end", autoplay, forbidFlat, after(trace) → html extra }
   */
  async run(code, opts) {
    this.pause();
    const t = await traceCode({ code, fnName: this.o.fnName, args: opts.args, forbidFlat: opts.forbidFlat });
    if (t.timeout) return this.notice("⏱ El código tardó demasiado (¿un bucle infinito?). La animación se detuvo.", "bad");
    if (t.compileError) return this.notice(`✏️ Aún no se puede ejecutar el código: <code>${esc(t.compileError)}</code>`, "bad");
    if (!t.nodes.length) {
      return this.notice(t.error ? `💥 Error: <code>${esc(t.error)}</code>` : `No se llamó a <code>${this.o.fnName}</code>.`, "bad");
    }
    this.trace = t;
    this.after = opts.after;
    // Profundidad y caso base (llamadas que respondieron sin llamar a nadie)
    t.maxDepth = Math.max(...t.nodes.map((n) => n.depth)) + 1;
    this.el.tree.innerHTML = this.nodeHTML(t.nodes[0]);
    this.el.scrub.max = this.E;
    this.go(opts.start === "end" ? this.E : 0);
    if (opts.autoplay) this.play();
  }

  nodeHTML(n) {
    const t = this.trace;
    const kids = n.kids.map((k) => this.nodeHTML(t.nodes[k])).join("");
    return `<div class="mt-node" data-id="${n.id}">
      <div class="mt-call"><span class="mt-num">#${n.id + 1}</span>${this.call(n.args)}</div>
      ${kids ? `<div class="mt-kids">${kids}</div>` : ""}
      <div class="mt-ret">${n.ret ? `<span class="mt-ret-lbl">${n.kids.length ? "COMBINA → devuelve" : "responde directo"}</span>${this.ret(n.ret)}` : n.err ? `💥 ${esc(n.err)}` : ""}</div>
    </div>`;
  }

  go(s) {
    const t = this.trace;
    if (!t) return;
    this.s = Math.max(0, Math.min(this.E, s));
    // Estado al llegar al paso s
    const called = new Set(), done = new Set(), failed = new Set(), stack = [];
    for (let k = 0; k < this.s; k++) {
      const [type, id] = t.events[k];
      if (type === "c") { called.add(id); stack.push(id); }
      else { (type === "r" ? done : failed).add(id); stack.pop(); }
    }
    const cur = this.s ? t.events[this.s - 1] : null;
    this.el.tree.querySelectorAll(".mt-node").forEach((el) => {
      const id = +el.dataset.id;
      const n = t.nodes[id];
      el.classList.toggle("pending", !called.has(id));
      el.classList.toggle("waiting", stack.includes(id) && n.kids.length > 0 && stack[stack.length - 1] !== id);
      el.classList.toggle("active", stack[stack.length - 1] === id);
      el.classList.toggle("done", done.has(id));
      el.classList.toggle("base", done.has(id) && !n.kids.length);
      el.classList.toggle("failed", failed.has(id));
      el.classList.toggle("cur", !!cur && cur[1] === id);
    });

    // Mensaje del paso
    const msg = this.el.msg;
    msg.className = "viz-msg mt-msg";
    if (!cur) {
      msg.innerHTML = `▶ Pulsa <b>reproducir</b> o <b>paso siguiente</b> para ver cómo se ejecuta <code>${this.o.fnName}</code> llamada por llamada.`;
    } else {
      const n = t.nodes[cur[1]];
      const who = `<b>#${n.id + 1}</b> ${this.call(n.args)}`;
      if (cur[0] === "c") {
        msg.innerHTML = n.parent === null
          ? `📥 <b>Entrada:</b> empieza la llamada ${who}.`
          : `🎁 La llamada #${n.parent + 1} necesita resolver un subproblema más pequeño: llama a ${who} y espera su respuesta.`;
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
        if (t.limit === "calls") { msg.className = "viz-msg mt-msg bad"; msg.innerHTML = `✋ La animación se cortó en ${t.nodes.length} llamadas: es demasiado grande para dibujarla. Prueba con una entrada más pequeña.`; }
        if (t.limit === "depth") { msg.className = "viz-msg mt-msg bad"; msg.innerHTML = `🌀 Las llamadas nunca terminan (más de ${t.maxDepth} niveles). ¿Falta el <b>caso base</b>, o los subproblemas no se hacen más pequeños?`; }
      }
    }

    // Pila de llamadas
    this.el.stack.innerHTML = stack.length
      ? stack.slice().reverse().map((id, k) => `<div class="mt-frame ${k === 0 ? "top" : ""}"><span>#${id + 1}</span>${this.call(t.nodes[id].args)}</div>`).join("")
      : `<p class="muted small">${this.s ? "vacía: todas las llamadas terminaron" : "vacía"}</p>`;

    this.el.scrub.value = this.s;
    this.el.calls.textContent = called.size;
    this.el.depth.textContent = t.maxDepth;
    this.el.step.textContent = `${this.s} / ${this.E}`;
    this.root.querySelector('[data-m="prev"]').disabled = this.s === 0;
    this.root.querySelector('[data-m="next"]').disabled = this.s === this.E;

    // Mantener a la vista la llamada actual
    if (cur && this.timer) {
      const el = this.el.tree.querySelector(`.mt-node[data-id="${cur[1]}"] > .mt-call`);
      const w = this.el.wrap;
      if (el) {
        const a = el.getBoundingClientRect(), b = w.getBoundingClientRect();
        if (a.left < b.left + 20 || a.right > b.right - 20) w.scrollLeft += a.left - b.left - b.width / 2 + a.width / 2;
        if (a.top < b.top + 10 || a.bottom > b.bottom - 10) w.scrollTop += a.top - b.top - b.height / 3;
      }
    }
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
