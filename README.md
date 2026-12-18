# AprendeAlgo

Aplicación web educativa para **aprender a resolver y visualizar problemas de algoritmos**. Su centro es **Construir el árbol paso a paso**: el estudiante arma el árbol de recursión de un problema **haciendo las operaciones** (cortar, intercambiar, mezclar, arrastrar monedas u objetos), no eligiendo alternativas.

Cada problema tiene la mecánica más intuitiva para él:

1. **Divide (o decide):** se corta el arreglo con un gesto de tijera, o se arrastra una moneda u objeto al nodo para crear las ramas.
2. **Resuelve:** cada subproblema se resuelve igual, a mano, o se confía en la llamada recursiva (botón **Resolver recursivamente**).
3. **Combina:** se hace la operación a mano (concatenar, mezclar arrastrando el menor entre i y j, escoger la rama con menos monedas o con más valor, o sumar las formas).

> Cada error se explica en el momento y todo queda registrado como un árbol con flechas.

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

**Versión 2.4: el cambio de tema ahora cambia todo el árbol de forma pareja, selector de tema solo con ☀️ y 🌙, y panel de zoom que se puede mover y ocultar** (sobre la versión 2.3, que agregó el botón Ver todo, el zoom hasta 15%, la luz en lo que hay que mover y el logo más chico; la 2.2, que agregó la marca AprendeAlgo, el zoom del árbol y las felicitaciones; la 2.1, que agregó La rana en la escalera, la mochila con libros que obliga a sumar el libro antes de comparar, la nueva versión de Cambio de monedas y botones con texto, y la 2.0, que rehízo la aplicación sobre el código de *Recursión interactiva*, pedido del profesor, con Construir el árbol paso a paso como centro). Tiene un motor común y un archivo corto por problema. La versión 1.0 completa sigue en el historial de git (commit `12b1f72`). Lo que está hecho:

| Área | Qué incluye |
|---|---|
| Constructor del árbol | 7 problemas en una lista **Ejemplo**: Quicksort, Mergesort, Aplanar listas anidadas, Subarreglo máximo, Cambio de monedas (PD), Mochila (PD) y Rana en la escalera (PD). Se elige la entrada (o **Aleatorio**) y se construye el árbol desde la raíz. Cada nodo se selecciona tocándolo. |
| Combinar haciendo la operación | Sin menús de alternativas: en Quicksort y Aplanar se arrastran las partes al resultado en orden; en Mergesort se mezcla arrastrando el menor entre i y j; en Subarreglo máximo se calcula el cruce y se toca el mayor de los tres candidatos; en Monedas se arrastra al nodo de la solución la de menos monedas y se le agrega la moneda de su acción; en la Mochila primero se agrega el libro a la rama en que va y después se escoge la de mayor valor; en la Rana se suman las formas de las ramas. |
| Errores explicados | Cada operación incorrecta se rechaza con una explicación (por ejemplo, "antes de comparar, agrégale el libro a la rama en que va" o "con un salto de 2 la rana se pasaría del último escalón") y el nodo vibra. Botón **Deshacer**. |
| Lecciones | Cada problema muestra **Entrada / Salida / Idea** y una lección desplegable 📖 con **Dividir** (o **Decisión**), **Resolver**, **Combinar** y **Caso base**; Quicksort explica cómo el pivote cambia el árbol, Monedas y Mochila muestran su función de recurrencia y la Rana muestra que es la recurrencia de Fibonacci. |
| Mochila | La mochila de la imagen clásica con los libros alrededor: el libro que toca se arrastra a la mochila (va) o al basurero (se descarta), con el libro sobre la flecha. Para combinar, **primero se agrega el libro a la rama en que va** (sin eso no se puede comparar) y después se escoge la opción de mayor valor. |
| Rana en la escalera | Problema nuevo: ¿de cuántas formas sube la rana n escalones saltando 1 o 2? La rana se arrastra al escalón +1 o +2 y cada salto crea una rama; para combinar se **suman** las formas de las ramas, porque aquí se cuenta en vez de escoger. |
| Botones | Todos los botones tienen texto (por ejemplo **Resolver recursivamente**), sin íconos. |
| Zoom del árbol | Control **Zoom − / + Ver todo** abajo a la izquierda. **Ver todo** aleja el árbol hasta que cabe completo en el ancho de la pantalla (útil en la mochila, que crece mucho); **−** y **+** van de 15% a 150%. El panel se arrastra desde **⠿** (o la palabra Zoom) a cualquier parte de la pantalla, y **Ocultar** lo esconde dejando un botón **🔍 Zoom** para mostrarlo de nuevo. Las flechas y el arrastre funcionan igual con cualquier zoom, y el zoom se guarda. |
| Luz en lo que hay que mover | El libro que toca decidir en la mochila, el libro de la flecha que hay que agregar al combinar y la rana se iluminan con un brillo amarillo y naranja, para encontrarlos rápido aunque el árbol sea grande. |
| Felicitaciones | Al resolver la raíz de un ejercicio aparece una ventana de **¡Felicitaciones!** con la respuesta final, el avance (por ejemplo "Llevas 3 de 7 ejercicios terminados") y un botón al siguiente ejercicio pendiente. |
| Progreso | El árbol de cada ejemplo se guarda en el navegador (`localStorage`); al volver se sigue donde se quedó. Los ejemplos terminados aparecen con ✓ en la lista. |
| Diseño | Marca **AprendeAlgo** con su logo en el encabezado (y en el título de la pestaña). Selector de tema con **☀️** y **🌙** (se guarda; la primera vez se usa el tema del sistema). Al cambiarlo, todo el árbol cambia de una vez, incluidos los resultados ya resueltos. Funciona con mouse y con el dedo. |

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

También puedes hacer doble clic en `index.html`.

### Requisitos

- Un navegador moderno: Chrome, Edge, Firefox o Safari en versiones recientes.
- No necesita internet (solo la tipografía Geist se carga desde Google Fonts; sin conexión se usa la del sistema).

---

## Cómo se usa

1. Elige un problema en la lista **Ejemplo**. Arriba a la derecha puedes cambiar entre modo claro **☀️** y modo oscuro **🌙**.
2. Lee **Entrada / Salida / Idea** y, si quieres, abre **📖 Lección**.
3. Escribe una entrada y pulsa **Empezar**, o usa **Aleatorio**.
4. Construye el árbol desde la raíz, siguiendo el mensaje de arriba y la barra de abajo:
   - **Cortar:** desliza el dedo (o el mouse) de arriba hacia abajo sobre el arreglo, como una tijera.
   - **Arrastrar:** números, partes del resultado, monedas de la bandeja, libros de la mochila o la rana.
   - **Tocar un nodo** lo selecciona; **Resolver recursivamente** (u **Ordenar recursivamente**) confía en la llamada recursiva para ese subproblema.
5. Usa **Ver todo** (abajo a la izquierda) para ver el árbol completo, o **−** y **+** para alejarlo o acercarlo. Si el panel del zoom estorba, muévelo desde **⠿** u ocúltalo. Lo que brilla es lo que hay que arrastrar para seguir.
6. Cuando se resuelve la raíz aparece un mensaje de **felicitaciones** y el ejemplo queda marcado con **✓** en la lista.

> Para empezar de cero, pulsa **Empezar** de nuevo, o borra los datos del sitio en el navegador.

---

## Ejercicios incluidos

| Problema | Divide (o decide) | Caso base | Combina |
|---|---|---|---|
| **Quicksort** | Reorganizar a mano (partición con intercambios, pivote al final) y cortar sobre el pivote. | 0 o 1 elemento. | Arrastrar en orden menores + pivote + mayores. |
| **Mergesort** | Cortar por la mitad con la tijera. | 0 o 1 elemento. | Mezclar arrastrando al resultado el menor entre i y j. |
| **Aplanar listas anidadas** | Cortar la lista en todas sus comas de primer nivel. | Una lista con 0 o 1 número. | Arrastrar los pedazos aplanados en el mismo orden. |
| **Subarreglo máximo** | Cortar por la mitad. | Un solo número. | Tocar dónde empieza y termina el mejor subarreglo que cruza el corte, y luego tocar el mayor entre izquierda, cruce y derecha. |
| **Cambio de monedas (PD)** | ¿Cuál es la última moneda? Se arrastra cada moneda que cabe al nodo; cada una crea la rama M − moneda. Hay que crear todas las del nivel. | Vuelto $0 → ninguna moneda; si ninguna moneda cabe, no se puede. | Arrastrar al nodo de la solución (?) la solución con menos monedas y agregarle la moneda de su acción: 1 + mínimo. |
| **Mochila (PD)** | ¿El libro que toca va o se descarta? Se arrastra a la mochila o al basurero; hay que revisar los dos casos (si no cabe, solo se descarta). | No quedan libros o no queda capacidad → $0. | Primero arrastrar el libro desde la flecha a la rama en que va (suma su valor); después arrastrar la opción de mayor valor al nodo de la solución. |
| **Rana en la escalera (PD)** | ¿El primer salto es de 1 o de 2? Se arrastra la rana al escalón +1 o +2; hay que crear los dos saltos (si falta 1 escalón, solo se salta 1). | Faltan 0 escalones → 1 forma. | Arrastrar el resultado de cada rama a la casilla de suma. |

```
C(0) = 0              C(M) = 1 + mín { C(M − c) : c ≤ M }
V(c, n+1) = 0         V(c, i) = máx( V(c, i+1) , V(c − wᵢ, i+1) + vᵢ )
F(0) = F(1) = 1       F(n) = F(n − 1) + F(n − 2)
```

---

## Estructura del proyecto

```
AprendeAlgo/
├── index.html          # Estructura de la página: marca, tema, ejemplo, lección, entrada, mensaje, árbol, zoom, barra y felicitaciones (los archivos se piden con ?v=versión para que el navegador no use copias viejas)
├── estilos.css         # Estilos (tema claro / oscuro, árbol, flechas, tijera, lección)
├── rv.js               # Motor común: árbol, flechas, gestos, validación, deshacer, lección, tema y progreso
├── problemas/          # Un archivo corto por problema
│   ├── quicksort.js
│   ├── mergesort.js
│   ├── aplanar.js
│   ├── maxsub.js
│   ├── monedas.js
│   ├── mochila.js
│   └── rana.js
├── .gitignore          # Archivos que no se suben al repositorio
└── README.md           # Este documento
```

---

## Cómo funciona por dentro

- **Modelo:** el estado es un árbol de nodos. Cada nodo tiene un `state` (por ejemplo `raw`, `split`, `done` y los estados propios de combinar) y sus hijos en `kids`: otro nodo (`{n}`) o una hoja (`{it}`).
- **Motor (`rv.js`):** dibuja el árbol, traza las flechas en SVG (de cada nodo a sus hijos y de los hijos al resultado combinado), anima el movimiento de cada número y maneja los gestos: **cortar** (un trazo que cruza una fila marcada con `data-cut`) y **arrastrar** (`data-drag` sobre un destino `data-drop`). Cada acción pasa por `attempt`, que guarda el estado anterior para **Deshacer**.
- **Combinar:** cuando todos los hijos de un nodo están resueltos, el motor llama a `toCombine` del problema, que prepara la operación a mano y devuelve la instrucción. Para concatenar (Quicksort y Aplanar) el motor ofrece `RV.cat`. Un problema también puede combinar en el mismo estado `split` con `splitBar` y `readyMsg` (como Monedas).
- **Validación:** cada operación devuelve `RV.msg(...)` si es correcta o `RV.err(...)` con la explicación si no.
- **Progreso, tema y zoom:** el árbol de cada ejemplo se guarda en `localStorage` (clave `recursion-interactiva-v1`), el tema en `recursion-tema` y el zoom en `recursion-zoom`. El zoom usa CSS `zoom` sobre el árbol; las medidas de pantalla se dividen por el zoom para dibujar las flechas y mover lo que se arrastra.
- **Felicitaciones:** `attempt` detecta cuándo la raíz pasa a resuelta y abre la ventana de felicitaciones.

---

## Cómo agregar un ejercicio nuevo

Basta con escribir un archivo corto en `problemas/` y agregarlo a `index.html`. El archivo registra el problema con `RV.def(clave, {...})`:

```js
RV.def("mi-problema", {
  name, title, h1, intro, desc, label, sample,     // textos de la página
  lesson: { pasos: [["Dividir", "..."], ["Resolver", "..."], ["Combinar", "..."], ["Caso base", "..."]], extra: "..." },
  parse(texto), random(), fresh(valor),            // entrada y nodo raíz
  top(n, live, ctx), bottom(n, live, ctx),         // cómo se dibuja cada nodo
  bar(n, esRaiz), act(n, accion),                  // botones de la barra
  cut(n, pos) / onDrag(n, { el, target, moved }),  // cómo se divide o qué decisión genera las ramas
  toCombine(n),                                    // cómo se combina (operación a mano)
  doneRoot, doneSub, selMsg(n),
});
```

Los casos base se marcan al crear el nodo (`base: true`, `state: "done"`). Ver `problemas/monedas.js` como ejemplo completo.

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

- HTML5, CSS3 (variables, `light-dark()`, Flexbox) y JavaScript (ES2020+), sin frameworks ni librerías.
- SVG para las flechas del árbol, la tijera, las monedas, la mochila y los libros.
- Eventos de puntero (*pointer events*) para cortar y arrastrar con mouse o con el dedo.
- `localStorage` para guardar el progreso y el tema.
