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

Abrir **http://localhost:8099/print.html** (versión imprimible, una slide por
página a 1920×1080) y usar "Imprimir → Guardar como PDF" con:
- **Márgenes:** Ninguno
- **Escala:** Predeterminada (o "Ajustar al área de impresión")
- **Gráficos de fondo:** Activados

`print.html` apila las 20 slides a tamaño completo sin el motor de reveal, así
que el PDF respeta los márgenes y el diseño exactamente como en pantalla.

## Estructura

- `index.html` — punto de entrada, contiene las slides.
- `css/bfc-theme.css` — tema y branding Brentford.
- `js/reveal-init.js` — configuración de reveal.js.
- `lib/reveal/` — reveal.js vendorizado (offline).
- `slides/` — copia fuente de cada slide.
- `assets/` — escudo e imágenes.
- `data/` — datos extraídos del proyecto, por slide.
