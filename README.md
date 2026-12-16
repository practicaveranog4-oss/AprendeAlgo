# AprendeAlgo

Aplicación web educativa para **aprender a resolver y visualizar problemas de algoritmos**, con foco en recursión, backtracking, programación dinámica, divide y vencerás, análisis de complejidad y problemas NP-difíciles.

Cada ejercicio sigue el mismo camino:

1. **Aprende el algoritmo:** una lección breve explica la técnica que se necesita, con preguntas de comprobación y, en los ejercicios de código, una **animación generada automáticamente a partir del código** de la solución.
2. **Resuelve el ejercicio:** según el tipo de ejercicio, el usuario escribe su propia solución (y ve cómo se arma la animación mientras escribe), o resuelve una **actividad interactiva sin escribir código** que lo guía a deducir la función de recurrencia, a recorrer las fases de divide y vencerás o a provocar el mejor y el peor caso de un algoritmo.

> La pestaña de práctica permanece bloqueada 🔒 hasta que el usuario revisa la lección y pulsa **"Entendido"**. Así se asegura que siempre conozca el algoritmo antes de intentar el ejercicio.

---

## Índice

- [Estado actual del proyecto](#estado-actual-del-proyecto)
- [Cómo ejecutarlo](#cómo-ejecutarlo)
- [Cómo se usa](#cómo-se-usa)
- [Ejercicios incluidos](#ejercicios-incluidos)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Cómo funciona por dentro](#cómo-funciona-por-dentro)
- [Cómo agregar un ejercicio nuevo](#cómo-agregar-un-ejercicio-nuevo)
- [Próximos pasos](#próximos-pasos)

---

## Estado actual del proyecto

**Versión 1.0: Laboratorio de algoritmos recursivos (con un constructor del árbol paso a paso), árbol que dibuja el tipo de dato de cada llamada, vista de Python puro, carrusel de ejercicios recursivos y felicitaciones al aprobar** (sobre la versión 0.9, que pasó los ejercicios 1 y 2 a Python con bloques estilo Scratch y agregó el modo Ocultar recursión). Lo que está hecho:

| Área | Qué incluye |
|---|---|
| Página de inicio | Los 7 ejercicios separados en tablas por categoría (los **Algoritmos recursivos** van en un carrusel que se desliza hacia el lado, con flechas o arrastrando): **Algoritmos recursivos** (caso base + llamada recursiva), **Programación dinámica** (subestructura óptima + función de recurrencia), **Algoritmos iterativos** (bucle invariante + complejidad temporal) y **Problemas NP-difíciles** (trilema: generalidad, exactitud y velocidad), cada una con su conteo de resueltos. Cada tarjeta tiene etiquetas (tema, tipo y dificultad) y estado: *Nuevo*, *Lección vista* o *Resuelto*. Barra de progreso global en la parte superior. |
| Lecciones | Explicación breve de la técnica, tabla de etapas y preguntas rápidas con retroalimentación. Las lecciones de los ejercicios interactivos no muestran la fórmula: el estudiante la deduce jugando. |
| Motor de animaciones | Ejecuta una función recursiva simple, registra cada llamada (lo que recibe y lo que devuelve) y **cada línea que se ejecuta** con el valor de sus variables, y arma solo el **árbol de llamadas** con la plantilla y flechas **DIVIDE**, **RESUELVE** y **COMBINA**. Cada llamada se dibuja con **su tipo de dato** (una lista como casillas, una cadena como letras en fichas, un número como número), cada rama dice qué subproblema es (ej. "⬆ agrega (" o "mitad izq.") y una guía 🌳 explica cómo leer el árbol. Tiene tres modos: **🙈 Ocultar recursión** (solo la llamada principal; las llamadas recursivas quedan en una caja y su resultado se ve como un valor más), **🎁 Confiar** (por defecto: las llamadas recursivas quedan cerradas como una flecha 🎁 que solo entrega su resultado; clic para abrirlas y − para cerrarlas) y **🌀 Rastrear** (se abren todas, en orden de ejecución). Se ve como el diagrama de la plantilla: papel cuadriculado, **Entrada**, cajas de **Salida** alineadas y flechas COMBINA. El panel va ordenado de arriba abajo: modos y controles, barra de pasos, mensaje, animación y, al final, variables y pila de llamadas. Se usa en la lección y en la práctica (con el programa del estudiante, **mientras lo arma**). |
| Python en bloques | En los ejercicios 1 y 2 el algoritmo se escribe en **Python con bloques estilo Scratch** (Blockly): `def`, `if` / `else`, `for`, `while`, `return`, asignaciones, listas (`append`, `extend`, `len`, índices y cortes) y llamadas. Al lado, la animación marca en amarillo el **bloque que se está ejecutando**. Los bloques se traducen línea por línea a JavaScript para ejecutarlos, sin que el estudiante lo vea. |
| Laboratorio de algoritmos recursivos | Apartado para explorar (no es un ejercicio) dentro de la categoría de recursivos, con 11 algoritmos: factorial, suma de una lista, invertir un texto, potencia rápida, MCD de Euclides, Fibonacci, búsqueda binaria, MergeSort, QuickSort, Torres de Hanoi y permutaciones. **🎬 Ver la animación**: bloques y animación con los modos Ocultar recursión, Confiar y Rastrear. **🔨 Construir el árbol paso a paso** (suma, factorial, MergeSort y QuickSort): se parte en la raíz y el estudiante decide en cada llamada si es caso base, cómo dividir (ej. partición en QuickSort), qué hacer con cada parte y cómo combinar; cada error se explica y cada decisión correcta agrega su parte al algoritmo en bloques, así el árbol y el algoritmo se construyen al mismo tiempo. |
| Ver Python | Botón **🐍 Ver Python** en la lección, la práctica y el laboratorio: muestra los mismos bloques como Python puro, con la línea que se está ejecutando resaltada. |
| Práctica con bloques | El estudiante arma su función con bloques de Python (se guardan solos). Botón **📕 Ocultar enunciado** para tener más espacio. La solución de referencia se muestra en Python y se puede cargar en los bloques. |
| Pruebas automáticas | 8 pruebas para el ejercicio 1 y 7 para el ejercicio 2. Al aprobar un ejercicio de algoritmos recursivos aparece una ventana de **felicitaciones** con el avance de la categoría y un botón al siguiente ejercicio. Cada prueba muestra la llamada, el valor esperado y el obtenido. Lo que se imprima con `print` aparece en una consola. |
| Ejercicios interactivos | Ejercicios 3 y 4, en tres etapas: **A** jugar el problema, **B** descubrir la subestructura (preguntas guiadas y mini-juegos con cada subproblema) y **C** armar la recurrencia con bloques. Cada error se explica con una animación. Ejercicio 5: QuickSort con fichas, pivote, caso base, portal recursivo y un árbol de recursión que se puede sabotear. Ejercicio 6: Euclides (invariante con un rectángulo que se corta en cuadrados y complejidad con barras) y búsqueda lineal, conectadas a un osciloscopio que grafica las mediciones contra Ω(1), O(log n), Θ(n) y O(n²). Ejercicio 7 (prueba): Problema del Viajante armado con bloques estilo Scratch; AprendeAlgo analiza el programa, dice qué paradigma se inventó y qué vértices del trilema cumple. |
| Ayudas | 3 pistas por ejercicio de código que se desbloquean de a una. La solución de referencia queda **bloqueada 🔒 hasta ver las 3 pistas** y luego pide confirmación. Botón de pista en la mochila y en los gatos. |
| Entrada personalizada | El usuario puede ejecutar su función con su propia entrada y compararla con el resultado correcto. |
| Seguridad del código del usuario | Se ejecuta en un *Web Worker* con un **límite de 3 segundos**, así un bucle infinito no congela la página. Se detecta el desbordamiento de pila (falta de caso base). |
| Validaciones didácticas | Si a un bloque le falta algo, se marca en rojo. Si las pruebas pasan pero no se detecta una llamada recursiva, aparece un aviso. |
| Progreso | Lección vista, bloques, pistas usadas y ejercicios resueltos se guardan en el navegador (`localStorage`). |
| Diseño | Selector de **modo claro / oscuro** en la barra superior para toda la interfaz (la elección se guarda; la primera vez se usa el tema del sistema). Adaptable a escritorio, tablet y móvil. |

---

## Cómo ejecutarlo

El proyecto es **HTML, CSS y JavaScript puro**: no hay que instalar nada ni compilar.

### Opción 1: Live Server en Visual Studio Code (recomendada)

1. Abre la carpeta `AprendeAlgo` en VS Code.
2. Instala la extensión **Live Server** (autor: Ritwick Dey).
3. Haz clic derecho sobre `index.html` y elige **"Open with Live Server"**.
4. Se abrirá el navegador en una dirección como `http://127.0.0.1:5500`. Al guardar cambios, la página se recarga sola.

### Opción 2: servidor local con Python

Si tienes Python instalado, desde la carpeta del proyecto ejecuta:

```powershell
python -m http.server 5510
```

Luego abre <http://localhost:5510> en el navegador. Para detener el servidor, pulsa `Ctrl + C`.

### Opción 3: abrir el archivo directamente

También puedes hacer doble clic en `index.html`. Debería funcionar en Chrome, Edge y Firefox, pero con un servidor local (opciones 1 o 2) las pruebas automáticas son más fiables, porque algunos navegadores limitan los *Web Workers* en archivos abiertos con `file://`.

### Requisitos

- Un navegador moderno: Chrome, Edge, Firefox o Safari en versiones recientes.
- Los bloques (Blockly) se cargan desde internet en los ejercicios 1, 2 y 7. Sin conexión, los ejercicios 1 y 2 muestran el programa en Python como texto; los demás ejercicios no necesitan internet.

---

## Cómo se usa

1. En la página de inicio, elige un ejercicio de una de las tablas por categoría. Arriba a la derecha puedes cambiar entre **☀️ Claro** y **🌙 Oscuro**.
2. **Paso 1, Aprende el algoritmo:**
   - Lee la explicación.
   - Responde las preguntas rápidas.
   - En los ejercicios de código, usa **"🎬 Animación generada desde el código"**: elige una entrada y usa los controles (▶, ◀, ⏮, ⏭) para recorrer, línea por línea, las llamadas recursivas y ver cómo cambian sus variables.
   - Pulsa **"Entendido, ¡ir al ejercicio!"**.
3. **Paso 2, Resuelve el ejercicio:**
   - **Ejercicios de código (1 y 2):**
     - Lee el enunciado (columna izquierda).
     - Escribe tu solución en el editor (no cambies el nombre de la función). Bajo el editor, **"🎬 Tu código en acción"** muestra la animación de tu código mientras escribes.
     - Pulsa **"▶ Ejecutar pruebas"** o `Ctrl + Enter`.
     - Si te atascas, usa **💡 Pista**. Después de ver las 3 pistas se desbloquea **👁 Ver solución**, como último recurso.
     - Prueba casos propios en **"🧪 Prueba con tu propia entrada"**.
   - **Ejercicios interactivos (3 y 4):** juega la Etapa A, responde las preguntas y juega los mini-juegos de la Etapa B, y arma la fórmula en la Etapa C arrastrando bloques. No hay que escribir código.
   - **Ejercicio 5:** ordena una lista en la mesa (pivote, bandejas, sello o portal recursivo, riel) y luego sabotea el árbol de recursión cambiando la entrada y el pivote.
   - **Ejercicio 6:** corta el rectángulo de Euclides vuelta a vuelta para ver el invariante, mide sus vueltas y busca en los cofres hasta cumplir las misiones de mejor y peor caso; tus mediciones aparecen en el osciloscopio.
   - **Ejercicio 7:** arrastra bloques desde las categorías, engánchalos bajo *al hacer clic en ▶* y pulsa **▶ Ejecutar**; luego revisa el paradigma detectado y el trilema.
   - En las actividades se puede **arrastrar** cada pieza o hacer **clic en la pieza y luego en su destino**.
4. Cuando pasas todas las pruebas o completas la actividad, el ejercicio queda marcado como **✓ Resuelto**.

> Para empezar de cero, borra los datos del sitio en el navegador o ejecuta `localStorage.clear()` en la consola de desarrollador (F12).

---

## Ejercicios incluidos

### Ejercicio 1: Aplanador de arreglos anidados (*Array Flattener*)

- **Técnica:** recursión. Dificultad: fácil.
- **Contexto:** es común recibir de una API listas dentro de otras listas a profundidades desconocidas.
- **Objetivo:** armar con bloques de Python `aplanar(arr)`, una función recursiva que devuelva una lista de un solo nivel.
- **Entrada:** una lista con números enteros y sub-listas anidadas.
- **Salida:** una lista de un solo nivel con todos los números en el mismo orden.

```python
aplanar([1, [2, [3, [4]], 5]])  # → [1, 2, 3, 4, 5]
```

**Lección:** la plantilla aplicada al problema: **DIVIDE** separa el arreglo en sus elementos, cada sub-arreglo se **RESUELVE** con una llamada recursiva (confiando en que devuelve su versión plana), y **COMBINA** junta los resultados en orden. Caso base: el arreglo vacío. Complejidad O(N).

**Animación:** al lado de los bloques de Python, el motor genera el árbol de llamadas de `aplanar` con el diseño de la plantilla: nubes de **Entrada**, números que van **directo**, flechas **DIVIDE** y **COMBINA**, y cajas de **Salida** que se llenan a medida que se ejecuta cada línea. Por ejemplo, con `[1, [2, 3], 4]` se ve que el `1` va directo a la salida, que `[2, 3]` se resuelve en su propia llamada y entrega `[2, 3]`, y que el `4` completa `[1, 2, 3, 4]`.

**Pruebas:** ejemplo del enunciado, varios niveles, arreglo vacío, arreglo ya plano, anidación muy profunda, sub-arreglos vacíos, ceros y negativos, y un caso grande.

### Ejercicio 2: Generador de paréntesis balanceados

- **Técnica:** recursión con *backtracking*. Dificultad: media.
- **Objetivo:** armar con bloques de Python `generar_parentesis(n)`, que genere todas las combinaciones de `n` pares de paréntesis correctamente abiertos y cerrados.
- **Entrada:** un entero `n` (1 ≤ n ≤ 8).
- **Salida:** una lista de textos con todas las combinaciones válidas (el orden no importa).

```python
generar_parentesis(2)
# → ["(())", "()()"]
```

**Lección:** los paréntesis se explican como **caminos de montaña**: cada `(` sube y cada `)` baja; una cadena está balanceada si el camino nunca baja del suelo y termina en él. La receta recursiva tiene solo cuatro reglas: **subir** si quedan subidas (`abiertos < n`), **bajar** si estás sobre el suelo (`cerrados < abiertos`), **confiar** en la llamada recursiva y juntar las listas, y el **caso base** (el camino tiene `2·n` pasos). La función es recursiva por sí misma: `generar_parentesis(n, actual="", abiertos=0, cerrados=0)`.

**Animación:** el motor genera el árbol de llamadas para n = 1 a 3 con la plantilla y el modo 🎁 Confiar. Cada llamada muestra el dibujo del camino construido hasta ese momento, y cada cadena de la salida se dibuja como su camino de montaña.

**Pruebas:** n = 1, 2, 3, 4, 5, 6 y 8 (1430 combinaciones). Se comparan sin importar el orden y se detectan repetidos.

### Ejercicio 3: La Bóveda de la Mochila (interactivo)

- **Técnica:** programación dinámica y subestructura óptima. Dificultad: media.
- **Objetivo:** deducir, jugando, cómo decidir sobre un objeto divide el problema en dos subproblemas, y llegar a la función de recurrencia.
- **Escenario:** una mochila de **11 kg** y cinco reliquias con peso y valor (por ejemplo 4 kg / $10, 12 kg / $4, 2 kg / $2).

**Etapa A, llena la mochila:** el usuario arrastra las reliquias a la mochila (o hace clic en ellas) y puede sacarlas. Un mensaje responde a cada movimiento: si un objeto no cabe, cuánto lleva y cuántos kilos quedan, o que pruebe otra combinación. Termina al llegar al mayor valor posible.

**Etapa B, descubre la subestructura:** preguntas guiadas sobre el primer objeto: solo hay dos casos (va o no va). En cada caso el usuario identifica el problema que queda y **lo juega** en una mochila más pequeña (11 kg sin el objeto, o 7 kg con él). Luego descubre que la respuesta es el mejor de los dos casos y lo escribe con la notación V(c, i).

**Etapa C, arma la recurrencia:** arrastra bloques a las ranuras de `V(c, i) = max( · , · )` y del caso base `V(c, n+1)`. Si usa un bloque incorrecto, se muestra la mochila que armaría esa fórmula: se pasa de peso, mete un objeto dos veces, o queda vacía.

```
V(c, i) = max( V(c, i+1) , V(c − wᵢ, i+1) + vᵢ )      V(c, n+1) = 0
```

### Ejercicio 4: ¡Alimenta a los Gatos! (interactivo)

- **Técnica:** subestructura óptima y función de recurrencia. Dificultad: media.
- **Objetivo:** alimentar al máximo de gatos sin que ninguno coma dos veces, y deducir la recurrencia que lo resuelve.
- **Escenario:** un sendero de piedras `1…n` con gatos flotando sobre intervalos `[l, r]` (por ejemplo [1, 2], [2, 4], [4, 5]). Incluye un segundo escenario más difícil.

**Etapa A, el tablero de piedras:** el usuario pone platos en las piedras. Un plato en `i` alimenta a todos los gatos cuyo intervalo cubre `i`; si un gato come dos veces, **bufa** 🙀 y la jugada se reinicia. Al alimentar en `i`, una barrera 🚧 bloquea las piedras incompatibles y se resalta `next(i)`.

**Etapa B, descubre la subestructura:** preguntas guiadas sobre la piedra 1 (con plato o sin plato). En cada caso el usuario **juega el sendero recortado** que queda (desde la piedra 2, o desde `next(1)`), descubre que la respuesta es el mejor de los dos casos y lo escribe con la notación G(i).

**Etapa C, arma la recurrencia:** arrastra bloques a las ranuras de la ecuación y conecta el caso base `G(n + 1) = 0`. Si coloca un término incorrecto (por ejemplo `G(i + 1) + c(i)`), una animación ejecuta esa fórmula sobre los gatos y muestra cuál terminó sobrealimentado. Con la ecuación completa, la tabla `G` se llena de derecha a izquierda.

```
G(i) = max( G(i + 1) , G(next(i)) + c(i) )      G(n + 1) = 0
```

### Ejercicio 5: El Taller de QuickSort (interactivo)

- **Técnica:** divide y vencerás y árbol de recursión. Dificultad: media.
- **Objetivo:** comprender las tres fases de QuickSort (**Dividir** con pivote, **Resolver** confiando en las llamadas recursivas y **Combinar**), reconocer el caso base (n ≤ 1) y ver cómo la elección del pivote cambia el árbol entre O(n log n) y O(n²).
- **Escenario:** fichas numéricas desordenadas, por ejemplo `[27, 38, 12, 39, 27, 16, 40]` o `[5, 3, 8, 1, 9, 2, 7]`.

**Etapa A, la Mesa de Divide y Vencerás:**
- **Dividir:** el usuario arrastra la 👑 **Corona de Pivote** sobre una ficha (o usa el pivote fijo, el primer elemento) y reparte las demás fichas en la **Sublista Menor** (< pivote) o la **Sublista Mayor** (≥ pivote). Si la suelta en la bandeja equivocada, la ficha rebota con una vibración.
- **Resolver:** cada sublista muestra su tamaño k. Con k ≤ 1 se le pone el ✅ **Sello de Caso Base**; con k > 1 se arrastra al 🌀 **Portal Recursivo** (uno solo, porque las dos mitades se resuelven igual), que la devuelve ordenada (se confía en la llamada recursiva).
- **Combinar:** los tres bloques se encajan en el riel en orden: **[Menor] + [Pivote] + [Mayor]**.

**Etapa B, el Saboteador del Árbol de Recursión:** 8 fichas, entrada **Aleatoria** o **Ya ordenada** y pivote **Primer elemento** o **Elemento central**. El árbol de recursión se dibuja como árbol: cada nodo es una llamada con su pivote y tiene dos hijos (Sublista Menor y Mayor, incluidas las vacías), unidos por aristas. Al lado se muestran la altura, las comparaciones y su comparación con n log₂ n y n². Misiones: un árbol **balanceado** de log₂ n + 1 niveles (O(n log n)) y una **escalera** de n niveles (O(n²)). Termina con preguntas guiadas.

### Ejercicio 6: El Saboteador de Complejidad (interactivo)

- **Técnica:** análisis temporal de algoritmos iterativos. Dificultad: media.
- **Objetivo:** experimentar la diferencia entre mejor caso (**Ω**), peor caso (**O**) y cota ajustada (**Θ**) buscando entradas adversarias.
- **Escenario:** un laboratorio con dos máquinas conectadas a un **osciloscopio asintótico** que grafica cada medición contra las curvas Ω(1), O(log n), Θ(n) y O(n²).

**Reto A, el algoritmo de Euclides (MCD):** A y B (hasta 50) y una vuelta por cada `A, B = B, A % B` hasta que `B = 0`. Se separa en dos partes:
- **El invariante:** el par se dibuja como un rectángulo A × B. Cada vuelta corta los cuadrados de lado B y deja un rectángulo B × (A % B). Una cuadrícula de cuadraditos del tamaño del MCD siempre encaja exacto en lo que queda, y la cadena `mcd(A, B) = mcd(B, A % B) = …` muestra que el MCD no cambia. Misión: cortar hasta `B = 0`.
- **La complejidad:** al medir, unas barras muestran B en cada vuelta y la mitad de B dos vueltas antes (B baja a la mitad al menos cada 2 vueltas). Misiones: el **mejor caso** Ω(1), terminar en 1 vuelta (por ejemplo A = B), y el **peor caso** O(log B), el máximo de vueltas posible (7, por ejemplo con los Fibonacci consecutivos 34 y 21).

**Reto B, Sabotaje a la Búsqueda Lineal:** una fila de n cofres (n entre 1 y 20). El usuario arrastra la 🔑 a un cofre (primero, medio, último) o **fuera del arreglo** y pulsa Buscar; un contador muestra los pasos. Misiones: 3 puntos sobre la **línea plana** Ω(1) y 3 puntos sobre la **pendiente máxima** O(n), con distintos valores de n.

**Conclusión:** preguntas guiadas sobre el invariante de Euclides y sobre cuándo se usa Ω, O y Θ.

### Ejercicio 7: El Viajante y el Trilema (interactivo, de prueba)

- **Técnica:** problemas NP-difíciles; el Problema del Viajante (TSP). Dificultad: prueba.
- **Objetivo:** experimentar el trilema de los problemas NP-difíciles: **Generalidad, Exactitud y Velocidad (elige dos)**.
- **Enunciado:** un mapa con 5 ciudades (a, b, c, d, e) conectadas entre sí, cada ruta con un costo. El usuario arma un algoritmo con bloques para encontrar un tour cerrado que visite todas las ciudades una vez y vuelva al inicio con el menor costo. Al ejecutarlo, AprendeAlgo analiza la estructura del programa y dice qué paradigma se inventó.
- **Mapa de prueba:** sus costos diferencian lo que construyó el usuario: tour óptimo (exacto, recursivo o DP) **23**, búsqueda local 2-opt **24** y voraz (vecino más cercano) **29**.

**Bloques estilo Scratch** (Google Blockly con el diseño *zelos*), por categorías de colores y con campos editables (cuadritos blancos y desplegables):
- **Eventos:** al hacer clic en ▶ empezar en [ciudad].
- **Control:** repetir hasta que / mientras / N veces, para cada ciudad [c] [no visitada / de todas], si / si no, detener esta rama.
- **Movimiento:** ir a la ciudad [ ], ir a la no visitada más cercana, retroceder un paso, cerrar el tour y guardarlo si es el mejor, construir un tour [vecino más cercano / en orden / al azar], intercambiar 2 aristas (2-opt).
- **Operadores:** comparaciones, suma y resta, y / o / no, costo de [ ] a [ ], ¿[ ] ya visitada?
- **Variables:** fijar / cambiar [nombre], ciudad actual, costo del camino actual, mejor costo, ¿todas visitadas?, ¿hubo mejora?
- **Mis Bloques:** definir [nombre] y llamarlo (permite recursión) y el bloque 🧠 memo.

**Al ejecutar:** el recorrido se anima sobre el grafo (camino actual en azul, mejor tour en dorado) y se resalta el bloque que se está ejecutando. Luego aparece el análisis:
- **Paradigma detectado:** backtracking, programación dinámica (memo), ramificación y poda, voraz, búsqueda local 2-opt o solución a medida (tour escrito a mano).
- **Generalidad:** el mismo programa se prueba en un **mapa B** y se compara con su óptimo.
- **Trilema:** un triángulo marca los dos vértices elegidos y el sacrificado, junto con las operaciones aproximadas para 5, 10 y 20 ciudades.

**Misiones:** exacto y general, rápido y general, y exacto y rápido (el tour de costo 23 escrito a mano, que falla en el mapa B). Los ejemplos se desbloquean después de la primera ejecución. Termina con preguntas guiadas.

---

## Estructura del proyecto

```
AprendeAlgo/
├── index.html        # Estructura: inicio, vista de ejercicio, pestañas, animaciones, editor y actividad
├── styles.css        # Estilos (variables de color, componentes, plantilla, responsive)
├── script.js         # Lógica de la aplicación y ejercicios de código (1 y 2)
├── motor.js          # Motor de animaciones a partir del código
├── motor.css         # Estilos del árbol de llamadas
├── bloques.js        # Python en bloques: Python → bloques → JavaScript, línea por línea
├── bloques.css       # Estilos de los bloques de Python y del selector de algoritmos
├── recursivos.js     # Catálogo de algoritmos recursivos clásicos y recetas del constructor del árbol
├── laboratorio.js    # Laboratorio: animación de cada algoritmo y constructor del árbol paso a paso
├── actividades.js    # Ejercicios interactivos sin código (3 y 4)
├── actividades.css   # Estilos de los ejercicios interactivos
├── actividades2.js   # Ejercicios interactivos 5 y 6 (QuickSort y complejidad)
├── actividades2.css  # Estilos de los ejercicios 5 y 6
├── actividades3.js   # Ejercicio 7 de prueba (Viajante con bloques)
├── actividades3.css  # Estilos del ejercicio 7
├── tema.css          # Selector y colores del modo claro / oscuro
├── .gitignore        # Archivos que no se suben al repositorio
└── README.md         # Este documento
```

### Organización de `script.js`

| Sección | Contenido |
|---|---|
| 1. Utilidades | `esc` (escapar HTML), `show` (formatear valores), `highlight` (resaltado de sintaxis), `toast` |
| 2. Progreso | Objeto `Progress`: lee y guarda el avance en `localStorage` |
| 3. Ejecutor de código | `runnerCore`, `runUserCode` (Web Worker con tiempo límite) y `looksRecursive` |
| 4. Visualizaciones | Diagrama de la plantilla (`templateSVG`), tabla de etapas y dibujo de caminos de montaña (`mountainSVG`) |
| 5. Ejercicios | Arreglo `EXERCISES` con la definición completa de cada ejercicio de código |
| 6. Interfaz | Inicio (tablas por categoría), pestañas, animaciones de la lección y de la práctica (en vivo), editor, pistas y solución, pruebas, montaje de las actividades y tema claro / oscuro |
| 7. Enrutador | Navegación por hash: `#/` (inicio) y `#/ejercicio/<id>` |

### Organización de `actividades.js`

| Parte | Contenido |
|---|---|
| Utilidades | `Guide` (preguntas guiadas y mini-juegos paso a paso) y `Assembler` (ensamblador de ecuaciones con bloques) |
| `Pack` y `Backpack` | Ejercicio 3: mini-juego de la mochila (arrastrar y soltar), etapas A, B y C, y simulación de fórmulas incorrectas (`bpSimulate`) |
| `catsModel` y `Cats` | Ejercicio 4: cálculo de `c(i)`, `next(i)` y `G(i)`, tablero de piedras, senderos recortados, ensamblador de la ecuación y animación de fórmulas incorrectas |
| Definición | Agrega los ejercicios 3 y 4 al arreglo `EXERCISES` |

### Organización de `actividades2.js`

| Parte | Contenido |
|---|---|
| `DragKit` | Arrastrar y soltar con alternativa de clic (clic en la pieza y luego en el destino) |
| `qsSplit`, `qsTree`, `qsBuild`, `qsTreeSVG` y `QuickSort` | Ejercicio 5: partición con pivote, altura y comparaciones del árbol, dibujo del árbol de recursión en SVG, mesa de la Etapa A y saboteador de la Etapa B |
| `euclidSteps`, `euclidCuts`, `oscSVG` y `Complexity` | Ejercicio 6: vueltas de Euclides, cortes del rectángulo en cuadrados (invariante), barras de B por vuelta, osciloscopio con curvas teóricas, búsqueda lineal en cofres y preguntas de conclusión |
| Definición | Agrega los ejercicios 5 y 6 al arreglo `EXERCISES` |

### Organización de `actividades3.js`

| Parte | Contenido |
|---|---|
| Datos | Los mapas A y B (matrices de costos), la posición de las ciudades y el cálculo del óptimo |
| `loadBlockly` y `defineTspBlocks` | Carga de Blockly desde CDN solo al abrir el ejercicio y definición de los bloques por categoría, la caja de herramientas y los ejemplos |
| `workspaceToAst` | Convierte los bloques del área de trabajo en un árbol sintáctico propio |
| `simulate` | Interpreta el árbol sobre un mapa (con límite de operaciones y de profundidad) y registra la traza para la animación |
| `analyzeAst`, `classify` y `PARADIGMS` | Detectan la estructura (recursión, memo, poda, vecino más cercano, 2-opt, tour fijo) y el paradigma, con su trilema y crecimiento |
| `Tsp` | La actividad: área de bloques, grafo animado, informe con el trilema, misiones y preguntas |
| Definición | Agrega el ejercicio 7 al arreglo `EXERCISES` |

---

## Cómo funciona por dentro

### Motor de animaciones a partir del código

Las animaciones no están hechas a mano: se generan desde el código.

1. `traceCode` ejecuta el código en un **Web Worker** con tiempo límite. Antes de llamar a la función, la reemplaza por una versión "envuelta" que registra cada llamada: sus argumentos, quién la llamó y lo que devuelve. Como las llamadas recursivas usan el mismo nombre, también pasan por el envoltorio.
2. Además, después de cada instrucción del código se agrega una "sonda" que anota la línea ejecutada y el valor de las variables de esa llamada. Si el código no se puede instrumentar, se siguen solo las llamadas.
3. Con ese registro se arma el **árbol de llamadas** y una lista de eventos (entra una llamada, se ejecuta una línea, devuelve una llamada).
4. `MotorView` dibuja el árbol con la plantilla y lo recorre evento por evento (en modo Confiar se saltan los pasos de las llamadas cerradas): la llamada actual, las que esperan a sus subproblemas, las que responden directo y lo que devuelve cada una. Al lado muestra el código con la línea actual, las variables y la pila de llamadas.
5. Hay límites de llamadas, de pasos y de profundidad: si se superan, se avisa que falta el caso base o que la entrada es muy grande.

### Python en bloques

1. `pyToBlocks` lee un programa de Python (texto) y lo convierte en bloques de Blockly. Así cada ejercicio o algoritmo del catálogo solo se escribe en Python.
2. `pyGen` recorre los bloques y produce **una línea de JavaScript por cada línea de Python**, con funciones de apoyo para que se comporte como Python (`len`, sumar listas, índices negativos, cortes, `range`, `==` entre listas, listas vacías como falso).
3. El motor ejecuta ese JavaScript y avisa qué línea corre; con el mapa de líneas se resalta el bloque correspondiente y los mensajes muestran el código en Python (`True`, `None`, `'texto'`).

Cada ejercicio solo agrega cómo dibujar sus valores (`fmtCall` y `fmtRet`), qué variable seguir dentro de cada llamada (`watch`) cómo dibujar cada elemento de la salida (`fmtItem`, opcional) y, si quiere, `parts` para separar lo que va directo de los subproblemas (ejercicio 1). El estilo plantilla (`"tpl"`) y el modo Confiar son el valor por defecto para cualquier función recursiva; `style: "tree"` deja el árbol simple. En la práctica, la animación se vuelve a generar cada vez que el estudiante deja de escribir.

### Ejecución segura del código del usuario

1. Si el ejercicio lo prohíbe, se revisa que el código no use `.flat()` ni `.flatMap()`.
2. El código se envía a un **Web Worker** creado al momento, que:
   - Crea la función con `new Function` y la busca por su nombre (`aplanar` o `generarParentesis`).
   - Reemplaza `console.log` para capturar lo que se imprime.
   - Ejecuta cada prueba con una **copia** de la entrada.
3. Si no responde en 3 segundos, el Worker se termina y se avisa de un posible bucle infinito.
4. Cada resultado se compara con el esperado. Los esperados se calculan con soluciones de referencia (`refAplanar` y `refParentesis`).

### Ejercicios interactivos

Los ejercicios con `type: "interactive"` no usan el editor: la pestaña de práctica muestra la actividad del ejercicio, que se monta con `activity.mount(contenedor, api)`. Cada actividad calcula internamente la respuesta correcta para validar las jugadas del usuario (la solución óptima, la sublista correcta de cada ficha, el árbol de recursión o el número de vueltas y pasos) y explica cada error. Cuando se completa llama a `api.solved()` para marcar el ejercicio como resuelto.

---

## Cómo agregar un ejercicio nuevo

Basta con agregar un objeto al arreglo `EXERCISES` y su `id` a una categoría de `CATEGORIES` (en `script.js`); si no tiene categoría, aparece en la tabla *Otros ejercicios*. La interfaz (tarjeta, pestañas, editor y pruebas) se genera sola.

```js
{
  id: "mi-ejercicio",            // se usa en la URL: #/ejercicio/mi-ejercicio
  num: 5,
  title: "Título",
  subtitle: "Técnica",
  tags: [{ text: "Programación dinámica" }, { text: "Media", cls: "medium" }],
  summary: "Descripción corta para la tarjeta de inicio.",
  fnName: "nombreDeLaFuncion",   // la función que debe escribir el usuario
  forbidFlat: false,

  lesson: () => `...HTML de la lección...`,
  motor: { examples: [{ label, args }], defaultIndex, fmtCall(args), fmtRet(valor), watch: ["salida"] },   // animación
  statement: `...HTML del enunciado...`,
  starter: `function nombreDeLaFuncion(x) {\n\n}`,
  solution: `...solución de referencia...`,
  hints: ["pista 1", "pista 2", "pista 3"],
  tests: [{ input: ..., expected: ..., label: "descripción" }],
  formatInput: (input) => `nombreDeLaFuncion(${input})`,
  check: (salida, esperado) => true / false,
  reference: (input) => /* resultado correcto */,
  custom: { placeholder, defaultValue, parse(texto) },
}
```

La animación se genera sola desde `solution` (en la lección) y desde el código del estudiante (en la práctica): `motor` solo indica las entradas de ejemplo y cómo dibujar los valores.

Para un ejercicio **interactivo** basta con `id`, `num`, `type: "interactive"`, `title`, `subtitle`, `tags`, `summary`, `lesson` y `activity`, un objeto con el método `mount(contenedor, api)` (ver `Backpack` y `Cats` en `actividades.js`).

---

## Próximos pasos

Ideas para las siguientes etapas:

- [ ] Más ejercicios de **programación dinámica** clásica (Fibonacci con memoización, escaleras, subsecuencia común más larga), con visualización de la **tabla de PD** llenándose celda por celda.
- [ ] Comparar "recursión ingenua" contra "recursión con memoización" en los ejercicios de código (cantidad de llamadas).
- [ ] Editor con resaltado de sintaxis en vivo.
- [ ] Más idiomas para las soluciones (por ejemplo, Python).
- [ ] Agregar un boton que mande directamente al inicio para continuar con el siguiente ejercicio
- [ ] Agregar mas ejercicios
- [ ] Agregar mensajes ya sea de motivacion y/o halagos por realizar el ejercicio correspondiente

---

## Tecnologías

- HTML5, CSS3 (variables, Grid, Flexbox) y JavaScript (ES2020+), sin frameworks. La única librería es Google Blockly, cargada desde CDN en los ejercicios 1, 2 y 7.
- Web Workers para ejecutar el código del usuario de forma aislada.
- SVG para dibujar el diagrama de la plantilla, los caminos de montaña, el árbol de recursión, el rectángulo de Euclides, las barras, el osciloscopio, el grafo del Viajante y el triángulo del trilema.
- Arrastrar y soltar (*drag and drop*) de HTML5 para las actividades interactivas.
- `localStorage` para guardar el progreso.
