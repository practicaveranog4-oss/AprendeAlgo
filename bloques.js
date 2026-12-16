/* =========================================================
   AprendeAlgo — Python en bloques (estilo Scratch)
   ---------------------------------------------------------
   El algoritmo se escribe en Python y se muestra como bloques
   que se pueden arrastrar y cambiar. Al lado, el motor anima
   lo que hace ese programa.

     1. Python (texto)  → bloques       pyToBlocks(src)
     2. bloques         → JavaScript    pyGen(bloques)
        (una línea de JavaScript por cada línea de Python, para
         saber en todo momento qué bloque se está ejecutando)
     3. El motor ejecuta el JavaScript y avisa la línea actual:
        se resalta el bloque correspondiente.

   Sirve para cualquier función recursiva escrita con estos
   bloques: def, if / else, for, while, return, asignaciones,
   listas (append, extend, len, índices, cortes) y llamadas.
   ========================================================= */

const PYB_COLORS = { fn: "#FF6680", ctrl: "#FFAB19", list: "#4C97FF", vars: "#FF8C1A", op: "#59C059" };

/* ===================== 1. PYTHON (TEXTO) → BLOQUES ===================== */

const PY_KW = ["and", "or", "not", "in", "True", "False", "None"];
const PY_PREC = { or: 1, and: 2, "==": 4, "!=": 4, "<": 4, "<=": 4, ">": 4, ">=": 4, in: 4, "+": 5, "-": 5, "*": 6, "/": 6, "//": 6, "%": 6, "**": 8 };

/** Quita el comentario (#) de una línea, sin tocar los # que están dentro de un texto. */
function pyStripComment(line) {
  let q = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) { if (ch === "\\") i++; else if (ch === q) q = null; } else if (ch === '"' || ch === "'") q = ch;
    else if (ch === "#") return line.slice(0, i);
  }
  return line;
}

function pyTokens(src, no) {
  const toks = [];
  const re = /\s*(?:(\d+\.\d+|\d+)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|([A-Za-z_]\w*)|(\/\/|\*\*|==|!=|<=|>=|[-+*/%<>()[\],:.]))/y;
  let i = 0;
  while (i < src.length) {
    if (!src.slice(i).trim()) break;
    re.lastIndex = i;
    const m = re.exec(src);
    if (!m) throw new Error(`Línea ${no}: no entiendo «${src.slice(i).trim()}»`);
    i = re.lastIndex;
    if (m[1]) toks.push({ t: "num", v: +m[1] });
    else if (m[2]) toks.push({ t: "str", v: m[2].slice(1, -1).replace(/\\(.)/g, "$1") });
    else if (m[3]) toks.push({ t: PY_KW.includes(m[3]) ? "kw" : "name", v: m[3] });
    else toks.push({ t: "op", v: m[4] });
  }
  return toks;
}

/** Un bloque en el formato de Blockly (serialización JSON). */
function pyB(type, fields, inputs, extraState) {
  const b = { type };
  if (fields) b.fields = fields;
  if (inputs) {
    const ins = Object.entries(inputs).filter(([, x]) => x);
    if (ins.length) b.inputs = Object.fromEntries(ins.map(([n, x]) => [n, { block: x }]));
  }
  if (extraState) b.extraState = extraState;
  return b;
}

/** Expresión de Python → bloque. */
function pyExpr(src, no) {
  const toks = pyTokens(src, no);
  let k = 0;
  const is = (v) => toks[k] && toks[k].t !== "str" && toks[k].t !== "num" && toks[k].v === v;
  const expect = (v) => { if (!is(v)) throw new Error(`Línea ${no}: se esperaba «${v}»`); k++; };
  const list = (close) => {
    const a = [];
    if (is(close)) { k++; return a; }
    for (;;) {
      a.push(expr(1));
      if (is(",")) { k++; continue; }
      expect(close);
      return a;
    }
  };
  const nAry = (type, prefix, items, fields) =>
    pyB(type, fields, Object.fromEntries(items.map((x, i) => [prefix + i, x])), { n: items.length });

  function atom() {
    const t = toks[k++];
    if (!t) throw new Error(`Línea ${no}: falta una expresión`);
    if (t.t === "num") return pyB("py_num", { N: t.v });
    if (t.t === "str") return pyB("py_str", { S: t.v });
    if (t.t === "kw" && ["True", "False", "None"].includes(t.v)) return pyB("py_const", { V: t.v });
    if (t.t === "op" && t.v === "(") { const e = expr(1); expect(")"); return e; }
    if (t.t === "op" && t.v === "[") return nAry("py_list", "ITEM", list("]"));
    if (t.t === "name") {
      if (!is("(")) return pyB("py_var", { NAME: t.v });
      k++;
      const a = list(")");
      if (t.v === "len" && a.length === 1) return pyB("py_len", null, { X: a[0] });
      if (t.v === "isinstance" && a.length === 2 && a[1].type === "py_var") return pyB("py_isinstance", { T: a[1].fields.NAME }, { X: a[0] });
      return nAry("py_call", "ARG", a, { NAME: t.v });
    }
    throw new Error(`Línea ${no}: no esperaba «${t.v}»`);
  }
  function postfix() {
    let e = atom();
    while (is("[")) {
      k++;
      let a = null, b = null, slice = false;
      if (!is(":")) a = expr(1);
      if (is(":")) { k++; slice = true; if (!is("]")) b = expr(1); }
      expect("]");
      e = slice ? pyB("py_slice", null, { L: e, A: a, B: b }) : pyB("py_index", null, { L: e, I: a });
    }
    return e;
  }
  function unary() {
    if (is("-")) {
      k++;
      const x = unary();
      if (x.type === "py_num") { x.fields.N = -x.fields.N; return x; }
      return pyB("py_binop", { OP: "-" }, { A: pyB("py_num", { N: 0 }), B: x });
    }
    if (is("not")) { k++; return pyB("py_not", null, { X: expr(4) }); }
    return postfix();
  }
  function expr(min) {
    let left = unary();
    for (;;) {
      const t = toks[k];
      const op = t && (t.t === "op" || t.t === "kw") ? t.v : null;
      const p = op && PY_PREC[op];
      if (!p || p < min) return left;
      k++;
      const right = expr(op === "**" ? p : p + 1);
      left = pyB("py_binop", { OP: op }, { A: left, B: right });
    }
  }
  const e = expr(1);
  if (k < toks.length) throw new Error(`Línea ${no}: sobra «${toks[k].v}»`);
  return e;
}

/** Programa de Python → lista de bloques de primer nivel (normalmente un solo def). */
function pyToBlocks(src) {
  const lines = [];
  src.split("\n").forEach((raw, i) => {
    const code = pyStripComment(raw).replace(/\t/g, "    ").trimEnd();
    if (code.trim()) lines.push({ ind: code.match(/^ */)[0].length, text: code.trim(), no: i + 1 });
  });
  let p = 0;
  const at = (ind, re) => p < lines.length && lines[p].ind === ind && re.test(lines[p].text);

  function body(parentInd) {
    if (p >= lines.length || lines[p].ind <= parentInd) return null;
    return seq(lines[p].ind);
  }
  function seq(ind) {
    const list = [];
    while (p < lines.length && lines[p].ind === ind) { const b = stmt(); if (b) list.push(b); }
    if (p < lines.length && lines[p].ind > ind) throw new Error(`Línea ${lines[p].no}: sangría inesperada`);
    for (let i = list.length - 2; i >= 0; i--) list[i].next = { block: list[i + 1] };
    return list[0] || null;
  }
  function stmt() {
    const L = lines[p++], t = L.text, E = (s) => pyExpr(s, L.no);
    let m;
    if ((m = t.match(/^def\s+([A-Za-z_]\w*)\s*\((.*)\)\s*:$/))) {
      return pyB("py_def", { NAME: m[1], PARAMS: m[2].trim() }, { BODY: body(L.ind) });
    }
    if ((m = t.match(/^(?:if|elif)\s+(.+):$/))) {
      const cond = E(m[1]), then = body(L.ind);
      if (at(L.ind, /^else\s*:$/)) { p++; return pyB("py_ifelse", null, { C: cond, BODY: then, ELSE: body(L.ind) }); }
      if (at(L.ind, /^elif\s/)) return pyB("py_ifelse", null, { C: cond, BODY: then, ELSE: stmt() });
      return pyB("py_if", null, { C: cond, BODY: then });
    }
    if ((m = t.match(/^for\s+([A-Za-z_]\w*)\s+in\s+(.+):$/))) return pyB("py_for", { VAR: m[1] }, { ITER: E(m[2]), BODY: body(L.ind) });
    if ((m = t.match(/^while\s+(.+):$/))) return pyB("py_while", null, { C: E(m[1]), BODY: body(L.ind) });
    if ((m = t.match(/^return(?:\s+(.+))?$/))) return pyB("py_return", null, { V: m[1] ? E(m[1]) : null });
    if ((m = t.match(/^([A-Za-z_]\w*)\.(append|extend)\((.+)\)$/))) return pyB(`py_${m[2]}`, { LIST: m[1] }, { X: E(m[3]) });
    if ((m = t.match(/^([A-Za-z_]\w*)\s*(\+=|-=|=)(?!=)\s*(.+)$/))) return pyB("py_assign", { VAR: m[1], OP: m[2] }, { X: E(m[3]) });
    if (t === "pass") return null;
    return pyB("py_do", null, { X: E(t) });
  }

  const out = [];
  while (p < lines.length) {
    if (lines[p].ind !== 0) throw new Error(`Línea ${lines[p].no}: sangría inesperada`);
    const b = stmt();
    if (b) out.push(b);
  }
  return out;
}

/* ===================== 2. BLOQUES → JAVASCRIPT (línea por línea) ===================== */

const JS_RESERVED = new Set("break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with yield let static await arguments eval undefined NaN Infinity".split(" "));
const jsId = (n) => (JS_RESERVED.has(n) ? `${n}_` : n);
const PY_BUILTINS = { range: "__range", max: "__max", min: "__min", abs: "Math.abs", sum: "__sum", str: "__str", int: "Math.trunc", sorted: "__sorted", print: "__print", list: "__list" };

/* Funciones de apoyo para que el JavaScript se comporte como Python.
   Cada una en una sola línea: el trazador no las anota, y van al final para no mover los números de línea. */
const PY_HELPERS = [
  'function __t(x) { return Array.isArray(x) || typeof x === "string" ? x.length > 0 : !!x }',
  'function __len(x) { if (x == null || x.length === undefined) throw new Error("TypeError: len() necesita una lista o un texto"); return x.length }',
  "function __eq(a, b) { return JSON.stringify(a) === JSON.stringify(b) }",
  'function __add(a, b) { if (Array.isArray(a) !== Array.isArray(b)) throw new Error("TypeError: solo se puede sumar una lista con otra lista"); return Array.isArray(a) ? a.concat(b) : a + b }',
  "function __mod(a, b) { return ((a % b) + b) % b }",
  'function __idx(a, i) { if (i < 0) i += a.length; if (!(i >= 0 && i < a.length)) throw new Error("IndexError: índice fuera de rango"); return a[i] }',
  "function __slice(a, i, j) { return a.slice(i == null ? 0 : i, j == null ? a.length : j) }",
  "function __range(a, b, s) { if (b === undefined) { b = a; a = 0 } s = s || 1; return Array.from({ length: Math.max(0, Math.ceil((b - a) / s)) }, (_, k) => a + k * s) }",
  "function __max(...a) { return a.length === 1 ? Math.max(...a[0]) : Math.max(...a) }",
  "function __min(...a) { return a.length === 1 ? Math.min(...a[0]) : Math.min(...a) }",
  "function __sum(a) { return a.reduce((x, y) => x + y, 0) }",
  "function __str(x) { return String(x) }",
  "function __list(x) { return Array.from(x) }",
  "function __sorted(a) { return [...a].sort((x, y) => (x < y ? -1 : x > y ? 1 : 0)) }",
  "function __in(x, c) { return Array.isArray(c) ? c.some((y) => __eq(x, y)) : String(c).includes(x) }",
  "function __print(...a) { console.log(...a) }",
];

/**
 * Traduce los bloques a JavaScript.
 * Devuelve { js, fnName, pyLines, lineMap, missing, error }:
 *   pyLines  el programa en Python (como se ve en los bloques),
 *   lineMap[líneaJS] = { py: líneaPython, id: bloque },
 *   missing  bloques a los que les falta algo.
 */
function pyGen(top, prefer) {
  const defs = (top || []).filter((b) => b && b.type === "py_def");
  if (!defs.length) return { error: "Falta el bloque <b>def</b>: el programa tiene que ser una función." };
  const main = defs.find((d) => d.fields.NAME === prefer) || defs[0];
  const rows = []; // { py, js, id, ind }
  const missing = [];
  const IND = (n) => "    ".repeat(n), JIND = (n) => "  ".repeat(n);
  const inp = (b, name) => b.inputs && b.inputs[name] && b.inputs[name].block;
  const emit = (ind, py, js, id) => rows.push({ py: py == null ? null : IND(ind) + py, js: JIND(ind) + js, id });

  /* --- Expresiones: { py, js, prec } --- */
  const ATOM = 9;
  function ex(owner, name, optional = false) {
    const b = inp(owner, name);
    if (!b) {
      if (!optional) missing.push(owner.id);
      return { py: optional ? "" : "▢", js: "undefined", prec: ATOM };
    }
    return expr(b);
  }
  const wrapPy = (e, prec, right) => (e.prec < prec || (right && e.prec === prec) ? `(${e.py})` : e.py);
  function expr(b) {
    const f = b.fields || {};
    switch (b.type) {
      case "py_num": { const n = Number(f.N) || 0; return { py: String(n), js: n < 0 ? `(${n})` : String(n), prec: ATOM }; }
      case "py_str": { const s = String(f.S ?? ""); return { py: JSON.stringify(s), js: JSON.stringify(s), prec: ATOM }; }
      case "py_const": return { py: f.V, js: { True: "true", False: "false", None: "null" }[f.V] || "null", prec: ATOM };
      case "py_var": { const n = String(f.NAME || "").trim() || "x"; return { py: n, js: jsId(n), prec: ATOM }; }
      case "py_list": {
        const items = [...Array(b.extraState ? b.extraState.n || 0 : 0).keys()].map((i) => ex(b, `ITEM${i}`));
        return { py: `[${items.map((e) => e.py).join(", ")}]`, js: `[${items.map((e) => e.js).join(", ")}]`, prec: ATOM };
      }
      case "py_len": { const x = ex(b, "X"); return { py: `len(${x.py})`, js: `__len(${x.js})`, prec: ATOM }; }
      case "py_isinstance": {
        const x = ex(b, "X"), T = f.T || "list";
        const js = T === "list" ? `Array.isArray(${x.js})` : T === "int" ? `Number.isInteger(${x.js})` : `(typeof ${x.js} === "string")`;
        return { py: `isinstance(${x.py}, ${T})`, js, prec: ATOM };
      }
      case "py_index": { const l = ex(b, "L"), i = ex(b, "I"); return { py: `${wrapPy(l, ATOM)}[${i.py}]`, js: `__idx(${l.js}, ${i.js})`, prec: ATOM }; }
      case "py_slice": {
        const l = ex(b, "L"), a = ex(b, "A", true), c = ex(b, "B", true);
        return { py: `${wrapPy(l, ATOM)}[${a.py}:${c.py}]`, js: `__slice(${l.js}, ${a.js}, ${c.js})`, prec: ATOM };
      }
      case "py_call": {
        const name = String(f.NAME || "").trim() || "f";
        const args = [...Array(b.extraState ? b.extraState.n || 0 : 0).keys()].map((i) => ex(b, `ARG${i}`));
        const fn = name === main.fields.NAME || defs.some((d) => d.fields.NAME === name) ? jsId(name) : PY_BUILTINS[name] || jsId(name);
        return { py: `${name}(${args.map((e) => e.py).join(", ")})`, js: `${fn}(${args.map((e) => e.js).join(", ")})`, prec: ATOM };
      }
      case "py_not": { const x = ex(b, "X"); return { py: `not ${wrapPy(x, 3)}`, js: `(!__t(${x.js}))`, prec: 3 }; }
      case "py_binop": {
        const op = f.OP || "+", p = PY_PREC[op] || 5, A = ex(b, "A"), Bv = ex(b, "B");
        const py = `${wrapPy(A, p, op === "**")} ${op} ${wrapPy(Bv, p, op !== "**")}`;
        const a = A.js, c = Bv.js;
        const js = {
          "+": `__add(${a}, ${c})`, "-": `(${a} - ${c})`, "*": `(${a} * ${c})`, "/": `(${a} / ${c})`,
          "//": `Math.floor(${a} / ${c})`, "%": `__mod(${a}, ${c})`, "**": `(${a} ** ${c})`,
          "==": `__eq(${a}, ${c})`, "!=": `(!__eq(${a}, ${c}))`, "<": `(${a} < ${c})`, "<=": `(${a} <= ${c})`,
          ">": `(${a} > ${c})`, ">=": `(${a} >= ${c})`, and: `(__t(${a}) && __t(${c}))`, or: `(__t(${a}) || __t(${c}))`,
          in: `__in(${a}, ${c})`,
        }[op];
        return { py, js, prec: p };
      }
      default:
        missing.push(b.id);
        return { py: "▢", js: "undefined", prec: ATOM };
    }
  }

  /* --- Instrucciones --- */
  function stmts(first, ind) {
    for (let b = first; b; b = b.next && b.next.block) stmt(b, ind);
  }
  function stmt(b, ind) {
    const f = b.fields || {};
    switch (b.type) {
      case "py_if":
      case "py_ifelse": {
        const c = ex(b, "C");
        emit(ind, `if ${c.py}:`, `if (__t(${c.js})) {`, b.id);
        stmts(inp(b, "BODY"), ind + 1);
        if (b.type === "py_ifelse") {
          emit(ind, "else:", "} else {", b.id);
          stmts(inp(b, "ELSE"), ind + 1);
        }
        emit(ind, null, "}", b.id);
        break;
      }
      case "py_for": {
        const v = String(f.VAR || "x").trim(), it = ex(b, "ITER");
        emit(ind, `for ${v} in ${it.py}:`, `for (${jsId(v)} of ${it.js}) {`, b.id);
        stmts(inp(b, "BODY"), ind + 1);
        emit(ind, null, "}", b.id);
        break;
      }
      case "py_while": {
        const c = ex(b, "C");
        emit(ind, `while ${c.py}:`, `while (__t(${c.js})) {`, b.id);
        stmts(inp(b, "BODY"), ind + 1);
        emit(ind, null, "}", b.id);
        break;
      }
      case "py_return": {
        const v = ex(b, "V", true);
        emit(ind, v.py ? `return ${v.py}` : "return", v.py ? `return ${v.js};` : "return null;", b.id);
        break;
      }
      case "py_assign": {
        const v = String(f.VAR || "x").trim(), x = ex(b, "X"), op = f.OP || "=";
        const js = op === "+=" ? `${jsId(v)} = __add(${jsId(v)}, ${x.js});` : op === "-=" ? `${jsId(v)} = (${jsId(v)} - ${x.js});` : `${jsId(v)} = ${x.js};`;
        emit(ind, `${v} ${op} ${x.py}`, js, b.id);
        break;
      }
      case "py_append":
      case "py_extend": {
        const l = String(f.LIST || "salida").trim(), x = ex(b, "X");
        emit(ind, `${l}.${b.type === "py_append" ? "append" : "extend"}(${x.py})`, b.type === "py_append" ? `${jsId(l)}.push(${x.js});` : `${jsId(l)}.push(...${x.js});`, b.id);
        break;
      }
      case "py_do": { const x = ex(b, "X"); emit(ind, x.py, `${x.js};`, b.id); break; }
      case "py_def": emit(ind, "# (un def dentro de otro def no se puede usar aquí)", ";", b.id); break;
      default: missing.push(b.id);
    }
  }

  /** Variables que se asignan dentro de la función (en Python son locales: se declaran al inicio). */
  function assigned(first, acc) {
    for (let b = first; b; b = b.next && b.next.block) {
      if (b.type === "py_assign") acc.add(String(b.fields.VAR || "").trim());
      if (b.type === "py_for") acc.add(String(b.fields.VAR || "").trim());
      ["BODY", "ELSE"].forEach((n) => assigned(inp(b, n), acc));
    }
    return acc;
  }

  for (const d of [main, ...defs.filter((x) => x !== main)]) {
    const name = String(d.fields.NAME || "").trim();
    if (!/^[A-Za-z_]\w*$/.test(name)) return { error: `El nombre de la función «${esc(name)}» no es válido.` };
    const params = String(d.fields.PARAMS || "").trim();
    const pnames = params ? params.split(",").map((s) => s.split("=")[0].trim()) : [];
    const jsParams = params.replace(/\bTrue\b/g, "true").replace(/\bFalse\b/g, "false").replace(/\bNone\b/g, "null")
      .split(",").map((s) => { const [n, ...dflt] = s.split("="); return dflt.length ? `${jsId(n.trim())} = ${dflt.join("=").trim()}` : jsId(n.trim()); })
      .filter(Boolean).join(", ");
    const vars = [...assigned(inp(d, "BODY"), new Set())].filter((v) => v && !pnames.includes(v)).map(jsId);
    emit(0, `def ${name}(${params}):`, `function ${jsId(name)}(${jsParams}) {${vars.length ? ` let ${vars.join(", ")};` : ""}`, d.id);
    stmts(inp(d, "BODY"), 1);
    emit(0, null, "}", d.id);
  }

  const pyLines = [], lineMap = [null];
  rows.forEach((r) => {
    if (r.py != null) pyLines.push(r.py);
    lineMap.push(r.py != null ? { py: pyLines.length, id: r.id } : null);
  });
  const js = rows.map((r) => r.js).join("\n") + "\n" + PY_HELPERS.join("\n");
  return { js, fnName: jsId(main.fields.NAME), pyName: main.fields.NAME, pyLines, lineMap, missing: [...new Set(missing)] };
}

/* ===================== 3. LOS BLOQUES (Blockly) ===================== */

let pyBlocksDefined = false;
function definePyBlocks() {
  if (pyBlocksDefined) return;
  pyBlocksDefined = true;
  const C = PYB_COLORS;
  const stmt = { previousStatement: null, nextStatement: null };
  const def = (type, json) => { Blockly.Blocks[type] = { init() { this.jsonInit(json); if (type === "py_def") this.hat = "cap"; } }; };
  const txt = (name, value) => ({ type: "field_input", name, text: value, spellcheck: false });

  def("py_def", {
    message0: "def %1 ( %2 ) :", args0: [txt("NAME", "f"), txt("PARAMS", "x")],
    message1: "%1", args1: [{ type: "input_statement", name: "BODY" }],
    colour: C.fn, tooltip: "Define la función. Su cuerpo es todo lo que va adentro.",
  });
  def("py_return", { message0: "return %1", args0: [{ type: "input_value", name: "V" }], previousStatement: null, colour: C.fn, tooltip: "Devuelve un resultado y termina la llamada." });
  def("py_do", { message0: "%1", args0: [{ type: "input_value", name: "X" }], ...stmt, colour: C.fn, tooltip: "Ejecuta una llamada sin guardar su resultado." });

  def("py_if", {
    message0: "if %1 :", args0: [{ type: "input_value", name: "C" }],
    message1: "%1", args1: [{ type: "input_statement", name: "BODY" }], ...stmt, colour: C.ctrl,
  });
  def("py_ifelse", {
    message0: "if %1 :", args0: [{ type: "input_value", name: "C" }],
    message1: "%1", args1: [{ type: "input_statement", name: "BODY" }],
    message2: "else :", message3: "%1", args3: [{ type: "input_statement", name: "ELSE" }], ...stmt, colour: C.ctrl,
  });
  def("py_for", {
    message0: "for %1 in %2 :", args0: [txt("VAR", "x"), { type: "input_value", name: "ITER" }],
    message1: "%1", args1: [{ type: "input_statement", name: "BODY" }], ...stmt, colour: C.ctrl,
  });
  def("py_while", {
    message0: "while %1 :", args0: [{ type: "input_value", name: "C" }],
    message1: "%1", args1: [{ type: "input_statement", name: "BODY" }], ...stmt, colour: C.ctrl,
  });

  def("py_assign", {
    message0: "%1 %2 %3", args0: [txt("VAR", "x"), { type: "field_dropdown", name: "OP", options: [["=", "="], ["+=", "+="], ["-=", "-="]] }, { type: "input_value", name: "X" }],
    ...stmt, colour: C.vars,
  });
  def("py_var", { message0: "%1", args0: [txt("NAME", "x")], output: null, colour: C.vars });

  def("py_append", { message0: "%1 .append( %2 )", args0: [txt("LIST", "salida"), { type: "input_value", name: "X" }], ...stmt, inputsInline: true, colour: C.list, tooltip: "Agrega un elemento al final de la lista." });
  def("py_extend", { message0: "%1 .extend( %2 )", args0: [txt("LIST", "salida"), { type: "input_value", name: "X" }], ...stmt, inputsInline: true, colour: C.list, tooltip: "Agrega todos los elementos de otra lista al final." });
  def("py_len", { message0: "len( %1 )", args0: [{ type: "input_value", name: "X" }], output: null, inputsInline: true, colour: C.list });
  def("py_isinstance", {
    message0: "isinstance( %1 , %2 )", args0: [{ type: "input_value", name: "X" }, { type: "field_dropdown", name: "T", options: [["list", "list"], ["int", "int"], ["str", "str"]] }],
    output: null, inputsInline: true, colour: C.list,
  });
  def("py_index", { message0: "%1 [ %2 ]", args0: [{ type: "input_value", name: "L" }, { type: "input_value", name: "I" }], output: null, inputsInline: true, colour: C.list });
  def("py_slice", { message0: "%1 [ %2 : %3 ]", args0: [{ type: "input_value", name: "L" }, { type: "input_value", name: "A" }, { type: "input_value", name: "B" }], output: null, inputsInline: true, colour: C.list });

  def("py_num", { message0: "%1", args0: [{ type: "field_number", name: "N", value: 0 }], output: null, colour: C.op });
  def("py_str", { message0: "\" %1 \"", args0: [txt("S", "")], output: null, colour: C.op });
  def("py_const", { message0: "%1", args0: [{ type: "field_dropdown", name: "V", options: [["True", "True"], ["False", "False"], ["None", "None"]] }], output: null, colour: C.op });
  def("py_not", { message0: "not %1", args0: [{ type: "input_value", name: "X" }], output: null, inputsInline: true, colour: C.op });
  def("py_binop", {
    message0: "%1 %2 %3",
    args0: [{ type: "input_value", name: "A" },
      { type: "field_dropdown", name: "OP", options: ["+", "-", "*", "/", "//", "%", "**", "==", "!=", "<", "<=", ">", ">=", "and", "or", "in"].map((o) => [o, o]) },
      { type: "input_value", name: "B" }],
    output: null, inputsInline: true, colour: C.op,
  });

  /* Llamada f(a, b, …) y lista [a, b, …]: la cantidad de huecos se guarda en extraState.n */
  const nAry = (type, colour, prefix, head, close) => {
    Blockly.Blocks[type] = {
      init() {
        const h = this.appendDummyInput("HEAD");
        if (type === "py_call") h.appendField(new Blockly.FieldTextInput("f"), "NAME");
        h.appendField(head);
        this.appendDummyInput("TAIL").appendField(close);
        this.setOutput(true);
        this.setColour(colour);
        this.setInputsInline(true);
        this.n = 0;
        this.setN(type === "py_call" ? 1 : 0);
      },
      setN(n) {
        for (let i = 0; i < this.n; i++) this.removeInput(prefix + i);
        this.n = n;
        for (let i = 0; i < n; i++) {
          const x = this.appendValueInput(prefix + i);
          if (i) x.appendField(",");
          this.moveInputBefore(prefix + i, "TAIL");
        }
      },
      saveExtraState() { return { n: this.n }; },
      loadExtraState(s) { this.setN((s && s.n) || 0); },
    };
  };
  nAry("py_call", C.fn, "ARG", "(", ")");
  nAry("py_list", C.list, "ITEM", "[", "]");
}

const PY_TOOLBOX = {
  kind: "categoryToolbox",
  contents: [
    { kind: "category", name: "Funciones", colour: PYB_COLORS.fn, contents: [
      { kind: "block", type: "py_def", fields: { NAME: "f", PARAMS: "n" } },
      { kind: "block", type: "py_return" },
      { kind: "block", type: "py_call", extraState: { n: 1 }, fields: { NAME: "f" } },
      { kind: "block", type: "py_call", extraState: { n: 2 }, fields: { NAME: "f" } },
      { kind: "block", type: "py_call", extraState: { n: 3 }, fields: { NAME: "f" } },
      { kind: "block", type: "py_call", extraState: { n: 4 }, fields: { NAME: "f" } },
      { kind: "block", type: "py_do" },
    ] },
    { kind: "category", name: "Control", colour: PYB_COLORS.ctrl, contents: [
      { kind: "block", type: "py_if" },
      { kind: "block", type: "py_ifelse" },
      { kind: "block", type: "py_for" },
      { kind: "block", type: "py_while" },
    ] },
    { kind: "category", name: "Listas", colour: PYB_COLORS.list, contents: [
      { kind: "block", type: "py_list", extraState: { n: 0 } },
      { kind: "block", type: "py_list", extraState: { n: 1 } },
      { kind: "block", type: "py_append" },
      { kind: "block", type: "py_extend" },
      { kind: "block", type: "py_len" },
      { kind: "block", type: "py_isinstance" },
      { kind: "block", type: "py_index" },
      { kind: "block", type: "py_slice" },
    ] },
    { kind: "category", name: "Variables", colour: PYB_COLORS.vars, contents: [
      { kind: "block", type: "py_assign" },
      { kind: "block", type: "py_var" },
    ] },
    { kind: "category", name: "Operadores", colour: PYB_COLORS.op, contents: [
      { kind: "block", type: "py_binop", fields: { OP: "+" } },
      { kind: "block", type: "py_binop", fields: { OP: "==" } },
      { kind: "block", type: "py_binop", fields: { OP: "<" } },
      { kind: "block", type: "py_not" },
      { kind: "block", type: "py_num" },
      { kind: "block", type: "py_str" },
      { kind: "block", type: "py_const" },
    ] },
  ],
};

let pyThemes = null;

/**
 * Área de bloques de Python.
 *   new PyBlocks(el, { onChange(programa) })
 *   .load(textoPython)   muestra el programa como bloques
 *   .program()           los bloques actuales (formato JSON)
 *   .highlight(id)       resalta el bloque que se está ejecutando
 */
class PyBlocks {
  constructor(el, o = {}) {
    this.el = el;
    this.o = o;
    this.ws = null;
    this.parsed = [];
    this.cur = null;
    this.bad = [];
    this.ready = loadBlockly().then(() => { definePyBlocks(); this.inject(); return true; }).catch(() => false);
  }

  inject(scale = 0.8) {
    if (!this.el.isConnected) return;
    if (this.ws) { this.ws.dispose(); this.themeObs.disconnect(); this.resizeObs.disconnect(); }
    this.el.innerHTML = "";
    const dark = () => document.documentElement.dataset.theme === "dark";
    if (!pyThemes) {
      const mk = (d) => Blockly.Theme.defineTheme(d ? "pyb-dark" : "pyb-light", {
        base: Blockly.Themes.Classic,
        componentStyles: d
          ? { workspaceBackgroundColour: "#161a24", toolboxBackgroundColour: "#1d2130", toolboxForegroundColour: "#e6e8f0", flyoutBackgroundColour: "#262b3b", flyoutForegroundColour: "#e6e8f0", flyoutOpacity: 0.95, scrollbarColour: "#4b5368", insertionMarkerColour: "#ffffff", cursorColour: "#ffffff" }
          : { workspaceBackgroundColour: "#f9f9fb", toolboxBackgroundColour: "#ffffff", toolboxForegroundColour: "#374151", flyoutBackgroundColour: "#eef0f6", flyoutForegroundColour: "#374151", flyoutOpacity: 0.95, scrollbarColour: "#c7cbe0" },
        fontStyle: { family: "Consolas, 'Cascadia Mono', 'Courier New', monospace", weight: "700", size: 12 },
      });
      pyThemes = { light: mk(false), dark: mk(true) };
    }
    this.ws = Blockly.inject(this.el, {
      toolbox: PY_TOOLBOX,
      renderer: "zelos",
      media: BLOCKLY_MEDIA,
      theme: dark() ? pyThemes.dark : pyThemes.light,
      trashcan: true,
      zoom: { controls: true, startScale: scale, maxScale: 1.4, minScale: 0.4 },
      move: { scrollbars: true, drag: true, wheel: true },
      grid: { spacing: 24, length: 2, colour: dark() ? "#262b3b" : "#e3e6ef", snap: false },
    });
    this.themeObs = new MutationObserver(() => { if (this.ws) this.ws.setTheme(dark() ? pyThemes.dark : pyThemes.light); });
    this.themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    this.resizeObs = new ResizeObserver(() => { if (this.ws && this.el.isConnected) Blockly.svgResize(this.ws); });
    this.resizeObs.observe(this.el);
    let timer = null;
    this.ws.addChangeListener((e) => {
      if (e.isUiEvent || this.silent) return;
      clearTimeout(timer);
      timer = setTimeout(() => { this.renderText(); if (this.o.onChange) this.o.onChange(this.program()); }, 450);
    });
  }

  /** Alterna entre los bloques y el mismo programa escrito como Python puro (solo lectura). */
  showPython(on) {
    this.pyOn = on;
    if (!this.textEl) {
      this.textEl = document.createElement("pre");
      this.textEl.className = "pyb-pytext hidden";
      this.el.after(this.textEl);
    }
    this.el.classList.toggle("hidden", on);
    this.textEl.classList.toggle("hidden", !on);
    if (on) this.renderText();
    else if (this.ws) setTimeout(() => Blockly.svgResize(this.ws), 0);
  }

  renderText() {
    if (!this.textEl) return;
    const g = pyGen(this.program(), this.mainName);
    if (g.error) { this.textEl.innerHTML = `<span class="pyb-texterr">✏️ ${g.error}</span>`; return; }
    const hl = typeof highlightPy === "function" ? highlightPy : esc;
    this.textEl.innerHTML = g.pyLines.map((l, i) =>
      `<span class="ln" data-ln="${i + 1}"><i>${i + 1}</i>${hl(l) || " "}</span>`).join("")
      + (g.missing.length ? `<span class="pyb-texterr">▢ = un hueco vacío en los bloques</span>` : "");
  }

  /** Muestra un programa de Python como bloques (o como texto, si no hay conexión para cargar los bloques). */
  async load(src) {
    return this.loadBlocks(pyToBlocks(src), src);
  }

  /** Carga bloques ya guardados (formato JSON de Blockly). */
  async loadBlocks(blocks, src) {
    this.parsed = blocks;
    const ok = await this.ready;
    if (!ok || !this.ws) {
      const text = src || (pyGen(blocks).pyLines || []).join("\n");
      this.el.innerHTML = `<p class="pyb-off">⚠ No se pudo cargar la librería de bloques (necesita internet la primera vez). Se muestra el código en Python.</p><pre class="pyb-text">${esc(text)}</pre>`;
      return false;
    }
    this.place();
    // Si el programa es más ancho que el área, se vuelve a armar con bloques más chicos
    const box = this.ws.getBlocksBoundingBox();
    const w = (box.right - box.left) * this.ws.scale, view = this.ws.getMetrics().viewWidth - 30;
    if (this.el.offsetWidth && w > view) {
      this.inject(Math.max(0.6, (this.ws.scale * view) / w));
      this.place();
    }
    this.cur = null;
    this.renderText();
    return true;
  }

  place() {
    this.silent = true;
    Blockly.Events.disable();
    try {
      this.ws.clear();
      Blockly.serialization.workspaces.load({ blocks: { languageVersion: 0, blocks: this.parsed.map((b, i) => ({ x: 24, y: 24 + i * 320, ...JSON.parse(JSON.stringify(b)) })) } }, this.ws);
    } finally {
      Blockly.Events.enable();
      this.silent = false;
    }
  }

  program() {
    if (!this.ws) return this.parsed;
    const s = Blockly.serialization.workspaces.save(this.ws);
    return (s.blocks && s.blocks.blocks) || [];
  }

  svg(id) {
    const b = id && this.ws && this.ws.getBlockById(id);
    return b && b.getSvgRoot ? b.getSvgRoot() : null;
  }

  highlight(id, pyLine) {
    // En la vista de Python puro se marca la línea que se está ejecutando
    if (this.textEl) {
      this.textEl.querySelectorAll(".ln.on").forEach((l) => l.classList.remove("on"));
      const ln = pyLine && this.textEl.querySelector(`.ln[data-ln="${pyLine}"]`);
      if (ln) {
        ln.classList.add("on");
        if (this.pyOn) this.textEl.scrollTop = ln.offsetTop - this.textEl.clientHeight / 2;
      }
    }
    if (!this.ws || id === this.cur) return;
    const old = this.svg(this.cur);
    if (old) old.classList.remove("pyb-cur");
    this.cur = id;
    const now = this.svg(id);
    if (now) now.classList.add("pyb-cur");
  }

  markBad(ids) {
    this.bad.forEach((id) => { const s = this.svg(id); if (s) s.classList.remove("pyb-bad"); });
    this.bad = ids || [];
    this.bad.forEach((id) => { const s = this.svg(id); if (s) s.classList.add("pyb-bad"); });
  }
}
