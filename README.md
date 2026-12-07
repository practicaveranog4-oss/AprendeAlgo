# AprendeAlgo

Aplicación web educativa para **aprender a resolver y visualizar problemas de algoritmos**, con foco en recursión, backtracking y programación dinámica.

Cada ejercicio sigue el mismo camino:

1. **Aprende el algoritmo:** una lección breve explica la técnica que se necesita, con pseudocódigo, una pregunta de comprobación y una **visualización paso a paso**.
2. **Resuelve el ejercicio:** el usuario escribe su propia solución en un editor y la comprueba con **pruebas automáticas**.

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

**Versión 0.1: primer avance funcional.** Lo que está hecho:

| Área | Qué incluye |
|---|---|
| Página de inicio | Tarjetas de los ejercicios con etiquetas (tema y dificultad) y estado: *Nuevo*, *Lección vista* o *Resuelto*. Barra de progreso global en la parte superior. |
| Lecciones | Explicación breve de la técnica, pseudocódigo resaltado, consejos de JavaScript y una pregunta rápida con retroalimentación. |
| Visualizador | Reproductor paso a paso: reproducir y pausar, avanzar y retroceder, ir al inicio o al final, barra para moverse entre pasos y control de velocidad. Cada paso trae un mensaje que explica qué ocurre. |
| Editor de código | Números de línea, tecla `Tab` para indentar, sangría automática al pulsar `Enter` y `Ctrl + Enter` para ejecutar. El código se guarda automáticamente. |
| Pruebas automáticas | 8 pruebas para el ejercicio 1 y 7 para el ejercicio 2. Cada prueba muestra la llamada, el valor esperado y el obtenido. Lo que se imprima con `console.log` aparece en una consola. |
| Ayudas | 3 pistas por ejercicio que se desbloquean de a una, y un botón para ver la solución de referencia (pide confirmación). |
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
   - Lee la explicación y el pseudocódigo.
   - Responde la pregunta rápida.
   - En **"Míralo funcionar paso a paso"**, elige una entrada y usa los controles (▶, ◀, ⏮, ⏭) para recorrer el algoritmo.
   - Pulsa **"Entendido, ¡ir al ejercicio!"**.
3. **Paso 2, Resuelve el ejercicio:**
   - Lee el enunciado (columna izquierda).
   - Escribe tu solución en el editor (no cambies el nombre de la función).
   - Pulsa **"▶ Ejecutar pruebas"** o `Ctrl + Enter`.
   - Si te atascas, usa **💡 Pista**. Como último recurso, **👁 Ver solución**.
   - Prueba casos propios en **"🧪 Prueba con tu propia entrada"**.
4. Cuando pasas todas las pruebas, el ejercicio queda marcado como **✓ Resuelto**.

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

**Lección:** caso base y caso recursivo, la pila de llamadas, y la idea de "cajas dentro de cajas". Complejidad O(N).

**Visualización:** el arreglo se dibuja con corchetes de un color por nivel de anidación. Se resalta el elemento que se procesa y se muestra la **pila de llamadas**, con el `resultado` parcial de cada llamada. Así se ve cómo cada sub-arreglo se aplana y se devuelve a quien lo llamó.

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

**Lección:** elegir, explorar y retroceder. Las dos reglas de poda (`"("` si `abiertos < n`; `")"` si `cerrados < abiertos`) y el caso base (longitud `2·n`).

**Conexión con programación dinámica:** la cantidad de combinaciones es el **número de Catalan** C(n). La lección lo calcula con tabulación usando `C(n) = Σ C(i) · C(n−1−i)`, y la tabla sirve para comprobar cuántas soluciones debe devolver la función.

| n | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|---|
| C(n) | 1 | 1 | 2 | 5 | 14 | 42 | 132 | 429 | 1430 |

**Visualización:** se dibuja el **árbol de decisiones** para n = 1 a 4, recorrido en profundidad. Se ven el estado actual, el camino desde la raíz, las **ramas podadas ✕** (se pueden ocultar) y las soluciones a medida que se encuentran.

**Pruebas:** n = 1, 2, 3, 4, 5, 6 y 8 (1430 combinaciones). Se comparan sin importar el orden y se detectan repetidos.

---

## Estructura del proyecto

```
AprendeAlgo/
├── index.html      # Estructura: inicio, vista de ejercicio, pestañas, visualizador y editor
├── styles.css      # Estilos (variables de color, componentes, visualizaciones, responsive)
├── script.js       # Toda la lógica de la aplicación
├── .gitignore      # Archivos que no se suben al repositorio
└── README.md       # Este documento
```

### Organización de `script.js`

| Sección | Contenido |
|---|---|
| 1. Utilidades | `esc` (escapar HTML), `show` (formatear valores), `highlight` (resaltado de sintaxis), `toast` |
| 2. Progreso | Objeto `Progress`: lee y guarda el avance en `localStorage` |
| 3. Ejecutor de código | `runnerCore`, `runUserCode` (Web Worker con tiempo límite) y `looksRecursive` |
| 4. Visualizaciones | `FlattenViz` (aplanador) y `ParenViz` (árbol de paréntesis) |
| 5. Ejercicios | Arreglo `EXERCISES` con la definición completa de cada ejercicio |
| 6. Interfaz | Inicio, pestañas, reproductor de pasos (`Player`), lección, editor y pruebas |
| 7. Enrutador | Navegación por hash: `#/` (inicio) y `#/ejercicio/<id>` |

---

## Cómo funciona por dentro

### Visualizaciones basadas en "pasos"

Cada visualización tiene tres funciones:

- `buildSteps(entrada)`: ejecuta una versión **instrumentada** del algoritmo y guarda una "foto" del estado en cada momento importante (llamada, número agregado, retorno, poda, backtracking…), junto con un mensaje explicativo.
- `setup(escenario, entrada)`: dibuja la estructura fija (el arreglo, o el árbol completo en SVG).
- `render(paso, escenario)`: actualiza clases y paneles para mostrar un paso concreto.

El objeto `Player` solo avanza o retrocede por el arreglo de pasos. Por eso se puede ir hacia atrás y moverse con la barra sin volver a ejecutar el algoritmo.

### Ejecución segura del código del usuario

1. Si el ejercicio lo prohíbe, se revisa que el código no use `.flat()` ni `.flatMap()`.
2. El código se envía a un **Web Worker** creado al momento, que:
   - Crea la función con `new Function` y la busca por su nombre (`aplanar` o `generarParentesis`).
   - Reemplaza `console.log` para capturar lo que se imprime.
   - Ejecuta cada prueba con una **copia** de la entrada.
3. Si no responde en 3 segundos, el Worker se termina y se avisa de un posible bucle infinito.
4. Cada resultado se compara con el esperado. Los esperados se calculan con soluciones de referencia (`refAplanar` y `refParentesis`).

---

## Cómo agregar un ejercicio nuevo

Basta con agregar un objeto al arreglo `EXERCISES` en `script.js`. La interfaz (tarjeta, pestañas, editor y pruebas) se genera sola.

```js
{
  id: "mi-ejercicio",            // se usa en la URL: #/ejercicio/mi-ejercicio
  num: 3,
  title: "Título",
  subtitle: "Técnica",
  tags: [{ text: "Programación dinámica" }, { text: "Media", cls: "medium" }],
  summary: "Descripción corta para la tarjeta de inicio.",
  fnName: "nombreDeLaFuncion",   // la función que debe escribir el usuario
  forbidFlat: false,

  lesson: () => `...HTML de la lección...`,
  viz: { engine, inputHTML, bind(root, run), read() },   // visualizador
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

El motor de visualización (`engine`) debe implementar `buildSteps`, `setup` y `render` (ver `FlattenViz` y `ParenViz` como ejemplo).

---

## Próximos pasos

Ideas para las siguientes etapas:

- [ ] Ejercicios de **programación dinámica** clásica (Fibonacci con memoización, escaleras, mochila, subsecuencia común más larga), con visualización de la **tabla de PD** llenándose celda por celda.
- [ ] Comparar "recursión ingenua" contra "recursión con memoización" (cantidad de llamadas).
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
- SVG para dibujar el árbol de backtracking.
- `localStorage` para guardar el progreso.
