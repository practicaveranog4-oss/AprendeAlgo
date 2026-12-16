/* =========================================================
   AprendeAlgo — Laboratorio de algoritmos recursivos
   ---------------------------------------------------------
   No es un ejercicio: el usuario elige un algoritmo del
   catálogo (recursivos.js), lo ve como bloques de Python
   (o como Python puro) y el motor anima cómo se ejecuta,
   con los modos 🙈 Ocultar recursión, 🎁 Confiar y 🌀 Rastrear.
   ========================================================= */

const Lab = {
  blocks: null,
  motor: null,
  algo: null,

  open() {
    if (!this.blocks) {
      $("#lab-pick").innerHTML = `
        <span class="algo-pick-lbl">🧠 Elige un algoritmo recursivo:</span>
        <div class="algo-btns">${RECURSIVE_CLASSICS.map((a) =>
          `<button class="algo-btn" type="button" data-lab-algo="${a.id}">${a.icon} ${esc(a.name)}</button>`).join("")}</div>
        <p class="algo-idea" id="lab-idea"></p>`;
      $("#lab-ws").innerHTML = `<p class="muted small pyb-loading">Cargando los bloques…</p>`;
      this.blocks = new PyBlocks($("#lab-ws"), { onChange: () => this.run() });
    }
    this.select(this.algo ? this.algo.id : RECURSIVE_CLASSICS[0].id);
  },

  /** Carga un algoritmo: sus bloques, su idea, sus entradas de ejemplo y un motor nuevo. */
  select(id) {
    const algo = RECURSIVE_CLASSICS.find((a) => a.id === id);
    if (!algo) return;
    this.algo = algo;
    document.querySelectorAll("[data-lab-algo]").forEach((b) => b.classList.toggle("on", b.dataset.labAlgo === id));
    $("#lab-idea").innerHTML = `${algo.icon} <b>${esc(algo.name)}:</b> ${algo.idea}`;
    $("#lab-input").innerHTML = algo.examples.map((e, i) =>
      `<button class="chip ${i === algo.defaultIndex ? "on" : ""}" data-lab-x="${i}">${esc(e.label)}</button>`).join("");

    const mode = this.motor ? this.motor.mode : "trust";
    this.pause();
    const m = algo.motor || {};
    const o = {
      fnName: algo.id, fmtCall: m.fmtCall, fmtRet: m.fmtRet, fmtItem: m.fmtItem, watch: m.watch, parts: m.parts,
      fmtNode: m.fmtNode, edge: m.edge, legend: m.legend,
      lang: "py", hideCode: true, mode,
      onLine: (line, bid, py) => { if (this.blocks) this.blocks.highlight(bid, py); },
    };
    Object.keys(o).forEach((k) => o[k] === undefined && delete o[k]);
    this.motor = new MotorView($("#lab-motor"), o);

    this.blocks.mainName = pyToBlocks(algo.python).find((b) => b.type === "py_def").fields.NAME;
    this.blocks.load(algo.python).then((ok) => {
      if (this.algo !== algo) return;
      if (!ok) $("#lab-motor .mt").classList.remove("nocode"); // sin bloques: el Python se ve en el panel de código
      this.run();
    });
  },

  run() {
    if (!this.algo || !this.motor) return;
    const on = $("[data-lab-x].on");
    const args = this.algo.examples[on ? +on.dataset.labX : this.algo.defaultIndex].args;
    const g = pyGen(this.blocks.program(), this.blocks.mainName);
    this.blocks.markBad(g.missing || []);
    if (g.error) { this.motor.notice(`✏️ ${g.error}`, "bad"); return; }
    if (g.missing.length) { this.motor.notice("✏️ Hay un bloque con un hueco vacío (marcado en rojo): complétalo para ver la animación.", "bad"); return; }
    this.motor.o.fnName = g.fnName;
    this.motor.run(g.js, { args, start: "begin", pyLines: g.pyLines, lineMap: g.lineMap });
  },

  pause() {
    if (this.motor) this.motor.pause();
  },
};

document.addEventListener("click", (e) => {
  const pick = e.target.closest("[data-lab-algo]");
  if (pick) { Lab.select(pick.dataset.labAlgo); return; }
  const x = e.target.closest("[data-lab-x]");
  if (x) {
    document.querySelectorAll("[data-lab-x]").forEach((c) => c.classList.toggle("on", c === x));
    Lab.run();
    return;
  }
  if (e.target.closest("#lab-reset") && Lab.blocks && Lab.algo) Lab.blocks.load(Lab.algo.python).then(() => Lab.run());
  if (e.target.closest("#lab-view") && Lab.blocks) togglePyView(Lab.blocks, $("#lab-view"));
});

/* =========================================================
   Construir el árbol paso a paso
   ---------------------------------------------------------
   Se parte con la raíz. El estudiante elige una llamada y
   decide qué hacer: ¿caso base?, ¿cómo dividir?, ¿qué hacer
   con cada parte?, ¿cómo combinar? Cada regla se elige una
   sola vez (en la raíz) entre varias opciones y agrega su
   parte al algoritmo; después se aplica la misma receta en
   cada subproblema, o se confía 🎁 en la recursión.
   ========================================================= */

const Builder = {
  blocks: null,
  algo: null,
  spec: null,
  nodes: [],
  rules: {},
  order: {},
  sel: 0,
  fb: null,

  start(algo) {
    this.algo = algo;
    this.spec = TREE_BUILDERS[algo.id] || null;
    const ok = !!this.spec;
    $("#bld-panel").innerHTML = ok ? "" : `<p class="bld-q">🔨 Construir el árbol está disponible para <b>${Object.keys(TREE_BUILDERS).map((id) => RECURSIVE_CLASSICS.find((a) => a.id === id).name).join(", ")}</b>. Elige uno de esos algoritmos arriba.</p>`;
    $("#bld-tree").innerHTML = "";
    if (!ok) return;
    if (!this.blocks) this.blocks = new PyBlocks($("#bld-ws"), {});
    this.blocks.mainName = this.spec.header.match(/def\s+(\w+)/)[1];
    this.rules = { base: false, divide: false, solve: false, combine: false };
    // Las opciones se muestran en orden aleatorio (la correcta no siempre es la primera)
    this.order = {};
    ["base", "divide", "solve", "combine"].forEach((k) => {
      this.order[k] = this.spec[k].options.map((_, i) => i).sort(() => Math.random() - 0.5);
    });
    this.nodes = [];
    this.add(this.spec.input, null, null);
    this.sel = 0;
    this.fb = { ok: true, html: "👆 Empieza por la <b>raíz</b> (#1): es la llamada con la entrada completa." };
    this.loadCode();
    this.render();
  },

  add(value, parent, edge) {
    const n = { id: this.nodes.length, value, parent, edge, parts: null, status: "new", out: undefined, trusted: false };
    this.nodes.push(n);
    return n;
  },

  fn() { return this.blocks.mainName; },
  call(n) { return `${this.fn()}(${esc(shortPy(n.value, 40))})`; },

  /** El algoritmo hasta donde se ha decidido. */
  code() {
    const s = this.spec, r = this.rules;
    const parts = [r.base && s.base.code, r.divide && s.divide.code, r.solve && s.solve.code, r.combine && s.combine.code].filter(Boolean);
    return `${s.header}\n${parts.length ? parts.join("\n") : "    pass"}`;
  },
  loadCode() { this.blocks.load(this.code()); },

  /** Resultado completo de una llamada (para confiar 🎁 en ella). */
  full(v) {
    const s = this.spec;
    if (s.base.test(v)) return s.base.value(v);
    const outs = s.divide.parts(v).map((p) => (p.sub !== undefined ? this.full(p.sub) : p.direct));
    return s.combine.join(v, outs);
  },

  subs(n) { return (n.parts || []).filter((p) => p.sub !== undefined).map((p) => this.nodes[p.sub]); },

  checkCombine(n) {
    if (n.status === "waiting" && this.subs(n).every((c) => c.status === "done")) n.status = "combine";
  },

  divide(n) {
    const s = this.spec;
    n.parts = s.divide.parts(n.value).map((p, k) => (p.sub !== undefined ? { sub: this.add(p.sub, n.id, s.divide.edge(k)).id } : { direct: p.direct }));
    n.status = this.rules.solve ? "waiting" : "solve";
    this.checkCombine(n);
  },

  combine(n) {
    const outs = n.parts.map((p) => (p.sub !== undefined ? this.nodes[p.sub].out : p.direct));
    n.out = this.spec.combine.join(n.value, outs);
    n.status = "done";
    this.advance(n);
  },

  /** Después de resolver una llamada: el padre combina, o se pasa a la siguiente parte pendiente. */
  advance(n) {
    if (n.parent === null) { this.sel = n.id; return; }
    const p = this.nodes[n.parent];
    this.checkCombine(p);
    const next = this.subs(p).find((c) => c.status !== "done");
    this.sel = p.status === "combine" || !next ? p.id : next.id;
  },

  /** Respuesta a una de las preguntas de la receta (base, divide, solve, combine). */
  answer(key, i) {
    const opt = this.spec[key].options[i];
    const n = this.nodes[this.sel];
    if (!opt.ok) { this.fb = { ok: false, html: `✗ ${opt.why}` }; this.render(); return; }
    this.rules[key] = true;
    const added = this.spec[key].code ? " Se agregó al algoritmo de la izquierda." : "";
    this.fb = { ok: true, html: `✔ ¡Bien! ${esc(opt.t)}.${added}` };
    if (key === "divide") this.divide(n);
    if (key === "solve") { n.status = "waiting"; this.checkCombine(n); }
    if (key === "combine") this.combine(n);
    this.loadCode();
    this.render();
  },

  act(a) {
    const s = this.spec, n = this.nodes[this.sel];
    const base = s.base.test(n.value);
    if (a === "base-yes") {
      if (base) {
        n.out = s.base.value(n.value);
        n.status = "done";
        this.fb = { ok: true, html: `✔ Sí: <code>${this.call(n)}</code> es caso base y responde directo <code>${esc(shortPy(n.out))}</code>.` };
        this.advance(n);
      } else this.fb = { ok: false, html: `✗ Todavía no: <code>${this.call(n)}</code> no cumple el caso base, hay que dividirla.` };
    }
    if (a === "base-no") {
      if (!base) { n.status = "divide"; this.fb = { ok: true, html: "✔ Correcto: no es caso base, así que hay que dividirla." }; }
      else this.fb = { ok: false, html: `✗ Esta llamada sí es caso base: <code>${this.call(n)}</code> se puede responder sin dividir.` };
    }
    if (a === "divide") { this.divide(n); this.fb = { ok: true, html: "✂ Dividida con la misma regla que la raíz: cada parte es el mismo problema, más chico." }; }
    if (a === "trust") {
      this.subs(n).filter((c) => c.status !== "done").forEach((c) => { c.out = this.full(c.value); c.status = "done"; c.trusted = true; });
      this.checkCombine(n);
      this.fb = { ok: true, html: "🎁 Confiaste en la recursión: cada parte entregó su resultado sin abrirla." };
    }
    if (a === "next") { const c = this.subs(n).find((x) => x.status !== "done"); if (c) { this.sel = c.id; this.fb = null; } }
    if (a === "combine") { this.combine(n); this.fb = { ok: true, html: "🧩 Combinada con la misma regla que la raíz." }; }
    if (a === "anim") { Lab.setMode("anim"); return; }
    this.render();
  },

  question(key) {
    const st = this.spec[key];
    return `<p class="bld-q">${st.question}</p><div class="bld-opts">${this.order[key].map((i) =>
      `<button class="bld-opt" type="button" data-bld-q="${key}" data-i="${i}">${esc(st.options[i].t)}</button>`).join("")}</div>`;
  },

  btn(a, label, primary = false) { return `<button class="btn small ${primary ? "primary" : "secondary"}" type="button" data-bld-act="${a}">${label}</button>`; },

  renderPanel() {
    const n = this.nodes[this.sel], r = this.rules;
    let body = "";
    if (n.status === "new") {
      body = !r.base ? this.question("base")
        : `<p class="bld-q">¿Esta llamada es un <b>caso base</b> (se responde sin dividir)?</p><div class="bld-opts">${this.btn("base-yes", "Sí, responde directo")}${this.btn("base-no", "No, hay que dividirla")}</div>`;
    } else if (n.status === "divide") {
      body = !r.divide ? this.question("divide") : `<div class="bld-opts">${this.btn("divide", "✂ Dividir como en la raíz", true)}</div>`;
    } else if (n.status === "solve") {
      body = this.question("solve");
    } else if (n.status === "waiting") {
      body = `<p class="bld-q">Cada parte es el <b>mismo problema, más chico</b>. Haz clic en una parte del árbol para resolverla tú con la misma receta, o confía en la recursión.</p>
        <div class="bld-opts">${this.btn("next", "→ Ir a la primera parte pendiente")}${this.btn("trust", "🎁 Confiar: que cada parte entregue su resultado", true)}</div>`;
    } else if (n.status === "combine") {
      body = !r.combine ? this.question("combine") : `<div class="bld-opts">${this.btn("combine", "🧩 Combinar como en la raíz", true)}</div>`;
    } else {
      body = n.parent === null
        ? `<p class="bld-q">🎉 <b>¡Construiste el árbol y el algoritmo!</b> <code>${this.call(n)}</code> devuelve <code>${esc(shortPy(n.out, 60))}</code>. A la izquierda quedó el programa completo.</p><div class="bld-opts">${this.btn("anim", "▶ Ver la animación de este algoritmo", true)}</div>`
        : `<p class="bld-q">✅ Esta llamada ya entregó <code>${esc(shortPy(n.out, 60))}</code>. Elige otra llamada del árbol.</p>`;
    }
    const fb = this.fb ? `<div class="bld-fb ${this.fb.ok ? "ok" : "bad"}">${this.fb.html}</div>` : "";
    const steps = [["base", "Caso base"], ["divide", "Dividir"], ["solve", "Resolver"], ["combine", "Combinar"]]
      .map(([k, t]) => `<span class="bld-step ${r[k] ? "on" : ""}">${r[k] ? "✔" : "○"} ${t}</span>`).join("");
    $("#bld-panel").innerHTML = `<div class="bld-steps">${steps}</div>
      <div class="bld-who">Llamada seleccionada: <b>#${n.id + 1}</b> <code>${this.call(n)}</code></div>${body}${fb}`;
  },

  renderNode(n) {
    const s = this.spec;
    const hint = { new: "clic para decidir", divide: "hay que dividirla", solve: "¿qué hacer con las partes?", waiting: "esperando a sus partes", combine: "lista para combinar" }[n.status] || "";
    let h = `<div class="bn"><div class="bn-card st-${n.status} ${n.id === this.sel ? "sel" : ""} ${n.trusted ? "trusted" : ""}" data-bn="${n.id}">
      <span class="mt-num">#${n.id + 1}</span><span class="mt-fn">${esc(this.fn())}</span>${dataHTML(n.value)}
      ${hint ? `<span class="bn-hint">${hint}</span>` : ""}</div>`;
    if (n.parts) {
      h += `<div class="bn-kids">${n.parts.map((p) => (p.sub !== undefined
        ? `<div class="bn-col"><span class="bn-edge">${esc(this.nodes[p.sub].edge || "")}</span>${this.renderNode(this.nodes[p.sub])}</div>`
        : `<div class="bn-col"><span class="bn-edge direct">${esc(s.divide.directLabel || "directo")}</span><div class="bn-direct">${dataHTML(p.direct)}</div></div>`)).join("")}</div>`;
    }
    if (n.out !== undefined) {
      const tag = n.trusted ? "🎁 confiamos" : n.parts ? "🧩 COMBINA" : "caso base";
      h += `<span class="bn-tag ${n.parts ? "comb" : "base"}">${tag}</span><div class="bn-out">${dataHTML(n.out)}</div>`;
    }
    return h + "</div>";
  },

  render() {
    if (!this.spec) return;
    this.renderPanel();
    $("#bld-tree").innerHTML = this.renderNode(this.nodes[0]);
  },
};

/* Cambiar entre "Ver la animación" y "Construir el árbol" */
Lab.mode = "anim";
Lab.setMode = function (mode) {
  this.mode = mode;
  document.querySelectorAll("[data-lab-mode]").forEach((b) => b.classList.toggle("on", b.dataset.labMode === mode));
  $("#lab-anim").classList.toggle("hidden", mode !== "anim");
  $("#lab-build").classList.toggle("hidden", mode !== "build");
  if (mode === "build") { this.pause(); Builder.start(this.algo); }
  else if (this.blocks && this.blocks.ws) setTimeout(() => Blockly.svgResize(this.blocks.ws), 0);
};
const labSelect = Lab.select.bind(Lab);
Lab.select = function (id) {
  labSelect(id);
  if (this.mode === "build") Builder.start(this.algo);
};

document.addEventListener("click", (e) => {
  const m = e.target.closest("[data-lab-mode]");
  if (m) { Lab.setMode(m.dataset.labMode); return; }
  const q = e.target.closest("[data-bld-q]");
  if (q) { Builder.answer(q.dataset.bldQ, +q.dataset.i); return; }
  const a = e.target.closest("[data-bld-act]");
  if (a) { Builder.act(a.dataset.bldAct); return; }
  const n = e.target.closest("[data-bn]");
  if (n) { Builder.sel = +n.dataset.bn; Builder.fb = null; Builder.render(); return; }
  if (e.target.closest("#bld-restart") && Builder.algo) Builder.start(Builder.algo);
  if (e.target.closest("#bld-view") && Builder.blocks) togglePyView(Builder.blocks, $("#bld-view"));
});
