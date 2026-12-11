/* =========================================================
   AprendeAlgo — Ejercicios interactivos 5 y 6 (sin código)
   ---------------------------------------------------------
   5. El Taller de QuickSort (Divide y Vencerás)
      A. La Mesa de Divide y Vencerás: Dividir con pivote,
         Resolver (caso base o portal recursivo) y Combinar.
      B. El Saboteador del Árbol de Recursión: entrada y pivote
         que dan O(n log n) o el peor caso O(n²).

   6. El Saboteador de Complejidad (iterativo y análisis temporal)
      A. Euclides (MCD): el invariante (rectángulo que se corta en cuadrados)
         y la complejidad (vueltas, mejor caso Ω(1) y peor O(log B)).
      B. Sabotaje a la búsqueda lineal: Ω(1) y O(n).
      Un osciloscopio grafica las iteraciones contra las curvas teóricas.

   Usa utilidades de actividades.js (sleep, plural, actUid, Guide).
   ========================================================= */

/* ===================== ARRASTRAR O HACER CLIC ===================== */

/**
 * Arrastrar y soltar, con alternativa de clic (clic en la pieza y luego en el destino).
 * Piezas: [data-drag="tipo:id"]. Destinos: [data-drop="tipo:id"].
 * onAct(origen, destino, elementoOrigen, elementoDestino) decide qué pasa.
 */
class DragKit {
  constructor(el, onAct) {
    this.el = el;
    this.onAct = onAct;
    this.uid = ++actUid;
    this.sel = null;
    const parse = (s) => { const [kind, ...id] = s.split(":"); return { kind, id: id.join(":") }; };

    el.addEventListener("dragstart", (e) => {
      const d = e.target.closest("[data-drag]");
      if (!d) return;
      e.dataTransfer.setData("text/plain", `dk${this.uid}|${d.dataset.drag}`);
      e.dataTransfer.effectAllowed = "move";
      this.clear();
    });
    el.addEventListener("dragover", (e) => {
      const z = e.target.closest("[data-drop]");
      if (z) { e.preventDefault(); z.classList.add("over"); }
    });
    el.addEventListener("dragleave", (e) => {
      const z = e.target.closest("[data-drop]");
      if (z && !z.contains(e.relatedTarget)) z.classList.remove("over");
    });
    el.addEventListener("drop", (e) => {
      const z = e.target.closest("[data-drop]");
      if (!z) return;
      e.preventDefault();
      z.classList.remove("over");
      const [who, src] = e.dataTransfer.getData("text/plain").split("|");
      if (who !== `dk${this.uid}`) return;
      const srcEl = el.querySelector(`[data-drag="${CSS.escape(src)}"]`);
      this.onAct(parse(src), parse(z.dataset.drop), srcEl, z);
    });
    el.addEventListener("click", (e) => {
      const z = e.target.closest("[data-drop]");
      const d = e.target.closest("[data-drag]");
      // Con una pieza elegida, un clic en un destino la suelta ahí (salvo que se haga clic en otra pieza)
      if (this.sel && z && z !== this.sel && !(d && d !== z && z.contains(d))) {
        const src = this.sel;
        this.clear();
        this.onAct(parse(src.dataset.drag), parse(z.dataset.drop), src, z);
        return;
      }
      if (d) {
        const same = this.sel === d;
        this.clear();
        if (!same) { this.sel = d; d.classList.add("picked"); }
      }
    });
  }

  clear() {
    if (this.sel) this.sel.classList.remove("picked");
    this.sel = null;
  }
}

const bounce = (el) => { if (!el) return; el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); };
const listTxt = (a) => `[${a.join(", ")}]`;

/* ===================== 5. EL TALLER DE QUICKSORT ===================== */

const QS_LISTS = [[27, 38, 12, 39, 27, 16, 40], [5, 3, 8, 1, 9, 2, 7]];

/** Particiona como en las bandejas: menores a la izquierda y mayores o iguales a la derecha (sin cambiar el orden). */
function qsSplit(vals, pi) {
  const p = vals[pi];
  const rest = vals.filter((_, i) => i !== pi);
  return { p, L: rest.filter((v) => v < p), R: rest.filter((v) => v >= p) };
}

/** Árbol de llamadas de QuickSort por niveles (solo llamadas con al menos un elemento). */
function qsTree(vals, mode) {
  const levels = [];
  let comps = 0;
  const go = (a, d) => {
    if (!a.length) return;
    (levels[d] = levels[d] || []).push(a.length === 1 ? { vals: a, pi: 0, base: true } : null);
    if (a.length === 1) return;
    const pi = mode === "first" ? 0 : Math.floor((a.length - 1) / 2);
    const { L, R } = qsSplit(a, pi);
    levels[d][levels[d].length - 1] = { vals: a, pi, L: L.length, R: R.length };
    comps += a.length - 1;
    go(L, d + 1);
    go(R, d + 1);
  };
  go(vals, 0);
  return { levels, height: levels.length, comps };
}

/** Árbol de recursión de QuickSort como estructura: cada nodo tiene sus dos hijos (Menor y Mayor). */
function qsBuild(vals, mode) {
  if (vals.length <= 1) return { vals, base: true, kids: [] };
  const pi = mode === "first" ? 0 : Math.floor((vals.length - 1) / 2);
  const { p, L, R } = qsSplit(vals, pi);
  return { vals, pi, p, kids: [qsBuild(L, mode), qsBuild(R, mode)] };
}

/** Dibuja el árbol de recursión en SVG: nodos = llamadas, aristas = llamadas recursivas. */
function qsTreeSVG(root, height) {
  const C = 22, NH = 28, LH = 64, GAP = 12, PADL = 56, PADT = 10;
  const w = (nd) => (nd.vals.length ? nd.vals.length * C + 8 : 30);
  const measure = (nd) => {
    nd.w = w(nd);
    nd.kids.forEach(measure);
    nd.sw = Math.max(nd.w, nd.kids.reduce((a, k) => a + k.sw, 0) + GAP * Math.max(0, nd.kids.length - 1));
  };
  measure(root);
  let maxD = 0;
  const place = (nd, x0, d) => {
    nd.d = d;
    maxD = Math.max(maxD, d);
    nd.x = x0 + nd.sw / 2;
    nd.y = PADT + d * LH;
    const inner = nd.kids.reduce((a, k) => a + k.sw, 0) + GAP * Math.max(0, nd.kids.length - 1);
    let x = x0 + (nd.sw - inner) / 2;
    nd.kids.forEach((k) => { place(k, x, d + 1); x += k.sw + GAP; });
  };
  place(root, PADL, 0);
  const W = PADL + root.sw + 8, H = PADT + maxD * LH + NH + 8;
  let edges = "", nodes = "", lbl = "";
  for (let d = 0; d < height; d++) lbl += `<text x="4" y="${PADT + d * LH + NH / 2 + 4}" class="sb-lv">nivel ${d + 1}</text>`;
  const walk = (nd) => {
    nd.kids.forEach((k, i) => {
      const x1 = nd.x, y1 = nd.y + NH, x2 = k.x, y2 = k.y;
      edges += `<path d="M${x1},${y1} C${x1},${y1 + 22} ${x2},${y2 - 22} ${x2},${y2}" class="sb-edge" style="animation-delay:${k.d * 0.12}s"/>`;
      edges += `<text x="${(x1 + x2) / 2 + (i ? 8 : -8)}" y="${(y1 + y2) / 2 + 4}" class="sb-elbl" text-anchor="${i ? "start" : "end"}" style="animation-delay:${k.d * 0.12}s">${i ? "≥" : "&lt;"} ${nd.p}</text>`;
      walk(k);
    });
    const x0 = nd.x - nd.w / 2;
    let g = `<g class="sb-nd ${nd.base ? "base" : ""} ${nd.vals.length ? "" : "empty"}" style="animation-delay:${nd.d * 0.12}s">
      <rect x="${x0}" y="${nd.y}" width="${nd.w}" height="${NH}" rx="7"/>`;
    if (!nd.vals.length) g += `<text x="${nd.x}" y="${nd.y + NH / 2 + 4}" class="sb-v">[ ]</text>`;
    nd.vals.forEach((v, i) => {
      const cx = x0 + 4 + i * C;
      if (i === nd.pi && !nd.base) g += `<rect x="${cx + 1}" y="${nd.y + 3}" width="${C - 2}" height="${NH - 6}" rx="4" class="sb-pv"/>`;
      g += `<text x="${cx + C / 2}" y="${nd.y + NH / 2 + 4}" class="sb-v ${i === nd.pi && !nd.base ? "pv" : ""}">${v}</text>`;
    });
    nodes += g + `</g>`;
  };
  walk(root);
  return `<svg class="sb-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Árbol de recursión">${lbl}${edges}${nodes}</svg>`;
}

const QS_INPUTS = { random: [4, 7, 2, 6, 1, 8, 3, 5], sorted: [1, 2, 3, 4, 5, 6, 7, 8] };

const QuickSort = {
  mount(host, api) {
    this.host = host;
    this.api = api;
    this.listIdx = 0;
    this.rounds = 0;
    host.innerHTML = `
      <div class="act act-qs">
        <div class="act-head card">
          <div>
            <h3>🛠️ El Taller de QuickSort</h3>
            <p><b>Etapa A:</b> ordena una lista con las tres fases de Divide y Vencerás.
            <b>Etapa B:</b> sabotea el árbol de recursión eligiendo la entrada y el pivote.</p>
          </div>
        </div>
        <section class="card">
          <h3>Etapa A · La Mesa de Divide y Vencerás</h3>
          <p class="muted">Arrastra las piezas (o haz clic en una pieza y luego en su destino).</p>
          <div class="dc-row qs-lists"></div>
          <div id="qs-a"></div>
        </section>
        <section class="card locked" id="qs-b">
          <h3>Etapa B · El Saboteador del Árbol de Recursión 🔒</h3>
          <div class="qs-body"><p class="muted">Se desbloquea cuando ordenes una lista en la Etapa A.</p></div>
        </section>
      </div>`;
    this.root = host.firstElementChild;
    const lists = $(".qs-lists", this.root);
    lists.innerHTML = `<span class="muted small">Lista:</span>` +
      QS_LISTS.map((l, i) => `<button class="chip ${i === this.listIdx ? "on" : ""}" data-list="${i}">${listTxt(l)}</button>`).join("");
    lists.addEventListener("click", (e) => {
      const b = e.target.closest("[data-list]");
      if (!b) return;
      this.listIdx = +b.dataset.list;
      lists.querySelectorAll("[data-list]").forEach((x) => x.classList.toggle("on", x === b));
      this.table();
    });
    this.table();
  },

  /* ---------- Etapa A ---------- */

  table() {
    const vals = QS_LISTS[this.listIdx];
    this.s = {
      tiles: vals.map((v, i) => ({ id: i, v })),
      top: vals.map((_, i) => i),
      pivot: null,
      L: [], R: [],
      st: { L: null, R: null },      // null | "base" | "sorted"
      sorted: { L: [], R: [] },
      rail: [null, null, null],
      phase: "pivot",
    };
    const box = $("#qs-a", this.root);
    box.innerHTML = `
      <div class="qs">
        <ol class="qs-phases"><li data-ph="pivot">1 · Dividir</li><li data-ph="solve">2 · Resolver</li><li data-ph="combine">3 · Combinar</li></ol>
        <div class="qs-top" data-drop="top:0">
          <div class="qs-lbl">📥 Bandeja: <code>quicksort(${listTxt(vals)})</code></div>
          <div class="qs-tiles"></div>
        </div>
        <div class="qs-tools"></div>
        <div class="qs-mid">
          <div class="qs-tray" data-side="L"></div>
          <div class="qs-pv"><div class="qs-lbl">👑 Pivote</div><div class="qs-pv-slot"></div></div>
          <div class="qs-tray" data-side="R"></div>
        </div>
        <div class="qs-railbox hidden">
          <div class="qs-lbl">🛤️ Riel de ensamblaje: <b>[Menor] + [Pivote] + [Mayor]</b></div>
          <div class="qs-rail">${[0, 1, 2].map((k) => `<div class="qs-slot" data-drop="slot:${k}"></div>`).join(`<span class="qs-plus">+</span>`)}</div>
          <div class="qs-blocks"></div>
        </div>
        <div class="act-msg qs-msg"></div>
      </div>`;
    this.box = box;
    new DragKit(box.querySelector(".qs"), (src, dst, sEl, dEl) => this.act(src, dst, sEl, dEl));
    this.render();
    this.say(`<b>Fase 1 · Dividir.</b> Elige el pivote: arrastra la 👑 <b>Corona de Pivote</b> sobre una ficha, o usa el pivote fijo (el primer elemento).`);
  },

  say(html, kind = "") {
    const m = $(".qs-msg", this.box);
    m.className = `act-msg qs-msg ${kind}`;
    m.innerHTML = html;
  },

  tile(id, opts = {}) {
    const t = this.s.tiles[id];
    return `<div class="qs-tile ${opts.cls || ""}" ${opts.drag ? `draggable="true" data-drag="tile:${id}"` : ""} ${opts.drop ? `data-drop="tile:${id}"` : ""}>${t.v}</div>`;
  },

  render() {
    const s = this.s, box = this.box;
    const p = s.pivot !== null ? s.tiles[s.pivot].v : null;
    box.querySelectorAll(".qs-phases li").forEach((li) => {
      const order = ["pivot", "solve", "combine"];
      const ph = s.phase === "split" ? "pivot" : s.phase;
      li.classList.toggle("on", li.dataset.ph === ph);
      li.classList.toggle("ok", s.phase === "done" || order.indexOf(li.dataset.ph) < order.indexOf(ph));
    });
    // Bandeja superior
    $(".qs-tiles", box).innerHTML = s.top.length
      ? s.top.map((id) => this.tile(id, { drag: s.phase === "split", drop: s.phase === "pivot" })).join("")
      : `<i class="muted small">vacía: todas las fichas ya se repartieron</i>`;
    // Herramientas
    const tools = $(".qs-tools", box);
    if (s.phase === "pivot") {
      tools.innerHTML = `<div class="qs-crown" draggable="true" data-drag="crown:0">👑 Corona de Pivote</div>
        <button class="btn ghost small qs-fixed">📌 Usar pivote fijo (primer elemento)</button>`;
    } else if (s.phase === "solve") {
      tools.innerHTML = `<div class="qs-seal" draggable="true" data-drag="seal:0">✅ Sello de Caso Base <small>(k ≤ 1)</small></div>
        <div class="qs-portal" data-drop="portal:0"><span>🌀</span>Portal Recursivo<small>suelta aquí cada sublista con k &gt; 1 (una a la vez)</small></div>`;
    } else tools.innerHTML = "";
    const fixed = $(".qs-fixed", box);
    if (fixed) fixed.onclick = () => this.setPivot(s.top[0]);
    // Pivote
    $(".qs-pv-slot", box).innerHTML = p !== null ? this.tile(s.pivot, { cls: "pivot" }) : `<i class="muted small">sin elegir</i>`;
    // Sublistas
    box.querySelectorAll(".qs-tray").forEach((tr) => {
      const side = tr.dataset.side, ids = s[side], st = s.st[side];
      const name = side === "L" ? "Sublista Menor" : "Sublista Mayor";
      const rule = p === null ? "" : side === "L" ? `&lt; ${p}` : `≥ ${p}`;
      const show = st === "sorted" ? s.sorted[side].map((v) => `<div class="qs-tile done">${v}</div>`).join("") : ids.map((id) => this.tile(id, { cls: st === "base" ? "done" : "" })).join("");
      tr.className = `qs-tray ${st ? "st-" + st : ""}`;
      if (s.phase === "split") tr.dataset.drop = `tray:${side}`; else delete tr.dataset.drop;
      if (s.phase === "solve" && !st) { tr.setAttribute("draggable", "true"); tr.dataset.drag = `tray:${side}`; }
      else { tr.removeAttribute("draggable"); delete tr.dataset.drag; }
      if (s.phase === "solve" && !st) tr.dataset.drop = `tray:${side}`;
      tr.innerHTML = `
        <div class="qs-lbl">${side === "L" ? "⬅️" : "➡️"} ${name} ${rule ? `<b>(${rule})</b>` : ""}</div>
        <div class="qs-tiles">${show || `<i class="muted small">vacía</i>`}</div>
        <div class="qs-k">k = ${ids.length}${st === "base" ? " · ✅ caso base" : st === "sorted" ? " · 🌀 ordenada" : ""}</div>`;
    });
    // Riel
    const rb = $(".qs-railbox", box);
    rb.classList.toggle("hidden", !(s.phase === "combine" || s.phase === "done"));
    const blockVals = { L: s.st.L === "sorted" ? s.sorted.L : s.L.map((id) => s.tiles[id].v), P: p !== null ? [p] : [], R: s.st.R === "sorted" ? s.sorted.R : s.R.map((id) => s.tiles[id].v) };
    const blockName = { L: "Menor", P: "Pivote", R: "Mayor" };
    const blockHTML = (b, drag) => `<div class="qs-block b-${b}" ${drag ? `draggable="true" data-drag="block:${b}"` : ""}><small>${blockName[b]}</small>${blockVals[b].length ? blockVals[b].map((v) => `<span>${v}</span>`).join("") : `<i>[ ]</i>`}</div>`;
    box.querySelectorAll(".qs-slot").forEach((sl, k) => { sl.innerHTML = s.rail[k] ? blockHTML(s.rail[k], false) : ""; sl.classList.toggle("filled", !!s.rail[k]); });
    $(".qs-blocks", box).innerHTML = ["R", "P", "L"].filter((b) => !s.rail.includes(b)).map((b) => blockHTML(b, s.phase === "combine")).join("");
  },

  setPivot(id) {
    const s = this.s;
    s.pivot = id;
    s.top = s.top.filter((x) => x !== id);
    s.phase = "split";
    this.render();
    const p = s.tiles[id].v;
    this.say(`👑 El pivote es <b>${p}</b>. Ahora arrastra cada ficha a su bandeja: <b>Menor</b> si es &lt; ${p}, <b>Mayor</b> si es ≥ ${p}.`);
  },

  act(src, dst, sEl, dEl) {
    const s = this.s;
    if (s.phase === "pivot") {
      if (src.kind === "crown" && dst.kind === "tile") return this.setPivot(+dst.id);
      if (src.kind === "tile") return;
      return this.say(`Primero elige el pivote: suelta la 👑 sobre una ficha de la bandeja.`, "bad");
    }
    if (s.phase === "split") {
      if (src.kind !== "tile" || dst.kind !== "tray") return;
      const id = +src.id, v = s.tiles[id].v, p = s.tiles[s.pivot].v;
      const good = v < p ? "L" : "R";
      if (dst.id !== good) {
        bounce(sEl);
        bounce(dEl);
        return this.say(good === "L"
          ? `💥 ¡Rebota! ${v} es <b>menor</b> que el pivote ${p}: va en la Sublista Menor.`
          : `💥 ¡Rebota! ${v} ${v === p ? "es <b>igual</b> al" : "es <b>mayor</b> que el"} pivote ${p}: va en la Sublista Mayor (≥ ${p}).`, "bad");
      }
      s.top = s.top.filter((x) => x !== id);
      s[good].push(id);
      if (!s.top.length) {
        s.phase = "solve";
        this.render();
        return this.say(`✂️ <b>Dividido.</b> Quedaron dos subproblemas del mismo tipo, más pequeños: Menor con k = ${s.L.length} y Mayor con k = ${s.R.length}.
          <br><b>Fase 2 · Resolver.</b> Si una sublista tiene k ≤ 1 ya está ordenada: ponle el ✅ <b>Sello de Caso Base</b>. Si tiene k &gt; 1, arrástrala al 🌀 <b>Portal Recursivo</b>: las dos mitades se resuelven igual, con la misma llamada.`);
      }
      this.render();
      return this.say(`✔ ${v} va en la Sublista ${good === "L" ? "Menor" : "Mayor"}. Quedan ${plural(s.top.length, "ficha", "fichas")} en la bandeja.`);
    }
    if (s.phase === "solve") {
      if (src.kind === "seal" && dst.kind === "tray") {
        const side = dst.id, k = s[side].length;
        if (s.st[side]) return;
        if (k > 1) { bounce(dEl); return this.say(`🚫 No es caso base: la Sublista ${side === "L" ? "Menor" : "Mayor"} tiene k = ${k} fichas y puede estar desordenada. Hay que resolverla con el 🌀 Portal Recursivo.`, "bad"); }
        s.st[side] = "base";
        s.sorted[side] = s[side].map((id) => s.tiles[id].v);
        this.render();
        this.say(`✅ <b>Caso base:</b> con k = ${k} la sublista ya está ordenada${k === 0 ? " (está vacía)" : ""}. No se hace nada más.`, "good");
        return this.afterSolve();
      }
      if (src.kind === "tray" && dst.kind === "portal") return this.portal(src.id, dEl);
      if (src.kind === "seal") return;
      if (src.kind === "tray") return;
    }
    if (s.phase === "combine") {
      if (src.kind !== "block" || dst.kind !== "slot") return;
      const k = +dst.id, b = src.id, want = ["L", "P", "R"][k];
      if (s.rail[k]) return;
      if (b !== want) {
        bounce(sEl);
        bounce(dEl);
        const where = { L: "primero (a la izquierda)", P: "en el medio", R: "al final (a la derecha)" };
        return this.say(`💥 ¡Rebota! El bloque <b>${{ L: "Menor", P: "Pivote", R: "Mayor" }[b]}</b> va ${where[b]}: todo lo menor queda antes del pivote y todo lo mayor o igual, después.`, "bad");
      }
      s.rail[k] = b;
      if (s.rail.every(Boolean)) return this.finish();
      this.render();
      this.say(`🧩 Bien. Faltan ${plural(s.rail.filter((x) => !x).length, "bloque", "bloques")}.`);
    }
  },

  async portal(side, portalEl) {
    const s = this.s, k = s[side].length;
    if (s.st[side]) return;
    if (k <= 1) {
      bounce(portalEl);
      return this.say(`🤔 Con k = ${k} la sublista ya está ordenada: es un <b>caso base</b>. No hace falta otra llamada recursiva; usa el ✅ Sello.`, "bad");
    }
    if (portalEl.classList.contains("busy")) return;
    portalEl.classList.add("busy");
    const vals = s[side].map((id) => s.tiles[id].v);
    const tray = this.box.querySelector(`.qs-tray[data-side="${side}"]`);
    tray.classList.add("absorb");
    this.say(`🌀 El portal llama a <code>quicksort(${listTxt(vals)})</code>…`);
    await sleep(900);
    s.st[side] = "sorted";
    s.sorted[side] = vals.slice().sort((a, b) => a - b);
    this.render();
    this.say(`🌀 <code>quicksort(${listTxt(vals)})</code> devolvió <b>${listTxt(s.sorted[side])}</b>.
      <b>Confiamos en la recursión:</b> la llamada hace exactamente lo mismo que tú (pivote, dividir, resolver, combinar) con una lista más pequeña, así que no hace falta mirar adentro.`, "good");
    this.afterSolve();
  },

  afterSolve() {
    const s = this.s;
    if (!s.st.L || !s.st.R) return;
    setTimeout(() => {
      s.phase = "combine";
      this.render();
      this.say(`<b>Fase 3 · Combinar.</b> Encaja los tres bloques en el riel, en orden: <b>[Menor] + [Pivote] + [Mayor]</b>.`);
    }, 1300);
  },

  finish() {
    const s = this.s;
    s.phase = "done";
    this.render();
    const out = [...s.sorted.L, s.tiles[s.pivot].v, ...s.sorted.R];
    this.say(`🎉 <b>¡Ordenado!</b> <code>quicksort(${listTxt(QS_LISTS[this.listIdx])}) = ${listTxt(out)}</code>.
      Al combinar no hubo que comparar nada: el pivote ya separaba a los menores de los mayores.
      ${this.rounds ? "" : "<br>🔓 Se desbloqueó la <b>Etapa B</b>."} Puedes repetir con otra lista o con otro pivote.`, "good");
    $(".qs-rail", this.box).classList.add("done");
    if (!this.rounds++) setTimeout(() => this.unlockB(), 900);
  },

  /* ---------- Etapa B ---------- */

  unlockB() {
    const sec = $("#qs-b", this.root);
    sec.classList.remove("locked");
    $("h3", sec).textContent = $("h3", sec).textContent.replace(" 🔒", "");
    this.b = { input: "random", mode: "mid", got: { bal: false, ladder: false } };
    $(".qs-body", sec).innerHTML = `
      <p>El árbol de recursión depende de <b>la entrada</b> y de <b>cómo se elige el pivote</b>. Tienes ${QS_INPUTS.random.length} fichas.
      Sabotea el árbol para provocar los dos escenarios.</p>
      <div class="sb-controls">
        <div class="dc-row"><span class="muted small">Entrada:</span>
          <button class="chip" data-in="random">🎲 Aleatorio</button><button class="chip" data-in="sorted">📈 Ya ordenado</button></div>
        <div class="dc-row"><span class="muted small">Pivote:</span>
          <button class="chip" data-mode="first">⏮ Primer elemento</button><button class="chip" data-mode="mid">🎯 Elemento central</button></div>
      </div>
      <ul class="sb-missions">
        <li data-m="bal">🌳 Misión 1: un árbol <b>balanceado</b> de altura log₂ n + 1 = ${Math.log2(8) + 1} niveles → costo <b>O(n log n)</b></li>
        <li data-m="ladder">🪜 Misión 2: un árbol <b>escalera</b> de altura n = 8 niveles → peor caso <b>O(n²)</b></li>
      </ul>
      <div class="sb-view">
        <div class="sb-tree"></div>
        <div class="sb-side"></div>
      </div>
      <div class="act-msg sb-msg"></div>
      <div class="sb-guide"></div>`;
    sec.addEventListener("click", (e) => {
      const b = e.target.closest("[data-in], [data-mode]");
      if (!b) return;
      if (b.dataset.in) this.b.input = b.dataset.in;
      if (b.dataset.mode) this.b.mode = b.dataset.mode;
      this.renderB();
    });
    this.renderB();
    setTimeout(() => sec.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
  },

  renderB() {
    const sec = $("#qs-b", this.root), b = this.b;
    sec.querySelectorAll("[data-in]").forEach((x) => x.classList.toggle("on", x.dataset.in === b.input));
    sec.querySelectorAll("[data-mode]").forEach((x) => x.classList.toggle("on", x.dataset.mode === b.mode));
    const vals = QS_INPUTS[b.input], n = vals.length;
    const t = qsTree(vals, b.mode);
    $(".sb-tree", sec).innerHTML = qsTreeSVG(qsBuild(vals, b.mode), t.height);
    const lg = Math.log2(n);
    const bar = (lbl, val, max, cls) => `<div class="sb-bar ${cls}"><span>${lbl}</span><div><i style="width:${Math.min(100, (val / max) * 100)}%"></i></div><b>${val}</b></div>`;
    $(".sb-side", sec).innerHTML = `
      <div class="sb-stat"><span>Altura del árbol</span><b>${t.height}</b><small>log₂ n + 1 = ${lg + 1} · n = ${n}</small></div>
      <div class="sb-stat"><span>Comparaciones</span><b>${t.comps}</b><small>cada partición de k fichas compara k − 1</small></div>
      ${bar("n log₂ n", n * lg, n * n, "nlogn")}
      ${bar("tu árbol", t.comps, n * n, "you")}
      ${bar("n²", n * n, n * n, "n2")}
      <p class="muted small">Cada nodo es una llamada a quicksort y cada flecha una llamada recursiva (izquierda: Menor, derecha: Mayor). 👑 dorado = pivote · verde = caso base (k ≤ 1)</p>`;
    const msg = $(".sb-msg", sec);
    let html, kind = "";
    if (t.height === n) {
      html = `🪜 <b>¡Escalera!</b> Con la lista ${b.input === "sorted" ? "ya ordenada" : ""} y el ${b.mode === "first" ? "primer elemento" : "elemento central"} como pivote, cada partición deja una sublista <b>vacía</b> y otra con <b>k − 1</b> fichas.
        Hay ${n} niveles y se compara ${n - 1} + ${n - 2} + … + 1 = <b>${t.comps}</b> veces ≈ n²/2: el peor caso <b>O(n²)</b>.`;
      if (!b.got.ladder) { b.got.ladder = true; kind = "good"; }
    } else if (t.height <= lg + 1) {
      html = `🌳 <b>¡Balanceado!</b> El pivote parte cada lista cerca de la mitad, así que el tamaño se divide por 2 en cada nivel: solo hay <b>${t.height} niveles</b> (≈ log₂ n) y en cada nivel se compara a lo más n fichas.
        Total: <b>${t.comps}</b> comparaciones, del orden de <b>n log n</b>.`;
      if (!b.got.bal) { b.got.bal = true; kind = "good"; }
    } else {
      html = `🌿 Altura ${t.height}: ni balanceado ni escalera. El pivote no siempre cae en la mitad, así que algunas ramas son más largas. Prueba otra combinación.`;
    }
    msg.className = `act-msg sb-msg ${kind}`;
    msg.innerHTML = html;
    sec.querySelectorAll(".sb-missions li").forEach((li) => li.classList.toggle("ok", b.got[li.dataset.m]));
    if (b.got.bal && b.got.ladder && !b.guided) {
      b.guided = true;
      setTimeout(() => new Guide($(".sb-guide", sec), this.questionsB(), () => this.api.solved()), 900);
    }
  },

  questionsB() {
    return [
      {
        q: "¿Por qué la lista <b>ya ordenada</b> con el <b>primer elemento</b> como pivote produce la escalera?",
        options: [
          { t: "Porque el pivote es siempre el menor: la Sublista Menor queda vacía y la Mayor tiene k − 1 fichas", ok: true, why: "Exacto: cada llamada quita solo una ficha (el pivote), así que hay n niveles." },
          { t: "Porque las dos sublistas quedan del mismo tamaño", ok: false, why: "Eso pasa en el árbol balanceado. Mira el árbol escalera: una de las sublistas siempre está vacía." },
          { t: "Porque una lista ordenada se ordena en una sola llamada", ok: false, why: "QuickSort no revisa si la lista ya está ordenada: igual parte y llama recursivamente." },
        ],
      },
      {
        q: "En el árbol balanceado, ¿de dónde sale el costo <b>O(n log n)</b>?",
        options: [
          { t: "Hay unos log₂ n niveles y en cada nivel se comparan, en total, cerca de n fichas", ok: true, why: "Niveles × trabajo por nivel = log n × n." },
          { t: "Hay n niveles y en cada uno se comparan n fichas", ok: false, why: "Eso da n · n = n²: es el árbol escalera." },
          { t: "Del caso base, que cuesta log n", ok: false, why: "El caso base (k ≤ 1) no cuesta nada: no hay que comparar." },
        ],
      },
      {
        q: "¿Qué estrategia protege mejor a QuickSort de una entrada ya ordenada?",
        options: [
          { t: "Elegir como pivote el elemento central (o uno al azar)", ok: true, why: "Así el pivote cae cerca de la mitad incluso si la lista viene ordenada." },
          { t: "Elegir siempre el primer elemento", ok: false, why: "Justo esa estrategia es la que provoca la escalera con listas ordenadas." },
          { t: "Usar más casos base", ok: false, why: "El caso base no cambia cómo se parte la lista." },
        ],
      },
    ];
  },
};

/* ===================== 6. EL SABOTEADOR DE COMPLEJIDAD ===================== */

/** Iteraciones del algoritmo de Euclides: A, B = B, A % B hasta que B = 0. */
function euclidSteps(A, B) {
  const log = [];
  while (B !== 0) { log.push([A, B, A % B]); [A, B] = [B, A % B]; }
  return { log, gcd: A };
}

const EUCLID_MAX = 50;
const EUCLID_WORST = (() => {
  let best = 0;
  for (let A = 1; A <= EUCLID_MAX; A++) for (let B = 1; B <= A; B++) best = Math.max(best, euclidSteps(A, B).log.length);
  return best;
})();
const PHI = (1 + Math.sqrt(5)) / 2;
const CHEST_VALS = [14, 3, 27, 8, 41, 19, 5, 33, 12, 46, 21, 7, 38, 16, 29, 2, 44, 10, 35, 24];

/**
 * Euclides como rectángulo: en cada vuelta se cortan los cuadrados de lado B que caben en el rectángulo A×B
 * y queda un rectángulo B×(A % B). Devuelve las piezas de cada vuelta y el rectángulo que queda.
 */
function euclidCuts(A, B) {
  const steps = [];
  let x = 0, y = 0, w = A, h = B;
  while (w > 0 && h > 0) {
    const side = Math.min(w, h), q = Math.floor(Math.max(w, h) / side), sq = [];
    for (let i = 0; i < q; i++) sq.push(w >= h ? { x: x + i * side, y, s: side } : { x, y: y + i * side, s: side });
    steps.push({ region: { x, y, w, h }, sq });
    if (w >= h) { x += q * side; w -= q * side; } else { y += q * side; h -= q * side; }
  }
  return steps;
}

const gcd = (a, b) => (b ? gcd(b, a % b) : a);

/**
 * Osciloscopio: grafica los puntos medidos contra curvas teóricas.
 * o: { xMax, yMax, xLabel, curves: [{ f, label, cls }], points: [{ x, y, cls }] }
 */
function oscSVG(o) {
  const W = 520, H = 250, L = 40, B = 34, T = 12, R = 70;
  const X = (x) => L + (x / o.xMax) * (W - L - R);
  const Y = (y) => H - B - (y / o.yMax) * (H - B - T);
  let s = `<svg class="osc" viewBox="0 0 ${W} ${H}" role="img" aria-label="Osciloscopio asintótico">
    <defs><clipPath id="osc-clip-${o.id}"><rect x="${L}" y="${T}" width="${W - L - R}" height="${H - B - T}"/></clipPath></defs>
    <rect x="${L}" y="${T}" width="${W - L - R}" height="${H - B - T}" class="osc-bg"/>`;
  for (let k = 0; k <= 5; k++) {
    const yv = (o.yMax / 5) * k, xv = (o.xMax / 5) * k;
    s += `<line x1="${L}" x2="${W - R}" y1="${Y(yv)}" y2="${Y(yv)}" class="osc-grid"/><text x="${L - 6}" y="${Y(yv) + 4}" class="osc-ax" text-anchor="end">${Math.round(yv)}</text>`;
    s += `<line y1="${T}" y2="${H - B}" x1="${X(xv)}" x2="${X(xv)}" class="osc-grid"/><text x="${X(xv)}" y="${H - B + 15}" class="osc-ax" text-anchor="middle">${Math.round(xv)}</text>`;
  }
  s += `<text x="${(L + W - R) / 2}" y="${H - 4}" class="osc-ax" text-anchor="middle">${o.xLabel}</text>`;
  s += `<text x="12" y="${T + (H - B - T) / 2}" class="osc-ax" text-anchor="middle" transform="rotate(-90 12 ${T + (H - B - T) / 2})">${o.yLabel}</text>`;
  s += `<g clip-path="url(#osc-clip-${o.id})">`;
  o.curves.forEach((c) => {
    let d = "";
    for (let i = 0; i <= 200; i++) {
      const x = 1 + ((o.xMax - 1) * i) / 200, y = c.f(x);
      d += `${i ? "L" : "M"}${X(x).toFixed(1)},${Y(Math.min(y, o.yMax * 3)).toFixed(1)}`;
    }
    s += `<path d="${d}" class="osc-curve ${c.cls}"/>`;
  });
  o.points.forEach((p) => { s += `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${p.cls === "last" ? 6 : 4.5}" class="osc-pt ${p.cls || ""}"/>`; });
  s += `</g>`;
  // Etiquetas de las curvas al costado derecho (o arriba si se salen)
  o.curves.forEach((c, i) => {
    const y = c.f(o.xMax);
    const yy = y > o.yMax ? T + 10 + i * 14 : Y(y) + 4;
    s += `<text x="${W - R + 6}" y="${yy}" class="osc-lbl ${c.cls}">${c.label}</text>`;
  });
  return s + `</svg>`;
}

const Complexity = {
  mount(host, api) {
    this.host = host;
    this.api = api;
    this.a = { A: 30, B: 12, k: 0, pts: [], inv: false, best: false, worst: false, busy: false };
    this.bs = { n: 8, pts: [], flat: new Set(), slope: new Set(), busy: false, target: null };
    host.innerHTML = `
      <div class="act act-cx">
        <div class="act-head card">
          <div>
            <h3>🧪 El Laboratorio del Saboteador</h3>
            <p>Dos algoritmos iterativos. En Euclides miras por separado <b>por qué funciona</b> (el invariante) y <b>cuánto tarda</b> (la complejidad).
            Luego saboteas la búsqueda lineal. Las mediciones caen en un <b>osciloscopio</b> con las curvas Ω(1), O(log n), Θ(n) y O(n²).</p>
          </div>
        </div>
        <section class="card" id="cx-a">
          <h3>Reto A · El algoritmo de Euclides (MCD)</h3>
          <p class="muted">Repite <code>A, B = B, A % B</code> hasta que <code>B = 0</code>. Cada repetición es una <b>vuelta</b>; al final, A es el MCD.</p>
          <div class="eu-controls">
            <label>A <input type="range" min="1" max="${EUCLID_MAX}" value="${this.a.A}" data-eu="A"><b class="eu-val" data-v="A">${this.a.A}</b></label>
            <label>B <input type="range" min="1" max="${EUCLID_MAX}" value="${this.a.B}" data-eu="B"><b class="eu-val" data-v="B">${this.a.B}</b></label>
          </div>
          <div class="eu-part">
            <h4>🧩 1 · El invariante: el MCD nunca cambia</h4>
            <div class="cx-grid">
              <div class="eu-rect"></div>
              <div>
                <p class="small">Una vuelta = cortar del rectángulo <b>A × B</b> todos los cuadrados de lado <b>B</b> que quepan. Sobra un rectángulo <b>B × (A % B)</b>.</p>
                <div class="eu-chain"></div>
                <div class="dc-row"><button class="btn primary small eu-cut">✂️ Cortar (1 vuelta)</button><button class="btn ghost small eu-reset">↺ Reiniciar</button></div>
                <ul class="sb-missions"><li data-m="inv">🧩 Corta vuelta a vuelta hasta que <b>B = 0</b></li></ul>
              </div>
            </div>
          </div>
          <div class="eu-part">
            <h4>⏱️ 2 · La complejidad: ¿cuántas vueltas da?</h4>
            <div class="cx-grid">
              <div>
                <ul class="sb-missions">
                  <li data-m="best">🥇 Mejor caso Ω(1): que termine en <b>1 sola vuelta</b></li>
                  <li data-m="worst">💣 Peor caso O(log B): el <b>máximo de vueltas</b> con números hasta ${EUCLID_MAX}</li>
                </ul>
                <div class="dc-row"><button class="btn primary small eu-run">⚡ Medir vueltas</button><span class="eu-count">🔁 Vueltas: <b>0</b></span></div>
                <div class="eu-bars"></div>
              </div>
              <div class="osc-box eu-osc"></div>
            </div>
          </div>
          <div class="act-msg eu-msg"></div>
        </section>
        <section class="card locked" id="cx-b">
          <h3>Reto B · Sabotaje a la Búsqueda Lineal 🔒</h3>
          <div class="cx-body"><p class="muted">Se desbloquea al terminar el Reto A.</p></div>
        </section>
        <section class="card locked" id="cx-c">
          <h3>Conclusión · Ω, O y Θ 🔒</h3>
          <div class="cx-body"><p class="muted">Se desbloquea al terminar el Reto B.</p></div>
        </section>
      </div>`;
    this.root = host.firstElementChild;
    const sec = $("#cx-a", this.root);
    sec.addEventListener("input", (e) => {
      const k = e.target.dataset.eu;
      if (!k || this.a.busy) return;
      this.a[k] = +e.target.value;
      $(`[data-v="${k}"]`, sec).textContent = this.a[k];
      this.a.k = 0;
      this.renderRect();
      this.renderBars([]);
      $(".eu-count b", sec).textContent = 0;
      if (this.checkAB()) this.sayA(`Nuevo par: A = ${this.a.A}, B = ${this.a.B}. Córtalo vuelta a vuelta (parte 1) o mide sus vueltas (parte 2).`);
    });
    $(".eu-cut", sec).addEventListener("click", () => this.cut());
    $(".eu-reset", sec).addEventListener("click", () => { this.a.k = 0; this.renderRect(); this.checkAB(); });
    $(".eu-run", sec).addEventListener("click", () => this.runEuclid());
    this.renderRect();
    this.renderBars([]);
    this.renderOscA();
    this.checkAB();
    this.sayA(`Elige A y B (A ≥ B). En la <b>parte 1</b> corta el rectángulo para ver qué se conserva; en la <b>parte 2</b> mide cuántas vueltas da.`);
  },

  /* ---------- Reto A ---------- */

  sayA(html, kind = "") {
    const m = $(".eu-msg", this.root);
    m.className = `act-msg eu-msg ${kind}`;
    m.innerHTML = html;
  },

  checkAB() {
    const st = this.a, ok = st.A >= st.B;
    const steps = euclidCuts(st.A, st.B);
    $(".eu-run", this.root).disabled = !ok || st.busy;
    $(".eu-cut", this.root).disabled = !ok || st.busy || st.k >= steps.length;
    if (!ok) this.sayA(`⚠️ Euclides necesita <b>A ≥ B</b>: sube A o baja B.`, "bad");
    return ok;
  },

  /** Parte 1: el rectángulo A×B con los cuadrados ya cortados y el rectángulo que queda (con la cuadrícula del MCD). */
  renderRect() {
    const st = this.a, A = st.A, B = st.B, g = gcd(A, B);
    const box = $(".eu-rect", this.root), chain = $(".eu-chain", this.root);
    if (A < B) { box.innerHTML = `<p class="muted small">Con A &lt; B no hay rectángulo que cortar.</p>`; chain.innerHTML = ""; return; }
    const steps = euclidCuts(A, B), k = st.k, done = k >= steps.length;
    const s = Math.min(300 / A, 200 / B), P = 50;
    const X = (u) => P + u * s, Y = (u) => 8 + u * s;
    let svg = `<svg class="eu-svg" viewBox="0 0 ${A * s + P + 8} ${B * s + 30}" width="${A * s + P + 8}" height="${B * s + 30}">
      <rect x="${X(0)}" y="${Y(0)}" width="${A * s}" height="${B * s}" class="eu-out"/>`;
    steps.slice(0, k).forEach((stp, v) => stp.sq.forEach((q) => {
      svg += `<rect x="${X(q.x)}" y="${Y(q.y)}" width="${q.s * s}" height="${q.s * s}" class="eu-sq v${v % 7} ${v === k - 1 ? "new" : ""}"/>`;
      if (q.s * s >= 20) svg += `<text x="${X(q.x + q.s / 2)}" y="${Y(q.y + q.s / 2) + 4}" class="eu-sqt">${q.s}</text>`;
    }));
    if (!done) {
      const r = steps[k].region;
      if (g * s >= 5) {
        for (let u = r.x + g; u < r.x + r.w; u += g) svg += `<line x1="${X(u)}" x2="${X(u)}" y1="${Y(r.y)}" y2="${Y(r.y + r.h)}" class="eu-grid"/>`;
        for (let u = r.y + g; u < r.y + r.h; u += g) svg += `<line y1="${Y(u)}" y2="${Y(u)}" x1="${X(r.x)}" x2="${X(r.x + r.w)}" class="eu-grid"/>`;
      }
      svg += `<rect x="${X(r.x)}" y="${Y(r.y)}" width="${r.w * s}" height="${r.h * s}" class="eu-cur"/>`;
    }
    svg += `<text x="${X(A / 2)}" y="${Y(B) + 16}" class="eu-dim">A = ${A}</text>
      <text x="${P - 6}" y="${Y(B / 2) + 4}" class="eu-dim" text-anchor="end">B = ${B}</text></svg>`;
    box.innerHTML = svg + `<p class="muted small">${done
      ? `Todo quedó cortado en cuadrados; los más chicos miden <b>${g}</b> = MCD.`
      : `Morado = rectángulo que queda. Cuadrícula = cuadraditos de lado <b>${g}</b> (el MCD): siempre encajan exacto.`}</p>`;
    // Cadena del invariante: mcd(A, B) = mcd(B, A % B) = …
    const pairs = euclidSteps(A, B).log.map(([a, b]) => [a, b]);
    pairs.push([g, 0]);
    chain.innerHTML = `<div class="eu-inv">Invariante: <b>mcd(A, B) = ${g}</b> en todas las vueltas</div>` +
      pairs.slice(0, k + 1).map(([a, b], i) => `${i ? `<span class="eu-eq">=</span>` : ""}<span class="eu-chip ${i === k ? "on" : ""}">mcd(${a}, ${b})<b>${g}</b></span>`).join("");
  },

  cut() {
    const st = this.a;
    if (st.busy || st.A < st.B) return;
    const steps = euclidCuts(st.A, st.B), g = gcd(st.A, st.B);
    if (st.k >= steps.length) return;
    const log = euclidSteps(st.A, st.B).log, [a, b, r] = log[st.k];
    st.k++;
    this.renderRect();
    this.checkAB();
    const q = Math.floor(a / b);
    if (st.k < steps.length) {
      return this.sayA(`✂️ Vuelta ${st.k}: de ${a} × ${b} salen ${plural(q, "cuadrado", "cuadrados")} de lado ${b} y sobra ${b} × ${r}.
        Los cuadraditos de lado ${g} siguen encajando: <b>mcd(${a}, ${b}) = mcd(${b}, ${r}) = ${g}</b>.`);
    }
    let html = `🎉 Vuelta ${st.k}: el corte fue exacto, sobra 0 → <b>B = 0</b> y el algoritmo devuelve A = <b>${g}</b>.
      El MCD fue el mismo en cada vuelta: ese es el <b>invariante</b> que garantiza que la respuesta es correcta.`, kind = "";
    if (!st.inv) {
      st.inv = true; kind = "good";
      html += ` Ahora mira la parte 2: ¿cuántas vueltas puede llegar a dar?`;
    }
    this.sayA(html, kind);
    this.afterA();
  },

  /** Parte 2: barras con el valor de B al empezar cada vuelta; la marca punteada es la mitad de B dos vueltas antes. */
  renderBars(bs) {
    const box = $(".eu-bars", this.root);
    if (!bs.length) { box.innerHTML = `<p class="muted small">Pulsa <b>⚡ Medir vueltas</b>: verás cuánto vale B al empezar cada vuelta.</p>`; return; }
    const W = 330, H = 150, top = 14, bot = 22, bw = Math.min(34, (W - 10) / bs.length - 6), mx = bs[0];
    const Y = (v) => H - bot - (v / mx) * (H - top - bot);
    let svg = `<svg class="eu-bsvg" viewBox="0 0 ${W} ${H}">`;
    bs.forEach((v, i) => {
      const x = 8 + i * (bw + 6);
      svg += `<rect x="${x}" y="${Y(v)}" width="${bw}" height="${H - bot - Y(v)}" rx="3" class="eu-bar" style="animation-delay:${i * 0.08}s"/>
        <text x="${x + bw / 2}" y="${Y(v) - 3}" class="eu-bt">${v}</text>
        <text x="${x + bw / 2}" y="${H - 7}" class="eu-bt muted">v${i + 1}</text>`;
      if (i >= 2) svg += `<line x1="${x - 3}" x2="${x + bw + 3}" y1="${Y(bs[i - 2] / 2)}" y2="${Y(bs[i - 2] / 2)}" class="eu-half"/>`;
    });
    box.innerHTML = svg + `</svg><p class="muted small">B al empezar cada vuelta. <span class="eu-key">┄</span> = mitad de B dos vueltas antes: cada barra queda <b>bajo</b> su marca, así que B se reduce a la mitad al menos cada 2 vueltas → a lo más ≈ 2·log₂ B vueltas.</p>`;
  },

  async runEuclid() {
    const st = this.a;
    if (st.busy || st.A < st.B) return;
    st.busy = true;
    this.root.querySelectorAll("#cx-a [data-eu]").forEach((i) => { i.disabled = true; });
    this.checkAB();
    const { log, gcd: g } = euclidSteps(st.A, st.B), cnt = $(".eu-count b", this.root);
    const bs = log.map(([, b]) => b);
    for (let k = 1; k <= bs.length; k++) {
      this.renderBars(bs.slice(0, k));
      cnt.textContent = k;
      await sleep(260);
    }
    const n = log.length;
    st.pts.forEach((p) => { p.cls = ""; });
    st.pts.push({ x: st.B, y: n, cls: "last" });
    this.renderOscA();
    let html = `🔁 <b>${plural(n, "vuelta", "vueltas")}</b> con A = ${st.A} y B = ${st.B} (MCD = ${g}).`, kind = "";
    if (n === 1 && !st.best) {
      st.best = true; kind = "good";
      html += ` 🥇 <b>¡Mejor caso!</b> ${st.B} divide a ${st.A}: el primer resto ya es 0. Una vuelta, sin importar el tamaño de los números → <b>Ω(1)</b>.`;
    } else if (n === EUCLID_WORST && !st.worst) {
      st.worst = true; kind = "good";
      html += ` 💣 <b>¡Peor caso!</b> ${n} vueltas es el máximo con números hasta ${EUCLID_MAX}${st.A === 34 && st.B === 21 ? " (34 y 21 son Fibonacci consecutivos)" : ""}.
        Aun así, en las barras B cae bajo la mitad cada 2 vueltas → <b>O(log B)</b>: el punto queda junto a la curva logarítmica, lejos de la lineal.`;
    } else if (n === 1) html += " Otra vez el mejor caso.";
    else if (n === EUCLID_WORST) html += " Otra vez el peor caso.";
    else html += ` ${!st.best ? "Mejor caso: busca que pare en la primera vuelta." : ""} ${!st.worst ? `Peor caso: busca ${EUCLID_WORST} vueltas; prueba números de Fibonacci (…, 13, 21, 34).` : ""}`;
    this.sayA(html, kind);
    st.busy = false;
    this.root.querySelectorAll("#cx-a [data-eu]").forEach((i) => { i.disabled = false; });
    this.checkAB();
    this.afterA();
  },

  afterA() {
    const st = this.a;
    this.root.querySelectorAll("#cx-a .sb-missions li").forEach((li) => li.classList.toggle("ok", st[li.dataset.m]));
    if (st.inv && st.best && st.worst && !st.doneA) { st.doneA = true; setTimeout(() => this.unlock("b"), 1400); }
  },

  renderOscA() {
    $(".eu-osc", this.root).innerHTML = oscSVG({
      id: "a", xMax: EUCLID_MAX, yMax: 10, xLabel: "B", yLabel: "vueltas",
      curves: [
        { f: () => 1, label: "Ω(1)", cls: "c1" },
        { f: (x) => Math.log(x * Math.sqrt(5)) / Math.log(PHI), label: "O(log B)", cls: "clog" },
        { f: (x) => x, label: "Θ(B)", cls: "cn" },
        { f: (x) => x * x, label: "O(B²)", cls: "cn2" },
      ],
      points: this.a.pts,
    });
  },

  unlock(which) {
    const sec = $(`#cx-${which}`, this.root);
    sec.classList.remove("locked");
    $("h3", sec).textContent = $("h3", sec).textContent.replace(" 🔒", "");
    if (which === "b") this.mountB($(".cx-body", sec));
    else new Guide($(".cx-body", sec), this.questions(), () => this.api.solved());
    setTimeout(() => sec.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
  },

  /* ---------- Reto B ---------- */

  mountB(body) {
    body.innerHTML = `
      <p class="muted">La búsqueda lineal abre los cofres <b>de izquierda a derecha</b> hasta encontrar el que tiene el número de la llave. Cada cofre abierto es un <b>paso</b>.
      Arrastra la 🔑 a un cofre (o a la zona <b>fuera del arreglo</b>) para decidir dónde está el tesoro, cambia <b>n</b> y pulsa <b>Buscar</b>.</p>
      <div class="cx-grid">
        <div>
          <label class="ls-n">n = <b>${this.bs.n}</b> cofres <input type="range" min="1" max="${CHEST_VALS.length}" value="${this.bs.n}" class="ls-range"></label>
          <div class="ls-row"></div>
          <div class="dc-row ls-tools">
            <div class="ls-key" draggable="true" data-drag="key:0">🔑 Llave</div>
            <div class="ls-out" data-drop="chest:out">🚫 Fuera del arreglo<small>(el tesoro no está)</small></div>
          </div>
          <div class="dc-row"><button class="btn primary small ls-run" disabled>🔎 Buscar</button><span class="ls-count">👣 Pasos: <b>0</b></span></div>
        </div>
        <div>
          <ul class="sb-missions">
            <li data-m="flat">➖ Línea plana Ω(1): 1 solo paso, con <b>3 valores distintos de n</b> (n ≥ 2) <span class="ls-prog" data-p="flat">0/3</span></li>
            <li data-m="slope">📈 Pendiente máxima O(n): n pasos, con <b>3 valores distintos de n</b> (n ≥ 2) <span class="ls-prog" data-p="slope">0/3</span></li>
          </ul>
          <div class="osc-box ls-osc"></div>
        </div>
      </div>
      <div class="act-msg ls-msg"></div>`;
    this.bbox = body;
    $(".ls-range", body).addEventListener("input", (e) => {
      if (this.bs.busy) { e.target.value = this.bs.n; return; }
      this.bs.n = +e.target.value;
      $(".ls-n b", body).textContent = this.bs.n;
      if (this.bs.target !== null && this.bs.target !== "out" && this.bs.target >= this.bs.n) this.bs.target = null;
      this.renderChests();
    });
    $(".ls-run", body).addEventListener("click", () => this.runSearch());
    new DragKit(body, (src, dst, sEl, dEl) => {
      if (src.kind !== "key" || dst.kind !== "chest" || this.bs.busy) return;
      this.bs.target = dst.id === "out" ? "out" : +dst.id;
      this.renderChests();
      const t = this.bs.target;
      this.sayB(t === "out"
        ? `🚫 El tesoro <b>no está</b> en ningún cofre. Pulsa <b>Buscar</b>.`
        : `🔑 El tesoro está en el cofre <b>${t + 1}</b> de ${this.bs.n}. Pulsa <b>Buscar</b>.`);
    });
    this.renderChests();
    this.renderOscB();
    this.sayB(`Primero arrastra la 🔑 a un cofre: ahí estará el tesoro.`);
  },

  sayB(html, kind = "") {
    const m = $(".ls-msg", this.bbox);
    m.className = `act-msg ls-msg ${kind}`;
    m.innerHTML = html;
  },

  renderChests(open = -1, found = -1) {
    const b = this.bs, row = $(".ls-row", this.bbox);
    const keyVal = b.target === null ? null : b.target === "out" ? 99 : CHEST_VALS[b.target];
    row.innerHTML = CHEST_VALS.slice(0, b.n).map((v, i) => `
      <div class="ls-chest ${i < open ? "open" : ""} ${i === found ? "found" : ""} ${b.target === i ? "has" : ""}" data-drop="chest:${i}">
        <span class="ls-ico">${i === found ? "💎" : i < open || i === open ? "📭" : "🧰"}</span><small>${i < open || i === found ? v : i + 1}</small>
        ${b.target === i && open < 0 ? `<em>🔑</em>` : ""}
      </div>`).join("");
    $(".ls-out", this.bbox).classList.toggle("has", b.target === "out");
    $(".ls-key", this.bbox).innerHTML = keyVal === null ? "🔑 Llave" : `🔑 Llave <b>${keyVal}</b>`;
    $(".ls-run", this.bbox).disabled = b.target === null || b.busy;
  },

  async runSearch() {
    const b = this.bs;
    if (b.busy || b.target === null) return;
    b.busy = true;
    const n = b.n, t = b.target;
    $(".ls-run", this.bbox).disabled = true;
    const cnt = $(".ls-count b", this.bbox);
    let steps = 0, found = -1;
    for (let i = 0; i < n; i++) {
      steps++;
      cnt.textContent = steps;
      if (i === t) { found = i; this.renderChests(i, i); break; }
      this.renderChests(i + 1);
      await sleep(Math.max(90, 420 - n * 16));
    }
    if (found >= 0) await sleep(300);
    b.pts.forEach((p) => { p.cls = ""; });
    b.pts.push({ x: n, y: steps, cls: "last" });
    let html = found >= 0 ? `💎 Encontrado en el cofre ${found + 1}: <b>${plural(steps, "paso", "pasos")}</b> con n = ${n}.` : `🚫 No estaba: se abrieron los ${n} cofres, <b>${plural(steps, "paso", "pasos")}</b>.`;
    let kind = "";
    if (n >= 2 && steps === 1 && !b.flat.has(n)) {
      b.flat.add(n); kind = "good";
      html += ` ➖ Punto en la <b>línea plana</b> (${b.flat.size}/3): el tesoro en el <b>primer</b> cofre cuesta 1 paso, sea cual sea n.`;
    } else if (n >= 2 && steps === n && !b.slope.has(n)) {
      b.slope.add(n); kind = "good";
      html += ` 📈 Punto en la <b>pendiente máxima</b> (${b.slope.size}/3): ${found >= 0 ? "el tesoro en el <b>último</b> cofre" : "un tesoro que <b>no está</b>"} obliga a abrir los n cofres.`;
    } else if (n < 2) html += " Con n = 1 el mejor y el peor caso son iguales: usa n ≥ 2.";
    else if (steps === 1 || steps === n) html += ` Ya tenías un punto con n = ${n}: cambia n con el deslizador.`;
    else html += ` Este punto cae entre las dos líneas: ni mejor ni peor caso.`;
    if (b.flat.size >= 3 && b.slope.size >= 3) html += ` <br>🎉 Las mediciones dibujaron las dos curvas: el mejor caso es <b>Ω(1)</b> y el peor caso es <b>O(n)</b>.`;
    this.sayB(html, kind);
    this.bbox.querySelectorAll(".ls-prog").forEach((s) => { s.textContent = `${Math.min(3, b[s.dataset.p].size)}/3`; });
    this.bbox.querySelectorAll(".sb-missions li").forEach((li) => li.classList.toggle("ok", b[li.dataset.m].size >= 3));
    this.renderOscB();
    b.busy = false;
    $(".ls-run", this.bbox).disabled = false;
    if (b.flat.size >= 3 && b.slope.size >= 3 && !b.done) { b.done = true; setTimeout(() => this.unlock("c"), 900); }
  },

  renderOscB() {
    $(".ls-osc", this.bbox).innerHTML = oscSVG({
      id: "b", xMax: CHEST_VALS.length, yMax: CHEST_VALS.length, xLabel: "n (cofres)", yLabel: "pasos",
      curves: [
        { f: () => 1, label: "Ω(1)", cls: "c1" },
        { f: (x) => Math.log2(x), label: "O(log n)", cls: "clog" },
        { f: (x) => x, label: "Θ(n)", cls: "cn" },
        { f: (x) => x * x, label: "O(n²)", cls: "cn2" },
      ],
      points: this.bs.pts,
    });
  },

  questions() {
    return [
      {
        q: "En Euclides, ¿qué tipo de entrada da el <b>mejor caso</b>?",
        options: [
          { t: "Una en la que B divide a A (por ejemplo A = B): termina en 1 vuelta", ok: true, why: "El primer resto ya es 0: Ω(1)." },
          { t: "Dos Fibonacci consecutivos", ok: false, why: "Esos dan el peor caso: el máximo de vueltas." },
          { t: "Números muy grandes", ok: false, why: "El tamaño no importa: 48 y 24 terminan en 1 vuelta." },
        ],
      },
      {
        q: "En cada vuelta de Euclides, ¿qué se mantiene igual (el <b>invariante</b>)?",
        options: [
          { t: "El MCD: mcd(A, B) = mcd(B, A % B)", ok: true, why: "Por eso, cuando B llega a 0, A es el MCD de los números originales." },
          { t: "El valor de B", ok: false, why: "B cambia en cada vuelta: se va achicando hasta llegar a 0." },
          { t: "La cantidad de vueltas que faltan", ok: false, why: "Eso es la complejidad, no el invariante: el invariante habla de qué es verdad en cada vuelta." },
        ],
      },
      {
        q: "La búsqueda lineal tarda 1 paso en el mejor caso y n pasos en el peor. ¿Cómo se describe?",
        options: [
          { t: "Mejor caso Ω(1) y peor caso O(n); el peor caso, en particular, es Θ(n)", ok: true, why: "Cada caso tiene su propia cota, y en el peor caso la inferior y la superior coinciden: n." },
          { t: "Θ(1) para todas las entradas", ok: false, why: "Si el tesoro está al final o no está, hay que abrir los n cofres." },
          { t: "Θ(n²)", ok: false, why: "Cada cofre se abre a lo más una vez: el máximo es n, no n²." },
        ],
      },
      {
        q: "¿Cuándo se puede usar <b>Θ</b> para describir un caso?",
        options: [
          { t: "Cuando su cota inferior (Ω) y su cota superior (O) son la misma función", ok: true, why: "Θ es una cota ajustada: crece exactamente como esa función, ni más rápido ni más lento." },
          { t: "Siempre que se conozca el peor caso", ok: false, why: "O solo dice que no crece más rápido; para Θ también hace falta la cota inferior." },
          { t: "Solo con algoritmos recursivos", ok: false, why: "Θ se usa con cualquier algoritmo, iterativo o recursivo." },
        ],
      },
    ];
  },
};

/* ===================== DEFINICIÓN DE LOS EJERCICIOS ===================== */

EXERCISES.push(
  {
    id: "quicksort",
    num: 5,
    type: "interactive",
    title: "El Taller de QuickSort",
    subtitle: "Divide y Vencerás · Árbol de recursión · Interactivo",
    tags: [{ text: "Divide y Vencerás" }, { text: "Interactivo", cls: "inter" }, { text: "Media", cls: "medium" }],
    summary: "Ordena fichas con pivote, caso base y portales recursivos, y sabotea el árbol de recursión entre O(n log n) y O(n²).",

    lesson: () => `
      <div class="lesson-grid">
        <article class="card lesson-card">
          <h3>⚡ QuickSort en tres fases</h3>
          ${stageTable([
            ["divide", "Dividir", "Se elige un <b>pivote</b> y se reparten las demás fichas: las <b>menores</b> a una sublista y las <b>mayores o iguales</b> a otra."],
            ["resuelve", "Resolver 🎁", "Cada sublista se ordena con una <b>llamada recursiva</b>. Confiamos en que la llamada hace su trabajo."],
            ["combina", "Combinar", "Se juntan en orden: <b>[Menor] + [Pivote] + [Mayor]</b>. No hace falta comparar nada más."],
            ["base", "Caso base", "Una lista con <b>n ≤ 1</b> elementos ya está ordenada: se devuelve tal cual."],
          ])}
        </article>
        <article class="card lesson-card">
          <h3>🌳 El pivote decide el árbol</h3>
          <p>Si el pivote cae cerca de la <b>mitad</b>, cada nivel divide el tamaño por 2: hay unos <b>log₂ n</b> niveles y en cada uno se compara cerca de n fichas → <b>O(n log n)</b>.</p>
          <p>Si el pivote es siempre el <b>menor</b> (o el mayor), una sublista queda vacía y la otra tiene n − 1: el árbol es una <b>escalera</b> de n niveles → <b>O(n²)</b>.</p>
          <p class="note">🎮 En la actividad ordenas con tus manos (Etapa A) y luego saboteas el árbol eligiendo la entrada y el pivote (Etapa B).</p>
        </article>
      </div>
      ${quizHTML([
        {
          q: "El pivote es 27 y llega otra ficha 27. ¿A qué sublista va?",
          options: ["A la Sublista Mayor (≥ pivote)", "A la Sublista Menor", "Se descarta"],
          correct: 0,
          explain: "La regla es: menores a la izquierda, mayores o iguales a la derecha. Las fichas repetidas no se pierden.",
        },
        {
          q: "Una sublista quedó con k = 1 ficha. ¿Qué hay que hacer con ella?",
          options: ["Nada: es un caso base, ya está ordenada", "Llamar a quicksort otra vez", "Elegirle un pivote nuevo"],
          correct: 0,
          explain: "Con n ≤ 1 no hay nada que ordenar: la recursión se detiene ahí.",
        },
      ])}`,

    activity: QuickSort,
  },
  {
    id: "complejidad",
    num: 6,
    type: "interactive",
    title: "El Saboteador de Complejidad",
    subtitle: "Análisis temporal · Mejor y peor caso · Interactivo",
    tags: [{ text: "Complejidad" }, { text: "Interactivo", cls: "inter" }, { text: "Media", cls: "medium" }],
    summary: "Sabotea el algoritmo de Euclides y la búsqueda lineal para provocar su mejor y su peor caso, y míralos en un osciloscopio.",

    lesson: () => `
      <div class="lesson-grid">
        <article class="card lesson-card">
          <h3>📏 Tres formas de acotar el tiempo</h3>
          ${stageTable([
            ["base", "Ω (omega)", "<b>Cota inferior:</b> el algoritmo nunca tarda <b>menos</b> que esto. Suele describir el <b>mejor caso</b>."],
            ["combina", "O (o grande)", "<b>Cota superior:</b> el algoritmo nunca tarda <b>más</b> que esto. Suele describir el <b>peor caso</b>."],
            ["divide", "Θ (theta)", "<b>Cota ajustada:</b> la inferior y la superior coinciden; crece <b>exactamente</b> así."],
          ])}
          <p class="muted">Lo que se cuenta no son segundos, sino <b>operaciones</b> (vueltas, comparaciones, pasos) según el tamaño de la entrada.</p>
        </article>
        <article class="card lesson-card">
          <h3>😈 Entradas adversarias</h3>
          <p>Un mismo algoritmo puede ser muy rápido con una entrada y lento con otra. Para analizarlo, hay que buscar <b>la entrada que más lo hace trabajar</b>.</p>
          <ul>
            <li><b>Euclides:</b> <code>A, B = B, A % B</code> hasta B = 0. Su <b>invariante</b> (mcd(A, B) no cambia) explica por qué es correcto; su <b>complejidad</b>, cuánto tarda.</li>
            <li><b>Búsqueda lineal:</b> revisar los elementos de izquierda a derecha hasta encontrar el buscado.</li>
          </ul>
          <p class="note">🎮 En la actividad provocas el mejor y el peor caso de cada máquina y comparas tus mediciones con las curvas Ω(1), O(log n), Θ(n) y O(n²).</p>
        </article>
      </div>
      ${quizHTML([
        {
          q: "Buscas un número en una lista de n elementos y está en la <b>primera</b> posición. ¿Cuántos pasos da la búsqueda lineal?",
          options: ["1", "n", "n / 2"],
          correct: 0,
          explain: "Lo encuentra al primer intento: es el mejor caso, Ω(1).",
        },
        {
          q: "Si un algoritmo es O(n), ¿qué significa?",
          options: ["Que nunca crece más rápido que n", "Que siempre tarda exactamente n", "Que tarda al menos n"],
          correct: 0,
          explain: "O es una cota superior. 'Exactamente' sería Θ y 'al menos' sería Ω.",
        },
      ])}`,

    activity: Complexity,
  }
);
