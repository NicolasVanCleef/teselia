# Teselia — Reinos de bolsillo

Juego de estrategia por turnos con tribus low-poly. Es una app web instalable (PWA) que funciona sin conexión.

## Instalar en el iPhone
1. Abrí la página del juego en **Safari**.
2. Tocá **Compartir → Agregar a pantalla de inicio**.
3. Abrilo una vez con internet. Desde ahí funciona sin conexión.

## Desarrollo
- El código está en `src/`. `python3 build.py` genera `index.html`.
- `node sim.js 8` simula 8 partidas entre bots para detectar errores.
- Al publicar una versión nueva, subí el número de `CACHE` en `sw.js` para que los teléfonos se actualicen.

| Archivo | Qué hace |
|---|---|
| `src/data.js` | Tribus, tecnologías, unidades, edificios, reliquias |
| `src/rules.js` | Reglas: movimiento, combate, ciudades, turnos, puntaje |
| `src/mapgen.js` | Generación de mapas |
| `src/ai.js` | Bots |
| `src/art.js`, `src/render.js` | Arte low-poly procedural y renderizado |
| `src/ui.js`, `src/style.css` | Interfaz táctil, menús y flujo de turnos |
