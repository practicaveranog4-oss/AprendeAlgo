/* =========================================================
   AprendeAlgo — Catálogo de algoritmos recursivos clásicos
   ---------------------------------------------------------
   En la lección de los ejercicios de recursión, unos botones
   permiten elegir otro algoritmo: se carga su programa en
   bloques de Python y el motor anima cómo se ejecuta.

   Cada algoritmo: { id, name, icon, idea (DIVIDE / RESUELVE /
   COMBINA en una línea), python, examples [{ label, args }],
   defaultIndex, motor (opcional: watch, fmtCall…) }.
   ========================================================= */

const RECURSIVE_CLASSICS = [
  {
    id: "factorial",
    name: "Factorial",
    icon: "❗",
    idea: "<b>n! = n · (n − 1)!</b> · RESUELVE 🎁 <code>factorial(n - 1)</code> y COMBINA multiplicando por <code>n</code>. Caso base: <code>n ≤ 1</code> → 1.",
    python: `def factorial(n):
    if n <= 1:
        return 1
    resto = factorial(n - 1)
    return n * resto`,
    examples: [{ label: "n = 3", args: [3] }, { label: "n = 5", args: [5] }],
    defaultIndex: 1,
    motor: { edge: () => "n − 1" },
  },
  {
    id: "suma",
    name: "Suma de una lista",
    icon: "➕",
    idea: "DIVIDE: el primer número y <b>el resto</b> de la lista · RESUELVE 🎁 <code>suma(L[1:])</code> · COMBINA: <code>primero + resto</code>. Caso base: lista vacía → 0.",
    python: `def suma(L):
    if len(L) == 0:
        return 0
    primero = L[0]
    resto = suma(L[1:])
    return primero + resto`,
    examples: [{ label: "[3, 1, 4]", args: [[3, 1, 4]] }, { label: "[5, 2, 8, 1]", args: [[5, 2, 8, 1]] }],
    defaultIndex: 0,
    motor: { edge: () => "el resto L[1:]" },
  },
  {
    id: "invertir",
    name: "Invertir un texto",
    icon: "🔄",
    idea: "DIVIDE: la primera letra y el resto · RESUELVE 🎁 <code>invertir(s[1:])</code> · COMBINA: pone la primera letra <b>al final</b>. Caso base: 0 o 1 letra.",
    python: `def invertir(s):
    if len(s) <= 1:
        return s
    return invertir(s[1:]) + s[0]`,
    examples: [{ label: "\"hola\"", args: ["hola"] }, { label: "\"recursion\"", args: ["recursion"] }],
    defaultIndex: 0,
    motor: { edge: () => "sin la 1.ª letra" },
  },
  {
    id: "potencia",
    name: "Potencia rápida",
    icon: "⚡",
    idea: "DIVIDE: el exponente a la <b>mitad</b> · RESUELVE 🎁 <code>potencia(b, e // 2)</code> una sola vez · COMBINA: <code>mitad · mitad</code> (· b si e es impar). Solo log₂ e llamadas.",
    python: `def potencia(b, e):
    if e == 0:
        return 1
    mitad = potencia(b, e // 2)
    if e % 2 == 0:
        return mitad * mitad
    return mitad * mitad * b`,
    examples: [{ label: "2¹⁰", args: [2, 10] }, { label: "3⁵", args: [3, 5] }],
    defaultIndex: 0,
    motor: { edge: () => "e // 2" },
  },
  {
    id: "mcd",
    name: "MCD de Euclides",
    icon: "📐",
    idea: "TRANSFORMA: <code>mcd(a, b) = mcd(b, a % b)</code>, un problema más chico con <b>la misma respuesta</b> · no hay que COMBINAR nada. Caso base: <code>b == 0</code> → a.",
    python: `def mcd(a, b):
    if b == 0:
        return a
    return mcd(b, a % b)`,
    examples: [{ label: "mcd(48, 18)", args: [48, 18] }, { label: "mcd(34, 21)", args: [34, 21] }],
    defaultIndex: 0,
    motor: { edge: () => "(b, a % b)" },
  },
  {
    id: "fib",
    name: "Fibonacci",
    icon: "🐇",
    idea: "DIVIDE en <b>dos</b> subproblemas: <code>fib(n - 1)</code> y <code>fib(n - 2)</code> · COMBINA sumándolos. Con 🌀 Rastrear se ve que repite llamadas (por eso conviene la programación dinámica).",
    python: `def fib(n):
    if n < 2:
        return n
    a = fib(n - 1)
    b = fib(n - 2)
    return a + b`,
    examples: [{ label: "n = 4", args: [4] }, { label: "n = 5", args: [5] }],
    defaultIndex: 0,
    motor: { edge: (p, c, k) => (k === 0 ? "n − 1" : "n − 2") },
  },
  {
    id: "buscar",
    name: "Búsqueda binaria",
    icon: "🔍",
    idea: "DIVIDE: mira el elemento del <b>medio</b> y descarta la mitad donde no puede estar · RESUELVE 🎁 solo en la otra mitad. Caso base: lo encontró, o el tramo quedó vacío (−1).",
    python: `def buscar(L, x, ini, fin):
    if ini > fin:
        return -1
    medio = (ini + fin) // 2
    if L[medio] == x:
        return medio
    if L[medio] < x:
        return buscar(L, x, medio + 1, fin)
    return buscar(L, x, ini, medio - 1)`,
    examples: [
      { label: "buscar 9", args: [[1, 3, 5, 7, 9, 11, 13], 9, 0, 6] },
      { label: "buscar 4 (no está)", args: [[1, 3, 5, 7, 9, 11, 13], 4, 0, 6] },
    ],
    defaultIndex: 0,
    motor: {
      // Solo se muestra el tramo de la lista que todavía se está buscando
      fmtCall: (a) => `<span class="dc-in-txt">buscar ${esc(pyRepr(a[1]))} en ${esc(pyRepr(Array.isArray(a[0]) ? a[0].slice(a[2], a[3] + 1) : a[0]))}</span>`,
      fmtNode: (a) => `<span class="mt-fn">buscar ${esc(pyRepr(a[1]))} en el tramo</span>${dataHTML(Array.isArray(a[0]) ? a[0].slice(a[2], a[3] + 1) : [])}<span class="dv-type">lista (posiciones ${a[2]} a ${a[3]})</span>`,
      edge: (p, c) => (c[2] > p[2] ? "mitad derecha" : "mitad izquierda"),
    },
  },
  {
    id: "mergesort",
    name: "MergeSort",
    icon: "🧮",
    idea: "DIVIDE la lista en dos <b>mitades</b> · RESUELVE 🎁 ordenando cada una · COMBINA <b>mezclando</b> las dos listas ordenadas. Caso base: 0 o 1 elemento.",
    python: `def mergesort(A):
    if len(A) <= 1:
        return A
    mitad = len(A) // 2
    izq = mergesort(A[:mitad])
    der = mergesort(A[mitad:])
    salida = []
    i = 0
    j = 0
    while i < len(izq) and j < len(der):
        if izq[i] <= der[j]:
            salida.append(izq[i])
            i += 1
        else:
            salida.append(der[j])
            j += 1
    return salida + izq[i:] + der[j:]`,
    examples: [{ label: "[5, 2, 4, 1]", args: [[5, 2, 4, 1]] }, { label: "[38, 27, 43, 3, 9, 82, 10]", args: [[38, 27, 43, 3, 9, 82, 10]] }],
    defaultIndex: 0,
    motor: { watch: ["salida"], edge: (p, c, k) => (k === 0 ? "mitad izq." : "mitad der.") },
  },
  {
    id: "quicksort",
    name: "QuickSort",
    icon: "🃏",
    idea: "DIVIDE con una <b>partición</b>: elige un pivote y separa los menores y los mayores · RESUELVE 🎁 ordenando cada grupo · COMBINA: <code>menores + [pivote] + mayores</code>. Caso base: 0 o 1 elemento.",
    python: `def quicksort(A):
    if len(A) <= 1:
        return A
    pivote = A[0]
    menores = []
    mayores = []
    for x in A[1:]:
        if x < pivote:
            menores.append(x)
        else:
            mayores.append(x)
    izq = quicksort(menores)
    der = quicksort(mayores)
    return izq + [pivote] + der`,
    examples: [{ label: "[4, 7, 2, 6, 1]", args: [[4, 7, 2, 6, 1]] }, { label: "[27, 38, 12, 39, 16]", args: [[27, 38, 12, 39, 16]] }],
    defaultIndex: 0,
    motor: { edge: (p, c, k) => (k === 0 ? "< pivote" : "≥ pivote") },
  },
  {
    id: "hanoi",
    name: "Torres de Hanoi",
    icon: "🗼",
    idea: "Para mover n discos: RESUELVE 🎁 moviendo n − 1 al poste auxiliar, mueve el disco grande y RESUELVE 🎁 otra vez con los n − 1 · COMBINA juntando los movimientos.",
    python: `def hanoi(n, origen, destino, aux):
    if n == 0:
        return []
    movs = hanoi(n - 1, origen, aux, destino)
    movs.append(origen + "→" + destino)
    return movs + hanoi(n - 1, aux, destino, origen)`,
    examples: [{ label: "2 discos", args: [2, "A", "C", "B"] }, { label: "3 discos", args: [3, "A", "C", "B"] }],
    defaultIndex: 0,
    motor: { watch: ["movs"], edge: (p, c, k) => (k === 0 ? "n−1 al auxiliar" : "n−1 al destino") },
  },
  {
    id: "permutaciones",
    name: "Permutaciones",
    icon: "🔀",
    idea: "Para cada elemento: lo pone <b>primero</b> y RESUELVE 🎁 las permutaciones del resto · COMBINA agregándolo adelante de cada una. Caso base: lista vacía → [[]].",
    python: `def permutaciones(L):
    if len(L) == 0:
        return [[]]
    salida = []
    for i in range(len(L)):
        resto = L[:i] + L[i + 1:]
        for p in permutaciones(resto):
            salida.append([L[i]] + p)
    return salida`,
    examples: [{ label: "[1, 2]", args: [[1, 2]] }, { label: "[1, 2, 3]", args: [[1, 2, 3]] }],
    defaultIndex: 0,
    motor: { watch: ["salida"], edge: (p, c) => `sin ${pyRepr((p[0] || []).find((x) => !(c[0] || []).includes(x)))}` },
  },
];

/* =========================================================
   Construir el árbol paso a paso (Laboratorio)
   ---------------------------------------------------------
   El estudiante parte en la raíz y decide qué hacer con cada
   llamada: ¿es caso base?, ¿cómo se divide?, ¿qué se hace con
   cada parte?, ¿cómo se combina? La primera vez elige entre
   opciones (cada error se explica) y su elección agrega la
   línea de Python correspondiente: el árbol y el algoritmo
   se construyen al mismo tiempo.

   parts(v) → [{ sub: valor } | { direct: valor }]
   join(v, outs) → resultado (outs: lo que entrega cada parte)
   ========================================================= */

const MERGE_CODE = `    salida = []
    i = 0
    j = 0
    while i < len(izq) and j < len(der):
        if izq[i] <= der[j]:
            salida.append(izq[i])
            i += 1
        else:
            salida.append(der[j])
            j += 1
    return salida + izq[i:] + der[j:]`;

function mergeLists(a, b) {
  const out = [];
  let i = 0, j = 0;
  while (i < a.length && j < b.length) out.push(a[i] <= b[j] ? a[i++] : b[j++]);
  return out.concat(a.slice(i), b.slice(j));
}

const BASE_SORT = {
  test: (v) => v.length <= 1,
  value: (v) => v,
  question: "¿Cuándo la lista ya está ordenada sin hacer nada (caso base)?",
  options: [
    { t: "Cuando tiene 0 o 1 elemento", ok: true },
    { t: "Cuando tiene 2 elementos", why: "[5, 2] tiene 2 elementos y no está ordenada." },
    { t: "Cuando el primero es el menor", why: "[1, 5, 2] empieza con el menor y no está ordenada." },
  ],
  code: "    if len(A) <= 1:\n        return A",
};

const TREE_BUILDERS = {
  suma: {
    header: "def suma(L):",
    input: [3, 1, 4],
    base: {
      test: (v) => v.length === 0,
      value: () => 0,
      question: "¿Cuál es el caso base de la suma?",
      options: [
        { t: "La lista vacía: su suma es 0", ok: true },
        { t: "Una lista de un elemento: su suma es 1", why: "La suma de [7] es 7, no 1." },
        { t: "No hay caso base: siempre se suma", why: "Sin caso base la recursión nunca se detiene: se seguiría llamando con listas vacías." },
      ],
      code: "    if len(L) == 0:\n        return 0",
    },
    divide: {
      parts: (v) => [{ direct: v[0] }, { sub: v.slice(1) }],
      edge: () => "el resto",
      directLabel: "primero",
      question: "La lista no está vacía. ¿Cómo la divides?",
      options: [
        { t: "Separar el primer número y el resto de la lista", ok: true },
        { t: "Ordenarla primero", why: "Ordenar no ayuda a sumar y cuesta más trabajo." },
        { t: "Sumar todos con un for", why: "Eso la resuelve sin recursión: buscamos un subproblema más chico del mismo tipo." },
      ],
      code: "    primero = L[0]",
    },
    solve: {
      question: "¿Qué haces con el resto de la lista?",
      options: [
        { t: "Llamar a suma(resto): es el mismo problema, más chico 🎁", ok: true },
        { t: "Sumarlo con un for", why: "Funcionaría, pero no sería recursivo: el resto es una lista, igual que el problema original." },
        { t: "Nada, ya está resuelto", why: "El resto puede tener muchos números: todavía hay que sumarlos." },
      ],
      code: "    resto = suma(L[1:])",
    },
    combine: {
      join: (v, outs) => outs[0] + outs[1],
      question: "¿Cómo juntas el primer número con la suma del resto?",
      options: [
        { t: "primero + resto", ok: true },
        { t: "primero * resto", why: "Con [3, 1, 4]: 3 · 5 = 15, pero la suma es 8." },
        { t: "Devolver solo resto", why: "Se perdería el primer número." },
      ],
      code: "    return primero + resto",
    },
  },

  factorial: {
    header: "def factorial(n):",
    input: 4,
    base: {
      test: (v) => v <= 1,
      value: () => 1,
      question: "¿Cuál es el caso base del factorial?",
      options: [
        { t: "n ≤ 1: el factorial es 1", ok: true },
        { t: "n == 2: el factorial es 2", why: "Si alguien pide factorial(1), nunca llegaría a 2 y no terminaría." },
        { t: "n ≤ 1: el factorial es 0", why: "0! y 1! valen 1. Con 0, todo el producto daría 0." },
      ],
      code: "    if n <= 1:\n        return 1",
    },
    divide: {
      parts: (v) => [{ direct: v }, { sub: v - 1 }],
      edge: () => "n − 1",
      directLabel: "n",
      question: "n! = n · (n − 1)!. ¿Qué subproblema más chico aparece?",
      options: [
        { t: "Separar n y calcular (n − 1)!", ok: true },
        { t: "Partir n por la mitad", why: "4! no es 2! · 2! (= 4): es 24." },
        { t: "Restar 2", why: "Se saltaría números: 4 · 2 = 8, no 24." },
      ],
      code: null,
    },
    solve: {
      question: "¿Cómo calculas (n − 1)!?",
      options: [
        { t: "Llamando a factorial(n - 1) 🎁", ok: true },
        { t: "Devolviendo n − 1", why: "n − 1 no es (n − 1)!: 3 no es 3! = 6." },
        { t: "Con un for", why: "Funcionaría, pero (n − 1)! es el mismo problema, más chico: lo resuelve la misma función." },
      ],
      code: "    resto = factorial(n - 1)",
    },
    combine: {
      join: (v, outs) => outs[0] * outs[1],
      question: "¿Cómo juntas n con (n − 1)!?",
      options: [
        { t: "n * resto", ok: true },
        { t: "n + resto", why: "4 + 6 = 10, pero 4! = 24." },
        { t: "Devolver solo resto", why: "Falta multiplicar por n." },
      ],
      code: "    return n * resto",
    },
  },

  mergesort: {
    header: "def mergesort(A):",
    input: [5, 2, 4, 1],
    base: BASE_SORT,
    divide: {
      parts: (v) => { const m = Math.floor(v.length / 2); return [{ sub: v.slice(0, m) }, { sub: v.slice(m) }]; },
      edge: (k) => (k === 0 ? "mitad izq." : "mitad der."),
      question: "¿Cómo divide MergeSort la lista?",
      options: [
        { t: "Por la mitad: A[:mitad] y A[mitad:]", ok: true },
        { t: "Con una partición: pivote, menores y mayores", why: "Eso lo hace QuickSort. MergeSort no compara al dividir: solo corta por la mitad." },
        { t: "Quitando el primer elemento", why: "Funciona, pero los subproblemas bajan de a uno: el árbol tendría n niveles en vez de log₂ n." },
      ],
      code: "    mitad = len(A) // 2",
    },
    solve: {
      question: "¿Qué haces con cada mitad?",
      options: [
        { t: "Ordenar cada mitad con mergesort 🎁", ok: true },
        { t: "Dejarlas como están", why: "[5, 2] y [4, 1] no están ordenadas." },
        { t: "Ordenarlas con sort()", why: "Eso esconde el trabajo: la idea es que la misma función ordene cada mitad." },
      ],
      code: "    izq = mergesort(A[:mitad])\n    der = mergesort(A[mitad:])",
    },
    combine: {
      join: (v, outs) => mergeLists(outs[0], outs[1]),
      question: "Tienes las dos mitades ordenadas. ¿Cómo las juntas?",
      options: [
        { t: "Mezclarlas: tomar siempre el menor del frente de las dos", ok: true },
        { t: "Pegarlas: izq + der", why: "[2, 5] + [1, 4] = [2, 5, 1, 4]: no queda ordenada." },
        { t: "Intercalarlas de a una", why: "[2, 5] y [1, 4] → [2, 1, 5, 4]: no queda ordenada." },
      ],
      code: MERGE_CODE,
    },
  },

  quicksort: {
    header: "def quicksort(A):",
    input: [4, 7, 2, 6, 1],
    base: BASE_SORT,
    divide: {
      parts: (v) => [{ sub: v.slice(1).filter((x) => x < v[0]) }, { direct: v[0] }, { sub: v.slice(1).filter((x) => x >= v[0]) }],
      edge: (k) => (k === 0 ? "< pivote" : "≥ pivote"),
      directLabel: "pivote",
      question: "¿Cómo divide QuickSort la lista?",
      options: [
        { t: "Partición: el primero es el pivote; los menores a un lado y los mayores al otro", ok: true },
        { t: "Por la mitad, sin mirar los valores", why: "Eso lo hace MergeSort. QuickSort compara con el pivote al dividir, y así después no tiene que mezclar." },
        { t: "Ordenarla primero y luego cortarla", why: "Si ya la ordenaste no hace falta nada más: ¡ese era el problema!" },
      ],
      code: "    pivote = A[0]\n    menores = []\n    mayores = []\n    for x in A[1:]:\n        if x < pivote:\n            menores.append(x)\n        else:\n            mayores.append(x)",
    },
    solve: {
      question: "¿Qué haces con los menores y los mayores?",
      options: [
        { t: "Ordenar cada grupo con quicksort 🎁", ok: true },
        { t: "Ordenar solo los menores", why: "Los mayores tampoco están ordenados: [7, 6]." },
        { t: "Nada: la partición ya los ordena", why: "La partición solo separa: [2, 1] sigue desordenado." },
      ],
      code: "    izq = quicksort(menores)\n    der = quicksort(mayores)",
    },
    combine: {
      join: (v, outs) => [...outs[0], outs[1], ...outs[2]],
      question: "Tienes los menores y los mayores ordenados. ¿Cómo los juntas?",
      options: [
        { t: "menores ordenados + [pivote] + mayores ordenados", ok: true },
        { t: "Mezclarlos como en MergeSort", why: "No hace falta: todos los menores ya van antes que el pivote, y los mayores después." },
        { t: "[pivote] + menores + mayores", why: "El pivote quedaría antes que números más chicos que él." },
      ],
      code: "    return izq + [pivote] + der",
    },
  },
};
