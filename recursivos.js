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
    motor: { watch: ["salida"] },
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
    motor: { watch: ["movs"] },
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
    motor: { watch: ["salida"] },
  },
];
