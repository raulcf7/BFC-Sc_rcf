# Presentación Brentford FC 26/27 — Andamiaje + Slide de Portada (Implementation Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Crear el andamiaje del deck reveal.js en `presentacion-bfc/` con branding Brentford y una slide de portada funcional, lista para ir añadiendo slides.

**Architecture:** Carpeta estática en la raíz del proyecto, independiente de la app Next.js. reveal.js vendorizado en local (sin CDN, funciona offline). `index.html` arranca reveal, carga el tema `bfc-theme.css` y el script `reveal-init.js`, y contiene las slides (empezando por la portada). Lienzo fijo 16:9 a 1920×1080.

**Tech Stack:** HTML5, CSS3, reveal.js 5.x (vendorizado), JavaScript vanilla.

## Global Constraints

- Carpeta raíz del deck: `presentacion-bfc/` (separada de `src/`).
- reveal.js servido en local desde `presentacion-bfc/lib/reveal/` (sin CDN).
- Branding Brentford: rojo `#e30613`, blanco `#ffffff`, carbón `#1a1a1a`, acento dorado `#c9a227`.
- Lienzo 1920×1080 (16:9).
- Sin dependencia de la app Next.js ni de su `package.json`.
- Idioma del contenido: español.

---

### Task 1: Vendorizar reveal.js y crear esqueleto de carpetas

**Files:**
- Create: `presentacion-bfc/lib/reveal/reveal.css`
- Create: `presentacion-bfc/lib/reveal/reset.css`
- Create: `presentacion-bfc/lib/reveal/reveal.js`
- Create: `presentacion-bfc/.gitignore` (vacío salvo nota; mantiene carpetas)
- Create dirs: `presentacion-bfc/{css,js,assets,slides,data}`

**Interfaces:**
- Produces: archivos `lib/reveal/reveal.css`, `lib/reveal/reset.css`, `lib/reveal/reveal.js` disponibles para que `index.html` los referencie con rutas relativas.

- [ ] **Step 1: Crear estructura de carpetas**

```bash
mkdir -p presentacion-bfc/lib/reveal presentacion-bfc/css presentacion-bfc/js presentacion-bfc/assets presentacion-bfc/slides presentacion-bfc/data
```

- [ ] **Step 2: Descargar los archivos core de reveal.js 5.x a lib/reveal/**

```bash
cd presentacion-bfc/lib/reveal
curl -sL -o reveal.css  https://cdn.jsdelivr.net/npm/reveal.js@5.1.0/dist/reveal.css
curl -sL -o reset.css   https://cdn.jsdelivr.net/npm/reveal.js@5.1.0/dist/reset.css
curl -sL -o reveal.js   https://cdn.jsdelivr.net/npm/reveal.js@5.1.0/dist/reveal.js
cd ../../..
```

- [ ] **Step 3: Verificar que los archivos se descargaron con contenido**

Run:
```bash
wc -c presentacion-bfc/lib/reveal/reveal.css presentacion-bfc/lib/reveal/reset.css presentacion-bfc/lib/reveal/reveal.js
```
Expected: los tres archivos con tamaño > 1000 bytes (reveal.js ~ cientos de KB). Si alguno es 0 o contiene HTML de error, reintentar el `curl` (verificar conexión).

> Nota: si no hay conexión, alternativa: `npm pack reveal.js@5.1.0` y extraer `package/dist/{reveal.css,reset.css,reveal.js}` a `lib/reveal/`.

- [ ] **Step 4: Confirmar que reveal.js es JS válido (no una página de error)**

Run:
```bash
head -c 200 presentacion-bfc/lib/reveal/reveal.js
```
Expected: contenido JavaScript (comentario de licencia `/*!` o código), NO `<!DOCTYPE html>`.

- [ ] **Step 5: Crear .gitignore del deck**

Create `presentacion-bfc/.gitignore`:
```
# Carpeta de datos generados temporales (ninguno por ahora)
*.tmp
```

- [ ] **Step 6: Commit**

```bash
git add presentacion-bfc/
git commit -m "chore: vendor reveal.js and scaffold presentacion-bfc folders"
```

---

### Task 2: Tema de branding Brentford y configuración de reveal

**Files:**
- Create: `presentacion-bfc/css/bfc-theme.css`
- Create: `presentacion-bfc/js/reveal-init.js`

**Interfaces:**
- Consumes: `lib/reveal/reveal.css`, `lib/reveal/reset.css` (Task 1).
- Produces:
  - `bfc-theme.css` define variables CSS (`--bfc-red`, `--bfc-white`, `--bfc-charcoal`, `--bfc-gold`) y clases reutilizables: `.bfc-slide`, `.bfc-header`, `.bfc-footer`, `.bfc-title`, `.bfc-subtitle`.
  - `reveal-init.js` inicializa `Reveal` global con `width:1920, height:1080`.

- [ ] **Step 1: Crear el tema de branding**

Create `presentacion-bfc/css/bfc-theme.css`:
```css
:root {
  --bfc-red: #e30613;
  --bfc-white: #ffffff;
  --bfc-charcoal: #1a1a1a;
  --bfc-gold: #c9a227;
  --bfc-gray: #6b7280;
  --bfc-font: "Inter", "Segoe UI", system-ui, -apple-system, sans-serif;
}

.reveal {
  font-family: var(--bfc-font);
  color: var(--bfc-charcoal);
}

.reveal .slides {
  text-align: left;
}

/* Fondo base de cada slide */
.reveal .slides section.bfc-slide {
  width: 1920px;
  height: 1080px;
  box-sizing: border-box;
  padding: 80px 100px;
  background: var(--bfc-white);
  display: flex;
  flex-direction: column;
}

/* Cabecera con barra roja y título de sección */
.bfc-header {
  display: flex;
  align-items: center;
  gap: 24px;
  border-bottom: 6px solid var(--bfc-red);
  padding-bottom: 20px;
  margin-bottom: 40px;
}
.bfc-header img.bfc-crest { height: 72px; width: auto; }
.bfc-header .bfc-section {
  font-size: 34px;
  font-weight: 800;
  letter-spacing: 2px;
  text-transform: uppercase;
  color: var(--bfc-red);
}

/* Pie de página */
.bfc-footer {
  margin-top: auto;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 20px;
  color: var(--bfc-gray);
  border-top: 2px solid #e5e7eb;
  padding-top: 16px;
}

/* Tipografía de títulos */
.bfc-title {
  font-size: 96px;
  font-weight: 900;
  line-height: 1.02;
  color: var(--bfc-charcoal);
  margin: 0;
}
.bfc-title .accent { color: var(--bfc-red); }
.bfc-subtitle {
  font-size: 40px;
  font-weight: 600;
  color: var(--bfc-gray);
  margin: 16px 0 0;
}

/* Slide de portada */
.bfc-cover {
  background: linear-gradient(135deg, var(--bfc-charcoal) 0%, #2b2b2b 100%);
  color: var(--bfc-white);
  align-items: flex-start;
  justify-content: center;
}
.bfc-cover .bfc-title { color: var(--bfc-white); }
.bfc-cover .bfc-subtitle { color: #cfcfcf; }
.bfc-cover .bfc-cover-crest { height: 220px; width: auto; margin-bottom: 48px; }
.bfc-cover .bfc-redbar {
  width: 180px; height: 12px; background: var(--bfc-red);
  margin: 40px 0 0; border-radius: 2px;
}
.bfc-cover .bfc-meta { margin-top: 64px; font-size: 26px; color: #bdbdbd; }
```

- [ ] **Step 2: Crear la inicialización de reveal**

Create `presentacion-bfc/js/reveal-init.js`:
```js
Reveal.initialize({
  width: 1920,
  height: 1080,
  margin: 0,
  minScale: 0.2,
  maxScale: 1.0,
  controls: true,
  progress: true,
  hash: true,
  center: false,
  transition: "slide",
});
```

- [ ] **Step 3: Verificar sintaxis del JS de init**

Run:
```bash
node --check presentacion-bfc/js/reveal-init.js
```
Expected: sin salida y exit 0 (JS válido). (Si `node` no está, omitir; se valida visualmente en Task 3.)

- [ ] **Step 4: Commit**

```bash
git add presentacion-bfc/css/bfc-theme.css presentacion-bfc/js/reveal-init.js
git commit -m "feat: add Brentford theme and reveal init for presentacion-bfc"
```

---

### Task 3: Asset del escudo + index.html + slide de portada

**Files:**
- Create: `presentacion-bfc/assets/logo-bfc.png` (copia del escudo del proyecto)
- Create: `presentacion-bfc/index.html`
- Create: `presentacion-bfc/slides/01-portada.html` (fuente de la slide; embebida en index.html)

**Interfaces:**
- Consumes: `lib/reveal/{reset.css,reveal.css,reveal.js}` (Task 1), `css/bfc-theme.css`, `js/reveal-init.js` (Task 2), `assets/logo-bfc.png`.
- Produces: `index.html` abrible en navegador que muestra la portada del deck.

- [ ] **Step 1: Copiar el escudo del Brentford al deck**

```bash
cp "public/assets/images/teams/eng-1/Brentford_9937.png" "presentacion-bfc/assets/logo-bfc.png"
```

- [ ] **Step 2: Verificar que el escudo se copió**

Run:
```bash
wc -c presentacion-bfc/assets/logo-bfc.png
```
Expected: tamaño > 1000 bytes.

- [ ] **Step 3: Crear el HTML de la portada (referencia, también embebido en index)**

Create `presentacion-bfc/slides/01-portada.html`:
```html
<!-- Slide 01: Portada -->
<section class="bfc-slide bfc-cover">
  <img class="bfc-cover-crest" src="assets/logo-bfc.png" alt="Brentford FC">
  <h1 class="bfc-title">Brentford FC<br><span class="accent">Temporada 26/27</span></h1>
  <p class="bfc-subtitle">Confección de plantilla — Dirección Deportiva &amp; Scouting</p>
  <div class="bfc-redbar"></div>
  <p class="bfc-meta">Análisis de datos · Big Data &amp; Scouting en Fútbol</p>
</section>
```

- [ ] **Step 4: Crear index.html**

Create `presentacion-bfc/index.html`:
```html
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Brentford FC 26/27 — Confección de Plantilla</title>
  <link rel="stylesheet" href="lib/reveal/reset.css">
  <link rel="stylesheet" href="lib/reveal/reveal.css">
  <link rel="stylesheet" href="css/bfc-theme.css">
</head>
<body>
  <div class="reveal">
    <div class="slides">

      <!-- Slide 01: Portada -->
      <section class="bfc-slide bfc-cover">
        <img class="bfc-cover-crest" src="assets/logo-bfc.png" alt="Brentford FC">
        <h1 class="bfc-title">Brentford FC<br><span class="accent">Temporada 26/27</span></h1>
        <p class="bfc-subtitle">Confección de plantilla — Dirección Deportiva &amp; Scouting</p>
        <div class="bfc-redbar"></div>
        <p class="bfc-meta">Análisis de datos · Big Data &amp; Scouting en Fútbol</p>
      </section>

    </div>
  </div>
  <script src="lib/reveal/reveal.js"></script>
  <script src="js/reveal-init.js"></script>
</body>
</html>
```

- [ ] **Step 5: Servir el deck y verificar que la portada carga**

Run (servidor local; Python disponible en el proyecto):
```bash
cd presentacion-bfc && python -m http.server 8099 &
sleep 2
curl -s http://localhost:8099/index.html | grep -c "Brentford FC"
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8099/lib/reveal/reveal.js
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8099/assets/logo-bfc.png
```
Expected: el `grep -c` devuelve ≥ 1; ambos `curl` de recursos devuelven `200`. Parar el servidor después: `kill %1` (o cerrar el proceso en background).

- [ ] **Step 6: Commit**

```bash
git add presentacion-bfc/index.html presentacion-bfc/slides/01-portada.html presentacion-bfc/assets/logo-bfc.png
git commit -m "feat: add cover slide and index for Brentford 26/27 deck"
```

---

### Task 4: README de uso del deck

**Files:**
- Create: `presentacion-bfc/README.md`

**Interfaces:**
- Consumes: estructura creada en Tasks 1-3.
- Produces: instrucciones de cómo abrir, navegar y exportar el deck.

- [ ] **Step 1: Crear README**

Create `presentacion-bfc/README.md`:
```markdown
# Presentación — Brentford FC 26/27

Deck reveal.js para la confección de la plantilla del Brentford FC 2026/27.

## Cómo verlo

Servir la carpeta con un servidor estático (necesario para cargar las slides y assets):

```bash
cd presentacion-bfc
python -m http.server 8099
```

Abrir http://localhost:8099 en el navegador.

## Navegación

- Flechas ← → o barra espaciadora para avanzar.
- `Esc` para vista general de slides.
- `F` para pantalla completa.

## Exportar a PDF

Abrir http://localhost:8099/?print-pdf y usar "Imprimir → Guardar como PDF"
(tamaño A4 horizontal, márgenes ninguno, gráficos de fondo activados).

## Estructura

- `index.html` — punto de entrada, contiene las slides.
- `css/bfc-theme.css` — tema y branding Brentford.
- `js/reveal-init.js` — configuración de reveal.js.
- `lib/reveal/` — reveal.js vendorizado (offline).
- `slides/` — copia fuente de cada slide.
- `assets/` — escudo e imágenes.
- `data/` — datos extraídos del proyecto, por slide.
```

- [ ] **Step 2: Commit**

```bash
git add presentacion-bfc/README.md
git commit -m "docs: add usage README for Brentford 26/27 deck"
```

---

## Self-Review

**Spec coverage:**
- Carpeta aparte en raíz → `presentacion-bfc/` (Task 1). ✓
- reveal.js local sin CDN → vendorizado (Task 1). ✓
- Branding Brentford (rojo/blanco/negro/dorado) → `bfc-theme.css` (Task 2). ✓
- Lienzo 16:9 1920×1080 → `reveal-init.js` (Task 2). ✓
- Slide de portada de muestra → Task 3. ✓
- Escudo del club → copiado desde `public/assets/images/teams/eng-1/Brentford_9937.png` (Task 3). ✓
- Componentes CSS reutilizables → base en `bfc-theme.css` (Task 2); se ampliarán por slide en iteraciones futuras. ✓
- Estructura de datos por slide → carpeta `data/` creada (Task 1), se poblará al construir cada slide. ✓

Nota: el contenido de las slides 2-20 y la extracción de datos del proyecto NO entran en este
plan (andamiaje); se abordan en iteraciones posteriores, una o dos slides por vez, según el usuario.

**Placeholder scan:** Sin TBD/TODO en pasos de implementación. Todo el contenido de archivos está completo.

**Type consistency:** Clases CSS (`.bfc-slide`, `.bfc-cover`, `.bfc-title`, `.bfc-subtitle`, `.bfc-redbar`, `.bfc-meta`, `.bfc-cover-crest`) usadas en `index.html`/`01-portada.html` coinciden con las definidas en `bfc-theme.css`. Rutas relativas consistentes con la estructura de Task 1.
