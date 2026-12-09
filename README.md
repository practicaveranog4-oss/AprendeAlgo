# AprendeAlgo

Aplicación web educativa para **aprender a resolver y visualizar problemas de algoritmos**, con foco en recursión, backtracking y programación dinámica.

Cada ejercicio sigue el mismo camino:

1. **Aprende el algoritmo:** una lección breve explica la técnica que se necesita, con la plantilla de la solución, preguntas de comprobación y, en los ejercicios de código, una **visualización paso a paso**.
2. **Resuelve el ejercicio:** según el tipo de ejercicio, el usuario escribe su propia solución y la comprueba con **pruebas automáticas**, o resuelve una **actividad interactiva sin escribir código**.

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

**Versión 0.2: plantilla recursiva y ejercicios interactivos.** Lo que está hecho:

| Área | Qué incluye |
|---|---|
| Página de inicio | Tarjetas de los 4 ejercicios con etiquetas (tema, tipo y dificultad) y estado: *Nuevo*, *Lección vista* o *Resuelto*. Barra de progreso global en la parte superior. |
| Lecciones | Explicación breve de la técnica con la **plantilla** Entrada → DIVIDE → RESUELVE → COMBINA → Salida, tabla de etapas y preguntas rápidas con retroalimentación. |
| Visualizador | En los ejercicios de código: modos **🎁 Confiar** (cada llamada recursiva es una caja que entrega su resultado y se puede abrir con un clic) y **🌀 Rastrear** (se abren todas las llamadas en el orden de ejecución). Reproducir y pausar, avanzar y retroceder, barra de pasos, velocidad, abrir y cerrar todo, etapa actual resaltada y código con la línea en ejecución. |
| Editor de código | Números de línea, tecla `Tab` para indentar, sangría automática al pulsar `Enter` y `Ctrl + Enter` para ejecutar. El código se guarda automáticamente. |
| Pruebas automáticas | 8 pruebas para el ejercicio 1 y 7 para el ejercicio 2. Cada prueba muestra la llamada, el valor esperado y el obtenido. Lo que se imprima con `console.log` aparece en una consola. |
| Ejercicios interactivos | Ejercicios 3 y 4: se resuelven arrastrando y haciendo clic sobre objetos, sin código. Muestran la matriz o tabla de PD llenándose y explican cada error con una animación. |
| Ayudas | 3 pistas por ejercicio de código que se desbloquean de a una, y un botón para ver la solución de referencia (pide confirmación). Pista en la actividad de los gatos. |
| Entrada personalizada | El usuario puede ejecutar su función con su propia entrada y compararla con el resultado correcto. |
| Seguridad del código del usuario | Se ejecuta en un *Web Worker* con un **límite de 3 segundos**, así un bucle infinito no congela la página. Se detecta el desbordamiento de pila (falta de caso base). |
| Validaciones didácticas | En el ejercicio 1 se prohíben `.flat()` y `.flatMap()`. Si las pruebas pasan pero no se detecta una llamada recursiva, aparece un aviso. |
| Progreso | Lección vista, código, pistas usadas y ejercicios resueltos se guardan en el navegador (`localStorage`). |
| Diseño | Adaptable a escritorio, tablet y móvil. Sin dependencias externas. |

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
- No necesita conexión a internet.

---

## Cómo se usa

1. En la página de inicio, elige un ejercicio.
2. **Paso 1, Aprende el algoritmo:**
   - Lee la explicación y la plantilla de la solución.
   - Responde las preguntas rápidas.
   - En los ejercicios de código, usa **"👀 La plantilla en acción"**: elige una entrada, cambia entre **🎁 Confiar** y **🌀 Rastrear**, y usa los controles (▶, ◀, ⏮, ⏭) para recorrer el algoritmo. Haz clic en una llamada para abrirla.
   - Pulsa **"Entendido, ¡ir al ejercicio!"**.
3. **Paso 2, Resuelve el ejercicio:**
   - **Ejercicios de código (1 y 2):**
     - Lee el enunciado (columna izquierda).
     - Escribe tu solución en el editor (no cambies el nombre de la función).
     - Pulsa **"▶ Ejecutar pruebas"** o `Ctrl + Enter`.
     - Si te atascas, usa **💡 Pista**. Como último recurso, **👁 Ver solución**.
     - Prueba casos propios en **"🧪 Prueba con tu propia entrada"**.
   - **Ejercicios interactivos (3 y 4):** sigue las indicaciones en pantalla, haciendo clic y arrastrando los objetos. No hay que escribir código.
4. Cuando pasas todas las pruebas o completas la actividad, el ejercicio queda marcado como **✓ Resuelto**.

> Para empezar de cero, borra los datos del sitio en el navegador o ejecuta `localStorage.clear()` en la consola de desarrollador (F12).

---

## Ejercicios incluidos

### Ejercicio 1: Aplanador de arreglos anidados (*Array Flattener*)

- **Técnica:** recursión. Dificultad: fácil.
- **Contexto:** es común recibir de una API listas dentro de otras listas a profundidades desconocidas.
- **Objetivo:** escribir `aplanar(arr)`, una función recursiva que devuelva un arreglo de un solo nivel **sin usar `.flat()`**.
- **Entrada:** un arreglo con números enteros y sub-arreglos anidados.
- **Salida:** un arreglo unidimensional con todos los números en el mismo orden.

```js
aplanar([1, [2, [3, [4]], 5]]);  // → [1, 2, 3, 4, 5]
```

**Lección:** la plantilla aplicada al problema: **DIVIDE** separa el arreglo en sus elementos, cada sub-arreglo se **RESUELVE** con una llamada recursiva (confiando en que devuelve su versión plana), y **COMBINA** junta los resultados en orden. Caso base: el arreglo vacío. Complejidad O(N).

**Visualización:** cada llamada se dibuja como una nube con su entrada; las flechas DIVIDE, RESUELVE y COMBINA conectan la entrada con los subproblemas y con la salida. En modo Confiar las llamadas recursivas quedan cerradas como 🎁; en modo Rastrear se abren todas.

**Pruebas:** ejemplo del enunciado, varios niveles, arreglo vacío, arreglo ya plano, anidación muy profunda, sub-arreglos vacíos, ceros y negativos, y un caso grande.

### Ejercicio 2: Generador de paréntesis balanceados

- **Técnica:** recursión con *backtracking*. Dificultad: media.
- **Objetivo:** escribir `generarParentesis(n)`, que genere todas las combinaciones de `n` pares de paréntesis correctamente abiertos y cerrados.
- **Entrada:** un entero `n` (1 ≤ n ≤ 8).
- **Salida:** un arreglo de strings con todas las combinaciones válidas (el orden no importa).

```js
generarParentesis(3);
// → ["((()))", "(()())", "(())()", "()(())", "()()()"]
```

**Lección:** la plantilla con **TRANSFORMA**: a la cadena parcial se le agrega `"("` (si `abiertos < n`) o `")"` (si `cerrados < abiertos`), cada opción se **RESUELVE** recursivamente y **COMBINA** une las listas de soluciones. Caso base: la cadena tiene longitud `2·n`.

**Conexión con programación dinámica:** la cantidad de combinaciones es el **número de Catalan** C(n). La lección lo calcula con tabulación usando `C(n) = Σ C(i) · C(n−1−i)`, y la tabla sirve para comprobar cuántas soluciones debe devolver la función.

| n | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|---|
| C(n) | 1 | 1 | 2 | 5 | 14 | 42 | 132 | 429 | 1430 |

**Visualización:** el mismo visualizador de la plantilla, para n = 1 a 4. Se ven las llamadas como nubes, las opciones **podadas ✕** y las soluciones que cada llamada devuelve hacia arriba.

**Pruebas:** n = 1, 2, 3, 4, 5, 6 y 8 (1430 combinaciones). Se comparan sin importar el orden y se detectan repetidos.

### Ejercicio 3: La Bóveda de la Mochila (interactivo)

- **Técnica:** programación dinámica y subestructura óptima. Dificultad: media.
- **Objetivo:** entender cómo decidir sobre un objeto reduce el problema a dos subproblemas, y por qué guardar resultados evita recalcular estados.
- **Escenario:** una mochila que aguanta **11 kg** y una cinta transportadora con reliquias etiquetadas con peso y valor (por ejemplo 4 kg / $10, 12 kg / $4, 2 kg / $2).

```
V(c, i) = max( V(c − wᵢ, i+1) + vᵢ , V(c, i+1) )      V(c, n+1) = 0
```

**Actividad:** al hacer clic en el objeto actual se abre el **Espejo de Decisiones**: dos mochilas fantasma.

- **Incluir:** si el objeto cabe, la barra de capacidad baja a `c − wᵢ` y una **caja fuerte sellada** muestra el valor óptimo ya resuelto `V(c − wᵢ, i+1)` más `vᵢ`.
- **Omitir:** el objeto va a la bandeja gris, la capacidad se mantiene y la caja fuerte muestra `V(c, i+1)`.

El usuario arrastra al **pedestal** la mochila que gana más; si elige la peor, se le explica por qué. Cada decisión ilumina su celda en la **matriz de estados (c, i)**, y cuando un estado guardado se vuelve a necesitar, su celda lanza un **rayo de energía ⚡ O(1)**. Al final se compara la cantidad de estados calculados con las llamadas que haría la recursión sin memoria.

### Ejercicio 4: ¡Alimenta a los Gatos! (interactivo)

- **Técnica:** subestructura óptima y función de recurrencia. Dificultad: media.
- **Objetivo:** alimentar al máximo de gatos sin que ninguno coma dos veces, y construir la recurrencia que lo resuelve.
- **Escenario:** un sendero de piedras `1…n` con gatos flotando sobre intervalos `[l, r]` (por ejemplo [1, 2], [2, 4], [4, 5]). Incluye un segundo escenario más difícil.

```
G(i) = max( G(i + 1) , G(next(i)) + c(i) )      G(n + 1) = 0
```

**Etapa A, el tablero de piedras:** el usuario pone platos en las piedras. Un plato en `i` alimenta a todos los gatos cuyo intervalo cubre `i`; si un gato come dos veces, **bufa** 🙀 y la jugada se reinicia. Al alimentar en `i`, una barrera 🚧 bloquea las piedras incompatibles y se resalta `next(i)`, donde empieza el subproblema independiente, frente a la opción de saltar a `i + 1`.

**Etapa B, el ensamblador magnético:** con los dos subproblemas resaltados, el usuario arrastra bloques de rompecabezas a las ranuras de la ecuación y conecta el caso base `G(n + 1) = 0`. Si coloca un término incorrecto (por ejemplo `G(i + 1) + c(i)`), una animación ejecuta esa fórmula sobre los gatos y muestra cuál terminó sobrealimentado. Con la ecuación completa, la tabla `G` se llena de derecha a izquierda y se reconstruye el mejor plan.

---

## Estructura del proyecto

```
AprendeAlgo/
├── index.html        # Estructura: inicio, vista de ejercicio, pestañas, visualizador, editor y actividad
├── styles.css        # Estilos (variables de color, componentes, plantilla, visualizador, responsive)
├── script.js         # Lógica de la aplicación y ejercicios de código (1 y 2)
├── actividades.js    # Ejercicios interactivos sin código (3 y 4)
├── actividades.css   # Estilos de los ejercicios interactivos
├── .gitignore        # Archivos que no se suben al repositorio
└── README.md         # Este documento
```

### Organización de `script.js`

| Sección | Contenido |
|---|---|
| 1. Utilidades | `esc` (escapar HTML), `show` (formatear valores), `highlight` (resaltado de sintaxis), `toast` |
| 2. Progreso | Objeto `Progress`: lee y guarda el avance en `localStorage` |
| 3. Ejecutor de código | `runnerCore`, `runUserCode` (Web Worker con tiempo límite) y `looksRecursive` |
| 4. Visualizaciones | Diagrama de la plantilla (`templateSVG`), motor del visualizador (`dcLoad`, `dcRender`, `dcDrawLinks`…) y las especificaciones `FlattenSpec` y `ParenSpec` |
| 5. Ejercicios | Arreglo `EXERCISES` con la definición completa de cada ejercicio de código |
| 6. Interfaz | Inicio, pestañas, controles del visualizador, lección, editor, pruebas y montaje de las actividades |
| 7. Enrutador | Navegación por hash: `#/` (inicio) y `#/ejercicio/<id>` |

### Organización de `actividades.js`

| Parte | Contenido |
|---|---|
| Utilidades | `energyRay` (rayo de reutilización entre dos elementos) |
| `Vault` | Ejercicio 3: PD con memoria `V(c, i)`, espejo de decisiones, pedestal y matriz de estados |
| `catsModel` y `Cats` | Ejercicio 4: cálculo de `c(i)`, `next(i)` y `G(i)`, tablero de piedras, ensamblador de la ecuación y animación de fórmulas incorrectas |
| Definición | Agrega los ejercicios 3 y 4 al arreglo `EXERCISES` |

---

## Cómo funciona por dentro

### Visualizaciones basadas en "pasos"

El visualizador de los ejercicios de código construye un **árbol de llamadas** a partir de la entrada y una lista de pasos:

- Cada ejercicio define una especificación (`FlattenSpec` o `ParenSpec`) que indica cómo **dividir** una entrada, cuál es el **caso base**, cómo **combinar** los resultados, las líneas del código y los mensajes de cada etapa.
- `dcLoad(spec, entrada)` arma el árbol y genera los pasos según el modo: en **Confiar** solo se recorre la llamada principal; en **Rastrear** se recorren todas en orden de ejecución.
- Cada paso indica la etapa (DIVIDE, RESUELVE, COMBINA o caso base), la línea de código resaltada y un mensaje.
- `dcRender` dibuja las llamadas como nubes y `dcDrawLinks` dibuja encima, en SVG, las flechas que las conectan.

Como los pasos se guardan, se puede ir hacia atrás y moverse con la barra sin volver a ejecutar el algoritmo. Las llamadas que el usuario abre o cierra con un clic se vuelven a aplicar en cada paso.

### Ejecución segura del código del usuario

1. Si el ejercicio lo prohíbe, se revisa que el código no use `.flat()` ni `.flatMap()`.
2. El código se envía a un **Web Worker** creado al momento, que:
   - Crea la función con `new Function` y la busca por su nombre (`aplanar` o `generarParentesis`).
   - Reemplaza `console.log` para capturar lo que se imprime.
   - Ejecuta cada prueba con una **copia** de la entrada.
3. Si no responde en 3 segundos, el Worker se termina y se avisa de un posible bucle infinito.
4. Cada resultado se compara con el esperado. Los esperados se calculan con soluciones de referencia (`refAplanar` y `refParentesis`).

### Ejercicios interactivos

Los ejercicios con `type: "interactive"` no usan el editor: la pestaña de práctica muestra la actividad del ejercicio, que se monta con `activity.mount(contenedor, api)`. Cada actividad calcula internamente la solución óptima con programación dinámica para validar las decisiones del usuario, y cuando se completa llama a `api.solved()` para marcar el ejercicio como resuelto.

---

## Cómo agregar un ejercicio nuevo

Basta con agregar un objeto al arreglo `EXERCISES`. La interfaz (tarjeta, pestañas, editor y pruebas) se genera sola.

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
  viz: { spec, inputHTML, bind(root, run), read() },   // visualizador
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

La especificación del visualizador (`spec`) sigue el formato de `FlattenSpec` y `ParenSpec`.

Para un ejercicio **interactivo** basta con `id`, `num`, `type: "interactive"`, `title`, `subtitle`, `tags`, `summary`, `lesson` y `activity`, un objeto con el método `mount(contenedor, api)` (ver `Vault` y `Cats` en `actividades.js`).

---

## Próximos pasos

Ideas para las siguientes etapas:

- [ ] Más ejercicios de **programación dinámica** clásica (Fibonacci con memoización, escaleras, subsecuencia común más larga), con visualización de la **tabla de PD** llenándose celda por celda.
- [ ] Comparar "recursión ingenua" contra "recursión con memoización" en los ejercicios de código (cantidad de llamadas).
- [ ] Editor con resaltado de sintaxis en vivo.
- [ ] Más idiomas para las soluciones (por ejemplo, Python).
- [ ] Modo oscuro.
- [ ] Configurar las pistas para que solamente aparezcan luego de acabar todas las pistas
- [ ] Agregar un boton que mande directamente al inicio para continuar con el siguiente ejercicio
- [ ] Agregar mas ejercicios
- [ ] Agregar mensajes ya sea de motivacion y/o halagos por realizar el ejercicio correspondiente

---

## Tecnologías

- HTML5, CSS3 (variables, Grid, Flexbox) y JavaScript (ES2020+), sin frameworks ni librerías.
- Web Workers para ejecutar el código del usuario de forma aislada.
- SVG para dibujar el diagrama de la plantilla, las flechas del visualizador y los rayos de reutilización.
- Arrastrar y soltar (*drag and drop*) de HTML5 para las actividades interactivas.
- `localStorage` para guardar el progreso.
