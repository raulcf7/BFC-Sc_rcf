# Diseño — Presentación "Brentford FC 26/27"

Fecha: 2026-06-27
Estado: Aprobado (diseño)

## Objetivo

Construir una presentación tipo deck (estilo Canva) cuyo objetivo es **confeccionar la
plantilla del Brentford FC para la temporada 2026/27**. Se construye de forma incremental,
diapositiva por diapositiva, dirigida por el usuario según número de slide.

Se toma como **referencia estructural** la presentación TFM de Benfica 2025/26
(`C:/Users/WowinX/Downloads/TFM Final Presentation.pdf`, 20 slides), adaptando su
narrativa al Brentford pero con branding propio del club.

## Decisiones (confirmadas con el usuario)

- **Formato técnico:** deck web estático con **reveal.js**, en una **carpeta aparte en la
  raíz** del proyecto. reveal.js servido en local (sin CDN) para funcionar offline.
- **Branding:** colores oficiales del **Brentford** (rojo BFC, blanco, negro/carbón,
  acento dorado sutil), tipografía limpia, escudo del club. NO replicar la estética de
  Benfica, solo su estructura narrativa.
- **Datos:** para cada slide, el asistente **extrae automáticamente los datos reales del
  proyecto** (KPIs por posición, estilo de equipo, jugadores) y el usuario revisa.
- **Carpeta:** `presentacion-bfc/`.

## Arquitectura

```
presentacion-bfc/
  index.html              # reveal.js; incluye/enlaza todas las slides
  css/
    bfc-theme.css         # tema branding Brentford + componentes reutilizables
  js/
    reveal-init.js        # config de reveal (16:9 1920x1080, navegación, print-pdf)
  lib/reveal/             # reveal.js local (dist + plugins necesarios)
  assets/
    logo-bfc.svg          # escudo y otros recursos visuales
    fonts/                # fuentes locales si aplica
  slides/
    01-portada.html       # una slide (o sección) por archivo
    02-...
  data/
    *.json                # datos extraídos del proyecto, por slide
```

- **Lienzo fijo 16:9 a 1920×1080**, escalado por reveal.js a la pantalla.
- Cada slide es un `<section>` autocontenido. Se cargan en `index.html` (inline o vía
  fetch de los archivos en `slides/`).
- Export a PDF mediante el modo `?print-pdf` de reveal.js.

### Componentes CSS reutilizables (en `bfc-theme.css`)

Para consistencia entre slides:
- Tarjeta de jugador (nombre, edad, valor, posición).
- Tabla / lista de KPIs por posición y rol.
- Barras y ratios de estilo de juego (comparativas).
- Bloque DAFO (4 cuadrantes).
- Ficha de scouting (datos de jugador objetivo).
- Cabecera/pie con escudo y título de sección.

## Flujo de datos

Fuentes en el proyecto:
- KPIs por posición y roles: `src/features/position-kpis/`.
- Estilo de equipo / similitud: `src/lib/teamStyleSimilarity*`, datos asociados.
- Jugadores y equipos: `scripts/scraping/all_players.json`, `all_teams.json`.
- Otros outputs/datos de análisis bajo `scripts/`.

Por slide: localizar dato real → volcar a `presentacion-bfc/data/<slide>.json` →
maquetar en el HTML de la slide. El usuario revisa cada slide.

## Estructura de contenido (espejo del PDF, adaptada al Brentford 26/27)

1. Portada
2. Análisis de estilo de juego (KPIs ofensivos/defensivos)
3. Comparativas de estilo
4. Perfil de estilo del equipo
5. Análisis del entrenador
6. Análisis de plantilla — lista de jugadores
7. Análisis de plantilla — minutos / rol en plantilla
8. Análisis de plantilla — valores de mercado, salarios, contratos
9. DAFO de plantilla
10. Toma de decisiones (renovaciones / cesiones / ventas + presupuesto)
11. Objetivo de plantilla y plan de fichajes
12-14. Roles & KPIs por posición (GK, CB, FB, CM, Winger, Striker)
15-17. Fichas de scouting de fichajes objetivo
18. Financials (ventas/compras, presupuesto)
19. Composición final de plantilla 26/27
20. Cierre

> El número exacto y orden de slides es flexible; el usuario dirige slide a slide.

## Construcción incremental

1. **Andamiaje (primera entrega):** `index.html`, `bfc-theme.css`, reveal.js local,
   `reveal-init.js`, y una **slide de portada** de muestra con branding Brentford.
2. A partir de ahí, una o dos slides por iteración, según el usuario ordene por número,
   extrayendo los datos del proyecto correspondientes.

## Fuera de alcance (YAGNI)

- Integración dentro de la app Next.js (`src/app`).
- Animaciones complejas o transiciones avanzadas más allá de lo que da reveal.js.
- Generación automática de la presentación completa de una vez.
