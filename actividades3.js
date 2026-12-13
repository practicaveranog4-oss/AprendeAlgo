/* =========================================================
   AprendeAlgo — Ejercicio 7: El Viajante y el Trilema (prueba)
   ---------------------------------------------------------
   El estudiante arma un algoritmo con bloques estilo Scratch
   (Blockly, cargado desde CDN solo al abrir la actividad) para
   encontrar un tour cerrado por 5 ciudades.

   1. Los bloques del espacio de trabajo se convierten en un
      árbol sintáctico (AST) propio.
   2. Un simulador interpreta el AST sobre el grafo y registra
      una traza (ir, retroceder, cerrar tour, podar, 2-opt…)
      que se anima sobre el mapa.
   3. Un analizador recorre el AST (recursión, bucles, memo,
      poda, vecino más cercano, 2-opt, tour fijo) y, junto con
      los resultados en dos mapas, dice qué paradigma se inventó
      y qué vértices del trilema cumple:
      Generalidad, Exactitud y Velocidad (elige dos).

   Usa utilidades de actividades.js (sleep, plural, Guide).
   ========================================================= */

/* ===================== DATOS DEL PROBLEMA ===================== */

const TSP_N = 5;
const TSP_NAMES = ["a", "b", "c", "d", "e"];
/* Mapa A: óptimo 23 (a-b-d-e-c), 2-opt desde el voraz 24 y vecino más cercano 29.
   Mapa B: las mismas distancias con las ciudades cambiadas de lugar (sirve para probar la generalidad). */
const TSP_MAPS = {
  A: [[0, 5, 3, 10, 2], [5, 0, 6, 8, 1], [3, 6, 0, 10, 2], [10, 8, 10, 0, 5], [2, 1, 2, 5, 0]],
  B: [[0, 10, 2, 3, 5], [10, 0, 5, 10, 8], [2, 5, 0, 2, 1], [3, 10, 2, 0, 6], [5, 8, 1, 6, 0]],
};
const TSP_POS = TSP_NAMES.map((_, i) => {
  const a = -Math.PI / 2 + (2 * Math.PI * i) / TSP_N;
  return { x: 190 + 125 * Math.cos(a), y: 160 + 125 * Math.sin(a) };
});
const BLOCKLY_URL = "https://unpkg.com/blockly@11.2.2/blockly.min.js";
const BLOCKLY_MSG = "https://unpkg.com/blockly@11.2.2/msg/es.js";
const BLOCKLY_MEDIA = "https://unpkg.com/blockly@11.2.2/media/";

const tourCost = (W, t) => t.reduce((s, c, i) => s + W[c][t[(i + 1) % t.length]], 0);
const tourTxt = (t) => t.map((c) => TSP_NAMES[c]).join(" → ") + (t.length === TSP_N ? ` → ${TSP_NAMES[t[0]]}` : "");

/** Óptimo por fuerza bruta (solo para validar). */
function tspOptimum(W, start = 0) {
  let best = Infinity;
  const rest = [...Array(TSP_N).keys()].filter((c) => c !== start);
  const perm = (pre, left) => {
    if (!left.length) { best = Math.min(best, tourCost(W, [start, ...pre])); return; }
    left.forEach((c, i) => perm([...pre, c], [...left.slice(0, i), ...left.slice(i + 1)]));
  };
  perm([], rest);
  return best;
}

/* ===================== CARGA DE BLOCKLY ===================== */

let blocklyReady = null;
function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = res;
    s.onerror = () => rej(new Error(src));
    document.head.appendChild(s);
  });
}
function loadBlockly() {
  if (window.Blockly && Blockly.serialization) { defineTspBlocks(); return Promise.resolve(); }
  if (!blocklyReady) {
    blocklyReady = loadScript(BLOCKLY_URL)
      .then(() => loadScript(BLOCKLY_MSG).catch(() => {}))
      .then(() => defineTspBlocks())
      .catch((e) => { blocklyReady = null; throw e; });
  }
  return blocklyReady;
}

/* ===================== BLOQUES (estilo Scratch) ===================== */

const TSP_COLORS = { ev: "#FFBF00", ctrl: "#FFAB19", mov: "#4C97FF", op: "#59C059", vars: "#FF8C1A", mine: "#FF6680" };
const CITY_OPTS = TSP_NAMES.map((n, i) => [n, String(i)]);

let tspBlocksDefined = false;
function defineTspBlocks() {
  if (tspBlocksDefined) return;
  tspBlocksDefined = true;
  const C = TSP_COLORS;
  const stmt = { previousStatement: null, nextStatement: null };
  const defs = {
    /* Eventos */
    tsp_start: { message0: "al hacer clic en ▶ empezar en %1", args0: [{ type: "field_dropdown", name: "CITY", options: CITY_OPTS }], nextStatement: null, colour: C.ev, hat: true, tooltip: "Aquí empieza tu algoritmo." },
    /* Control */
    tsp_repeat_until: { message0: "repetir hasta que %1", args0: [{ type: "input_value", name: "COND", check: "Boolean" }], message1: "%1", args1: [{ type: "input_statement", name: "DO" }], ...stmt, colour: C.ctrl },
    tsp_repeat_while: { message0: "repetir mientras %1", args0: [{ type: "input_value", name: "COND", check: "Boolean" }], message1: "%1", args1: [{ type: "input_statement", name: "DO" }], ...stmt, colour: C.ctrl },
    tsp_repeat_n: { message0: "repetir %1 veces", args0: [{ type: "field_number", name: "N", value: 4, min: 0, max: 50, precision: 1 }], message1: "%1", args1: [{ type: "input_statement", name: "DO" }], ...stmt, colour: C.ctrl },
    tsp_if: { message0: "si %1 entonces", args0: [{ type: "input_value", name: "COND", check: "Boolean" }], message1: "%1", args1: [{ type: "input_statement", name: "DO" }], ...stmt, colour: C.ctrl },
    tsp_ifelse: { message0: "si %1 entonces", args0: [{ type: "input_value", name: "COND", check: "Boolean" }], message1: "%1", args1: [{ type: "input_statement", name: "DO" }], message2: "si no %1", args2: [{ type: "input_statement", name: "ELSE" }], ...stmt, colour: C.ctrl },
    tsp_foreach: { message0: "para cada ciudad %1 %2", args0: [{ type: "field_input", name: "VAR", text: "c" }, { type: "field_dropdown", name: "MODE", options: [["no visitada", "free"], ["de todas", "all"]] }], message1: "%1", args1: [{ type: "input_statement", name: "DO" }], ...stmt, colour: C.ctrl, tooltip: "Repite el interior una vez por cada ciudad, guardándola en la variable." },
    tsp_stop: { message0: "detener esta rama", previousStatement: null, colour: C.ctrl, tooltip: "Termina la llamada actual (o el programa, si no estás dentro de un bloque propio)." },
    /* Movimiento */
    tsp_goto: { message0: "ir a la ciudad %1", args0: [{ type: "input_value", name: "CITY" }], ...stmt, colour: C.mov },
    tsp_goto_nearest: { message0: "ir a la ciudad no visitada más cercana", ...stmt, colour: C.mov },
    tsp_back: { message0: "retroceder un paso", ...stmt, colour: C.mov, tooltip: "Deshace el último 'ir a': la ciudad vuelve a quedar sin visitar." },
    tsp_close: { message0: "cerrar el tour y guardarlo si es el mejor", ...stmt, colour: C.mov, tooltip: "Vuelve a la ciudad inicial, suma el costo y lo compara con el mejor tour encontrado." },
    tsp_build: { message0: "construir un tour %1", args0: [{ type: "field_dropdown", name: "KIND", options: [["con el vecino más cercano", "nn"], ["en orden a → e", "order"], ["al azar", "rand"]] }], ...stmt, colour: C.mov },
    tsp_2opt: { message0: "intercambiar 2 aristas (2-opt) si mejora", ...stmt, colour: C.mov, tooltip: "Prueba todos los cruces de dos aristas y aplica el que más baja el costo." },
    /* Operadores */
    tsp_compare: { message0: "%1 %2 %3", args0: [{ type: "input_value", name: "A" }, { type: "field_dropdown", name: "OP", options: [["<", "lt"], ["≤", "le"], ["=", "eq"], ["≥", "ge"], [">", "gt"]] }, { type: "input_value", name: "B" }], inputsInline: true, output: "Boolean", colour: C.op },
    tsp_arith: { message0: "%1 %2 %3", args0: [{ type: "input_value", name: "A" }, { type: "field_dropdown", name: "OP", options: [["+", "add"], ["−", "sub"], ["×", "mul"]] }, { type: "input_value", name: "B" }], inputsInline: true, output: "Number", colour: C.op },
    tsp_logic: { message0: "%1 %2 %3", args0: [{ type: "input_value", name: "A", check: "Boolean" }, { type: "field_dropdown", name: "OP", options: [["y", "and"], ["o", "or"]] }, { type: "input_value", name: "B", check: "Boolean" }], inputsInline: true, output: "Boolean", colour: C.op },
    tsp_not: { message0: "no %1", args0: [{ type: "input_value", name: "A", check: "Boolean" }], output: "Boolean", colour: C.op },
    tsp_num: { message0: "%1", args0: [{ type: "field_number", name: "N", value: 0 }], output: "Number", colour: C.op },
    tsp_city: { message0: "%1", args0: [{ type: "field_dropdown", name: "CITY", options: CITY_OPTS }], output: "City", colour: C.mov },
    tsp_dist: { message0: "costo de %1 a %2", args0: [{ type: "input_value", name: "A" }, { type: "input_value", name: "B" }], inputsInline: true, output: "Number", colour: C.op },
    tsp_visited: { message0: "¿%1 ya visitada?", args0: [{ type: "input_value", name: "CITY" }], inputsInline: true, output: "Boolean", colour: C.op },
    /* Variables */
    tsp_set: { message0: "fijar %1 a %2", args0: [{ type: "field_input", name: "VAR", text: "elegida" }, { type: "input_value", name: "V" }], inputsInline: true, ...stmt, colour: C.vars },
    tsp_change: { message0: "cambiar %1 por %2", args0: [{ type: "field_input", name: "VAR", text: "contador" }, { type: "input_value", name: "V" }], inputsInline: true, ...stmt, colour: C.vars },
    tsp_var: { message0: "%1", args0: [{ type: "field_input", name: "VAR", text: "c" }], output: null, colour: C.vars },
    tsp_cur: { message0: "ciudad actual", output: "City", colour: C.vars },
    tsp_cost: { message0: "costo del camino actual", output: "Number", colour: C.vars },
    tsp_best: { message0: "mejor costo", output: "Number", colour: C.vars, tooltip: "Costo del mejor tour cerrado hasta ahora (∞ si todavía no hay ninguno)." },
    tsp_all: { message0: "¿todas visitadas?", output: "Boolean", colour: C.vars },
    tsp_improved: { message0: "¿hubo mejora?", output: "Boolean", colour: C.vars, tooltip: "Verdadero si el último 2-opt bajó el costo (o si el tour recién se construyó)." },
    /* Mis bloques */
    tsp_def: { message0: "definir %1", args0: [{ type: "field_input", name: "NAME", text: "explorar" }], message1: "%1", args1: [{ type: "input_statement", name: "DO" }], colour: C.mine, hat: true, tooltip: "Crea tu propio bloque. Puede llamarse a sí mismo (recursión)." },
    tsp_call: { message0: "%1", args0: [{ type: "field_input", name: "NAME", text: "explorar" }], ...stmt, colour: C.mine, tooltip: "Ejecuta el bloque definido con este nombre." },
    tsp_memo: { message0: "🧠 memo: si (ciudad actual + visitadas) ya se vio con menor costo, detener esta rama", ...stmt, colour: C.mine, tooltip: "Recuerda cada subproblema (dónde estás y qué ya visitaste) para no resolverlo dos veces." },
  };
  Object.entries(defs).forEach(([type, d]) => {
    const { hat, ...json } = d;
    Blockly.Blocks[type] = { init() { this.jsonInit(json); if (hat) this.hat = "cap"; } };
  });
}

const sh = (type, fields) => ({ shadow: { type, fields } });
const TSP_TOOLBOX = {
  kind: "categoryToolbox",
  contents: [
    { kind: "category", name: "Eventos", colour: TSP_COLORS.ev, contents: [{ kind: "block", type: "tsp_start" }] },
    { kind: "category", name: "Control", colour: TSP_COLORS.ctrl, contents: [
      { kind: "block", type: "tsp_repeat_until" }, { kind: "block", type: "tsp_repeat_while" }, { kind: "block", type: "tsp_repeat_n" },
      { kind: "block", type: "tsp_foreach" }, { kind: "block", type: "tsp_if" }, { kind: "block", type: "tsp_ifelse" }, { kind: "block", type: "tsp_stop" },
    ] },
    { kind: "category", name: "Movimiento", colour: TSP_COLORS.mov, contents: [
      { kind: "block", type: "tsp_goto", inputs: { CITY: sh("tsp_city", { CITY: "1" }) } },
      { kind: "block", type: "tsp_goto_nearest" }, { kind: "block", type: "tsp_back" }, { kind: "block", type: "tsp_close" },
      { kind: "block", type: "tsp_build" }, { kind: "block", type: "tsp_2opt" }, { kind: "block", type: "tsp_city" },
    ] },
    { kind: "category", name: "Operadores", colour: TSP_COLORS.op, contents: [
      { kind: "block", type: "tsp_compare", inputs: { A: sh("tsp_num", { N: 0 }), B: sh("tsp_num", { N: 0 }) } },
      { kind: "block", type: "tsp_arith", inputs: { A: sh("tsp_num", { N: 0 }), B: sh("tsp_num", { N: 0 }) } },
      { kind: "block", type: "tsp_logic" }, { kind: "block", type: "tsp_not" }, { kind: "block", type: "tsp_num" },
      { kind: "block", type: "tsp_dist" }, { kind: "block", type: "tsp_visited" },
    ] },
    { kind: "category", name: "Variables", colour: TSP_COLORS.vars, contents: [
      { kind: "block", type: "tsp_set", inputs: { V: sh("tsp_num", { N: 0 }) } }, { kind: "block", type: "tsp_change", inputs: { V: sh("tsp_num", { N: 1 }) } },
      { kind: "block", type: "tsp_var" }, { kind: "block", type: "tsp_cur" }, { kind: "block", type: "tsp_cost" }, { kind: "block", type: "tsp_best" },
      { kind: "block", type: "tsp_all" }, { kind: "block", type: "tsp_improved" },
    ] },
    { kind: "category", name: "Mis Bloques", colour: TSP_COLORS.mine, contents: [
      { kind: "block", type: "tsp_def" }, { kind: "block", type: "tsp_call" }, { kind: "block", type: "tsp_memo" },
    ] },
  ],
};

/* Ejemplos (se desbloquean después de la primera ejecución) */
const bk = (type, fields, inputs, next) => {
  const b = { type };
  if (fields) b.fields = fields;
  if (inputs) b.inputs = inputs;
  if (next) b.next = { block: next };
  return b;
};
const chain = (...bs) => { for (let i = bs.length - 2; i >= 0; i--) bs[i].next = { block: bs[i + 1] }; return bs[0]; };
const blk = (b) => ({ block: b });
const TSP_EXAMPLES = {
  backtracking: {
    label: "🔁 Recursión que prueba todo (backtracking)",
    blocks: [
      bk("tsp_start", { CITY: "0" }, null, bk("tsp_call", { NAME: "explorar" })),
      bk("tsp_def", { NAME: "explorar" }, { DO: blk(bk("tsp_ifelse", null, {
        COND: blk(bk("tsp_all")),
        DO: blk(bk("tsp_close")),
        ELSE: blk(bk("tsp_foreach", { VAR: "c", MODE: "free" }, { DO: blk(chain(
          bk("tsp_goto", null, { CITY: blk(bk("tsp_var", { VAR: "c" })) }),
          bk("tsp_call", { NAME: "explorar" }),
          bk("tsp_back"),
        )) })),
      })) }),
    ],
  },
  greedy: {
    label: "🏃 Paso a paso: la más cercana (voraz)",
    blocks: [chain(
      bk("tsp_start", { CITY: "0" }),
      bk("tsp_repeat_until", null, { COND: blk(bk("tsp_all")), DO: blk(bk("tsp_goto_nearest")) }),
      bk("tsp_close"),
    )],
  },
  local: {
    label: "🔧 Mejoras locales (2-opt)",
    blocks: [chain(
      bk("tsp_start", { CITY: "0" }),
      bk("tsp_build", { KIND: "nn" }),
      bk("tsp_repeat_while", null, { COND: blk(bk("tsp_improved")), DO: blk(bk("tsp_2opt")) }),
      bk("tsp_close"),
    )],
  },
  fixed: {
    label: "📌 Tour escrito a mano",
    blocks: [chain(
      bk("tsp_start", { CITY: "0" }),
      ...[1, 3, 4, 2].map((c) => bk("tsp_goto", null, { CITY: blk(bk("tsp_city", { CITY: String(c) })) })),
      bk("tsp_close"),
    )],
  },
};

/* ===================== 1. BLOQUES → ÁRBOL SINTÁCTICO ===================== */

/** Convierte un bloque de Blockly (y los que le siguen) en nodos del AST. */
function blockToAst(b) {
  if (!b) return null;
  const node = { type: b.type, id: b.id, f: {}, v: {}, s: {} };
  b.inputList.forEach((inp) => {
    inp.fieldRow.forEach((fd) => { if (fd.name) node.f[fd.name] = fd.getValue(); });
    const t = inp.connection && inp.connection.targetBlock();
    if (!inp.connection) return;
    if (inp.type === Blockly.inputs.inputTypes.STATEMENT) node.s[inp.name] = chainToAst(t);
    else node.v[inp.name] = blockToAst(t);
  });
  return node;
}
function chainToAst(b) {
  const out = [];
  for (; b; b = b.getNextBlock()) out.push(blockToAst(b));
  return out;
}
function workspaceToAst(ws) {
  const tops = ws.getTopBlocks(true);
  const starts = tops.filter((b) => b.type === "tsp_start" && b.isEnabled());
  const procs = {};
  tops.filter((b) => b.type === "tsp_def").forEach((b) => { procs[b.getFieldValue("NAME").trim().toLowerCase()] = { id: b.id, body: chainToAst(b.getInputTargetBlock("DO")) }; });
  return {
    starts: starts.length,
    start: starts[0] ? { city: +starts[0].getFieldValue("CITY"), id: starts[0].id, body: chainToAst(starts[0].getNextBlock()) } : null,
    procs,
    loose: tops.filter((b) => b.type !== "tsp_start" && b.type !== "tsp_def").length,
  };
}

/* ===================== 2. SIMULADOR ===================== */

class TspStop { constructor(top) { this.top = top; } }
class TspError extends Error { constructor(msg, id) { super(msg); this.id = id; } }

/** Interpreta el AST sobre la matriz W. Devuelve el mejor tour, las operaciones y la traza para animar. */
function simulate(ast, W, opts = {}) {
  const MAX_OPS = 200000, MAX_TRACE = opts.trace === false ? 0 : 900, MAX_DEPTH = 60;
  const st = {
    path: [ast.start.city], vars: {}, best: Infinity, bestTour: null, improved: false,
    memo: new Map(), ops: 0, tours: 0, prunes: 0, depth: 0, trace: [], truncated: false, rng: 12345,
  };
  const visited = (c) => st.path.includes(c);
  const pcost = () => st.path.reduce((s, c, i) => (i ? s + W[st.path[i - 1]][c] : 0), 0);
  const tick = (id) => { if (++st.ops > MAX_OPS) throw new TspError(`Tu algoritmo pasó las ${MAX_OPS.toLocaleString("es")} operaciones: probablemente hay un bucle que nunca termina.`, id); };
  const ev = (e) => {
    if (st.trace.length < MAX_TRACE) st.trace.push({ ...e, path: st.path.slice(), best: st.best, bestTour: st.bestTour && st.bestTour.slice(), ops: st.ops });
    else st.truncated = true;
  };
  const cityOf = (n, v) => {
    if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v >= TSP_N) throw new TspError(`"ir a" necesita una ciudad (a, b, c, d o e) y recibió ${v === undefined ? "nada" : `"${v}"`}.`, n.id);
    return v;
  };

  const val = (n) => {
    if (!n) return undefined;
    tick(n.id);
    const A = () => val(n.v.A), B = () => val(n.v.B);
    switch (n.type) {
      case "tsp_num": return +n.f.N;
      case "tsp_city": return +n.f.CITY;
      case "tsp_var": {
        const k = n.f.VAR.trim().toLowerCase();
        if (!(k in st.vars)) throw new TspError(`La variable "${n.f.VAR}" no tiene valor todavía.`, n.id);
        return st.vars[k];
      }
      case "tsp_cur": return st.path[st.path.length - 1];
      case "tsp_cost": return pcost();
      case "tsp_best": return st.best;
      case "tsp_all": return st.path.length === TSP_N;
      case "tsp_improved": return st.improved;
      case "tsp_visited": return visited(cityOf(n, val(n.v.CITY)));
      case "tsp_dist": return W[cityOf(n, A())][cityOf(n, B())];
      case "tsp_not": return !A();
      case "tsp_logic": return n.f.OP === "and" ? A() && B() : A() || B();
      case "tsp_arith": { const a = A(), b = B(); return n.f.OP === "add" ? a + b : n.f.OP === "sub" ? a - b : a * b; }
      case "tsp_compare": {
        const a = A(), b = B();
        return { lt: a < b, le: a <= b, eq: a === b, ge: a >= b, gt: a > b }[n.f.OP];
      }
      default: throw new TspError("Ese bloque no devuelve un valor.", n.id);
    }
  };

  const run = (list) => { for (const n of list || []) exec(n); };
  const exec = (n) => {
    tick(n.id);
    switch (n.type) {
      case "tsp_repeat_until": while (!val(n.v.COND)) { tick(n.id); run(n.s.DO); } return;
      case "tsp_repeat_while": while (val(n.v.COND)) { tick(n.id); run(n.s.DO); } return;
      case "tsp_repeat_n": for (let i = 0; i < +n.f.N; i++) run(n.s.DO); return;
      case "tsp_if": if (val(n.v.COND)) run(n.s.DO); return;
      case "tsp_ifelse": if (val(n.v.COND)) run(n.s.DO); else run(n.s.ELSE); return;
      case "tsp_foreach": {
        const k = n.f.VAR.trim().toLowerCase();
        for (let c = 0; c < TSP_N; c++) {
          if (n.f.MODE === "free" && visited(c)) continue;
          st.vars[k] = c;
          run(n.s.DO);
        }
        return;
      }
      case "tsp_stop":
        if (st.depth > 0) { st.prunes++; ev({ t: "prune", id: n.id, why: "stop" }); }
        throw new TspStop(st.depth === 0);
      case "tsp_goto": {
        const c = cityOf(n, val(n.v.CITY));
        if (visited(c)) throw new TspError(`Intentaste ir a ${TSP_NAMES[c]}, que ya está en el camino: cada ciudad se visita una sola vez.`, n.id);
        st.path.push(c);
        return ev({ t: "go", id: n.id });
      }
      case "tsp_goto_nearest": {
        const cur = st.path[st.path.length - 1];
        let pick = -1;
        for (let c = 0; c < TSP_N; c++) { tick(n.id); if (!visited(c) && (pick < 0 || W[cur][c] < W[cur][pick])) pick = c; }
        if (pick < 0) throw new TspError("Ya no quedan ciudades sin visitar.", n.id);
        st.path.push(pick);
        return ev({ t: "go", id: n.id, greedy: true });
      }
      case "tsp_back":
        if (st.path.length <= 1) throw new TspError("No se puede retroceder desde la ciudad inicial.", n.id);
        st.path.pop();
        return ev({ t: "back", id: n.id });
      case "tsp_close": {
        if (st.path.length < TSP_N) throw new TspError(`Para cerrar el tour faltan ${plural(TSP_N - st.path.length, "ciudad", "ciudades")}.`, n.id);
        const cost = tourCost(W, st.path);
        st.tours++;
        const better = cost < st.best;
        if (better) { st.best = cost; st.bestTour = st.path.slice(); }
        return ev({ t: "close", id: n.id, cost, better });
      }
      case "tsp_build": {
        const s0 = st.path[0], rest = [...Array(TSP_N).keys()].filter((c) => c !== s0);
        if (n.f.KIND === "order") st.path = [s0, ...rest];
        else if (n.f.KIND === "rand") {
          for (let i = rest.length - 1; i > 0; i--) { st.rng = (st.rng * 1103515245 + 12345) % 2147483648; const j = st.rng % (i + 1); [rest[i], rest[j]] = [rest[j], rest[i]]; }
          st.path = [s0, ...rest];
        } else {
          st.path = [s0];
          while (st.path.length < TSP_N) {
            const cur = st.path[st.path.length - 1];
            let pick = -1;
            for (let c = 0; c < TSP_N; c++) { tick(n.id); if (!st.path.includes(c) && (pick < 0 || W[cur][c] < W[cur][pick])) pick = c; }
            st.path.push(pick);
          }
        }
        st.improved = true;
        return ev({ t: "build", id: n.id, cost: tourCost(W, st.path) });
      }
      case "tsp_2opt": {
        if (st.path.length < TSP_N) throw new TspError("El 2-opt necesita un tour completo: primero construye uno.", n.id);
        const t = st.path;
        let bestD = 0, mv = null;
        for (let i = 0; i < TSP_N - 1; i++) for (let j = i + 2; j < TSP_N; j++) {
          if (i === 0 && j === TSP_N - 1) continue;
          tick(n.id);
          const d = W[t[i]][t[j]] + W[t[i + 1]][t[(j + 1) % TSP_N]] - W[t[i]][t[i + 1]] - W[t[j]][t[(j + 1) % TSP_N]];
          if (d < bestD) { bestD = d; mv = [i, j]; }
        }
        st.improved = !!mv;
        if (mv) {
          const before = tourCost(W, t);
          st.path = [...t.slice(0, mv[0] + 1), ...t.slice(mv[0] + 1, mv[1] + 1).reverse(), ...t.slice(mv[1] + 1)];
          return ev({ t: "swap", id: n.id, from: before, cost: tourCost(W, st.path) });
        }
        return ev({ t: "noswap", id: n.id, cost: tourCost(W, t) });
      }
      case "tsp_set": st.vars[n.f.VAR.trim().toLowerCase()] = val(n.v.V); return;
      case "tsp_change": {
        const k = n.f.VAR.trim().toLowerCase();
        st.vars[k] = (st.vars[k] || 0) + val(n.v.V);
        return;
      }
      case "tsp_memo": {
        const key = st.path[st.path.length - 1] + "|" + st.path.slice().sort().join(""), c = pcost();
        if (st.memo.has(key) && st.memo.get(key) <= c) { st.prunes++; ev({ t: "prune", id: n.id, why: "memo" }); throw new TspStop(st.depth === 0); }
        st.memo.set(key, c);
        return;
      }
      case "tsp_call": {
        const name = n.f.NAME.trim().toLowerCase(), p = ast.procs[name];
        if (!p) throw new TspError(`No existe un bloque "definir ${n.f.NAME}".`, n.id);
        if (st.depth >= MAX_DEPTH) throw new TspError("La recursión es demasiado profunda: revisa que tu bloque propio tenga un caso base.", n.id);
        st.depth++;
        try { run(p.body); } catch (e) { if (!(e instanceof TspStop)) throw e; } finally { st.depth--; }
        return;
      }
      default:
        if (n.type === "tsp_stop") return;
        throw new TspError("Ese bloque es un valor: tiene que ir dentro de otro bloque.", n.id);
    }
  };

  const res = { error: null };
  try { run(ast.start.body); } catch (e) {
    if (e instanceof TspError) res.error = e;
    else if (!(e instanceof TspStop)) res.error = new TspError(e instanceof RangeError ? "La recursión no termina." : String(e.message || e));
  }
  if (st.prunes && opts.trace !== false) { /* las podas ya quedaron en la traza */ }
  return { ...res, best: st.best, bestTour: st.bestTour, ops: st.ops, tours: st.tours, prunes: st.prunes, trace: st.trace, truncated: st.truncated, finalPath: st.path };
}

/* ===================== 3. ANALIZADOR DE PARADIGMA ===================== */

/** Recorre el AST alcanzable desde el inicio y detecta la estructura del algoritmo. */
function analyzeAst(ast) {
  const f = { recursion: false, branching: false, memo: false, bound: false, loops: false, nearest: false, gotoInLoop: false, build: null, twoOpt: false, twoOptLoop: false, gotoLiteral: 0, gotoAny: 0, close: false, procs: 0 };
  const calls = {};
  const has = (n, pred) => !!n && (pred(n) || Object.values(n.v).some((x) => has(x, pred)) || Object.values(n.s).some((l) => l.some((x) => has(x, pred))));
  const walk = (list, ctx) => (list || []).forEach((n) => {
    const t = n.type;
    if (t === "tsp_call") {
      const name = n.f.NAME.trim().toLowerCase();
      (calls[ctx.proc || "@start"] = calls[ctx.proc || "@start"] || []).push({ name, inLoop: ctx.loop });
    }
    if (t === "tsp_goto") { f.gotoAny++; if (n.v.CITY && n.v.CITY.type === "tsp_city") f.gotoLiteral++; if (ctx.loop) f.gotoInLoop = true; }
    if (t === "tsp_goto_nearest") f.nearest = true;
    if (t === "tsp_build") f.build = n.f.KIND;
    if (t === "tsp_2opt") { f.twoOpt = true; if (ctx.loop) f.twoOptLoop = true; }
    if (t === "tsp_close") f.close = true;
    if (t === "tsp_memo" && ctx.proc) (f.memoIn = f.memoIn || new Set()).add(ctx.proc);
    if ((t === "tsp_if" || t === "tsp_ifelse") && ctx.proc && has(n.v.COND, (x) => x.type === "tsp_best") && has(n.v.COND, (x) => x.type === "tsp_cost" || x.type === "tsp_var") && (n.s.DO || []).some((x) => has(x, (y) => y.type === "tsp_stop"))) (f.boundIn = f.boundIn || new Set()).add(ctx.proc);
    const loop = /repeat|foreach/.test(t);
    if (loop) f.loops = true;
    Object.values(n.s).forEach((l) => walk(l, { ...ctx, loop: ctx.loop || loop }));
  });
  walk(ast.start.body, {});
  // Bloques propios alcanzables
  const reach = new Set(), stack = ["@start"];
  while (stack.length) {
    const k = stack.pop();
    (calls[k] || []).forEach((c) => { if (!reach.has(c.name) && ast.procs[c.name]) { reach.add(c.name); walk(ast.procs[c.name].body, { proc: c.name }); stack.push(c.name); } });
  }
  f.procs = reach.size;
  // ¿Algún bloque propio se llama a sí mismo (directa o indirectamente)?
  const recursive = new Set();
  reach.forEach((p) => {
    const seen = new Set(), st2 = [p];
    while (st2.length) {
      const k = st2.pop();
      (calls[k] || []).forEach((c) => { if (c.name === p) recursive.add(p); if (!seen.has(c.name)) { seen.add(c.name); st2.push(c.name); } });
    }
  });
  f.recursion = recursive.size > 0;
  f.branching = [...recursive].some((p) => (calls[p] || []).some((c) => c.inLoop || (calls[p] || []).length > 1));
  f.memo = [...recursive].some((p) => f.memoIn && f.memoIn.has(p));
  f.bound = [...recursive].some((p) => f.boundIn && f.boundIn.has(p));
  return f;
}

/** Paradigmas: nombre, vértices del trilema, crecimiento y explicación corta. */
const PARADIGMS = {
  dp: { name: "Programación dinámica (memoización)", icon: "🧠", gen: true, exact: true, fast: false, growth: "O(n² · 2ⁿ)", g: (n) => n * n * 2 ** n,
    why: "Tu bloque se llama a sí mismo para cada ciudad libre y <b>recuerda los subproblemas</b> (ciudad actual + visitadas): no resuelve dos veces el mismo. Es la idea de Held-Karp." },
  bb: { name: "Ramificación y poda", icon: "✂️", gen: true, exact: true, fast: false, growth: "O(n!) en el peor caso", g: (n) => fact(n - 1),
    why: "Pruebas recursivamente todas las continuaciones, pero <b>cortas una rama</b> apenas su costo ya no puede mejorar al mejor tour." },
  bt: { name: "Búsqueda exhaustiva recursiva (backtracking)", icon: "🔁", gen: true, exact: true, fast: false, growth: "O(n!)", g: (n) => fact(n - 1),
    why: "Tu bloque se llama a sí mismo una vez por cada ciudad libre y <b>retrocede</b> para probar la siguiente: revisa <b>todos</b> los tours posibles." },
  local: { name: "Búsqueda local (2-opt)", icon: "🔧", gen: true, exact: false, fast: true, growth: "≈ O(n³) (n² por cada mejora)", g: (n) => n * n * n,
    why: "Partes de un tour completo y lo vas <b>mejorando con cambios pequeños</b> (descruzar dos aristas) hasta que ningún cambio ayuda: un <b>óptimo local</b>." },
  greedy: { name: "Algoritmo voraz (vecino más cercano)", icon: "🏃", gen: true, exact: false, fast: true, growth: "O(n²)", g: (n) => n * n,
    why: "En cada paso tomas la <b>mejor decisión inmediata</b> (la ciudad más cercana) y nunca te arrepientes." },
  fixed: { name: "Solución a medida (tour escrito a mano)", icon: "📌", gen: false, exact: true, fast: true, growth: "O(n)", g: (n) => n,
    why: "No hay bucles ni recursión: escribiste <b>un tour fijo</b>. Es instantáneo, pero solo sirve para este mapa." },
  plain: { name: "Tour sin estrategia", icon: "🎲", gen: true, exact: false, fast: true, growth: "O(n)", g: (n) => n,
    why: "Construyes un tour cualquiera y lo cierras, sin intentar mejorarlo." },
  own: { name: "Algoritmo propio", icon: "🧩", gen: true, exact: false, fast: true, growth: "—", g: null,
    why: "Tu combinación de bloques no coincide con un paradigma clásico." },
};
function fact(n) { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; }

function classify(f) {
  if (f.recursion && f.branching) return f.memo ? "dp" : f.bound ? "bb" : "bt";
  if (f.twoOpt) return "local";
  if (f.nearest || f.build === "nn" || (f.gotoInLoop && !f.recursion)) return "greedy";
  if (f.build) return "plain";
  if (!f.loops && !f.recursion && f.gotoLiteral > 0) return "fixed";
  return "own";
}

/* ===================== ACTIVIDAD ===================== */

const Tsp = {
  mount(host, api) {
    this.host = host;
    this.api = api;
    this.map = "A";
    this.runs = 0;
    this.got = { exact: false, fast: false, fixed: false };
    this.playing = 0;
    if (this.ws) { try { this.ws.dispose(); } catch (e) { /* ya no existe */ } this.ws = null; }
    if (this.themeObs) this.themeObs.disconnect();
    if (this.resizeObs) this.resizeObs.disconnect();
    host.innerHTML = `
      <div class="act act-tsp">
        <div class="act-head card">
          <div>
            <h3>🧭 El Viajante y el Trilema <span class="tag inter">Prueba</span></h3>
            <p>Tienes un mapa con <b>5 ciudades</b> conectadas entre sí y cada ruta tiene un costo. Arma un algoritmo con los bloques para encontrar un
            <b>tour cerrado</b> que visite todas las ciudades una vez y vuelva al inicio con el <b>menor costo</b>. Puedes usar recursión, decisiones paso a paso o mejoras locales.
            Al ejecutarlo, AprendeAlgo analiza la estructura de tu programa y te dice <b>qué paradigma inventaste</b>.</p>
          </div>
        </div>
        <ul class="sb-missions tsp-missions">
          <li data-m="exact">🎯 <b>Exacto y general:</b> un algoritmo que encuentre el óptimo (23) en cualquier mapa</li>
          <li data-m="fast">⚡ <b>Rápido y general:</b> un algoritmo de tiempo polinomial que sirva para cualquier mapa</li>
          <li data-m="fixed">📌 <b>Exacto y rápido:</b> el tour de costo 23 en el mapa A, al precio de la generalidad</li>
        </ul>
        <div class="tsp-grid">
          <div class="tsp-blocks card"><div class="tsp-ws"><p class="muted tsp-loading">⏳ Cargando los bloques…</p></div></div>
          <div class="tsp-side">
            <div class="card tsp-map">
              <div class="dc-row tsp-maptabs"><span class="muted small">Mapa:</span>
                <button class="chip on" data-map="A">A</button><button class="chip" data-map="B">B (otras distancias)</button></div>
              <div class="tsp-graph"></div>
              <div class="tsp-stats"></div>
              <div class="dc-row">
                <button class="btn primary small tsp-run" disabled>▶ Ejecutar</button>
                <button class="btn ghost small tsp-skip" disabled>⏭ Ver el final</button>
                <label class="tsp-speed small">Velocidad <input type="range" min="1" max="5" value="3"></label>
              </div>
              <div class="act-msg tsp-msg"></div>
            </div>
          </div>
        </div>
        <div class="tsp-report"></div>
        <div class="tsp-extra dc-row hidden">
          <span class="muted small">📂 Ejemplos para inspirarte:</span>
          ${Object.entries(TSP_EXAMPLES).map(([k, e]) => `<button class="chip" data-ex="${k}">${e.label}</button>`).join("")}
        </div>
        <div class="tsp-guide"></div>
      </div>`;
    this.root = host.firstElementChild;
    this.drawGraph();
    this.say(`Arrastra bloques desde las categorías y engánchalos bajo <b>al hacer clic en ▶</b>. Luego pulsa <b>▶ Ejecutar</b>.`);
    this.root.addEventListener("click", (e) => {
      const m = e.target.closest("[data-map]");
      if (m && !this.playing) {
        this.map = m.dataset.map;
        this.root.querySelectorAll("[data-map]").forEach((x) => x.classList.toggle("on", x === m));
        this.drawGraph();
      }
      const ex = e.target.closest("[data-ex]");
      if (ex && this.ws) this.loadExample(ex.dataset.ex);
    });
    $(".tsp-run", this.root).addEventListener("click", () => this.run());
    $(".tsp-skip", this.root).addEventListener("click", () => { this.skip = true; });
    loadBlockly().then(() => this.inject()).catch(() => {
      $(".tsp-ws", this.root).innerHTML = `<p class="act-msg bad">No se pudo cargar la librería de bloques (Blockly). Este ejercicio necesita conexión a internet la primera vez: revisa tu conexión y recarga la página.</p>`;
    });
  },

  inject() {
    if (!this.root.isConnected) return;
    const el = $(".tsp-ws", this.root);
    el.innerHTML = "";
    const dark = () => document.documentElement.dataset.theme === "dark";
    const mk = (d) => Blockly.Theme.defineTheme(d ? "aa-dark" : "aa-light", {
      base: Blockly.Themes.Classic,
      componentStyles: d
        ? { workspaceBackgroundColour: "#161a24", toolboxBackgroundColour: "#1d2130", toolboxForegroundColour: "#e6e8f0", flyoutBackgroundColour: "#262b3b", flyoutForegroundColour: "#e6e8f0", flyoutOpacity: 0.95, scrollbarColour: "#4b5368", insertionMarkerColour: "#ffffff", cursorColour: "#ffffff" }
        : { workspaceBackgroundColour: "#f9f9fb", toolboxBackgroundColour: "#ffffff", toolboxForegroundColour: "#374151", flyoutBackgroundColour: "#eef0f6", flyoutForegroundColour: "#374151", flyoutOpacity: 0.95, scrollbarColour: "#c7cbe0" },
      fontStyle: { family: "'Segoe UI', Helvetica, Arial, sans-serif", weight: "600", size: 12 },
    });
    this.themes = { light: mk(false), dark: mk(true) };
    this.ws = Blockly.inject(el, {
      toolbox: TSP_TOOLBOX,
      renderer: "zelos",
      media: BLOCKLY_MEDIA,
      theme: dark() ? this.themes.dark : this.themes.light,
      trashcan: true,
      zoom: { controls: true, startScale: 0.72, maxScale: 1.4, minScale: 0.4 },
      move: { scrollbars: true, drag: true, wheel: true },
      grid: { spacing: 24, length: 2, colour: dark() ? "#262b3b" : "#e3e6ef", snap: false },
    });
    this.themeObs = new MutationObserver(() => { if (this.ws) this.ws.setTheme(dark() ? this.themes.dark : this.themes.light); });
    this.themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    // El contenedor puede estar oculto al inyectar (pestaña de práctica): se reajusta cuando cambia de tamaño
    this.resizeObs = new ResizeObserver(() => { if (this.ws && this.root.isConnected) Blockly.svgResize(this.ws); });
    this.resizeObs.observe(el);
    this.setBlocks([{ type: "tsp_start", fields: { CITY: "0" } }]);
    $(".tsp-run", this.root).disabled = false;
  },

  setBlocks(blocks) {
    Blockly.serialization.workspaces.load({ blocks: { languageVersion: 0, blocks: blocks.map((b, i) => ({ ...JSON.parse(JSON.stringify(b)), x: 30 + i * 30, y: 30 + i * 230 })) } }, this.ws);
  },

  loadExample(k) {
    if (this.playing) return;
    this.setBlocks(TSP_EXAMPLES[k].blocks);
    this.say(`📂 Cargué el ejemplo <b>${TSP_EXAMPLES[k].label}</b>. Pulsa <b>▶ Ejecutar</b> o modifícalo.`);
  },

  say(html, kind = "") {
    const m = $(".tsp-msg", this.root);
    m.className = `act-msg tsp-msg ${kind}`;
    m.innerHTML = html;
  },

  /** Dibuja el grafo con el camino actual (azul) y el mejor tour (dorado). */
  drawGraph(path = [], bestTour = null, flash = null) {
    const W = TSP_MAPS[this.map];
    const edge = (i, j, cls) => `<line x1="${TSP_POS[i].x}" y1="${TSP_POS[i].y}" x2="${TSP_POS[j].x}" y2="${TSP_POS[j].y}" class="${cls}"/>`;
    let s = `<svg class="tsp-svg" viewBox="0 0 380 320" role="img" aria-label="Grafo de 5 ciudades">`;
    for (let i = 0; i < TSP_N; i++) for (let j = i + 1; j < TSP_N; j++) s += edge(i, j, "tsp-e");
    if (bestTour) bestTour.forEach((c, k) => { s += edge(c, bestTour[(k + 1) % TSP_N], "tsp-e best"); });
    path.forEach((c, k) => { if (k) s += edge(path[k - 1], c, `tsp-e path ${flash === "back" && k === path.length - 1 ? "" : ""}`); });
    if (path.length === TSP_N && flash === "close") s += edge(path[TSP_N - 1], path[0], "tsp-e path closing");
    for (let i = 0; i < TSP_N; i++) for (let j = i + 1; j < TSP_N; j++) {
      const mx = (TSP_POS[i].x + TSP_POS[j].x) / 2, my = (TSP_POS[i].y + TSP_POS[j].y) / 2;
      s += `<g class="tsp-w"><circle cx="${mx}" cy="${my}" r="10"/><text x="${mx}" y="${my + 4}">${W[i][j]}</text></g>`;
    }
    TSP_POS.forEach((p, i) => {
      const cls = path[path.length - 1] === i ? "cur" : path.includes(i) ? "vis" : "";
      s += `<g class="tsp-n ${cls} ${path[0] === i ? "start" : ""}"><circle cx="${p.x}" cy="${p.y}" r="19"/><text x="${p.x}" y="${p.y + 5}">${TSP_NAMES[i]}</text></g>`;
    });
    $(".tsp-graph", this.root).innerHTML = s + `</svg>`;
  },

  stats(e) {
    $(".tsp-stats", this.root).innerHTML = !e ? "" : `
      <span>👣 Camino: <b>${tourTxt(e.path)}</b></span>
      <span>🔢 Operaciones: <b>${e.ops}</b></span>
      <span>🏆 Mejor costo: <b>${e.best === Infinity ? "—" : e.best}</b></span>`;
  },

  async run() {
    if (!this.ws || this.playing) return;
    const ast = workspaceToAst(this.ws);
    if (!ast.start) return this.say(`Falta el bloque de <b>Eventos</b> “al hacer clic en ▶”: tu algoritmo empieza ahí.`, "bad");
    if (ast.starts > 1) return this.say(`Hay ${ast.starts} bloques “al hacer clic en ▶”: deja solo uno.`, "bad");
    const W = TSP_MAPS[this.map];
    const res = simulate(ast, W);
    this.playing = 1;
    this.skip = false;
    $(".tsp-run", this.root).disabled = true;
    $(".tsp-skip", this.root).disabled = false;
    $(".tsp-report", this.root).innerHTML = "";
    this.say(`▶ Ejecutando sobre el mapa ${this.map}…`);
    const speed = () => [0, 700, 420, 220, 110, 45][+$(".tsp-speed input", this.root).value];
    const text = {
      go: (e) => `Va a <b>${TSP_NAMES[e.path[e.path.length - 1]]}</b>${e.greedy ? " (la más cercana)" : ""}.`,
      back: (e) => `Retrocede a <b>${TSP_NAMES[e.path[e.path.length - 1]]}</b>.`,
      close: (e) => `Cierra el tour ${tourTxt(e.path)} = <b>${e.cost}</b>${e.better ? " 🏆 ¡nuevo mejor!" : ""}.`,
      prune: (e) => e.why === "memo" ? `🧠 Este subproblema ya se resolvió con menor costo: se poda la rama.` : `✂️ Se detiene esta rama y se vuelve a la llamada anterior.`,
      build: (e) => `Construye el tour ${tourTxt(e.path)} = <b>${e.cost}</b>.`,
      swap: (e) => `🔧 2-opt: ${e.from} → <b>${e.cost}</b>.`,
      noswap: (e) => `🔧 2-opt: ningún intercambio mejora (${e.cost}). Óptimo local.`,
    };
    for (const e of res.trace) {
      if (this.skip || !this.root.isConnected) break;
      this.ws.highlightBlock(e.id);
      this.drawGraph(e.path, e.bestTour, e.t);
      this.stats(e);
      this.say(text[e.t] ? text[e.t](e) : "…");
      await sleep(speed() * (e.t === "close" || e.t === "swap" ? 1.8 : 1));
    }
    if (!this.root.isConnected) return;
    this.ws.highlightBlock(null);
    this.playing = 0;
    $(".tsp-run", this.root).disabled = false;
    $(".tsp-skip", this.root).disabled = true;
    this.drawGraph(res.bestTour ? [] : res.finalPath, res.bestTour);
    this.stats({ path: res.bestTour || res.finalPath, ops: res.ops, best: res.best });
    if (res.error) {
      if (res.error.id) this.ws.highlightBlock(res.error.id);
      return this.say(`⚠️ ${res.error.message}`, "bad");
    }
    if (!res.bestTour) return this.say(`Tu algoritmo terminó sin <b>cerrar</b> ningún tour. Usa el bloque <b>cerrar el tour y guardarlo si es el mejor</b> (Movimiento).`, "bad");
    this.report(ast, res);
  },

  /** Analiza la estructura, prueba la generalidad en el otro mapa y muestra el trilema. */
  report(ast, res) {
    this.runs++;
    const f = analyzeAst(ast), key = classify(f), P = PARADIGMS[key];
    const other = this.map === "A" ? "B" : "A";
    const resO = simulate(ast, TSP_MAPS[other], { trace: false });
    const optHere = tspOptimum(TSP_MAPS[this.map], ast.start.city), optO = tspOptimum(TSP_MAPS[other], ast.start.city);
    const hitHere = res.best === optHere, hitO = !resO.error && resO.best === optO;
    const exact = P.exact && hitHere && (key === "fixed" || hitO);
    const gen = P.gen, fast = P.fast;
    const vtx = (on, lbl, x, y) => `<g class="tri-v ${on ? "on" : ""}"><circle cx="${x}" cy="${y}" r="9"/><text x="${x}" y="${y + (y < 60 ? -16 : 26)}">${lbl}</text></g>`;
    const tri = `<svg class="tri" viewBox="-30 0 300 190">
      <polygon points="120,30 30,160 210,160" class="tri-bg"/>
      ${gen && exact ? `<line x1="120" y1="30" x2="30" y2="160" class="tri-side"/>` : ""}
      ${exact && fast ? `<line x1="120" y1="30" x2="210" y2="160" class="tri-side"/>` : ""}
      ${gen && fast ? `<line x1="30" y1="160" x2="210" y2="160" class="tri-side"/>` : ""}
      ${vtx(exact, "Exactitud", 120, 30)}${vtx(gen, "Generalidad", 30, 160)}${vtx(fast, "Velocidad", 210, 160)}</svg>`;
    const lost = !gen ? "Generalidad" : !exact ? "Exactitud" : !fast ? "Velocidad" : null;
    const grow = P.g ? [5, 10, 20].map((n) => `<td>n = ${n}</td><td><b>${fmtBig(P.g(n))}</b></td>`).join("") : "";
    let notes = [];
    notes.push(`En el mapa ${this.map} obtuviste <b>${res.best}</b> (óptimo ${optHere}) con <b>${res.ops}</b> operaciones${res.tours ? ` y ${plural(res.tours, "tour cerrado", "tours cerrados")}` : ""}${res.prunes ? `, podando ${plural(res.prunes, "rama", "ramas")}` : ""}.`);
    notes.push(resO.error ? `En el mapa ${other} tu programa falló: ${resO.error.message}` : `Probado en el mapa ${other}: <b>${resO.best}</b> (óptimo ${optO}) ${hitO ? "✅" : "❌"}.`);
    if (key === "fixed") notes.push(hitHere ? "Exacto y rápido… pero tu tour escrito a mano no sirve para otro mapa: <b>sacrificaste la generalidad</b>." : "Un tour escrito a mano solo es exacto si eliges justo el óptimo.");
    if (!P.exact && hitHere) notes.push("Esta vez llegaste al óptimo, pero el método <b>no lo garantiza</b>: puede quedarse en un óptimo local o en una mala decisión temprana.");
    if (key === "local" && !hitHere) notes.push("El 2-opt se detuvo en un <b>óptimo local</b>: ningún intercambio de dos aristas mejora, aunque existe un tour mejor.");
    if (key === "greedy" && !hitHere) notes.push("Elegir siempre lo más cercano parece bueno, pero al final obliga a tomar aristas caras para volver.");
    $(".tsp-report", this.root).innerHTML = `
      <div class="card tsp-rep">
        <div class="tsp-rep-head">
          <div>
            <div class="muted small">Paradigma detectado en tu código</div>
            <h3>${P.icon} ${P.name}</h3>
            <p>${P.why}</p>
            <ul class="tsp-notes">${notes.map((x) => `<li>${x}</li>`).join("")}</ul>
          </div>
          <div class="tsp-tri">
            ${tri}
            <p class="small">${lost ? `Elegiste <b>${["Exactitud", "Generalidad", "Velocidad"].filter((x) => x !== lost).join(" + ")}</b>: sacrificaste la <b>${lost}</b>.` : "Cumple los tres vértices solo para 5 ciudades: con más ciudades, algo se rompe."}</p>
          </div>
        </div>
        ${grow ? `<div class="tsp-grow"><span class="muted small">Operaciones aproximadas de ${P.growth} si el mapa crece:</span><table><tr>${grow}</tr></table></div>` : ""}
      </div>`;
    // Misiones
    let fresh = "";
    if (["bt", "bb", "dp"].includes(key) && exact && !this.got.exact) { this.got.exact = true; fresh = "exact"; }
    if (["greedy", "local", "plain"].includes(key) && !this.got.fast) { this.got.fast = true; fresh = "fast"; }
    if (key === "fixed" && res.best === 23 && this.map === "A" && !this.got.fixed) { this.got.fixed = true; fresh = "fixed"; }
    this.root.querySelectorAll(".tsp-missions li").forEach((li) => li.classList.toggle("ok", this.got[li.dataset.m]));
    this.say(fresh ? `✅ ¡Misión cumplida! Revisa el análisis de tu algoritmo más abajo.` : `Listo. Revisa el análisis de tu algoritmo más abajo.`, fresh ? "good" : "");
    $(".tsp-extra", this.root).classList.remove("hidden");
    if (this.got.exact && this.got.fast && this.got.fixed && !this.guided) {
      this.guided = true;
      setTimeout(() => new Guide($(".tsp-guide", this.root), this.questions(), () => this.api.solved()), 900);
    }
  },

  questions() {
    return [
      {
        q: "Tu backtracking encontró el 23 y el voraz el 29. ¿Por qué no usar siempre el backtracking?",
        options: [
          { t: "Porque revisa (n − 1)! tours: con 20 ciudades son más de 10¹⁷", ok: true, why: "Es exacto y general, pero su tiempo crece de forma factorial: sacrifica la velocidad." },
          { t: "Porque a veces da un resultado peor que el voraz", ok: false, why: "Nunca: revisa todos los tours, así que siempre encuentra el óptimo." },
          { t: "Porque no funciona en otros mapas", ok: false, why: "Funciona en cualquier mapa: lo comprobamos en el mapa B." },
        ],
      },
      {
        q: "El 2-opt quedó en 24 y no llegó al 23. ¿Qué pasó?",
        options: [
          { t: "Llegó a un óptimo local: ningún intercambio de dos aristas mejoraba ese tour", ok: true, why: "La búsqueda local solo mira vecinos cercanos; el óptimo global estaba más lejos." },
          { t: "Tenía un error de programación", ok: false, why: "Funcionó bien: es un límite del método, no un error." },
          { t: "Le faltaron vueltas del bucle", ok: false, why: "Se detuvo porque ya no había mejoras posibles, no por falta de vueltas." },
        ],
      },
      {
        q: "El tour escrito a mano fue exacto e instantáneo. ¿Qué vértice del trilema sacrificó?",
        options: [
          { t: "La generalidad: solo sirve para este mapa", ok: true, why: "En el mapa B el mismo tour ya no es óptimo. Generalidad, exactitud y velocidad: elige dos." },
          { t: "La velocidad", ok: false, why: "Es lo más rápido posible: no compara nada." },
          { t: "La exactitud", ok: false, why: "En el mapa A sí dio el óptimo (23)." },
        ],
      },
    ];
  },
};

function fmtBig(x) {
  if (x < 1e6) return Math.round(x).toLocaleString("es");
  const e = Math.floor(Math.log10(x));
  return `${(x / 10 ** e).toFixed(1).replace(".", ",")} × 10<sup>${e}</sup>`;
}

/* ===================== DEFINICIÓN DEL EJERCICIO ===================== */

EXERCISES.push({
  id: "viajante",
  num: 7,
  type: "interactive",
  title: "El Viajante y el Trilema",
  subtitle: "Problema del Viajante (TSP) · Bloques · Interactivo (prueba)",
  tags: [{ text: "NP-difícil" }, { text: "Bloques", cls: "inter" }, { text: "Prueba", cls: "medium" }],
  summary: "Arma con bloques estilo Scratch un algoritmo para el Problema del Viajante y descubre qué paradigma inventaste: exacto, voraz, búsqueda local o a medida.",

  lesson: () => `
    <div class="lesson-grid">
      <article class="card lesson-card">
        <h3>🧭 El Problema del Viajante (TSP)</h3>
        <p>Hay <b>n ciudades</b> y un costo para viajar entre cada par. Hay que encontrar un <b>tour cerrado</b> que visite cada ciudad <b>una sola vez</b>
        y vuelva al inicio con el <b>menor costo</b>.</p>
        <p>Con 5 ciudades hay solo (5 − 1)! / 2 = <b>12 tours</b> distintos, pero con 20 ciudades hay más de <b>6 × 10¹⁶</b>. Es un problema <b>NP-difícil</b>:
        no se conoce un algoritmo que sea a la vez exacto, general y rápido.</p>
      </article>
      <article class="card lesson-card">
        <h3>🔺 El trilema: elige dos</h3>
        ${stageTable([
          ["divide", "Exactitud", "Siempre da el <b>óptimo</b>."],
          ["resuelve", "Generalidad", "Funciona en <b>cualquier</b> mapa."],
          ["combina", "Velocidad", "Tarda un tiempo <b>polinomial</b> (n², n³…)."],
        ])}
        <p class="note">🎮 En la actividad armas algoritmos con bloques: AprendeAlgo analiza tu código, lo prueba en dos mapas y te muestra qué dos vértices elegiste.</p>
      </article>
    </div>
    ${quizHTML([
      {
        q: "Un algoritmo revisa todos los tours posibles y se queda con el más barato. ¿Qué sacrifica?",
        options: ["La velocidad: el número de tours crece como (n − 1)!", "La exactitud", "La generalidad"],
        correct: 0,
        explain: "Es exacto y sirve para cualquier mapa, pero con muchas ciudades tardaría años.",
      },
      {
        q: "En cada paso vas a la ciudad no visitada más cercana. ¿Qué garantiza?",
        options: ["Que es rápido, pero no que sea el óptimo", "Que siempre encuentra el óptimo", "Que solo sirve para un mapa"],
        correct: 0,
        explain: "Es el algoritmo voraz del vecino más cercano: O(n²), pero puede terminar con aristas caras.",
      },
    ])}`,

  activity: Tsp,
});
