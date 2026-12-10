/* =========================================================
   AprendeAlgo — Ejercicios interactivos (sin código)
   ---------------------------------------------------------
   El usuario no escribe código: juega, y el juego lo guía a
   DEDUCIR la subestructura óptima y la función de recurrencia.

   Las dos actividades siguen las mismas tres etapas:
     A. Jugar el problema completo.
     B. Descubrir la subestructura: pensar en el primer elemento,
        separar en dos casos y JUGAR cada subproblema.
     C. Armar la recurrencia con bloques magnéticos.

   3. La Bóveda de la Mochila
   4. ¡Alimenta a los Gatos!
   ========================================================= */

/* ===================== UTILIDADES COMPARTIDAS ===================== */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let actUid = 0;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/**
 * Pasos guiados: preguntas y mini-juegos, uno tras otro.
 * Cada paso: { q, options: [{ t, ok, why }] } o { q, game(box, done) } o { q, next: "texto del botón" }.
 */
class Guide {
  constructor(el, steps, onDone) {
    this.el = el;
    this.steps = steps;
    this.onDone = onDone;
    el.innerHTML = "";
    this.show(0);
  }

  show(k) {
    const st = this.steps[k];
    const card = document.createElement("div");
    card.className = "guide-step";
    card.innerHTML = `
      <div class="guide-num">${k + 1}</div>
      <div class="guide-body">
        <div class="guide-q">${st.q}</div>
        ${st.options ? `<div class="guide-opts">${st.options.map((o, i) => `<button class="quiz-opt" data-o="${i}">${o.t}</button>`).join("")}</div>` : ""}
        ${st.game ? `<div class="guide-game"></div>` : ""}
        ${st.next ? `<button class="btn secondary small guide-next">${st.next}</button>` : ""}
        <div class="act-msg guide-fb"></div>
      </div>`;
    this.el.appendChild(card);
    const fb = card.querySelector(".guide-fb");

    const advance = (html) => {
      if (card.classList.contains("solved")) return;
      card.classList.add("solved");
      if (html) { fb.className = "act-msg guide-fb good"; fb.innerHTML = html; }
      card.querySelectorAll(".guide-opts button, .guide-next").forEach((b) => { b.disabled = true; });
      setTimeout(() => (k + 1 < this.steps.length ? this.show(k + 1) : this.onDone()), 650);
    };

    if (st.options) {
      card.querySelector(".guide-opts").addEventListener("click", (e) => {
        const b = e.target.closest("[data-o]");
        if (!b || card.classList.contains("solved")) return;
        const o = st.options[+b.dataset.o];
        card.querySelectorAll("[data-o]").forEach((x) => x.classList.remove("wrong"));
        if (o.ok) { b.classList.add("right"); advance(`🎉 ${o.why}`); }
        else { b.classList.add("wrong"); fb.className = "act-msg guide-fb bad"; fb.innerHTML = `🤔 ${o.why}`; }
      });
    }
    if (st.next) card.querySelector(".guide-next").addEventListener("click", () => advance(st.after || ""));
    if (st.game) st.game(card.querySelector(".guide-game"), advance);
    if (k > 0) setTimeout(() => card.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
  }
}

/**
 * Ensamblador magnético: se arrastran (o se hace clic y se colocan) bloques en las ranuras de una ecuación.
 * o: { lines: [html con {a}, {b}, {base}], blocks: [{ id, txt, kind: "term"|"base", ok }],
 *      good: { id: html }, wrong: async (blk, asm) => html, onDone: async (asm) }
 */
class Assembler {
  constructor(el, o) {
    this.el = el;
    this.o = o;
    this.uid = ++actUid;
    this.slots = { a: null, b: null, base: null };
    this.sel = null;
    this.wrongSlot = null;
    this.busy = false;
    this.done = false;
    el.innerHTML = `<div class="eq-box"></div><div class="palette"></div><div class="act-msg asm-msg"></div><div class="asm-extra"></div>`;
    this.extra = el.querySelector(".asm-extra");

    el.addEventListener("click", (e) => {
      const blk = e.target.closest("[data-blk]");
      if (blk && !blk.classList.contains("used")) {
        this.sel = this.sel === blk.dataset.blk ? null : blk.dataset.blk;
        this.render();
        return;
      }
      const slot = e.target.closest("[data-slot]");
      if (slot && this.sel) this.drop(this.sel, slot.dataset.slot);
    });
    el.addEventListener("dragstart", (e) => {
      const b = e.target.closest("[data-blk]");
      if (b) e.dataTransfer.setData("text/plain", `asm${this.uid}:${b.dataset.blk}`);
    });
    el.addEventListener("dragover", (e) => {
      const s = e.target.closest("[data-slot]");
      if (s && !s.classList.contains("locked")) { e.preventDefault(); s.classList.add("over"); }
    });
    el.addEventListener("dragleave", (e) => {
      const s = e.target.closest("[data-slot]");
      if (s) s.classList.remove("over");
    });
    el.addEventListener("drop", (e) => {
      const s = e.target.closest("[data-slot]");
      if (!s) return;
      e.preventDefault();
      s.classList.remove("over");
      const [who, id] = e.dataTransfer.getData("text/plain").split(":");
      if (who === `asm${this.uid}` && id) this.drop(id, s.dataset.slot);
    });

    this.render();
    this.say(o.intro || "🧲 Los bloques correctos se quedan pegados; si uno es incorrecto, verás qué pasa al usarlo.");
  }

  render() {
    const used = new Set(Object.values(this.slots).filter(Boolean));
    const slotHTML = (name, label) => {
      const blk = this.slots[name] && this.o.blocks.find((b) => b.id === this.slots[name]);
      const st = !blk ? "" : this.wrongSlot === name ? "wrong" : "locked";
      return `<span class="eq-slot ${name === "base" ? "base" : "term"} ${st} ${this.sel && !blk ? "ready" : ""}" data-slot="${name}">${blk ? blk.txt : label}</span>`;
    };
    this.el.querySelector(".eq-box").innerHTML = this.o.lines.map((l, i) => `<div class="eq-line ${i ? "base" : ""}">${l
      .replace("{a}", slotHTML("a", "ranura 1")).replace("{b}", slotHTML("b", "ranura 2")).replace("{base}", slotHTML("base", "ranura"))}</div>`).join("");
    this.el.querySelector(".palette").innerHTML = this.o.blocks.map((b) =>
      `<span class="blk ${b.kind} ${used.has(b.id) ? "used" : ""} ${this.sel === b.id ? "sel" : ""}" draggable="${!used.has(b.id)}" data-blk="${b.id}">${b.txt}</span>`).join("");
  }

  say(html, kind = "") {
    const m = this.el.querySelector(".asm-msg");
    m.className = `act-msg asm-msg ${kind}`;
    m.innerHTML = html;
  }

  async drop(id, slot) {
    if (this.busy || this.done) return;
    const blk = this.o.blocks.find((b) => b.id === id);
    this.sel = null;
    if (!blk || this.slots[slot]) { this.render(); return; }
    const want = slot === "base" ? "base" : "term";
    if (blk.kind !== want) {
      this.render();
      this.say(want === "base"
        ? "🧲 No encaja: el caso base no depende de otros subproblemas, necesita un <b>número</b>."
        : "🧲 No encaja: ese bloque es un valor para el <b>caso base</b>.", "bad");
      return;
    }
    if (blk.ok) {
      this.slots[slot] = id;
      this.render();
      this.say(this.o.good[id], "good");
      if (this.slots.a && this.slots.b && this.slots.base) {
        this.done = true;
        await this.o.onDone(this);
      }
      return;
    }
    // Pieza incorrecta: se pega en rojo, se muestra qué pasaría y vuelve a la paleta
    this.busy = true;
    this.slots[slot] = id;
    this.wrongSlot = slot;
    this.render();
    const msg = await this.o.wrong(blk, this);
    this.slots[slot] = null;
    this.wrongSlot = null;
    this.render();
    this.say(`${msg}<br>↩️ La pieza volvió a la paleta: prueba con otra.`, "bad");
    this.busy = false;
  }
}

/* =====================================================================
   EJERCICIO 3 · LA BÓVEDA DE LA MOCHILA
   ===================================================================== */

const BP_ITEMS = [
  { emoji: "🏺", name: "Ánfora", w: 4, v: 10 },
  { emoji: "🗿", name: "Estatua", w: 12, v: 4 },
  { emoji: "📜", name: "Pergamino", w: 2, v: 2 },
  { emoji: "👑", name: "Corona", w: 5, v: 9 },
  { emoji: "🧭", name: "Brújula", w: 3, v: 5 },
];
const BP_CAP = 11;

/** Mejor valor (y qué objetos) con capacidad c usando los objetos from…n. */
function bpBest(c, from) {
  let best = { val: 0, set: [] };
  const n = BP_ITEMS.length;
  const go = (i, cap, val, set) => {
    if (i > n) { if (val > best.val) best = { val, set: [...set] }; return; }
    const it = BP_ITEMS[i - 1];
    if (it.w <= cap) go(i + 1, cap - it.w, val + it.v, [...set, i]);
    go(i + 1, cap, val, set);
  };
  go(from, c, 0, []);
  return best;
}

const bpList = (from) => BP_ITEMS.slice(from - 1).map((it) => it.emoji).join(" ");

/** Mini-juego: meter reliquias en una mochila (arrastrando o con clic). */
class Pack {
  constructor(el, o) {
    this.el = el;
    this.o = { from: 1, ...o };
    this.uid = ++actUid;
    this.inside = [];
    this.done = false;
    el.innerHTML = `
      <div class="pk">
        <div class="pk-shelf" data-zone="shelf"><div class="pk-zone-lbl">🗄️ Estante: arrastra las reliquias a la mochila</div><div class="pk-items"></div></div>
        <div class="pk-bag" data-zone="bag">
          <div class="pk-zone-lbl">🎒 Mochila de <b>${o.cap} kg</b></div>
          <div class="pk-items"></div>
          <div class="ks-meter"><div></div></div>
          <div class="pk-status"></div>
        </div>
      </div>
      ${o.hint ? `<button class="btn ghost small pk-hint">💡 Pista</button>` : ""}
      <div class="act-msg pk-msg"></div>`;

    el.addEventListener("click", (e) => {
      if (e.target.closest(".pk-hint")) { this.hint(); return; }
      const it = e.target.closest("[data-pk]");
      if (!it || this.done) return;
      const idx = +it.dataset.pk;
      this.inside.includes(idx) ? this.remove(idx) : this.add(idx);
    });
    el.addEventListener("dragstart", (e) => {
      const it = e.target.closest("[data-pk]");
      if (it) e.dataTransfer.setData("text/plain", `pk${this.uid}:${it.dataset.pk}`);
    });
    el.addEventListener("dragover", (e) => {
      const z = e.target.closest("[data-zone]");
      if (z && !this.done) { e.preventDefault(); z.classList.add("over"); }
    });
    el.addEventListener("dragleave", (e) => {
      const z = e.target.closest("[data-zone]");
      if (z && !z.contains(e.relatedTarget)) z.classList.remove("over");
    });
    el.addEventListener("drop", (e) => {
      const z = e.target.closest("[data-zone]");
      if (!z) return;
      e.preventDefault();
      z.classList.remove("over");
      const [who, idx] = e.dataTransfer.getData("text/plain").split(":");
      if (who !== `pk${this.uid}` || this.done) return;
      if (z.dataset.zone === "bag" && !this.inside.includes(+idx)) this.add(+idx);
      if (z.dataset.zone === "shelf" && this.inside.includes(+idx)) this.remove(+idx);
    });

    this.render();
    this.say(o.intro || `Meta: conseguir <b>$${o.goal}</b> sin pasarte de ${o.cap} kg.`);
  }

  get weight() { return this.inside.reduce((t, i) => t + BP_ITEMS[i - 1].w, 0); }
  get value() { return this.inside.reduce((t, i) => t + BP_ITEMS[i - 1].v, 0); }

  itemHTML(i) {
    const it = BP_ITEMS[i - 1];
    return `<div class="pk-item" draggable="${!this.done}" data-pk="${i}" title="${it.name}">
      <span class="pk-emoji">${it.emoji}</span><span class="pk-name">${it.name}</span><span class="pk-wv">${it.w} kg · $${it.v}</span></div>`;
  }

  render() {
    const shelf = [];
    for (let i = this.o.from; i <= BP_ITEMS.length; i++) if (!this.inside.includes(i)) shelf.push(i);
    const [sh, bag] = this.el.querySelectorAll(".pk-items");
    sh.innerHTML = shelf.map((i) => this.itemHTML(i)).join("") || `<i class="muted">vacío</i>`;
    bag.innerHTML = this.inside.map((i) => this.itemHTML(i)).join("") || `<i class="muted">vacía: suelta aquí las reliquias</i>`;
    this.el.querySelector(".ks-meter > div").style.width = `${(this.weight / this.o.cap) * 100}%`;
    this.el.querySelector(".pk-status").innerHTML = `⚖️ <b>${this.weight}</b> / ${this.o.cap} kg · 💰 <b>$${this.value}</b> · ⭐ Meta: $${this.o.goal}`;
    this.el.querySelector(".pk").classList.toggle("done", this.done);
  }

  say(html, kind = "") {
    const m = this.el.querySelector(".pk-msg");
    m.className = `act-msg pk-msg ${kind}`;
    m.innerHTML = html;
  }

  add(i) {
    const it = BP_ITEMS[i - 1];
    const free = this.o.cap - this.weight;
    if (it.w > free) {
      const el = this.el.querySelector(`[data-pk="${i}"]`);
      if (el) { el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); }
      this.say(`🙅 ${it.emoji} <b>no cabe</b>: pesa ${it.w} kg y ${free === 0 ? "la mochila está llena" : `solo quedan ${plural(free, "kilo libre", "kilos libres")}`}.${this.inside.length ? " Saca algo si quieres hacerle espacio." : ""}`, "bad");
      return;
    }
    this.inside.push(i);
    this.render();
    this.after(`Metiste ${it.emoji} ${it.name} (${it.w} kg, $${it.v}).`);
  }

  remove(i) {
    const it = BP_ITEMS[i - 1];
    this.inside = this.inside.filter((x) => x !== i);
    this.render();
    this.after(`Sacaste ${it.emoji} ${it.name}: se liberan ${it.w} kg.`);
  }

  after(prefix) {
    const free = this.o.cap - this.weight;
    if (this.value === this.o.goal) {
      this.done = true;
      this.render();
      this.say(`${prefix} 💰 <b>$${this.value}</b> con ${this.weight} kg: ⭐ ¡es el mayor valor posible!`, "good");
      this.o.onGoal(this);
      return;
    }
    let m = `${prefix} Llevas ${this.weight} kg y <b>$${this.value}</b>; quedan ${plural(free, "kilo libre", "kilos libres")}.`;
    const fits = [];
    for (let i = this.o.from; i <= BP_ITEMS.length; i++) if (!this.inside.includes(i) && BP_ITEMS[i - 1].w <= free) fits.push(i);
    if (!fits.length && this.inside.length) m += ` Ya no cabe nada más, pero se puede llegar a <b>$${this.o.goal}</b>: saca algo y prueba otra combinación.`;
    this.say(m);
  }

  hint() {
    if (this.done) return;
    const best = bpBest(this.o.cap, this.o.from).set;
    const wrong = this.inside.find((i) => !best.includes(i));
    if (wrong) { this.say(`💡 Prueba a sacar ${BP_ITEMS[wrong - 1].emoji}: ocupa espacio que otras reliquias aprovechan mejor.`); return; }
    const miss = best.find((i) => !this.inside.includes(i));
    if (miss) this.say(`💡 Prueba a meter ${BP_ITEMS[miss - 1].emoji} ${BP_ITEMS[miss - 1].name}.`);
  }
}

/** Ejecuta una versión (posiblemente equivocada) de la recurrencia y reconstruye qué objetos mete. */
function bpSimulate(terms, base) {
  const n = BP_ITEMS.length;
  const memo = new Map();
  const F = (c, i) => {
    if (i > n) return { val: base, take: [] };
    const k = `${c},${i}`;
    if (memo.has(k)) return memo.get(k);
    const it = BP_ITEMS[i - 1];
    let best = null;
    for (const t of terms) {
      let r = null;
      if (t === "skip") { const s = F(c, i + 1); r = { val: s.val, take: s.take }; }
      else if (it.w <= c) {
        if (t === "take") { const s = F(c - it.w, i + 1); r = { val: s.val + it.v, take: [i, ...s.take] }; }
        if (t === "nosub") { const s = F(c, i + 1); r = { val: s.val + it.v, take: [i, ...s.take] }; }
        if (t === "same") { const s = F(c - it.w, i); r = { val: s.val + it.v, take: [i, ...s.take] }; }
        if (t === "noval") { const s = F(c - it.w, i + 1); r = { val: s.val, take: [i, ...s.take] }; }
        if (t === "single") r = { val: it.v, take: [i] };
      }
      if (r && (!best || r.val > best.val)) best = r;
    }
    best = best || { val: base, take: [] };
    memo.set(k, best);
    return best;
  };
  return F(BP_CAP, 1);
}

const BP_BLOCKS = [
  { id: "nosub", txt: "V(c, i+1) + vᵢ", kind: "term" },
  { id: "skip", txt: "V(c, i+1)", kind: "term", ok: true },
  { id: "b1", txt: "1", kind: "base" },
  { id: "same", txt: "V(c − wᵢ, i) + vᵢ", kind: "term" },
  { id: "take", txt: "V(c − wᵢ, i+1) + vᵢ", kind: "term", ok: true },
  { id: "b0", txt: "0", kind: "base", ok: true },
  { id: "single", txt: "vᵢ", kind: "term" },
  { id: "noval", txt: "V(c − wᵢ, i+1)", kind: "term" },
  { id: "bv", txt: "vₙ", kind: "base" },
];

const Backpack = {
  mount(host, api) {
    this.host = host;
    this.api = api;
    this.load();
  },

  load() {
    const goal = bpBest(BP_CAP, 1).val;
    this.host.innerHTML = `
      <div class="act act-bp">
        <div class="act-head card">
          <div>
            <h3>🏛️ La Bóveda de la Mochila</h3>
            <p><b>Etapa A:</b> llena la mochila jugando. <b>Etapa B:</b> descubre cómo se divide el problema.
            <b>Etapa C:</b> arma la función de recurrencia con bloques.</p>
          </div>
        </div>
        <section class="card">
          <h3>Etapa A · Llena la mochila</h3>
          <p class="muted">Arrastra las reliquias a la mochila (o haz clic en ellas). Para sacar una, arrástrala de vuelta al estante o haz clic en ella.</p>
          <div id="bp-a"></div>
        </section>
        <section class="card locked" id="bp-b">
          <h3>Etapa B · Descubre la subestructura 🔒</h3>
          <div class="bp-body"><p class="muted">Se desbloquea cuando consigas $${goal} en la Etapa A.</p></div>
        </section>
        <section class="card locked" id="bp-c">
          <h3>Etapa C · Arma la función de recurrencia 🔒</h3>
          <div class="bp-body"><p class="muted">Se desbloquea al terminar la Etapa B.</p></div>
        </section>
      </div>`;
    this.root = this.host.firstElementChild;
    new Pack($("#bp-a", this.root), {
      cap: BP_CAP, goal, hint: true,
      intro: `Tienes una mochila que aguanta <b>${BP_CAP} kg</b>. ⭐ Meta: llevar reliquias por <b>$${goal}</b>, el mayor valor posible.`,
      onGoal: () => setTimeout(() => this.unlock("b"), 900),
    });
  },

  unlock(which) {
    const sec = $(`#bp-${which}`, this.root);
    sec.classList.remove("locked");
    $("h3", sec).textContent = $("h3", sec).textContent.replace(" 🔒", "");
    const body = $(".bp-body", sec);
    if (which === "b") new Guide(body, this.steps(), () => this.unlock("c"));
    else this.assembler(body);
    setTimeout(() => sec.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
  },

  /** Preguntas y mini-juegos que llevan a la recurrencia, usando el primer objeto. */
  steps() {
    const it = BP_ITEMS[0], C = BP_CAP, e = `${it.emoji} ${it.name}`;
    const rest = bpList(2);
    const skip = bpBest(C, 2).val, take = bpBest(C - it.w, 2).val;
    const best = Math.max(skip, take + it.v);
    return [
      {
        q: `Piensa solo en el <b>primer objeto</b>, ${e} (${it.w} kg, $${it.v}). En la mejor mochila posible, ¿qué puede pasar con él?`,
        options: [
          { t: "Que vaya en la mochila o que no vaya: solo hay dos casos", ok: true, why: "Exacto. No sabemos cuál conviene, así que vamos a revisar los dos casos." },
          { t: "Siempre va, porque es el que más vale", why: "No siempre: un objeto valioso puede quitarle espacio a una combinación mejor. Hay que revisar los dos casos." },
          { t: "Depende del orden en que metas los objetos", why: "El orden no cambia el resultado: solo importa qué objetos terminan dentro." },
        ],
      },
      {
        q: `<b>Caso 1:</b> ${it.emoji} <b>no va</b> en la mochila. ¿Qué problema queda por resolver?`,
        options: [
          { t: `Llenar la misma mochila de ${C} kg con los objetos que quedan: ${rest}`, ok: true, why: "Sí: es el mismo problema, pero con un objeto menos." },
          { t: `Llenar una mochila de ${C - it.w} kg con los objetos que quedan`, why: `Si ${it.emoji} no va, no ocupa espacio: siguen libres los ${C} kg.` },
          { t: "Ya no queda nada por decidir", why: "Todavía hay que decidir qué hacer con los demás objetos." },
        ],
      },
      {
        q: `Juega ese subproblema: llena una mochila de <b>${C} kg</b> usando solo ${rest}.`,
        game: (box, done) => new Pack(box, { cap: C, from: 2, goal: skip, onGoal: () => done(`Sin ${it.emoji}, lo mejor es <b>$${skip}</b>.`) }),
      },
      {
        q: `<b>Caso 2:</b> ${it.emoji} <b>sí va</b> en la mochila. ¿Qué problema queda por resolver?`,
        options: [
          { t: `Llenar una mochila de ${C} − ${it.w} = ${C - it.w} kg con los objetos que quedan, y sumar los $${it.v} de ${it.emoji}`, ok: true, why: `Sí: ${it.emoji} ya ocupa ${it.w} kg, así que para el resto quedan ${C - it.w} kg.` },
          { t: `Llenar la mochila de ${C} kg con los objetos que quedan, y sumar $${it.v}`, why: `Así olvidas que ${it.emoji} ya ocupa ${it.w} kg: la mochila terminaría pesando más de ${C} kg.` },
          { t: `Llenar ${C - it.w} kg con todos los objetos, incluido ${it.emoji}`, why: `${it.emoji} ya está dentro: si sigue disponible, podrías meterlo dos veces.` },
        ],
      },
      {
        q: `Juega ese subproblema: llena una mochila de <b>${C - it.w} kg</b> usando solo ${rest}.`,
        game: (box, done) => new Pack(box, { cap: C - it.w, from: 2, goal: take, onGoal: () => done(`Con ${C - it.w} kg lo mejor es <b>$${take}</b>. Sumando ${it.emoji}: $${take} + $${it.v} = <b>$${take + it.v}</b>.`) }),
      },
      {
        q: `Ya resolviste los dos casos. ¿Cuál es el mayor valor para la mochila completa de ${C} kg?`,
        options: [
          { t: `El mejor de los dos casos: max( $${skip} , $${take} + $${it.v} ) = $${best}`, ok: true, why: `¡Eso es! Coincide con lo que lograste en la Etapa A. La mejor mochila se arma con la mejor solución de uno de sus dos subproblemas: eso es la <b>subestructura óptima</b>.` },
          { t: `La suma de los dos casos: $${skip} + $${take} + $${it.v}`, why: "Los dos casos no pueden pasar a la vez: o el objeto va o no va. Hay que elegir uno." },
          { t: `Siempre el caso en que ${it.emoji} va: $${take} + $${it.v}`, why: "Aquí ese caso ganó, pero con otros objetos puede ganar el otro: siempre hay que comparar ambos." },
        ],
      },
      {
        q: `Esto sirve para <b>cualquier</b> objeto i y cualquier capacidad c. Llamemos <b>V(c, i)</b> al mayor valor con <b>c</b> kg libres usando los objetos i, i+1, …, n.
          ¿Cómo se escribe el <b>Caso 1</b> (el objeto i no va)?`,
        options: [
          { t: "V(c, i+1)", ok: true, why: "Misma capacidad, un objeto menos. 🔓 Ahora arma la fórmula completa en la Etapa C." },
          { t: "V(c − wᵢ, i+1)", why: "Si el objeto no va, no ocupa espacio: la capacidad sigue siendo c." },
          { t: "V(c, i)", why: "Ese es el mismo problema que queremos resolver: nunca terminaría." },
        ],
      },
    ];
  },

  assembler(body) {
    const goal = bpBest(BP_CAP, 1).val;
    body.innerHTML = `
      <p>Arrastra (o haz clic y coloca) los bloques. <b>w<sub>i</sub></b> y <b>v<sub>i</sub></b> son el peso y el valor del objeto i.</p>
      <div class="bp-asm"></div>
      <div class="bp-test"></div>`;
    const test = $(".bp-test", body);
    const showBag = async (take, label) => {
      const W = take.reduce((t, i) => t + BP_ITEMS[i - 1].w, 0);
      test.innerHTML = `<div class="bp-testbag ${W > BP_CAP ? "over" : ""}"><div class="pk-zone-lbl">${label}</div><div class="bp-test-items"></div><div class="bp-test-status"></div></div>`;
      const items = $(".bp-test-items", test);
      let w = 0, v = 0;
      for (const i of take) {
        const it = BP_ITEMS[i - 1];
        w += it.w;
        v += it.v;
        items.insertAdjacentHTML("beforeend", `<span class="bp-test-item ${take.filter((x) => x === i).length > 1 ? "dup" : ""}">${it.emoji}</span>`);
        $(".bp-test-status", test).innerHTML = `⚖️ ${w} / ${BP_CAP} kg ${w > BP_CAP ? "💥 ¡se pasa!" : ""}`;
        await sleep(450);
      }
      if (!take.length) $(".bp-test-status", test).innerHTML = "La mochila queda vacía.";
      return { W, V: v };
    };
    new Assembler($(".bp-asm", body), {
      lines: [
        "V(c, i) = max( {a} , {b} )",
        "Caso base: V(c, n+1) = {base} <small>(ya no quedan objetos)</small>",
      ],
      blocks: BP_BLOCKS,
      good: {
        skip: "✅ <b>V(c, i+1)</b>: el objeto i no va; misma capacidad, un objeto menos.",
        take: "✅ <b>V(c − wᵢ, i+1) + vᵢ</b>: el objeto i va; ocupa wᵢ kg, suma vᵢ y se sigue con los demás. (Solo se puede si wᵢ ≤ c).",
        b0: "✅ <b>V(c, n+1) = 0</b>: sin objetos no se gana nada.",
      },
      wrong: async (blk) => {
        const terms = blk.kind === "term" ? ["skip", blk.id] : ["skip", "take"];
        const base = blk.id === "b1" ? 1 : blk.id === "bv" ? BP_ITEMS[BP_ITEMS.length - 1].v : 0;
        const r = bpSimulate(terms, base);
        await showBag(r.take, `🎒 Mochila que arma la fórmula con <b>${blk.txt}</b>`);
        const W = r.take.reduce((t, i) => t + BP_ITEMS[i - 1].w, 0);
        const dup = r.take.find((i, k) => r.take.indexOf(i) !== k);
        await sleep(400);
        return {
          nosub: `❌ <b>V(c, i+1) + vᵢ</b> suma el valor del objeto pero <b>no le resta su peso</b> a la capacidad: la mochila termina pesando <b>${W} kg</b> de ${BP_CAP} 💥 (la fórmula dice $${r.val}).`,
          same: `❌ <b>V(c − wᵢ, i) + vᵢ</b> después de meter el objeto i lo vuelve a ofrecer: ${dup ? `${BP_ITEMS[dup - 1].emoji} entra <b>${r.take.filter((x) => x === dup).length} veces</b>` : "un objeto podría entrar dos veces"}, pero cada reliquia es única (la fórmula dice $${r.val}).`,
          noval: `❌ <b>V(c − wᵢ, i+1)</b> resta el peso pero <b>no suma el valor</b>: meter objetos nunca gana y la fórmula dice $${r.val}.`,
          single: `❌ <b>vᵢ</b> cuenta <b>un solo objeto</b> y se olvida del resto de la mochila (no queda ningún subproblema): dice $${r.val}, pero se puede llegar a $${goal}.`,
          b1: `❌ <b>V(c, n+1) = 1</b>: cuando ya no quedan objetos no se gana nada. Con 1 aparece un <b>$1 fantasma</b> 👻: la fórmula dice $${r.val} en vez de $${goal}.`,
          bv: `❌ <b>V(c, n+1) = vₙ</b>: en n+1 ya no queda ningún objeto. Así se vuelve a contar el valor del último: la fórmula dice $${r.val} en vez de $${goal}.`,
        }[blk.id];
      },
      onDone: async (asm) => {
        const it = BP_ITEMS[0];
        const skip = bpBest(BP_CAP, 2).val, take = bpBest(BP_CAP - it.w, 2).val;
        const r = bpSimulate(["skip", "take"], 0);
        await showBag(r.take, "🎒 Mochila que arma tu fórmula");
        asm.say(`🏆 <b>¡Ejercicio resuelto!</b> Armaste la función de recurrencia:<br>
          <code>V(c, i) = max( V(c, i+1) , V(c − wᵢ, i+1) + vᵢ )</code> si wᵢ ≤ c (si no cabe, solo queda V(c, i+1)), con <code>V(c, n+1) = 0</code>.<br>
          Con los números de la bóveda: V(${BP_CAP}, 1) = max( V(${BP_CAP}, 2) = $${skip} , V(${BP_CAP - it.w}, 2) + $${it.v} = $${take + it.v} ) = <b>$${goal}</b>, lo mismo que encontraste jugando.<br>
          🧠 Al aplicar la fórmula, el mismo estado (c, i) aparece por caminos distintos: guardar cada resultado en una tabla para no recalcularlo es la <b>programación dinámica</b>.
          <br><button class="btn secondary small bp-replay">↺ Jugar otra vez</button>`, "good");
        $(".bp-replay", body).addEventListener("click", () => this.load());
        this.api.solved();
      },
    });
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
          <p><b>Etapa A:</b> alimenta a los gatos jugando. <b>Etapa B:</b> descubre cómo se divide el problema.
          <b>Etapa C:</b> arma la función de recurrencia con bloques.</p>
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

      <section class="card locked" id="cats-d">
        <h3>Etapa B · Descubre la subestructura 🔒</h3>
        <div class="cats-d-body">
          <p class="muted">Se desbloquea cuando alimentes a ${plural(m.G[1], "gato", "gatos")} en la Etapa A.</p>
        </div>
      </section>

      <section class="card cats-b locked" id="cats-b">
        <h3>Etapa C · Arma la función de recurrencia 🔒</h3>
        <div id="cats-b-body">
          <p class="muted">Se desbloquea al terminar la Etapa B.</p>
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
    this.sayA(`${prefix}<br>⭐ <b>¡Lo lograste!</b> Alimentaste a <b>${m.G[1]}</b> ${m.G[1] === 1 ? "gato" : "gatos"}: ningún plan puede hacerlo mejor${m.G[1] < total ? ` (no se puede alimentar a los ${total}: algunos intervalos chocan)` : ""}. 🔓 Se desbloqueó la <b>Etapa B</b>.`, "good");
    this.unlockDeduce();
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
      const hl = [opts.hlCats && opts.hlCats.includes(k) ? "hl" : "", opts.from && r < opts.from ? "out" : ""].join(" ");
      h += `<div class="cat s-${st} ${hl}" style="grid-column:${l} / ${r + 1}; grid-row:${m.laneOf[k] + 1}" title="Gato ${this.catLabel(k)}">
        <span class="cat-face">${face}</span><span class="cat-iv">${this.catLabel(k)}</span>
        ${n > 1 ? `<span class="cat-x">×${n}</span>` : ""}
        ${st === "angry" ? `<span class="cat-bubble">¡Fffff!</span>` : ""}</div>`;
    });
    for (let s = 1; s <= m.n; s++) {
      const mark = opts.marks && opts.marks[s];
      const off = opts.from && s < opts.from;
      const cls = [opts.plates.includes(s) ? "plated" : "", opts.blocked && opts.blocked.includes(s) ? "blocked" : "", mark ? mark[0] : "", off ? "off" : ""].join(" ");
      h += `<button class="stone ${cls}" data-stone="${s}" ${off ? "disabled" : ""} style="grid-column:${s}; grid-row:${m.laneCount + 1}">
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

  /* ---------------- Etapa B: descubrir la subestructura ---------------- */

  unlockDeduce() {
    const d = $("#cats-d", this.root);
    d.classList.remove("locked");
    $("h3", d).textContent = "Etapa B · Descubre la subestructura";
    new Guide($(".cats-d-body", d), this.steps(), () => this.unlockAssembler());
    setTimeout(() => d.scrollIntoView({ behavior: "smooth", block: "start" }), 600);
  },

  unlockAssembler() {
    this.unlocked = true;
    const b = $("#cats-b", this.root);
    b.classList.remove("locked");
    $("h3", b).textContent = "Etapa C · Arma la función de recurrencia";
    this.renderB();
    setTimeout(() => b.scrollIntoView({ behavior: "smooth", block: "start" }), 300);
  },

  /** Preguntas y mini-juegos sobre la piedra 1 que llevan a la recurrencia. */
  steps() {
    const m = this.m, n = m.n;
    const c1 = m.c[1], n1 = m.next[1], G2 = m.G[2], Gn = m.G[n1], G1 = m.G[1];
    const cats1 = m.coverList[1].map((k) => this.catLabel(k)).join(" y ");
    const gatos = (x) => plural(x, "gato", "gatos");
    const steps = [
      {
        q: "Piensa solo en la <b>piedra 1</b>. En cualquier plan, ¿qué puede pasar con ella?",
        options: [
          { t: "Que tenga plato o que no tenga: solo hay dos casos", ok: true, why: "Exacto. No sabemos cuál conviene, así que vamos a revisar los dos casos." },
          { t: "Siempre conviene poner plato en la primera piedra", why: "No siempre: un plato en la piedra 1 puede bloquear piedras que alimentan a más gatos." },
          { t: "Hay que probar todas las combinaciones de platos", why: "Funcionaría, pero son muchísimas. Pensar solo en la piedra 1 divide el problema en dos casos." },
        ],
      },
      {
        q: "<b>Caso 1:</b> la piedra 1 queda <b>sin plato</b>. ¿Qué problema queda por resolver?",
        options: [
          { t: "El mismo juego, pero empezando en la piedra 2", ok: true, why: "Sí: la piedra 1 no cambia nada y el sendero sigue desde la piedra 2." },
          { t: `El mismo juego, pero empezando en la piedra ${n1 === 2 ? 3 : n1}`, why: "Sin plato en la piedra 1 nadie comió todavía: no hay piedras bloqueadas, así que se sigue desde la 2." },
          { t: "Ya no queda nada por resolver", why: "Todavía quedan piedras y gatos por alimentar." },
        ],
      },
      {
        q: `Juega ese subproblema: alimenta a la mayor cantidad de gatos usando solo las piedras <b>2 a ${n}</b>.`,
        game: (box, done) => this.trailGame(box, 2, G2, () => done(`Desde la piedra 2, lo mejor es alimentar a <b>${gatos(G2)}</b>.`)),
      },
      {
        q: "<b>Caso 2:</b> pones un plato en la piedra 1. ¿Cuántos gatos comen ahí y desde qué piedra puedes seguir sin que ninguno coma dos veces?",
        options: [
          { t: `Comen ${gatos(c1)}; se sigue desde la piedra ${n1}`, ok: true, why: `Sí: ${cats1} ${c1 === 1 ? "cubre" : "cubren"} hasta la piedra ${n1 - 1}, así que el siguiente plato va desde la piedra ${n1} (es next(1)).` },
          { t: `Comen ${gatos(c1)}; se sigue desde la piedra 2`, why: n1 > 2 ? `En la piedra 2 está ${cats1}, que ya comió: bufaría 🙀.` : "Aquí coincide, pero en general hay que saltar todas las piedras de los gatos que ya comieron." },
          { t: "Comen todos los gatos y se termina el juego", why: "Solo comen los gatos cuyo intervalo cubre la piedra 1." },
        ],
      },
    ];
    if (n1 <= n) {
      steps.push({
        q: `Juega ese subproblema: usa solo las piedras <b>${n1} a ${n}</b>.`,
        game: (box, done) => this.trailGame(box, n1, Gn, () => done(`Desde la piedra ${n1}, lo mejor es <b>${gatos(Gn)}</b>. Sumando la piedra 1: ${Gn} + ${c1} = <b>${Gn + c1}</b>.`)),
      });
    }
    steps.push(
      {
        q: "Ya resolviste los dos casos. ¿Cuántos gatos, como máximo, se pueden alimentar en todo el sendero?",
        options: [
          { t: `El mejor de los dos casos: max( ${G2} , ${Gn} + ${c1} ) = ${G1}`, ok: true, why: `¡Eso es!${G2 === Gn + c1 ? ` Aquí los dos casos empatan en ${G1}, pero siempre hay que comparar ambos.` : ""} Coincide con lo que lograste en la Etapa A. La mejor solución se arma con la mejor solución de uno de sus subproblemas: eso es la <b>subestructura óptima</b>.` },
          { t: `La suma de los dos casos: ${G2} + ${Gn} + ${c1}`, why: "Los dos casos no pueden pasar a la vez: o hay plato en la piedra 1 o no lo hay." },
          { t: `Siempre el caso con plato: ${Gn} + ${c1}`, why: "Según el sendero, puede ganar cualquiera de los dos casos: hay que compararlos." },
        ],
      },
      {
        q: `Esto sirve para <b>cualquier</b> piedra i. Llamemos <b>G(i)</b> al máximo de gatos que se pueden alimentar usando las piedras i…n.
          ¿Cómo se escribe el <b>Caso 1</b> (sin plato en la piedra i)?`,
        options: [
          { t: "G(i + 1)", ok: true, why: "El mismo juego desde la piedra siguiente. 🔓 Ahora arma la fórmula completa en la Etapa C." },
          { t: "G(next(i))", why: "Sin plato en i no hay piedras bloqueadas: se sigue en i + 1." },
          { t: "G(i)", why: "Ese es el mismo problema que queremos resolver: nunca terminaría." },
        ],
      }
    );
    return steps;
  },

  /** Mini-juego: el sendero recortado desde la piedra "from". */
  trailGame(box, from, goal, done) {
    const m = this.m;
    const plates = new Set();
    let angry = [], locked = false;
    const id = `cats-sub-${++actUid}`;
    box.innerHTML = `<div class="cats-board-wrap"><div id="${id}"></div></div><div class="act-msg"></div>`;
    const msg = box.querySelector(".act-msg");
    const say = (h, k = "") => { msg.className = `act-msg ${k}`; msg.innerHTML = h; };
    const draw = () => {
      const counts = this.feedCounts([...plates]);
      const blocked = [];
      for (let s = from; s <= m.n; s++) if (!plates.has(s) && m.coverList[s].some((k) => counts[k] > 0)) blocked.push(s);
      $(`#${id}`, box).outerHTML = this.boardHTML(id, { plates: [...plates], counts, angry, blocked, from });
      return counts;
    };
    draw();
    say(`⭐ Meta: <b>${plural(goal, "gato", "gatos")}</b>. Las piedras antes de la ${from} quedan fuera del juego.`);
    box.addEventListener("click", (e) => {
      const st = e.target.closest("[data-stone]");
      if (!st || locked) return;
      const s = +st.dataset.stone;
      if (s < from) return;
      if (plates.has(s)) { plates.delete(s); draw(); say(`Quitaste el plato de la piedra ${s}.`); return; }
      const counts = this.feedCounts([...plates]);
      const again = m.coverList[s].filter((k) => counts[k] > 0);
      if (again.length) {
        plates.add(s);
        angry = again;
        locked = true;
        draw();
        say(`🙀 <b>¡Fffff!</b> ${again.map((k) => this.catLabel(k)).join(", ")} ya había comido. Se reinicia…`, "bad");
        setTimeout(() => { plates.clear(); angry = []; locked = false; draw(); say("Jugada reiniciada."); }, 1300);
        return;
      }
      plates.add(s);
      const fed = draw().filter((x) => x === 1).length;
      if (fed === goal) { locked = true; say(`⭐ ¡Lo lograste! ${plural(fed, "gato feliz", "gatos felices")}.`, "good"); done(); }
      else say(`😺 ${plural(fed, "gato feliz", "gatos felices")} de ${goal}.`);
    });
  },

  /* ---------------- Etapa C: ensamblador ---------------- */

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
    summary: "Llena una mochila arrastrando reliquias, juega sus subproblemas y deduce la función de recurrencia.",

    lesson: () => `
      <div class="lesson-grid">
        <article class="card lesson-card">
          <h3>🎒 El problema</h3>
          <p>Tienes una mochila que aguanta un peso máximo y varias reliquias, cada una con su <b>peso</b> y su <b>valor</b>.
          Hay que elegir qué reliquias llevar para conseguir el <b>mayor valor</b> sin pasarse del peso.</p>
          <ul>
            <li>Cada reliquia es única: se lleva una vez o no se lleva.</li>
            <li>No se pueden partir: va completa o no va.</li>
          </ul>
          <p class="muted">Ejemplo: con 11 kg, ¿conviene llevar 🏺 (4 kg, $10) o 🗿 (12 kg, $4)? La estatua ni siquiera cabe.</p>
        </article>
        <article class="card lesson-card">
          <h3>🎮 Cómo es la actividad</h3>
          ${stageTable([
            ["in", "Etapa A", "Llenas la mochila jugando, hasta llegar al mayor valor posible."],
            ["divide", "Etapa B", "Piensas en <b>un solo objeto</b>: o va o no va. Cada caso deja un problema más pequeño, que también juegas."],
            ["combina", "Etapa C", "Con lo que descubriste, armas la <b>función de recurrencia</b> con bloques."],
          ])}
          <p class="note">🧠 La idea clave: en vez de probar todas las combinaciones, se decide <b>un objeto a la vez</b>, y cada decisión deja un <b>subproblema</b> del mismo tipo.</p>
        </article>
      </div>
      ${quizHTML([
        {
          q: "La mochila aguanta 11 kg y llega la 🗿 Estatua (12 kg, $4). ¿Qué puedes hacer con ella?",
          options: ["Solo dejarla fuera", "Llevarla, porque tiene valor", "Partirla por la mitad"],
          correct: 0,
          explain: "Pesa más que toda la capacidad: no cabe, así que solo queda dejarla fuera.",
        },
        {
          q: "Metiste 🏺 (4 kg) en la mochila de 11 kg. ¿Cuánto espacio queda para las demás reliquias?",
          options: ["7 kg", "11 kg", "4 kg"],
          correct: 0,
          explain: "11 − 4 = 7 kg. Elegir el resto es el mismo problema, pero con una mochila de 7 kg.",
        },
      ])}`,

    activity: Backpack,
  },
  {
    id: "gatos",
    num: 4,
    type: "interactive",
    title: "¡Alimenta a los Gatos!",
    subtitle: "Subestructura óptima · Función de recurrencia · Interactivo",
    tags: [{ text: "Programación dinámica" }, { text: "Interactivo", cls: "inter" }, { text: "Media", cls: "medium" }],
    summary: "Pon platos en un sendero de piedras sin sobrealimentar a ningún gato, juega sus subproblemas y deduce la recurrencia.",

    lesson: () => `
      <div class="lesson-grid">
        <article class="card lesson-card">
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
        <article class="card lesson-card">
          <h3>🎮 Cómo es la actividad</h3>
          ${stageTable([
            ["in", "Etapa A", "Pones platos en el sendero hasta alimentar al máximo de gatos."],
            ["divide", "Etapa B", "Piensas en <b>una sola piedra</b>: con plato o sin plato. Cada caso deja un sendero más corto, que también juegas."],
            ["combina", "Etapa C", "Con lo que descubriste, armas la <b>función de recurrencia</b> con bloques."],
          ])}
          <p class="note">🧠 La idea clave: en vez de probar todas las combinaciones de platos, se decide <b>una piedra a la vez</b>, y cada decisión deja un <b>subproblema</b> del mismo tipo.</p>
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
