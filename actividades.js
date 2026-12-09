/* =========================================================
   AprendeAlgo — Ejercicios interactivos (sin código)
   ---------------------------------------------------------
   El usuario no escribe código: manipula objetos en pantalla.
   3. La Bóveda de la Mochila  (PD, subestructura óptima, memoización)
   4. ¡Alimenta a los Gatos!   (subestructura óptima y recurrencia)

   Se cargan después de script.js y se agregan a EXERCISES.
   ========================================================= */

/* ===================== UTILIDADES COMPARTIDAS ===================== */

/** Rayo de energía entre dos elementos: un resultado guardado se reutiliza en O(1). */
function energyRay(fromEl, toEl, label = "⚡ O(1)") {
  if (!fromEl || !toEl) return;
  const a = fromEl.getBoundingClientRect();
  const b = toEl.getBoundingClientRect();
  const x1 = a.left + a.width / 2, y1 = a.top + a.height / 2;
  const x2 = b.left + b.width / 2, y2 = b.top + b.height / 2;
  const id = `rayg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "ray-layer");
  svg.innerHTML = `
    <defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">
      <stop offset="0" stop-color="#fde047"/><stop offset="1" stop-color="#f97316"/></linearGradient></defs>
    <circle cx="${x1}" cy="${y1}" r="16" class="ray-burst"/>
    <path d="M${x1},${y1} L${x2},${y2}" class="ray-line" stroke="url(#${id})"/>
    <text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 10}" class="ray-lbl">${label}</text>`;
  document.body.appendChild(svg);
  setTimeout(() => svg.remove(), 1400);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* =====================================================================
   EJERCICIO 3 · LA BÓVEDA DE LA MOCHILA
   V(c, i) = max( V(c − wᵢ, i+1) + vᵢ ,  V(c, i+1) )      V(c, n+1) = 0
   ===================================================================== */

const VAULT_ITEMS = [
  { emoji: "🏺", name: "Ánfora", w: 4, v: 10 },
  { emoji: "🗿", name: "Estatua", w: 12, v: 4 },
  { emoji: "📜", name: "Pergamino", w: 2, v: 2 },
  { emoji: "💍", name: "Anillo", w: 2, v: 3 },
  { emoji: "🧭", name: "Brújula", w: 3, v: 5 },
  { emoji: "👑", name: "Corona", w: 5, v: 9 },
];
const VAULT_CAPACITY = 11;

const Vault = {
  items: VAULT_ITEMS,
  C: VAULT_CAPACITY,
  get n() { return this.items.length; },

  mount(host, api) {
    this.host = host;
    this.api = api;
    this.reset();
  },

  reset() {
    this.c = this.C;
    this.i = 1;
    this.taken = [];
    this.skipped = [];
    this.memo = new Map();
    this.path = new Set();
    this.fresh = [];
    this.reuses = 0;
    this.mistakes = 0;
    this.phase = "pick"; // pick → mirror → (pick …) → done
    this.mirror = null;
    this.naiveCalls = this.countNaive(this.C, 1);
    // Cada reinicio crea un contenedor nuevo: así los eventos no se acumulan
    this.host.innerHTML = `<div class="act act-vault">${this.layout()}</div>`;
    this.root = this.host.firstElementChild;
    this.bind();
    this.render();
    this.say(`Estado inicial <b>(c, i) = (${this.C}, 1)</b>: la mochila está vacía y aguanta ${this.C} kg. 👉 Haz clic en el objeto que brilla en la cinta para decidir qué hacer con él.`);
  },

  key: (c, i) => `${c},${i}`,

  /* --- Programación dinámica con memoria --- */

  solve(c, i) {
    const k = this.key(c, i);
    if (this.memo.has(k)) { this.reuses++; return this.memo.get(k); }
    let val;
    if (i > this.n) val = 0; // caso base: no quedan objetos
    else {
      const it = this.items[i - 1];
      const skip = this.solve(c, i + 1);
      const take = it.w <= c ? this.solve(c - it.w, i + 1) + it.v : -Infinity;
      val = Math.max(skip, take);
    }
    this.memo.set(k, val);
    this.fresh.push(k);
    return val;
  },

  /** Valor de un subproblema para una caja fuerte: de la matriz (⚡) o resolviéndolo una vez. */
  need(c, i) {
    const k = this.key(c, i);
    if (this.memo.has(k)) { this.reuses++; return { c, i, val: this.memo.get(k), reused: true, created: 0 }; }
    const before = this.memo.size;
    const val = this.solve(c, i);
    return { c, i, val, reused: false, created: this.memo.size - before };
  },

  /** Llamadas que haría la recursión sin memoria (para comparar). */
  countNaive(c, i) {
    if (i > this.n) return 1;
    const it = this.items[i - 1];
    return 1 + this.countNaive(c, i + 1) + (it.w <= c ? this.countNaive(c - it.w, i + 1) : 0);
  },

  /* --- Estructura --- */

  layout() {
    return `
      <div class="act-head card">
        <div>
          <h3>🏛️ La Bóveda de la Mochila</h3>
          <p>Elige qué reliquias llevar sin pasar de <b>${this.C} kg</b> y consiguiendo el <b>mayor valor</b>.
          En cada objeto la pantalla se divide en dos <b>mochilas fantasma</b>: incluirlo u omitirlo.
          Arrastra al <b>pedestal</b> la que gana más.</p>
        </div>
        <div class="ks-formula" id="ks-formula"></div>
      </div>

      <div class="ks-grid">
        <div class="ks-left">
          <div class="card ks-belt-card">
            <h4>🛤️ Cinta transportadora de reliquias</h4>
            <div class="ks-belt" id="ks-belt"></div>
          </div>

          <div class="ks-stage">
            <div class="ks-ghost-slot" id="ks-take-slot"></div>
            <div class="ks-center">
              <div class="ks-pedestal" id="ks-pedestal"></div>
              <div class="ks-tray" id="ks-tray"></div>
            </div>
            <div class="ks-ghost-slot" id="ks-skip-slot"></div>
          </div>

          <div class="act-msg" id="ks-msg"></div>
        </div>

        <aside class="card ks-matrix-card">
          <h4>🧮 Matriz de estados V(c, i)</h4>
          <p class="muted small">Cada celda guarda el mejor valor con <b>c</b> kg libres usando los objetos <b>i…${this.n}</b>. Se calcula <b>una sola vez</b>.</p>
          <div class="ks-matrix-wrap"><table class="ks-matrix" id="ks-matrix"></table></div>
          <div class="ks-stats" id="ks-stats"></div>
          <button class="btn ghost small" id="ks-restart">↺ Reiniciar la bóveda</button>
        </aside>
      </div>`;
  },

  bind() {
    const r = this.root;
    $("#ks-belt", r).addEventListener("click", (e) => {
      const b = e.target.closest("[data-item]");
      if (b && !b.disabled) this.openMirror();
    });
    r.addEventListener("click", (e) => {
      const b = e.target.closest("[data-pick]");
      if (b) this.choose(b.dataset.pick);
    });
    $("#ks-restart", r).addEventListener("click", () => this.reset());

    // Arrastrar una mochila fantasma al pedestal
    r.addEventListener("dragstart", (e) => {
      const g = e.target.closest("[data-side]");
      if (!g) return;
      e.dataTransfer.setData("text/plain", g.dataset.side);
      e.dataTransfer.effectAllowed = "move";
      g.classList.add("dragging");
    });
    r.addEventListener("dragend", (e) => {
      const g = e.target.closest("[data-side]");
      if (g) g.classList.remove("dragging");
    });
    const ped = $("#ks-pedestal", r);
    ped.addEventListener("dragover", (e) => {
      if (this.phase !== "mirror") return;
      e.preventDefault();
      ped.classList.add("over");
    });
    ped.addEventListener("dragleave", () => ped.classList.remove("over"));
    ped.addEventListener("drop", (e) => {
      e.preventDefault();
      ped.classList.remove("over");
      const side = e.dataTransfer.getData("text/plain");
      if (side) this.choose(side);
    });
  },

  say(html, kind = "") {
    const m = $("#ks-msg", this.root);
    m.className = `act-msg ${kind}`;
    m.innerHTML = html;
  },

  /* --- Acciones --- */

  openMirror() {
    if (this.phase !== "pick") return;
    const it = this.items[this.i - 1];
    const fits = it.w <= this.c;
    this.fresh = [];
    const take = fits ? this.need(this.c - it.w, this.i + 1) : null;
    const skip = this.need(this.c, this.i + 1);
    const takeTotal = fits ? take.val + it.v : -Infinity;
    this.mirror = { it, fits, take, skip, takeTotal, best: Math.max(takeTotal, skip.val) };
    this.phase = "mirror";
    this.render();

    // Rayos desde la matriz hacia las cajas fuertes que ya estaban resueltas
    const boxes = [take, skip].filter(Boolean);
    boxes.forEach((b, k) => {
      if (!b.reused) return;
      setTimeout(() => energyRay(this.cell(b.c, b.i), $(`#ks-safe-${b === take ? "take" : "skip"}`, this.root)), 250 + k * 380);
    });

    const created = boxes.reduce((t, b) => t + b.created, 0);
    const reusedN = boxes.filter((b) => b.reused).length;
    let m = `Decides sobre ${it.emoji} <b>${it.name}</b> (${it.w} kg, $${it.v}). El problema se divide en dos subproblemas más pequeños: `;
    m += fits
      ? `<b>incluirlo</b> deja ${this.c - it.w} kg para los objetos ${this.i + 1}…${this.n}; `
      : `<b>incluirlo es imposible</b> (pesa ${it.w} kg y quedan ${this.c} kg); `;
    m += `<b>omitirlo</b> deja ${this.c} kg. `;
    if (created) m += `🧮 Para sellar las cajas fuertes se resolvieron <b>${created}</b> estados nuevos (cada uno una sola vez). `;
    if (reusedN) m += `⚡ ${reusedN === 1 ? "Una caja se abrió" : "Las dos cajas se abrieron"} al instante desde la matriz. `;
    m += `👉 Arrastra al pedestal la mochila que gana más.`;
    this.say(m);
  },

  choose(side) {
    if (this.phase !== "mirror") return;
    const mr = this.mirror;
    if (side === "take" && !mr.fits) return;
    const chosen = side === "take" ? mr.takeTotal : mr.skip.val;
    const other = side === "take" ? mr.skip.val : mr.takeTotal;

    if (chosen < mr.best) {
      this.mistakes++;
      const g = $(`[data-side="${side}"]`, this.root);
      if (g) { g.classList.remove("shake"); void g.offsetWidth; g.classList.add("shake"); }
      this.say(`✋ Esa mochila llega a <b>$${chosen}</b>, pero la otra llega a <b>$${other}</b>. Subestructura óptima: el mejor resultado se arma con el <b>máximo</b> de los dos subproblemas.`, "bad");
      return;
    }

    // Guardar el estado decidido en la matriz
    const k = this.key(this.c, this.i);
    this.fresh = [];
    if (!this.memo.has(k)) { this.memo.set(k, mr.best); this.fresh.push(k); }
    this.path.add(k);
    const from = { c: this.c, i: this.i };

    if (side === "take") { this.c -= mr.it.w; this.taken.push(this.i); } else this.skipped.push(this.i);
    this.i++;
    this.mirror = null;

    const decided = `V(${from.c}, ${from.i}) = $${mr.best} quedó guardado en la matriz.`;
    if (this.i > this.n) {
      this.phase = "done";
      this.render();
      this.finish(decided);
      return;
    }

    this.phase = "pick";
    this.render();
    const nk = this.key(this.c, this.i);
    if (this.memo.has(nk)) {
      this.reuses++;
      setTimeout(() => energyRay(this.cell(this.c, this.i), $("#ks-pedestal", this.root)), 200);
    }
    const nxt = this.items[this.i - 1];
    this.say(`✅ ${side === "take" ? "Incluiste" : "Omitiste"} ${mr.it.emoji}. ${decided} Ahora estás en el estado <b>(${this.c}, ${this.i})</b>, que <b>ya estaba en la matriz</b> ⚡: no hay que volver a calcularlo. 👉 Haz clic en ${nxt.emoji} ${nxt.name}.`, "good");
  },

  finish(decided) {
    const total = this.taken.reduce((t, idx) => t + this.items[idx - 1].v, 0);
    const best = this.memo.get(this.key(this.C, 1));
    const emojis = this.taken.map((idx) => this.items[idx - 1].emoji).join(" ");
    this.say(`🏆 <b>¡Bóveda resuelta!</b> ${decided} Llevas ${emojis} con un valor de <b>$${total}</b> = V(${this.C}, 1), el máximo posible.
      Se calcularon <b>${this.memo.size}</b> estados distintos y se reutilizaron resultados <b>${this.reuses}</b> veces ⚡;
      sin memoria la recursión habría hecho <b>${this.naiveCalls}</b> llamadas.
      ${this.mistakes ? `Elegiste mal ${this.mistakes} ${this.mistakes === 1 ? "vez" : "veces"}, pero corregiste.` : "¡Sin errores!"}`, "good");
    if (total === best) this.api.solved();
  },

  /* --- Dibujo --- */

  cell(c, i) { return $(`[data-key="${this.key(c, i)}"]`, this.root); },

  bagHTML(indices, extra = "") {
    const items = indices.map((idx) => this.items[idx - 1].emoji).join("") + extra;
    return `<div class="ks-bag"><span class="ks-bag-icon">🎒</span><span class="ks-bag-items">${items || "<i>vacía</i>"}</span></div>`;
  },

  meterHTML(c) {
    return `<div class="ks-meter" title="${c} kg libres"><div style="width:${(Math.max(c, 0) / this.C) * 100}%"></div></div>
      <div class="ks-meter-txt">${c} kg libres de ${this.C}</div>`;
  },

  render() {
    const r = this.root;
    const n = this.n;

    // Fórmula
    let f = `<div class="f-sym">V(c, i) = max( <span class="t-take">V(c − w<sub>i</sub>, i+1) + v<sub>i</sub></span> , <span class="t-skip">V(c, i+1)</span> )</div>
      <div class="f-base">Caso base: V(c, ${n + 1}) = 0 · no quedan objetos</div>`;
    if (this.mirror) {
      const { it, fits, take, skip, takeTotal, best } = this.mirror;
      f += fits
        ? `<div class="f-num">V(${this.c}, ${this.i}) = max( <span class="t-take">V(${this.c - it.w}, ${this.i + 1}) + ${it.v}</span> , <span class="t-skip">V(${this.c}, ${this.i + 1})</span> ) = max( <span class="t-take">${take.val + it.v}</span> , <span class="t-skip">${skip.val}</span> ) = <b>${best}</b></div>`
        : `<div class="f-num">${it.emoji} no cabe → V(${this.c}, ${this.i}) = <span class="t-skip">V(${this.c}, ${this.i + 1})</span> = <b>${best}</b></div>`;
      void takeTotal;
    }
    $("#ks-formula", r).innerHTML = f;

    // Cinta
    $("#ks-belt", r).innerHTML = this.items.map((it, k) => {
      const idx = k + 1;
      let st = "next", chip = "";
      if (idx < this.i || this.phase === "done") { st = this.taken.includes(idx) ? "in" : "out"; chip = st === "in" ? "✓ en la mochila" : "omitido"; }
      else if (idx === this.i) { st = "current"; chip = this.phase === "pick" ? "👆 haz clic" : "decidiendo…"; }
      return `<button class="ks-item s-${st}" data-item="${idx}" ${st === "current" && this.phase === "pick" ? "" : "disabled"}>
        <span class="ks-i">i = ${idx}</span>
        <span class="ks-emoji">${it.emoji}</span>
        <span class="ks-name">${it.name}</span>
        <span class="ks-wv">${it.w} kg · $${it.v}</span>
        <span class="ks-chip">${chip}</span>
      </button>`;
    }).join("");

    // Pedestal (la mochila real)
    const value = this.taken.reduce((t, idx) => t + this.items[idx - 1].v, 0);
    $("#ks-pedestal", r).innerHTML = `
      <div class="ks-ped-title">🏛️ Pedestal · tu mochila</div>
      ${this.bagHTML(this.taken)}
      ${this.meterHTML(this.c)}
      <div class="ks-value">Valor: <b>$${value}</b></div>
      <div class="ks-state">estado (c, i) = (${this.c}, ${Math.min(this.i, n + 1)})</div>
      ${this.phase === "mirror" ? `<div class="ks-drop-hint">⬇ suelta aquí ⬇</div>` : ""}`;
    $("#ks-tray", r).innerHTML = `<span class="ks-tray-lbl">Bandeja gris:</span> ${this.skipped.map((idx) => `<span>${this.items[idx - 1].emoji}</span>`).join("") || "<i>vacía</i>"}`;

    // Mochilas fantasma
    const takeSlot = $("#ks-take-slot", r), skipSlot = $("#ks-skip-slot", r);
    if (this.phase !== "mirror") {
      const txt = this.phase === "done" ? "🏁 Ya no quedan objetos" : "👻 Mochila fantasma: aparecerá al hacer clic en el objeto";
      takeSlot.innerHTML = `<div class="ks-ghost empty">${txt}<br><b>Incluir</b></div>`;
      skipSlot.innerHTML = `<div class="ks-ghost empty">${txt}<br><b>Omitir</b></div>`;
    } else {
      const { it, fits, take, skip, takeTotal } = this.mirror;
      takeSlot.innerHTML = fits ? `
        <div class="ks-ghost take" draggable="true" data-side="take">
          <div class="ks-ghost-title">Incluir ${it.emoji}</div>
          ${this.bagHTML(this.taken, it.emoji)}
          ${this.meterHTML(this.c - it.w)}
          <div class="ks-safe ${take.reused ? "reused" : ""}" id="ks-safe-take">
            <span class="ks-lock">🔐</span><span>V(${take.c}, ${take.i})</span><b>$${take.val}</b>
          </div>
          <div class="ks-sum">$${take.val} + $${it.v} = <b>$${takeTotal}</b></div>
          <button class="btn primary small" data-pick="take">Llevar al pedestal ⬇</button>
        </div>` : `
        <div class="ks-ghost take nofit" data-side="take">
          <div class="ks-ghost-title">Incluir ${it.emoji}</div>
          <div class="ks-nofit">❌ No cabe<br>${it.w} kg &gt; ${this.c} kg libres</div>
          <div class="ks-sum muted">Esta rama no existe</div>
        </div>`;
      skipSlot.innerHTML = `
        <div class="ks-ghost skip" draggable="true" data-side="skip">
          <div class="ks-ghost-title">Omitir ${it.emoji}</div>
          ${this.bagHTML(this.taken)}
          <div class="ks-ghost-tray">bandeja gris: <span>${it.emoji}</span></div>
          ${this.meterHTML(this.c)}
          <div class="ks-safe ${skip.reused ? "reused" : ""}" id="ks-safe-skip">
            <span class="ks-lock">🔐</span><span>V(${skip.c}, ${skip.i})</span><b>$${skip.val}</b>
          </div>
          <div class="ks-sum"><b>$${skip.val}</b></div>
          <button class="btn primary small" data-pick="skip">Llevar al pedestal ⬇</button>
        </div>`;
    }

    // Matriz de estados
    const fresh = new Map(this.fresh.map((k, j) => [k, j]));
    const cur = this.phase === "done" ? null : this.key(this.c, this.i);
    let t = `<tr><th class="corner">i \\ c</th>${Array.from({ length: this.C + 1 }, (_, c) => `<th>${c}</th>`).join("")}</tr>`;
    for (let i = 1; i <= n + 1; i++) {
      const it = this.items[i - 1];
      t += `<tr><th class="rowh">${it ? it.emoji : "∅"} ${i}</th>`;
      for (let c = 0; c <= this.C; c++) {
        const k = this.key(c, i);
        const has = this.memo.has(k);
        const cls = [has ? "filled" : "", i === n + 1 ? "base" : "", this.path.has(k) ? "path" : "", k === cur ? "cur" : "", fresh.has(k) ? "new" : ""].join(" ");
        const delay = fresh.has(k) ? ` style="animation-delay:${Math.min(fresh.get(k) * 35, 1400)}ms"` : "";
        t += `<td class="${cls}" data-key="${k}"${delay} title="V(${c}, ${i})${has ? " = $" + this.memo.get(k) : ""}">${has ? this.memo.get(k) : ""}</td>`;
      }
      t += "</tr>";
    }
    $("#ks-matrix", r).innerHTML = t;
    this.fresh = [];

    const total = (this.C + 1) * (n + 1);
    $("#ks-stats", r).innerHTML = `
      <div class="ks-stat"><span>🧮 Estados calculados</span><b>${this.memo.size} / ${total}</b></div>
      <div class="ks-stat"><span>⚡ Reutilizaciones O(1)</span><b>${this.reuses}</b></div>
      <div class="ks-stat"><span>🐢 Llamadas sin memoria</span><b>${this.naiveCalls}</b></div>`;
  },
};

/* =====================================================================
   EJERCICIO 4 · ¡ALIMENTA A LOS GATOS!
   G(i) = max( G(i+1) , G(next(i)) + c(i) )      G(n+1) = 0
   ===================================================================== */

const CAT_SCENARIOS = [
  { name: "Escenario 1", n: 5, cats: [[1, 2], [2, 4], [4, 5]] },
  { name: "Escenario 2 · reto", n: 7, cats: [[1, 2], [2, 3], [3, 5], [4, 4], [5, 7], [6, 6], [7, 7]] },
];

function catsModel(scn) {
  const { n, cats } = scn;
  const covers = (cat, s) => cat[0] <= s && s <= cat[1];
  const c = [], next = [], coverList = [];
  for (let s = 1; s <= n; s++) {
    const cv = cats.map((_, k) => k).filter((k) => covers(cats[k], s));
    coverList[s] = cv;
    c[s] = cv.length;
    next[s] = cv.length ? Math.max(...cv.map((k) => cats[k][1])) + 1 : s + 1;
  }
  const G = [];
  const choice = [];
  G[n + 1] = 0;
  for (let s = n; s >= 1; s--) {
    const skip = G[s + 1], feed = G[next[s]] + c[s];
    G[s] = Math.max(skip, feed);
    choice[s] = feed > skip ? "feed" : "skip";
  }
  const plan = [];
  for (let s = 1; s <= n;) {
    if (choice[s] === "feed") { plan.push(s); s = next[s]; } else s++;
  }
  // Carriles: gatos que no se superponen comparten fila
  const lanes = [];
  const laneOf = [];
  cats.map((cat, k) => k).sort((a, b) => cats[a][0] - cats[b][0]).forEach((k) => {
    let L = lanes.findIndex((end) => end < cats[k][0]);
    if (L < 0) { L = lanes.length; lanes.push(0); }
    lanes[L] = cats[k][1];
    laneOf[k] = L;
  });
  return { n, cats, c, next, G, choice, plan, coverList, laneOf, laneCount: lanes.length, covers };
}

const CAT_BLOCKS = [
  { id: "feed1", txt: "G(i + 1) + c(i)", kind: "term", ok: false },
  { id: "skip", txt: "G(i + 1)", kind: "term", ok: true },
  { id: "single", txt: "c(i)", kind: "term", ok: false },
  { id: "b1", txt: "1", kind: "base", ok: false },
  { id: "feed", txt: "G(next(i)) + c(i)", kind: "term", ok: true },
  { id: "self", txt: "G(i) + c(i)", kind: "term", ok: false },
  { id: "b0", txt: "0", kind: "base", ok: true },
  { id: "nocount", txt: "G(next(i))", kind: "term", ok: false },
  { id: "bc", txt: "c(n)", kind: "base", ok: false },
];

const Cats = {
  mount(host, api) {
    this.host = host;
    this.api = api;
    this.scnIndex = 0;
    this.load();
  },

  load() {
    this.m = catsModel(CAT_SCENARIOS[this.scnIndex]);
    // Etapa A
    this.plates = new Set();
    this.last = null;
    this.angry = [];
    this.locked = false;
    this.unlocked = false;
    // Etapa B
    this.slots = { a: null, b: null, base: null };
    this.selBlock = null;
    this.selI = Math.min(2, this.m.n);
    this.sim = null; // estado de una animación en el tablero de la etapa B
    this.done = false;
    this.busy = false;
    this.host.innerHTML = `<div class="act act-cats">${this.layout()}</div>`;
    this.root = this.host.firstElementChild;
    this.bind();
    this.renderA();
    this.sayA(`Coloca platos 🍽️ en las piedras. Cada plato alimenta a <b>todos</b> los gatos cuyo intervalo cubre esa piedra, pero un gato que come dos veces <b>bufa</b> 🙀 y la jugada se reinicia. ⭐ Meta: alimentar a <b>${this.m.G[1]}</b> ${this.m.G[1] === 1 ? "gato" : "gatos"}.`);
  },

  layout() {
    const m = this.m;
    return `
      <div class="act-head card">
        <div>
          <h3>🐱 ¡Alimenta a los Gatos!</h3>
          <p><b>Etapa A:</b> descubre la subestructura óptima jugando en el sendero.
          <b>Etapa B:</b> arma la ecuación de recurrencia con bloques magnéticos.</p>
        </div>
        <div class="cats-scn">
          ${CAT_SCENARIOS.map((s, k) => `<button class="btn small ${k === this.scnIndex ? "secondary" : "ghost"}" data-scn="${k}">${s.name}</button>`).join("")}
        </div>
      </div>

      <section class="card cats-a">
        <div class="cats-a-head">
          <h3>Etapa A · El Tablero de Piedras</h3>
          <div class="cats-score" id="cats-score"></div>
        </div>
        <div class="cats-board-wrap"><div class="cats-board" id="cats-board-a"></div></div>
        <div class="cats-info" id="cats-info">Pasa el mouse sobre una piedra para ver cuántos gatos la cubren.</div>
        <div class="act-msg" id="cats-msg-a"></div>
        <div class="cats-actions">
          <button class="btn ghost small" id="cats-clear">↺ Reiniciar jugada</button>
          <button class="btn ghost small" id="cats-hint">💡 Pista</button>
        </div>
      </section>

      <section class="card cats-b ${this.unlocked ? "" : "locked"}" id="cats-b">
        <h3>Etapa B · Ensamblador Magnético de Recurrencia ${this.unlocked ? "" : "🔒"}</h3>
        <div id="cats-b-body">
          <p class="muted">Se desbloquea cuando alimentes a ${m.G[1]} ${m.G[1] === 1 ? "gato" : "gatos"} en la Etapa A.</p>
        </div>
      </section>`;
  },

  bind() {
    const r = this.root;
    r.addEventListener("click", (e) => {
      const scn = e.target.closest("[data-scn]");
      if (scn) { this.scnIndex = +scn.dataset.scn; this.load(); return; }
      const st = e.target.closest("#cats-board-a [data-stone]");
      if (st) { this.clickStone(+st.dataset.stone); return; }
      const stB = e.target.closest("#cats-board-b [data-stone]");
      if (stB && !this.sim) { this.selI = +stB.dataset.stone; this.renderB(); return; }
      const blk = e.target.closest("[data-block]");
      if (blk && !blk.classList.contains("used")) {
        this.selBlock = this.selBlock === blk.dataset.block ? null : blk.dataset.block;
        this.renderB();
        return;
      }
      const slot = e.target.closest("[data-slot]");
      if (slot && this.selBlock) { this.drop(this.selBlock, slot.dataset.slot); return; }
      if (e.target.closest("#cats-clear")) { this.clearPlates("Jugada reiniciada."); return; }
      if (e.target.closest("#cats-hint")) { this.hint(); return; }
      if (e.target.closest("#cats-replay")) { this.load(); }
    });
    r.addEventListener("mouseover", (e) => {
      const st = e.target.closest("#cats-board-a [data-stone]");
      if (st) this.preview(+st.dataset.stone);
    });

    // Arrastrar bloques a las ranuras
    r.addEventListener("dragstart", (e) => {
      const b = e.target.closest("[data-block]");
      if (!b) return;
      e.dataTransfer.setData("text/plain", b.dataset.block);
      e.dataTransfer.effectAllowed = "move";
    });
    r.addEventListener("dragover", (e) => {
      const s = e.target.closest("[data-slot]");
      if (s && !s.classList.contains("locked")) { e.preventDefault(); s.classList.add("over"); }
    });
    r.addEventListener("dragleave", (e) => {
      const s = e.target.closest("[data-slot]");
      if (s) s.classList.remove("over");
    });
    r.addEventListener("drop", (e) => {
      const s = e.target.closest("[data-slot]");
      if (!s) return;
      e.preventDefault();
      s.classList.remove("over");
      const id = e.dataTransfer.getData("text/plain");
      if (id) this.drop(id, s.dataset.slot);
    });
  },

  /* ---------------- Etapa A ---------------- */

  feedCounts(plates) {
    const counts = this.m.cats.map(() => 0);
    plates.forEach((s) => this.m.coverList[s].forEach((k) => { counts[k]++; }));
    return counts;
  },

  catLabel(k) { const [l, r] = this.m.cats[k]; return `[${l}, ${r}]`; },

  preview(s) {
    const m = this.m;
    const nx = m.next[s];
    const cats = m.coverList[s].map((k) => this.catLabel(k)).join(", ");
    $("#cats-info", this.root).innerHTML = m.c[s]
      ? `Piedra <b>${s}</b>: la cubren <b>c(${s}) = ${m.c[s]}</b> ${m.c[s] === 1 ? "gato" : "gatos"} (${cats}). Si alimentas aquí, el siguiente plato compatible está en <b>next(${s}) = ${nx}</b>${nx > m.n ? " (fin del sendero)" : ""}.`
      : `Piedra <b>${s}</b>: ningún gato la cubre (c(${s}) = 0).`;
  },

  clickStone(s) {
    if (this.locked) return;
    const m = this.m;
    if (this.plates.has(s)) {
      this.plates.delete(s);
      this.last = null;
      this.renderA();
      this.sayA(`Quitaste el plato de la piedra ${s}.`);
      return;
    }
    const counts = this.feedCounts(this.plates);
    const again = m.coverList[s].filter((k) => counts[k] > 0);
    if (again.length) {
      this.plates.add(s);
      this.angry = again;
      this.locked = true;
      this.renderA();
      this.sayA(`🙀 <b>¡Fffff!</b> ${again.length === 1 ? "El gato" : "Los gatos"} ${again.map((k) => this.catLabel(k)).join(", ")} ya ${again.length === 1 ? "había" : "habían"} comido: con la piedra ${s} ${again.length === 1 ? "comería" : "comerían"} dos veces. Se reinicia la jugada…`, "bad");
      setTimeout(() => this.clearPlates("Jugada reiniciada. Fíjate en las barreras 🚧: marcan las piedras incompatibles."), 1500);
      return;
    }
    this.plates.add(s);
    this.last = s;
    this.renderA();
    const nx = m.next[s];
    const fed = this.feedCounts(this.plates).filter((x) => x === 1).length;
    let msg = m.c[s]
      ? `🍽️ Alimentaste en la piedra <b>${s}</b>: ${m.c[s] === 1 ? "come 1 gato" : `comen ${m.c[s]} gatos`} (c(${s}) = ${m.c[s]}). `
      : `🍽️ Pusiste un plato en la piedra <b>${s}</b>, pero ningún gato la cubre (c(${s}) = 0). `;
    if (m.c[s]) {
      msg += nx > s + 1
        ? `Sus intervalos llegan hasta la piedra ${nx - 1}, así que 🚧 bloquean ${s + 1 === nx - 1 ? `la piedra ${s + 1}` : `las piedras ${s + 1}…${nx - 1}`}: el <b>subproblema independiente</b> empieza en <b>next(${s}) = ${nx}</b>${nx > m.n ? " (ya no quedan piedras)" : ""}. `
        : `Ningún intervalo sigue después de la piedra ${s}: el subproblema independiente empieza en <b>next(${s}) = ${nx}</b>. `;
      msg += `La alternativa era no alimentar aquí y <b>saltar a ${s + 1}</b>.`;
    }
    if (fed === m.G[1]) this.reachGoal(msg);
    else this.sayA(msg);
  },

  clearPlates(msg) {
    this.plates.clear();
    this.last = null;
    this.angry = [];
    this.locked = false;
    this.renderA();
    this.sayA(msg);
  },

  hint() {
    if (this.locked) return;
    const m = this.m;
    const counts = this.feedCounts(this.plates);
    const bad = [...this.plates].some((s) => !m.plan.includes(s));
    if (bad || counts.some((x) => x > 1)) {
      this.sayA(`💡 Algún plato no es parte del mejor plan. Reinicia la jugada y piensa de izquierda a derecha: en cada piedra, ¿conviene alimentar (y saltar a next(i)) o pasar a i+1?`);
      return;
    }
    const s = m.plan.find((p) => !this.plates.has(p));
    if (s) this.sayA(`💡 Prueba a poner un plato en la piedra <b>${s}</b>: alimenta a ${m.c[s]} ${m.c[s] === 1 ? "gato" : "gatos"} y el resto del sendero desde next(${s}) = ${m.next[s]} sigue libre.`);
  },

  reachGoal(prefix) {
    const m = this.m;
    const total = m.cats.length;
    this.unlocked = true;
    this.sayA(`${prefix}<br>⭐ <b>¡Lo lograste!</b> Alimentaste a <b>${m.G[1]}</b> ${m.G[1] === 1 ? "gato" : "gatos"}: ningún plan puede hacerlo mejor${m.G[1] < total ? ` (no se puede alimentar a los ${total}: algunos intervalos chocan)` : ""}. 🔓 Se desbloqueó la <b>Etapa B</b>.`, "good");
    const b = $("#cats-b", this.root);
    b.classList.remove("locked");
    $("h3", b).textContent = "Etapa B · Ensamblador Magnético de Recurrencia";
    this.renderB();
    setTimeout(() => b.scrollIntoView({ behavior: "smooth", block: "start" }), 600);
  },

  sayA(html, kind = "") {
    const el = $("#cats-msg-a", this.root);
    el.className = `act-msg ${kind}`;
    el.innerHTML = html;
  },

  /** Dibuja un tablero. opts: plates, counts, angry, blocked, marks {stone: [clase, etiqueta]}, flag */
  boardHTML(id, opts) {
    const m = this.m;
    const cols = m.n + (opts.flag ? 1 : 0);
    const counts = opts.counts || this.feedCounts(opts.plates);
    let h = `<div class="cats-board" id="${id}" style="grid-template-columns: repeat(${cols}, minmax(58px, 1fr)); grid-template-rows: repeat(${m.laneCount}, 44px) auto;">`;
    m.cats.forEach(([l, r], k) => {
      const n = counts[k];
      const st = opts.angry && opts.angry.includes(k) ? "angry" : n > 1 ? "over" : n === 1 ? "fed" : "hungry";
      const face = st === "angry" || st === "over" ? "🙀" : st === "fed" ? "😺" : "🐱";
      const hl = opts.hlCats && opts.hlCats.includes(k) ? "hl" : "";
      h += `<div class="cat s-${st} ${hl}" style="grid-column:${l} / ${r + 1}; grid-row:${m.laneOf[k] + 1}" title="Gato ${this.catLabel(k)}">
        <span class="cat-face">${face}</span><span class="cat-iv">${this.catLabel(k)}</span>
        ${n > 1 ? `<span class="cat-x">×${n}</span>` : ""}
        ${st === "angry" ? `<span class="cat-bubble">¡Fffff!</span>` : ""}</div>`;
    });
    for (let s = 1; s <= m.n; s++) {
      const mark = opts.marks && opts.marks[s];
      const cls = [opts.plates.includes(s) ? "plated" : "", opts.blocked && opts.blocked.includes(s) ? "blocked" : "", mark ? mark[0] : ""].join(" ");
      h += `<button class="stone ${cls}" data-stone="${s}" style="grid-column:${s}; grid-row:${m.laneCount + 1}">
        <span class="stone-num">${s}</span>
        <span class="stone-plate">${opts.plates.includes(s) ? "🍽️" : ""}</span>
        ${opts.blocked && opts.blocked.includes(s) ? `<span class="stone-bar">🚧</span>` : ""}
        ${mark ? `<span class="stone-tag">${mark[1]}</span>` : ""}
      </button>`;
    }
    if (opts.flag) {
      const mark = opts.marks && opts.marks[m.n + 1];
      h += `<div class="stone flag ${mark ? mark[0] : ""}" style="grid-column:${m.n + 1}; grid-row:${m.laneCount + 1}">
        <span class="stone-num">🏁</span><span class="stone-plate">n+1</span>${mark ? `<span class="stone-tag">${mark[1]}</span>` : ""}</div>`;
    }
    return h + "</div>";
  },

  renderA() {
    const m = this.m;
    const plates = [...this.plates];
    const counts = this.feedCounts(plates);
    const blocked = [];
    for (let s = 1; s <= m.n; s++) {
      if (!this.plates.has(s) && m.coverList[s].some((k) => counts[k] > 0)) blocked.push(s);
    }
    const marks = {};
    if (this.last) {
      const nx = m.next[this.last];
      if (this.last + 1 <= m.n && this.last + 1 !== nx) marks[this.last + 1] = ["is-skip", "i+1"];
      if (nx <= m.n) marks[nx] = ["is-next", `next(${this.last})`];
    }
    $("#cats-board-a", this.root).outerHTML = this.boardHTML("cats-board-a", { plates, counts, angry: this.angry, blocked, marks });
    const fed = counts.filter((x) => x === 1).length;
    $("#cats-score", this.root).innerHTML = `😺 Gatos felices: <b>${fed}</b> / ${m.cats.length} · ⭐ Meta: <b>${m.G[1]}</b>`;
  },

  /* ---------------- Etapa B ---------------- */

  renderB() {
    if (!this.unlocked) return;
    const m = this.m;
    const body = $("#cats-b-body", this.root);
    const used = new Set(Object.values(this.slots).filter(Boolean));
    const slotHTML = (name, label) => {
      const id = this.slots[name];
      const blk = id && CAT_BLOCKS.find((b) => b.id === id);
      const st = !blk ? "" : this.wrongSlot === name ? "wrong" : "locked";
      return `<span class="eq-slot ${name === "base" ? "base" : "term"} ${st} ${this.selBlock && !blk ? "ready" : ""}" data-slot="${name}">${blk ? blk.txt : label}</span>`;
    };
    if (!body.dataset.ready) {
      body.dataset.ready = "1";
      body.innerHTML = `
        <p>Elige una piedra <b>i</b> del sendero para ver sus <b>dos subproblemas</b>. Luego arrastra (o haz clic y coloca) los bloques en las ranuras de la ecuación.</p>
        <div class="cats-board-wrap"><div id="cats-board-b"></div></div>
        <div class="cats-info" id="cats-sub-info"></div>
        <div class="eq-box" id="cats-eq"></div>
        <div class="palette" id="cats-palette"></div>
        <div class="act-msg" id="cats-msg-b"></div>
        <div class="cats-table" id="cats-table"></div>`;
      this.sayB("🧲 Los bloques correctos se quedan pegados a la ecuación; si uno es incorrecto, verás qué pasa con los gatos al usarlo.");
    }

    // Tablero con los subproblemas de la piedra elegida
    const i = this.selI;
    let opts;
    if (this.sim) {
      opts = { plates: this.sim.plates, counts: this.sim.counts, flag: true, marks: this.sim.marks || {}, hlCats: [] };
    } else {
      const nx = m.next[i];
      const marks = { [i]: ["is-cur", "i"] };
      if (i + 1 !== nx) marks[i + 1] = ["is-skip", "G(i+1)"];
      marks[nx] = ["is-next", i + 1 === nx ? "G(i+1) = G(next(i))" : "G(next(i))"];
      const blocked = [];
      for (let s = i + 1; s < nx; s++) blocked.push(s);
      opts = { plates: [i], counts: this.feedCounts([i]), flag: true, marks, blocked, hlCats: m.coverList[i] };
    }
    $("#cats-board-b", this.root).outerHTML = this.boardHTML("cats-board-b", opts);
    if (this.sim) {
      $("#cats-sub-info", this.root).innerHTML = `🍽️ Platos que coloca la fórmula: <b>${this.sim.plates.join(", ") || "ninguno"}</b>`;
    } else {
      const nx = m.next[i];
      $("#cats-sub-info", this.root).innerHTML = `Piedra <b>i = ${i}</b>: c(${i}) = <b>${m.c[i]}</b>, next(${i}) = <b>${nx}</b>.
        <span class="sub skip">Si no alimentas en ${i}: el problema sigue desde la piedra ${i + 1}${i + 1 > m.n ? " (🏁 sendero vacío)" : ""}.</span>
        <span class="sub next">Si alimentas en ${i}: comen ${m.c[i]} ${m.c[i] === 1 ? "gato" : "gatos"} y el problema sigue desde la piedra ${nx}${nx > m.n ? " (🏁 sendero vacío)" : ""}.</span>`;
    }

    $("#cats-eq", this.root).innerHTML = `
      <div class="eq-line">G(i) = max( ${slotHTML("a", "ranura 1")} , ${slotHTML("b", "ranura 2")} )</div>
      <div class="eq-line base">Caso base: G(n+1) = G(${m.n + 1}) = ${slotHTML("base", "ranura")}</div>`;
    $("#cats-palette", this.root).innerHTML = CAT_BLOCKS.map((b) =>
      `<span class="blk ${b.kind} ${used.has(b.id) ? "used" : ""} ${this.selBlock === b.id ? "sel" : ""}" draggable="${!used.has(b.id)}" data-block="${b.id}">${b.txt}</span>`).join("");
  },

  sayB(html, kind = "") {
    const el = $("#cats-msg-b", this.root);
    if (!el) return;
    el.className = `act-msg ${kind}`;
    el.innerHTML = html;
  },

  async drop(id, slot) {
    if (this.sim || this.done || this.busy) return;
    const blk = CAT_BLOCKS.find((b) => b.id === id);
    this.selBlock = null;
    if (!blk || this.slots[slot]) { this.renderB(); return; }
    const want = slot === "base" ? "base" : "term";
    if (blk.kind !== want) {
      this.renderB();
      this.sayB(want === "base"
        ? "🧲 Esa pieza no encaja aquí: el caso base no depende de otros subproblemas, necesita un <b>número</b>."
        : "🧲 Esa pieza no encaja aquí: es un valor para el <b>caso base</b>, va en la ranura de G(n+1).", "bad");
      return;
    }
    if (blk.ok) {
      this.slots[slot] = id;
      this.renderB();
      const good = {
        skip: "✅ <b>G(i + 1)</b>: no alimentar en la piedra i; el problema sigue igual desde la piedra siguiente.",
        feed: "✅ <b>G(next(i)) + c(i)</b>: alimentar en i hace felices a c(i) gatos y salta a next(i), donde empieza el siguiente subproblema independiente.",
        b0: "✅ <b>G(n+1) = 0</b>: el sendero vacío no tiene gatos que alimentar.",
      }[id];
      this.sayB(good, "good");
      if (this.slots.a && this.slots.b && this.slots.base) await this.finish();
      return;
    }
    await this.showWrong(blk, slot);
  },

  /** Ejecuta una fórmula equivocada sobre los gatos y muestra el problema. */
  simulate(blk) {
    const m = this.m;
    const base = blk.id === "b1" ? 1 : blk.id === "bc" ? m.c[m.n] : 0;
    const term = blk.kind === "term" ? blk.id : "feed";
    const W = [], ch = [];
    W[m.n + 1] = base;
    for (let s = m.n; s >= 1; s--) {
      const skip = W[s + 1];
      let opt, jump;
      if (term === "feed") { opt = W[m.next[s]] + m.c[s]; jump = m.next[s]; }
      else if (term === "feed1") { opt = W[s + 1] + m.c[s]; jump = s + 1; }
      else if (term === "nocount") { opt = W[m.next[s]]; jump = m.next[s]; }
      else { opt = m.c[s]; jump = null; } // single
      W[s] = Math.max(skip, opt);
      ch[s] = { feed: opt > skip, jump };
    }
    const plates = [];
    for (let s = 1; s && s <= m.n;) {
      if (ch[s].feed) { plates.push(s); s = ch[s].jump; } else s++;
    }
    return { value: W[1], plates };
  },

  async showWrong(blk, slot) {
    const m = this.m;
    const opt = m.G[1];
    this.busy = true;
    // La pieza se pega en rojo un momento
    this.slots[slot] = blk.id;
    this.wrongSlot = slot;
    this.renderB();
    const slotEl = $(`[data-slot="${slot}"]`, this.root);

    if (blk.id === "self") {
      this.sayB(`❌ <b>G(i) + c(i)</b>: para calcular G(i) necesitarías… ¡el mismo G(i)! La recursión se llama con el mismo problema y nunca llega al caso base 🔁.`, "bad");
      slotEl.classList.add("spin");
      await sleep(1700);
    } else {
      const { value, plates } = this.simulate(blk);
      this.sim = { plates: [], counts: m.cats.map(() => 0), marks: {} };
      this.sayB(`▶️ Ejecutando la fórmula con <b>${blk.txt}</b> sobre los gatos…`);
      for (const s of plates) {
        this.sim.plates.push(s);
        this.sim.counts = this.feedCounts(this.sim.plates);
        this.sim.marks = { [s]: ["is-cur", "🍽️"] };
        this.renderB();
        await sleep(650);
      }
      const over = this.sim.counts.findIndex((x) => x > 1);
      const msg = {
        feed1: over >= 0
          ? `❌ <b>G(i + 1) + c(i)</b>: después de alimentar en la piedra i, la fórmula sigue en i + 1, donde los mismos gatos pueden volver a comer. Mira: el gato <b>${this.catLabel(over)}</b> comió <b>${this.sim.counts[over]} veces</b> 🙀. La fórmula dice G(1) = ${value}, contando gatos sobrealimentados.`
          : `❌ <b>G(i + 1) + c(i)</b>: después de alimentar en i, la fórmula sigue en i + 1, donde los mismos gatos podrían volver a comer. Dice G(1) = ${value} en vez de ${opt}.`,
        nocount: `❌ <b>G(next(i))</b>: salta bien hasta next(i), pero <b>no suma</b> los c(i) gatos que comen en la piedra i. Así alimentar nunca gana: la fórmula dice G(1) = ${value} y nadie come 😿.`,
        single: `❌ <b>c(i)</b>: cuenta los gatos de <b>un solo plato</b> y olvida el resto del sendero (no queda ningún subproblema). La fórmula dice G(1) = ${value}, pero se pueden alimentar ${opt}.`,
        b1: `❌ <b>G(n+1) = 1</b>: más allá de la última piedra no queda ningún gato. Con 1 la fórmula cuenta un <b>gato fantasma</b> 👻: G(1) = ${value} en vez de ${opt}.`,
        bc: `❌ <b>G(n+1) = c(n)</b>: n+1 ya está fuera del sendero y ahí no come nadie. Con c(n) se cuentan de más los gatos de la última piedra: G(1) = ${value} en vez de ${opt}.`,
      }[blk.id];
      if (blk.id === "b1" || blk.id === "bc") this.sim.marks = { [m.n + 1]: ["is-ghost", blk.id === "b1" ? "👻 +1" : `👻 +${m.c[m.n]}`] };
      if (over >= 0 || blk.id === "b1" || blk.id === "bc") this.renderB();
      this.sayB(msg, "bad");
      await sleep(2600);
      this.sim = null;
    }
    // La pieza rebota a la paleta
    this.slots[slot] = null;
    this.wrongSlot = null;
    this.renderB();
    this.sayB($("#cats-msg-b", this.root).innerHTML + " <br>↩️ La pieza volvió a la paleta: prueba con otra.", "bad");
    this.busy = false;
  },

  async finish() {
    const m = this.m;
    this.done = true;
    this.sim = { plates: [], counts: m.cats.map(() => 0), marks: {} };
    const table = $("#cats-table", this.root);
    const cellsHTML = (upTo) => {
      let h = `<div class="g-row g-head"><span>i</span>`;
      for (let s = 1; s <= m.n + 1; s++) h += `<span>${s}</span>`;
      h += `</div><div class="g-row"><span>G(i)</span>`;
      for (let s = 1; s <= m.n + 1; s++) h += `<span class="${s >= upTo ? "filled" : ""} ${s === upTo ? "new" : ""}">${s >= upTo ? m.G[s] : ""}</span>`;
      return h + "</div>";
    };
    this.sayB(`🧩 ¡Ecuación completa! <b>G(i) = max( G(i + 1) , G(next(i)) + c(i) )</b> con <b>G(n+1) = 0</b>. Ahora se llena la tabla de derecha a izquierda (programación dinámica)…`, "good");
    for (let s = m.n + 1; s >= 1; s--) {
      table.innerHTML = cellsHTML(s) + (s <= m.n
        ? `<div class="g-calc">G(${s}) = max( G(${s + 1}) = ${m.G[s + 1]} , G(${m.next[s]}) + c(${s}) = ${m.G[m.next[s]]} + ${m.c[s]} ) = <b>${m.G[s]}</b></div>`
        : `<div class="g-calc">G(${s}) = 0 · caso base</div>`);
      await sleep(550);
    }
    for (const s of m.plan) {
      this.sim.plates.push(s);
      this.sim.counts = this.feedCounts(this.sim.plates);
      this.sim.marks = { [s]: ["is-next", "🍽️"] };
      this.renderB();
      await sleep(600);
    }
    this.sayB(`🏆 <b>¡Ejercicio resuelto!</b> La fórmula reconstruye el mejor plan: platos en las piedras <b>${m.plan.join(", ")}</b> → <b>G(1) = ${m.G[1]}</b> ${m.G[1] === 1 ? "gato feliz" : "gatos felices"}, ninguno sobrealimentado.
      <br><button class="btn secondary small" id="cats-replay">↺ Jugar otra vez</button>`, "good");
    this.api.solved();
  },
};

/* ===================== DEFINICIÓN DE LOS EJERCICIOS ===================== */

EXERCISES.push(
  {
    id: "mochila",
    num: 3,
    type: "interactive",
    title: "La Bóveda de la Mochila",
    subtitle: "Programación dinámica · Subestructura óptima · Interactivo",
    tags: [{ text: "Programación dinámica" }, { text: "Interactivo", cls: "inter" }, { text: "Media", cls: "medium" }],
    summary: "Decide qué reliquias llevar arrastrando mochilas fantasma, y mira cómo la matriz de estados evita recalcular.",

    lesson: () => `
      <div class="lesson-grid">
        <article class="card">
          <h3>🎒 Idea clave: decidir sobre un objeto</h3>
          <p>Llamemos <b>V(c, i)</b> al mejor valor que se puede lograr con <b>c</b> kg libres usando solo los objetos <b>i, i+1, …, n</b>.
          Frente al objeto <b>i</b> (peso w<sub>i</sub>, valor v<sub>i</sub>) solo hay dos opciones, y cada una deja un <b>subproblema más pequeño</b>:</p>
          ${stageTable([
            ["in", "Entrada", "El estado (c, i): capacidad libre y objeto actual."],
            ["divide", "DIVIDE", "Decidir sobre el objeto i: <b>incluirlo</b> (si cabe) u <b>omitirlo</b>."],
            ["resuelve", "RESUELVE 🎁", "Incluir → V(c − w<sub>i</sub>, i+1) + v<sub>i</sub> · Omitir → V(c, i+1). Confía: son cajas fuertes ya resueltas."],
            ["combina", "COMBINA", "Quedarse con el <b>máximo</b> de las dos."],
            ["base", "Caso base", "V(c, n+1) = 0: sin objetos no se gana nada."],
          ])}
          <p class="note">📐 <b>Subestructura óptima:</b> la mejor mochila para (c, i) se arma con la mejor mochila de uno de sus dos subproblemas.<br>
          <code>V(c, i) = max( V(c − wᵢ, i+1) + vᵢ , V(c, i+1) )</code></p>
        </article>
        <article class="card">
          <h3>🧠 ¿Por qué guardar resultados?</h3>
          <p>El mismo estado aparece por caminos distintos. Por ejemplo, con 📜 (2 kg) y 💍 (2 kg):</p>
          <ul>
            <li>incluir 📜 y omitir 💍 → quedan <b>c − 2</b> kg para 🧭</li>
            <li>omitir 📜 e incluir 💍 → quedan <b>c − 2</b> kg para 🧭</li>
          </ul>
          <p>¡Es el mismo subproblema <b>V(c − 2, 🧭)</b>! Sin memoria se resolvería dos veces (y así, exponencialmente: hasta 2ⁿ llamadas).
          Con una <b>matriz de estados</b> (c, i) cada uno se calcula <b>una sola vez</b> y después se lee en <b>O(1)</b>.</p>
          <p class="note dp">⚡ En la actividad, cuando un estado ya guardado se vuelve a necesitar, su celda lanza un <b>rayo de energía</b> hacia donde se usa.</p>
        </article>
      </div>
      ${quizHTML([
        {
          q: "Quedan 3 kg libres y llega la 🗿 Estatua (12 kg, $4). ¿Qué subproblemas se generan?",
          options: ["Solo omitirla: V(3, i+1)", "Solo incluirla: V(−9, i+1) + 4", "Los dos"],
          correct: 0,
          explain: "La estatua no cabe, así que la rama «incluir» no existe: solo queda omitirla.",
        },
        {
          q: "V(5, 4) ya está en la matriz y otra rama lo vuelve a necesitar. ¿Qué pasa?",
          options: ["Se lee de la matriz en O(1)", "Se vuelve a resolver toda la rama", "Se usa 0 porque ya se usó"],
          correct: 0,
          explain: "Esa es la idea de la programación dinámica: cada estado se calcula una vez y luego se reutiliza.",
        },
      ])}`,

    activity: Vault,
  },
  {
    id: "gatos",
    num: 4,
    type: "interactive",
    title: "¡Alimenta a los Gatos!",
    subtitle: "Subestructura óptima · Función de recurrencia · Interactivo",
    tags: [{ text: "Programación dinámica" }, { text: "Interactivo", cls: "inter" }, { text: "Media", cls: "medium" }],
    summary: "Pon platos en un sendero de piedras sin sobrealimentar a ningún gato y arma la ecuación de recurrencia con bloques.",

    lesson: () => `
      <div class="lesson-grid">
        <article class="card">
          <h3>🐱 El problema</h3>
          <p>Hay un sendero de piedras <b>1…n</b> y gatos que flotan sobre intervalos <b>[l, r]</b>.
          Un plato en la piedra <b>i</b> alimenta a <b>todos</b> los gatos cuyo intervalo cubre i. Pero un gato <b>no puede comer dos veces</b>.
          Objetivo: el <b>máximo</b> de gatos felices.</p>
          <p>Dos números describen cada piedra:</p>
          <ul>
            <li><b>c(i)</b>: cuántos gatos cubren la piedra i (cuántos comen si alimentas ahí).</li>
            <li><b>next(i)</b>: la primera piedra después de que terminan todos esos intervalos (el mayor r de esos gatos, más 1).</li>
          </ul>
          <p class="muted">Ejemplo con gatos [1, 2], [2, 4], [4, 5]: c(2) = 2 y next(2) = 5.</p>
        </article>
        <article class="card">
          <h3>🔍 Subestructura óptima</h3>
          <p>Llamemos <b>G(i)</b> al máximo de gatos que puedes alimentar usando solo las piedras <b>i…n</b>. En la piedra i decides:</p>
          ${stageTable([
            ["divide", "No alimentar", "La piedra i queda vacía y el problema sigue desde la piedra siguiente."],
            ["combina", "Alimentar", "Comen c(i) gatos. Sus intervalos bloquean 🚧 las piedras hasta next(i) − 1; ahí empieza un <b>subproblema independiente</b>."],
            ["base", "Caso base", "Cuando ya no quedan piedras (i = n + 1), no hay a quién alimentar."],
          ])}
          <p class="note">🧩 En la <b>Etapa B</b> de la actividad armarás tú la ecuación de G(i) con estas dos opciones y su caso base.</p>
        </article>
      </div>
      ${quizHTML([
        {
          q: "Con los gatos [1, 2], [2, 4], [4, 5], ¿cuánto vale <b>next(2)</b>?",
          options: ["3", "5", "6"],
          correct: 1,
          explain: "La piedra 2 la cubren [1, 2] y [2, 4]. El mayor r es 4, así que next(2) = 4 + 1 = 5.",
        },
        {
          q: "Si alimentas en la piedra 2, ¿por qué no puedes poner el siguiente plato en la piedra 3?",
          options: ["Porque el gato [2, 4] comería dos veces", "Porque la piedra 3 no tiene gatos", "Porque solo se alimenta en piedras pares"],
          correct: 0,
          explain: "El gato [2, 4] ya comió en la piedra 2 y también cubre la 3: bufaría 🙀.",
        },
      ])}`,

    activity: Cats,
  }
);
