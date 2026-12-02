# XWING · combate espacial cenital

## ▶ [Jugar ahora: https://malbot042.github.io/xwing/](https://malbot042.github.io/xwing/)

Shooter espacial 2D con vista cenital, con la misma pantalla CRT plana y fuente pixel que [XENO MARINE](../alien) y [STEEL HORIZON 2D](../mechwarrior-2d). Pilotas cazas y bombarderos de la **Alianza** o del **Imperio** en un espacio infinito. **WASD vuela, el ratón apunta, el botón izquierdo dispara el láser y el derecho, torpedos.**

HTML + JavaScript plano, sin dependencias ni build: abre `index.html` en el navegador (funciona también desde `file://`).

## Flujo

**Menú → hangar → combate.** En el menú eliges modo (↑↓ + Enter, 1 a 4 o clic). En el hangar eliges bando, nave, rival o misión y dificultad, y despegas con Enter. Al terminar, Enter vuelve al hangar y R repite. Las preferencias y los récords se guardan en el navegador.

| Modo | Descripción |
|------|-------------|
| **[1] ENTRENAMIENTO** | Dianas fijas y móviles (T para nuevas, O para armarlas), circuito de 10 anillos con récord (G lo reinicia), torpedos que se recargan y sin muerte. |
| **[2] DUELO 1 VS 1** | Tu caza contra un as enemigo (eliges cuál) al mejor de tres rondas. El as tiene un 15 % más de casco; en difícil apunta como un as. |
| **[3] BATALLA 5 VS 5** | Tu escuadrón (las otras naves de tu bando) contra las cuatro naves del bando contrario más una. Si caes, Enter para pilotar a un compañero vivo. |
| **[4] MISIONES** | Cinco misiones, con textos y objetivos según tu bando. |

## Controles

| Entrada | Acción |
|---------|--------|
| W / S | Acelerar / frenar. Sin tocar nada vuelas a velocidad de crucero; nunca te paras ni vas marcha atrás |
| | En vista cenital la altitud se ajusta sola hacia el blanco o el objetivo. **En vista trasera los controles cambian** (ver abajo) |
| A / D (o ← / →) | Tonel lateral: esquiva rápida hacia ese lado; durante el giro los láseres no te tocan (gasta energía, 1 s de espera) |
| Ratón | El morro gira hacia la mira y la nave va siempre hacia donde apunta. El punto azul delante de la nave marca hacia dónde disparan los cañones ahora mismo |
| Clic izquierdo / J | Láser (gasta energía, se recarga sola) |
| Clic derecho / F | Torpedo, misil o bomba. Con el blanco **blocado** persigue al blanco; sin blocaje sale recto |
| Mayús / Espacio | Turbo: más velocidad y aceleración, menos maniobra; gasta energía |
| R | Fijar el enemigo más cercano a la mira |
| Q / Tab | Siguiente enemigo por distancia |
| E | Fijar a quien te está atacando |
| 1 · 2 · 3 | Órdenes a la escuadra: atacar mi blanco · cubrirme · libre acción |
| V | **Vista trasera** / vista cenital |
| Z / rueda | Zoom (cerca, normal, lejos, muy lejos); en vista trasera, campo de visión (54 a 115 grados) |
| N · C · M | Minimapa · efecto CRT · sonido |
| P / Esc | Pausa (continuar, reiniciar, hangar, menú) |

**Mando:** stick izquierdo acelerar/frenar, LB o B tonel hacia donde empujes el stick, stick derecho apunta, RT láser, LT/RB torpedo, A turbo, X fijar blanco, Y siguiente, Start pausa.

**Blocaje:** el blanco ha de estar a menos de 1700 m y dentro de un cono delante del morro durante casi un segundo (el arco amarillo se completa y la mira pasa a rojo: *BLOCADO*). Contra naves grandes, los torpedos van solos al **generador de escudo** vivo más cercano. El rombo amarillo es el **punto de anticipación**: dispara ahí para acertar a un caza en movimiento.

**Los láseres derriban torpedos y bombas enemigos**: útil para defender la estación o el convoy.

## Panel de mando

Toda la información va en una franja baja en la parte inferior (en las dos vistas); arriba solo quedan los mensajes de radio y los avisos.

| Sección | Qué muestra |
|---------|-------------|
| NAVE | Modelo y derribos; escudo (ES), casco (CA) y energía (EN) con barra y valor; velocidad y TURBO; altitud, velocidad vertical (^ sube, V baja) y posición en la capa de combate (en rojo cerca del techo o del fondo) |
| ARMAS | Láser (cuántos cañones por disparo y luz verde si está listo); torpedos, misiles o bombas que quedan, con la casilla que se recarga llenándose; estado del blocaje; tonel disponible y orden de la escuadra (ATQ, CUB, LIB) |
| RADAR | Contactos alrededor con el morro hacia arriba |
| MAPA | 14 km alrededor, norte arriba, con naves capitales y objetivos. N lo oculta (en pantallas estrechas se oculta solo) |
| BLANCO | Nombre, distancia y altura relativa, aviso TE ATACA, escudo y casco; en naves grandes, generadores o torretas; y la barra de blocaje. Sin blanco, recuerda R, Q y E |
| MISIÓN | Modo o misión y tiempo, objetivos y recuento de aliados y enemigos |

## Vuelo

El vuelo es arcade, como un avión en la atmósfera y no como una nave en el vacío:

- La nave avanza siempre hacia el morro. Sin tocar nada vuela a velocidad de crucero; si sueltas el acelerador tras acelerar o frenar, **planea** y vuelve despacio al crucero.
- El morro tiene **inercia de giro**: entra y sale de las curvas con suavidad en lugar de saltar a la mira.
- Cuanto más despacio vas, más cerrado giras (frena con S para ganar a un enemigo en un giro). Con turbo vas más rápido, pero giras más abierto y derrapas más.
- Los **virajes cerrados cuestan velocidad** y en las curvas la nave **derrapa** un poco hacia fuera.
- Al girar, la nave se inclina.
- **Altitud:** el combate tiene tres dimensiones dentro de una capa de unos ±380 m, con techo y fondo que enderezan la nave. **Subir cuesta velocidad y picar la da** (gravedad arcade). Las naves grandes ocupan de su cubierta hacia abajo: puedes pasar rozando por encima o por debajo de ellas.
- En vista cenital, las naves más altas se ven más grandes y lo que pasa por debajo de una nave capital queda tapado por ella. Los láseres corrigen solos la altura si el blanco está delante; en vista trasera esa ayuda es pequeña y tienes que apuntar tú. El panel muestra tu altitud y la del blanco (^ por encima, V por debajo) y el radar marca con un punto si un contacto está arriba o abajo.

## Vista trasera

Con **V** pasas de la vista cenital a la trasera y vuelves; se recuerda entre partidas. Es el mismo combate en 3D visto desde detrás de tu nave:

- La cámara va detrás y un poco por encima, y sigue a la nave con un ligero retraso: en los virajes y los picados se ve cómo la nave se inclina, gira y se adelanta a la cámara. Cada caza tiene su silueta trasera, con los motores encendidos según el empuje.

- Los cazas se ven en escorzo según su rumbo y según los mires desde arriba o desde abajo (un poco más grandes de lo real para que se distingan), y las naves capitales, como bloques con cubierta, costados, quilla, cúpulas generadoras y torretas.
- Estrellas y planetas al fondo giran con tu rumbo; el polvo espacial cercano da sensación de velocidad.
- **Controles:** el ratón pilota y apunta; el teclado lleva el gas y el alabeo.

  | Entrada | Acción |
  |---------|--------|
  | Ratón | **Pilota:** la nave gira y cabecea hacia el punto de mira, con más fuerza cuanto más lo apartes del morro (con la mira sobre la marca del morro, vuela recta). Es respecto a la nave: ladeada, «arriba» es hacia su techo, así que ladear y tirar hacia arriba da un viraje cerrado, y mantener la mira arriba da un **rizo** completo |
  | | **Apunta:** los cañones disparan hacia la mira dentro de un cono de unos 25 grados alrededor del morro; fuera del cono la mira se vuelve gris y los disparos salen por el borde (cuadradito) |
  | Mira sobre un enemigo | Lo **enfoca** (la mira se pone roja): pasa a ser tu blanco y los cañones apuntan solos a su punto de anticipación |
  | W / S (o ↑ / ↓) | Acelerar / frenar; sin tocar, velocidad de crucero |
  | A / D | **Voltear** la nave sobre su eje (alabeo). Al soltar cerca de la posición derecha, se endereza sola; boca abajo, sigue así hasta que la voltees |
  | ← / → | Tonel de esquiva |
  | Mayús / Espacio | Turbo |
  | Clic izquierdo / derecho | Láser / torpedo, como en cenital |

- Sin mando y cerca del nivel, la nave se nivela sola, planeando. En lo alto de un rizo pierdes velocidad y la recuperas al bajar; puedes volar boca abajo.
- **Recuperar arriba y abajo tras un rizo:** después de medio rizo vas boca abajo y con el rumbo invertido. Voltea con A o D: en cuanto la nave se acerca a la posición derecha, se endereza sola y la cámara, el horizonte y la escala de cabeceo vuelven a su sitio (la maniobra Immelmann: medio rizo y medio tonel para dar la vuelta).
- La marca en forma de W, por delante de la nave, indica hacia dónde apunta el morro.
- El horizonte se inclina un poco en los virajes. Una escala de cabeceo marca la línea de nivel y cada 10 grados, y el altímetro muestra altitud, velocidad vertical y el aviso de techo o fondo de combate.
- R fija el enemigo que se ve más cerca del punto de mira. El blanco lleva corchetes, blocaje y rombo de anticipación como en cenital; si queda fuera de la vista, una flecha en el borde indica hacia qué lado girar.
- Los objetivos se marcan con un rombo y su distancia, o con una flecha si están fuera de la vista. El radar y los paneles van abajo, como en cenital.
- Al caer, la vista pasa a cenital para seguir a tus compañeros.

## Naves

| Alianza | Rol | Casco | Escudo | Secundaria |
|---------|-----|-------|--------|-----------|
| X-WING | caza polivalente, 4 cañones | 100 | 50 | 6 torpedos de fotones |
| A-WING | interceptor, el más rápido | 75 | 35 | 12 misiles de conmoción |
| Y-WING | cazabombardero lento; artillero de cola automático | 150 | 55 | 10 torpedos |
| B-WING | caza de asalto, 3 cañones a la vez | 170 | 80 | 12 torpedos |

| Imperio | Rol | Casco | Escudo | Secundaria |
|---------|-----|-------|--------|-----------|
| TIE/LN | caza de línea, ágil | 127 | — | 4 misiles |
| TIE INTERCEPTOR | 4 cañones, el más rápido | 132 | — | 6 misiles |
| TIE BOMBER | bombardero | 242 | — | 8 bombas de fotones |
| TIE ADVANCED | caza de élite | 150 | 50 | 8 misiles |

- Los escudos absorben el daño primero y se regeneran 5 s después del último impacto.
- Las naves imperiales no tienen escudos (salvo el TIE Advanced), pero tienen más casco, giran un 20 % más y sus láseres pegan más fuerte.
- Los torpedos y las bombas están pensados para naves grandes: a un caza solo le quitan unos 40 puntos.
- **Las armas secundarias se recargan solas y nunca se agotan del todo:** un torpedo de fotones cada 4 s, un misil cada 2,5 s y una bomba cada 5 s, hasta la carga máxima. En el panel, la casilla que se está recargando se va llenando.
- Los cañones **convergen**: todos apuntan al mismo punto, a la distancia del blanco, para que los de las puntas de las alas no pasen a los lados.

## Misiones

| Misión | Objetivo |
|--------|----------|
| PATRULLA | Elimina tres oleadas de cazas. Llegan refuerzos entre oleadas. |
| ESCOLTA | Tres transportes viajan al punto de salto; al menos dos deben llegar. Los bombarderos van a por ellos. |
| ASALTO | Alianza: un **destructor estelar** con dos cúpulas generadoras en la torre. Imperio: una **fragata** (generador en el mástil) y su **corbeta**. Mientras quede un generador, el casco solo recibe el 10 % del daño. La nave lanza cazas. |
| DEFENSA | Resiste 3 minutos: oleadas de bombarderos contra tu estación. |
| RECUPERACIÓN | Recoge cinco contenedores en un campo de asteroides y vuelve al punto de salto. Interceptores te cazan. |

Las misiones completadas se marcan con `*` en el hangar, con tu mejor tiempo.

## Espacio infinito

- El espacio se genera por celdas a medida que vuelas: campos de asteroides según un ruido, nebulosas y planetas lejanos con parallax y tres capas de estrellas.
- Los asteroides grandes se parten en fragmentos al destruirlos y chocar con ellos daña la nave.
- **Radar** (abajo, en el centro): el morro siempre hacia arriba, 2200 m de alcance. Rojo enemigos, azul aliados, cuadros grandes naves capitales, blanco torpedos, gris asteroides y amarillo parpadeante tu blanco.
- **Minimapa** (arriba a la derecha, norte arriba): 14 km alrededor, con naves capitales a escala, objetivos y anillos.
- Flechas en el borde de la pantalla hacia el blanco y los objetivos, con la distancia.

## IA

Los cazas persiguen con anticipación de tiro, hacen pasadas y se apartan al cruzarse, esquivan cuando reciben impactos, rodean asteroides y naves grandes, y usan misiles de vez en cuando. Los bombarderos van a por naves grandes. Tus compañeros vuelan en formación hasta que hay enemigos cerca y obedecen las órdenes 1, 2 y 3. Las torretas de las naves capitales disparan a los cazas a menos de 650 m.

> Para que la dirección de GitHub Pages funcione, Pages debe estar activado en **Settings → Pages → Deploy from a branch → rama `main`, carpeta `/ (root)`**.

## Estructura

```
index.html     arranque (scripts clásicos)
js/core.js     utilidades, pantalla, fuente pixel, audio y música sintetizados, entrada, CRT
js/data.js     cazas, armas secundarias, naves capitales, modos, misiones, dificultad
js/world.js    estado global, asteroides por celdas, partículas y efectos
js/ship.js     vuelo, láseres, torpedos, blocaje, daño, naves capitales y torretas, colisiones
js/ai.js       IA de cazas y bombarderos
js/modes.js    control del jugador, entrenamiento, duelo, 5 vs 5 y misiones
js/render.js   fondo, sprites de las naves, HUD, radar y minimapa
js/cockpit.js  vista trasera: cámara de persecución, proyección 3D, siluetas traseras y HUD
js/ui.js       menú, hangar, pausa y resultado
js/main.js     bucle principal y arranque directo para pruebas
```

## Pruebas

Parámetros de URL para arrancar directamente (útiles con un navegador sin interfaz):

```
index.html?demo=squad&fac=imp&ship=1          # modo (train, duel, squad, mission), bando y nave (0-3)
index.html?demo=mission&mission=2&diff=2      # misión (0-4) y dificultad (0-2)
index.html?demo=duel&rival=3                  # rival del duelo (0-3)
index.html?demo=squad&cockpit=1               # empieza en vista trasera (0 cenital)
index.html?demo=squad&auto=1&warp=3600        # el jugador vuela con la IA y se simulan 60 s
index.html?demo=squad&auto=1&god=1&warp=6000&dump=600   # invulnerable; vuelca el estado en la página
index.html?screen=hangar&mode=mission
```

Proyecto de aficionado sin relación con los titulares de la saga.
