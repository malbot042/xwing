# XWING · combate espacial en 3D

## ▶ [Jugar ahora: https://malbot042.github.io/xwing/](https://malbot042.github.io/xwing/)

Combate espacial en 3D visto desde detrás de tu nave, con la misma pantalla CRT y fuente pixel que [XENO MARINE](../alien) y [STEEL HORIZON 2D](../mechwarrior-2d). Pilotas cazas y bombarderos de la **Alianza** o del **Imperio** en un espacio infinito. **El ratón pilota y apunta, W/S aceleran y frenan, A/D voltean la nave, el botón izquierdo dispara el láser y el derecho, torpedos de fotones.**

HTML + JavaScript plano, sin dependencias ni build: abre `index.html` en el navegador (funciona también desde `file://`).

## Flujo

**Menú → hangar → combate.** En el menú eliges modo (↑↓ + Enter, 1 a 4 o clic) u opciones (5). En el hangar eliges bando, nave, rival o misión y dificultad, y despegas con Enter. Al terminar, Enter vuelve al hangar y R repite. Las preferencias y los récords se guardan en el navegador.

| Modo | Descripción |
|------|-------------|
| **[1] ENTRENAMIENTO** | Dianas fijas y móviles (T para nuevas, O para armarlas), circuito de 10 anillos con récord (G lo reinicia), torpedos que se recargan y sin muerte. |
| **[2] DUELO 1 VS 1** | Tu caza contra un as enemigo (eliges cuál) al mejor de tres rondas. El as tiene un 15 % más de casco; en difícil apunta como un as. |
| **[3] BATALLA 5 VS 5** | Tu escuadrón (las otras naves de tu bando) contra las cuatro naves del bando contrario más una. Si caes, Enter para pilotar a un compañero vivo. |
| **[4] MISIONES** | Cinco misiones, con textos y objetivos según tu bando. |

## Opciones

En el menú principal (**[5] OPCIONES**) o desde la pausa: **música** y **efectos** con volúmenes separados (0 a 10), sonido sí/no (también con M), efecto CRT (no, suave, fuerte), campo de visión, resolución (cerca, normal, lejos, muy lejos) y mapa del panel. Flechas o WASD para elegir y cambiar; con el ratón, clic en la mitad izquierda de la fila baja y en la derecha sube. Se guardan en el navegador.

## Controles

| Entrada | Acción |
|---------|--------|
| Ratón | **Pilota:** la nave gira y cabecea hacia el punto de mira, con más fuerza cuanto más lo apartes del morro (con la mira sobre la marca del morro, vuela recta). Es respecto a la nave: ladeada, «arriba» es hacia su techo, así que ladear y tirar hacia arriba da un viraje cerrado, y mantener la mira arriba da un **rizo** completo |
| | **Apunta:** los cañones disparan hacia la mira dentro de un cono de unos 25 grados alrededor del morro; fuera del cono la mira se vuelve gris y los disparos salen por el borde (cuadradito) |
| Mira sobre un enemigo | Lo **enfoca** (la mira se pone roja): pasa a ser tu blanco y los cañones apuntan solos a su punto de anticipación |
| W / S (o ↑ / ↓) | Acelerar / frenar. Sin tocar nada vuelas a velocidad de crucero; nunca te paras ni vas marcha atrás |
| A / D | **Voltear** la nave sobre su eje (alabeo). Al soltar cerca de la posición derecha, se endereza sola; boca abajo, sigue así hasta que la voltees |
| ← / → | Tonel de esquiva: durante el giro los láseres no te tocan (gasta energía, 1 s de espera) |
| Clic izquierdo / J | Láser (gasta energía, se recarga sola) |
| Clic derecho / F | Torpedo de fotones (o bomba). Con el blanco **blocado** lo persigue; sin blocaje sale recto. Se recargan solos |
| Mayús / Espacio | Turbo: más velocidad y aceleración, menos maniobra; gasta energía |
| R | Fijar el enemigo más cercano a la mira |
| Q / Tab | Siguiente enemigo por distancia |
| E | Fijar a quien te está atacando |
| 1 · 2 · 3 | Órdenes a la escuadra: atacar mi blanco · cubrirme · libre acción |
| Z / rueda | Campo de visión (54 a 115 grados) |
| N · C · M | Mapa del panel · efecto CRT · sonido |
| P / Esc | Pausa (continuar, reiniciar, opciones, hangar, menú) |

**Mando:** stick izquierdo acelerar/frenar, LB o B tonel hacia donde empujes el stick, stick derecho apunta, RT láser, LT/RB torpedo, A turbo, X fijar blanco, Y siguiente, Start pausa.

**Blocaje:** el blanco ha de estar a menos de 1700 m y dentro de un cono delante del morro durante casi un segundo (el arco amarillo se completa y la mira pasa a rojo: *BLOCADO*). Contra naves grandes, los torpedos van solos al **generador de escudo** vivo más cercano. El rombo amarillo es el **punto de anticipación**: dispara ahí para acertar a un caza en movimiento.

**Los láseres derriban torpedos y bombas enemigos**: útil para defender la estación o el convoy.

## Escenarios

En el hangar eliges el escenario (fila ESCENARIO), en cualquier modo; se recuerda entre partidas. Los astros quedan delante de ti al despegar.

| Escenario | Qué hay |
|-----------|---------|
| ESPACIO PROFUNDO | Nebulosas, estrellas lejanas y asteroides dispersos |
| YAVIN | El gigante gaseoso naranja, a la izquierda, y su luna selvática |
| TATOOINE | El planeta desértico por debajo y sus dos soles en el horizonte |
| SISTEMA HOTH | El planeta helado y un campo de asteroides muy denso |
| ENDOR | La luna forestal, su gigante gaseoso y la segunda Estrella de la Muerte a medio construir |
| ESTRELLA DE LA MUERTE | A ras de la superficie de la estación: paneles, torres con luces y **la zanja**, por la que se puede volar (sus paredes y el suelo son sólidos) |
| BESPIN (ATMÓSFERA) | Cielo anaranjado, un mar de nubes sin fondo y bancos de nubes que se atraviesan |
| HOTH (SUPERFICIE) | Llanuras heladas con ventisqueros y rocas, cielo blanco y nieve cayendo |

- En los escenarios con superficie (Estrella de la Muerte, Hoth), el suelo está unos 200 m por debajo de la zona de combate; si lo rozas te dañas y rebotas. El HUD avisa con *SUELO* y el altímetro del panel marca la zona en rojo. La IA no baja de ahí.
- En la atmósfera no hay asteroides; en Hoth hay muchos más. Las misiones funcionan en todos los escenarios.

## Panel de mando

Un salpicadero metálico en la parte inferior, con pantallas empotradas (marco biselado, cristal con líneas de barrido); arriba solo quedan los mensajes de radio y los avisos.

| Pantalla | Qué muestra |
|----------|-------------|
| NAVE | **Esquema de tu nave** con el morro arriba, teñido de azul a naranja y rojo según el casco. Alrededor, el **anillo de escudos** en 16 sectores, más tenue cuanto más bajo está el escudo. **Cada impacto se marca:** el sector del escudo que lo para se ilumina en blanco, un golpe en el casco deja una flecha roja desde ese lado y una marca en el punto exacto (las recientes parpadean y luego quedan como quemaduras). Abajo, el último impacto (ESC. PROA, CASCO BABOR...) o el escudo y el casco en %. Las luces de los cañones se encienden en verde si están listos y en blanco al disparar |
| SISTEMAS | Velocímetro de aguja (marca amarilla en la velocidad de crucero, blanco con turbo); columnas de segmentos de escudo (E), casco (C) y energía (N); altímetro de cinta con techo y fondo en rojo, tu altura (flecha) y la del blanco (cuadradito); altitud y velocidad vertical |
| ARMAS | Condensadores de cada cañón láser cargándose; tubos de torpedos de fotones, con el que se está recargando llenándose; luz del tonel y orden de la escuadra |
| RADAR | Contactos alrededor con el morro hacia arriba (punto arriba o abajo si están a otra altura) |
| MAPA | 14 km alrededor, norte arriba, con naves capitales y objetivos. N lo oculta (en pantallas estrechas se oculta solo) |
| BLANCO | **Monitor con la imagen del blanco**, girada según su rumbo respecto al tuyo: cazas con su anillo de escudos y sus impactos; naves capitales en alambre con generadores (círculos) y torretas. Corchetes y arco de blocaje. Al lado: nombre, tipo, distancia, altura relativa, escudo y casco en segmentos, TE ATACA o IMPACTO, generadores, estado del blocaje. Sin blanco, nieve («SIN SEÑAL») y las teclas R, Q y E |
| MISIÓN | Modo o misión, reloj, objetivos y fuerzas (un cuadradito por nave aliada y enemiga) |

En la vista, el blanco lleva además su nombre sobre los corchetes.

## Vuelo

El vuelo es arcade, como un avión en la atmósfera y no como una nave en el vacío:

- La nave avanza siempre hacia el morro. Sin tocar nada vuela a velocidad de crucero; si sueltas el acelerador tras acelerar o frenar, **planea** y vuelve despacio al crucero.
- El morro tiene **inercia de giro**: entra y sale de las curvas con suavidad en lugar de saltar a la mira.
- Cuanto más despacio vas, más cerrado giras (frena con S para ganar a un enemigo en un giro). Con turbo vas más rápido, pero giras más abierto y derrapas más.
- Los **virajes cerrados cuestan velocidad** y en las curvas la nave **derrapa** un poco hacia fuera.
- Al girar, la nave se inclina.
- **Altitud:** el combate tiene tres dimensiones dentro de una capa de unos ±380 m, con techo y fondo que enderezan la nave. **Subir cuesta velocidad y picar la da** (gravedad arcade). Las naves grandes ocupan de su cubierta hacia abajo: puedes pasar rozando por encima o por debajo de ellas.
- Los láseres corrigen muy poco la altura: tienes que apuntar tú. El panel muestra tu altitud y la del blanco (^ por encima, V por debajo) y el radar marca con un punto si un contacto está arriba o abajo.

## Vista

El combate se ve en 3D desde detrás de tu nave:

- La cámara va detrás y un poco por encima, y sigue a la nave con un ligero retraso: en los virajes y los picados se ve cómo la nave se inclina, gira y se adelanta a la cámara.
- **Cazas en 3D simulado:** cada caza se dibuja con dos siluetas planas colocadas con su orientación real: la planta (en el plano de las alas) y la sección trasera. Al cabecear, virar o alabear se ven de canto, de lado, por arriba o por abajo (más oscuros por la panza) y, de frente, sin el brillo de los motores. Tu nave y las demás se dibujan igual (las otras, un poco más grandes de lo real para que se distingan). Las naves capitales, como bloques con cubierta, costados, quilla, cúpulas generadoras y torretas.
- Estrellas y planetas al fondo giran con tu rumbo; el polvo espacial cercano da sensación de velocidad.
- Sin mando y cerca del nivel, la nave se nivela sola, planeando. En lo alto de un rizo pierdes velocidad y la recuperas al bajar; puedes volar boca abajo.
- **Recuperar arriba y abajo tras un rizo:** después de medio rizo vas boca abajo y con el rumbo invertido. Voltea con A o D: en cuanto la nave se acerca a la posición derecha, se endereza sola y la cámara, el horizonte y la escala de cabeceo vuelven a su sitio (la maniobra Immelmann: medio rizo y medio tonel para dar la vuelta).
- La marca en forma de W, por delante de la nave, indica hacia dónde apunta el morro.
- El horizonte se inclina un poco en los virajes. Una escala de cabeceo marca la línea de nivel y cada 10 grados; cerca del techo o del fondo de combate aparece un aviso.
- R fija el enemigo que se ve más cerca del punto de mira. El blanco lleva corchetes, arco de blocaje y rombo de anticipación; si queda fuera de la vista, una flecha en el borde indica hacia qué lado girar.
- Los objetivos se marcan con un rombo y su distancia, o con una flecha si están fuera de la vista.
- Al caer, la cámara sigue a un compañero vivo (en los modos con escuadra, Enter para pilotarlo) o se queda donde caíste.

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

Los cazas persiguen con anticipación de tiro y hacen pasadas. **Giran bastante menos que tú** (en fácil, algo más de la mitad; en difícil y el as del duelo, cerca de lo tuyo) y entran en los virajes despacio, así que se les puede ganar la cola: al cruzarse, si los tienes detrás o si llevan un rato dando vueltas sin poder apuntarte, se alejan en línea casi recta un par de segundos y vuelven en un arco abierto. Cuando reciben impactos esquivan con eses amplias, sin turbo, de modo que se les puede seguir; rodean asteroides y naves grandes, y usan misiles de vez en cuando. Los bombarderos van a por naves grandes. Tus compañeros vuelan en formación hasta que hay enemigos cerca y obedecen las órdenes 1, 2 y 3. Las torretas de las naves capitales disparan a los cazas a menos de 650 m.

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
js/render.js   fondo del título, siluetas del hangar, HUD y panel de mando (radar, mapa)
js/cockpit.js  la vista: cámara de persecución, proyección 3D, naves, asteroides, siluetas traseras y HUD
js/ui.js       menú, hangar, pausa y resultado
js/main.js     bucle principal y arranque directo para pruebas
```

## Pruebas

Parámetros de URL para arrancar directamente (útiles con un navegador sin interfaz):

```
index.html?demo=squad&fac=imp&ship=1          # modo (train, duel, squad, mission), bando y nave (0-3)
index.html?demo=mission&mission=2&diff=2      # misión (0-4) y dificultad (0-2)
index.html?demo=duel&rival=3                  # rival del duelo (0-3)
index.html?demo=squad&scene=deathstar         # escenario (deep, yavin, tatooine, hoth, endor, deathstar, bespin, hothsur)
index.html?demo=squad&auto=1&warp=3600        # el jugador vuela con la IA y se simulan 60 s
index.html?demo=squad&auto=1&god=1&warp=6000&dump=600   # invulnerable; vuelca el estado en la página
index.html?screen=hangar&mode=mission
```

Proyecto de aficionado sin relación con los titulares de la saga.
