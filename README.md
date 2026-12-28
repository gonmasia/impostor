# 🎭 EL IMPOSTOR - Juego de Pistas y Deducción

Juego social para jugar en persona con un solo celular. Todos reciben una palabra secreta, excepto el impostor. La app reparte los roles en secreto y lleva el puntaje; las pistas, discusiones y votaciones ocurren cara a cara.

## 📱 Cómo Jugar

### 1️⃣ Configuración
1. Abrí <https://gonmasia.github.io/impostor/> en el celular (o `index.html` en la compu)
2. Elegí:
   - **Número de jugadores:** 4 a 20
   - **Número de impostores:** la app sugiere una cantidad según los jugadores
   - **Temática:** 18 categorías (incluye categorías argentinas) o palabras personalizadas
3. Ingresá los nombres de los jugadores

### 2️⃣ Revelación secreta
- El celular pasa de mano en mano
- Cada jugador **mantiene presionada** la pantalla para ver su rol; al soltar, se oculta
- Los jugadores normales ven la palabra secreta; el impostor ve que es el impostor (¡pero no la palabra!)

### 3️⃣ Ronda de pistas (en persona)
- La app muestra el **orden de juego**: se respeta el orden de la lista y solo se sortea quién arranca
- Cada jugador dice UNA pista en voz alta sobre la palabra, sin decirla
- El impostor improvisa pistas creíbles usando lo que escucha

### 4️⃣ Votación y ganador
- Discutan y voten en persona quién creen que es el impostor
- En la app, toquen **DECLARAR GANADOR** y elijan cómo terminó; ahí se muestran la palabra y los impostores

## 🏆 Puntaje

- 👥 **Descubrieron al impostor:** +1 a cada uno del grupo
- 🎭 **Nadie lo descubrió:** +2 a cada impostor
- 🎯 **Lo descubrieron, pero adivinó la palabra:** +1 a cada impostor
- El puntaje acumulado se ve en la pantalla final y en **Estadísticas**
- Las estadísticas históricas por jugador se guardan en el dispositivo y se pueden borrar

## 🔄 Rondas y sesiones

- Al terminar una ronda podés jugar otra con **JUGAR NUEVA RONDA**
- Entre rondas podés:
  - Cambiar la cantidad de impostores y la temática
  - **Agregar o quitar jugadores** (mínimo 4)
- La app evita repetir palabras y reduce la probabilidad de que el mismo jugador sea impostor dos rondas seguidas
- Si se recarga la página o se cierra la app, al volver se puede **continuar la partida**
- **TERMINAR** cierra la sesión y muestra un resumen

## 🗂️ Categorías

Comida, Animales, Películas, Series, Videojuegos, Deportes, Lugares, Profesiones, Música, Naturaleza, Tecnología, Objetos, Vehículos, Festividades, Argentina, Marcas ARG, Comidas ARG, Provincias ARG — más **Aleatorio** y **Personalizada** (tus propias palabras).

## 💡 Consejos

### Para jugadores normales
- ✅ Pistas específicas pero no obvias ("Italiana" para PIZZA, no "Comida")
- ❌ No uses sinónimos directos ni casi digas la palabra
- 🔍 Sospechá de pistas muy genéricas o que repiten conceptos de otros

### Para el impostor
- 👂 Escuchá la primera pista para captar el tema
- 🎪 Da pistas vagas pero creíbles ("Popular", "Clásico")
- 🎭 Imitá el estilo del resto y defendete con confianza

## 📱 Características técnicas

- ✅ PWA: funciona offline después de la primera carga
- ✅ No requiere instalación
- ✅ Modo claro/oscuro y efectos de sonido (ambos configurables)
- ✅ Optimizado para móviles
- ✅ Archivos: `index.html`, `styles.css`, `words.js` (palabras por temática), `game.js`, `manifest.json`, `sw.js`, `icons/`
- 🧪 Tests: `npm install` y `npm test` (solo para desarrollo; el juego no tiene dependencias)
- 🚀 Al publicar cambios, subir la versión de `CACHE_NAME` en `sw.js`

## 🎉 ¡A JUGAR!

- 🧠 **Deducción:** analizá las pistas
- 🎭 **Engaño:** el impostor debe actuar
- 🗣️ **Social:** discutan y acusen
- 😂 **Diversión:** ríanse de las situaciones

---

## 📝 Créditos

Inspirado en el juego de cartas "Impostor" - adaptado para jugar digitalmente en cualquier dispositivo móvil.
