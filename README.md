# OYLA — Pure Form

Landing inmersiva para una marca de joyería, construida paso a paso con HTML, CSS y JavaScript puros (sin librerías).

## Cómo verla

Servir la carpeta con cualquier servidor estático, por ejemplo:

```bash
python3 -m http.server 8899
```

y abrir `http://localhost:8899`.

## Cómo funciona

- **Máquina de estados**: `loading → intro → hero → macro-playing → macro → reveal-playing → product`. El JS solo cambia `data-state` en `<body>` y la clase `.show` de la sección activa; todas las animaciones viven en el CSS.
- **Videos sin cortes**: cada video termina en un frame idéntico a un still (`hero.jpg`, `macro.jpg`, `product.jpg`); al acabar, el video se desvanece sobre su still y el corte es invisible.
- **Callouts anclados**: `videoToScreen()` convierte coordenadas del frame (u, v) a píxeles compensando `object-fit: cover`, con auto-flip cuando la etiqueta no cabe.
- **Carga**: solo `hero.jpg` + `video1` bloquean el arranque (el loader mide el buffer real); el resto se precarga detrás de la intro.
- **Responsive**: tipografías con `clamp()`, breakpoints en 900/560px y `prefers-reduced-motion`.
