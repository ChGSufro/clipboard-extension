# ADR-0001: UI Nativa en GNOME Shell 46, Vistas Desacopladas y Editor Modal

- **Estado:** Aceptado
- **Fecha:** 2026-12-23
- **Contexto:** Rediseño visual y mejoras de experiencia de usuario de `clipboard-notes@local` en Ubuntu 24.04.5 LTS (GNOME Shell 46.0, Wayland).

## Contexto y Problema

1. El prototipo visual de referencia incluía fuentes web (`Wix Madefor Display`, `Instrument Sans`, `Red Hat Mono`), iconos `Material Symbols` y propiedades CSS (`grid`, `var()`, `line-clamp`) no soportadas por `St`/Pango en GNOME Shell.
2. El panel lateral concentraba la lógica de Historial y Notas en archivos que superaban el límite de mantenimiento (`> 400` líneas).
3. La edición inline de notas largas dentro del panel de `380px` comprimía el texto y anidaba un `St.ScrollView` dentro de otro, impidiendo desplazarse cómodamente hasta el final del contenido.
4. En Mutter/GNOME Shell 46, el scroll con `transition-duration` en las tarjetas y sin recorte estricto (`clip_to_allocation`) producía franjas cortadas o congeladas hasta forzar un repintado.

## Decisiones

1. **Adaptación estricta a primitivas nativas de GNOME Shell:**
   - Reemplazar fuentes web por fuentes del sistema (`Ubuntu Sans`, `Ubuntu Mono`) e iconos Material por iconos simbólicos nativos vía `St.Icon`.
   - Traducir la paleta oscura por capas a CSS válido para `St`, anulando estilos píldora/anillo nativos de `StEntry` y el fondo blanco heredado de `.modal-dialog-content-box`.
2. **Separación modular de vistas y helpers:**
   - Extraer `src/historyView.js` y `src/uiHelpers.js` para mantener todos los módulos JS bajo 400 líneas y reutilizar controles y banner de copia.
   - Mantener el selector desplegable de carpetas en `src/notesView.js` (mejor escalabilidad vertical que chips en un panel estrecho de `380px`).
3. **Editor emergente modal (`src/noteEditorDialog.js`):**
   - Mover creación/edición de notas y edición de clips del historial a un `ModalDialog` de `620px` con un único `St.ScrollView` independiente (`320px`), `overlay_scrollbars: false`, alineación superior (`Clutter.ActorAlign.START`), auto-scroll al cursor (`position_to_coords`) y contador en vivo de líneas/caracteres.
   - Eliminar el formulario inline `src/noteForm.js`.
4. **Corrección de repintado en scroll:**
   - Aplicar `clip_to_allocation: true` en contenedores de scroll, eliminar `transition-duration` en tarjetas scrolleables y forzar `queue_redraw()` en `notify::value` del `vadjustment`.

## Consecuencias

- **Positivas:** Interfaz consistente y legible en GNOME Shell 46 Wayland, scroll fluido sin cortes, edición cómoda de textos largos y código modular (todos los archivos JS `<= 400` líneas, 38/38 pruebas headless en verde).
- **Trade-offs:** No se utiliza el tema dinámico de acentos del usuario en el panel lateral (paleta oscura fija para garantizar contraste); en Wayland, actualizar la extensión requiere cerrar e iniciar sesión para recargar los módulos en GNOME Shell.
