# Arquitectura del Sistema — Clipboard & Notes Sidebar

Documento de referencia técnica sobre la arquitectura, los módulos, el ciclo de vida, las reglas de integridad y el modelo de persistencia de **Clipboard & Notes Sidebar** (`clipboard-notes@local`), orientada a **GNOME Shell 46–48** (verificada en Ubuntu 24.04.5 LTS, sesión Wayland).

---

## 1. Propósito

Extensión nativa en GJS (ESM) que despliega un panel lateral derecho retráctil para gestionar el historial reciente del portapapeles en texto plano y notas persistentes organizadas en carpetas de un solo nivel, usando almacenamiento JSON local atómico con permisos restrictivos (`0700`/`0600`) y sin servicios externos.

---

## 2. Diagrama de Subsistemas

```mermaid
flowchart TD
    subgraph GNOME_Shell["GNOME Shell 46–48 (Wayland / X11)"]
        Indicator["Indicador Barra Superior (Main.panel)"]
        Keybind["Atajo Global (GSettings)"]
        Selection["Meta.Selection / St.Clipboard"]
        Overview["Main.overview"]
    end

    subgraph Extension["clipboard-notes@local"]
        Ext["extension.js"]
        Monitor["src/clipboardMonitor.js"]
        Panel["src/sidebarPanel.js"]
        History["src/historyView.js"]
        Notes["src/notesView.js"]
        Editor["src/noteEditorDialog.js"]
        Confirm["src/confirmDialog.js"]
        Helpers["src/uiHelpers.js"]
        I18n["src/i18n.js"]
        Utils["src/utils.js"]
        Storage["src/storageManager.js"]
    end

    subgraph Prefs["Proceso Preferencias (GTK4 / Libadwaita)"]
        PrefsWin["prefs.js"]
    end

    subgraph Disk["$XDG_DATA_HOME/clipboard-notes@local/ (0700)"]
        HistFile["history.json (0600)"]
        NotesFile["notes.json (0600)"]
    end

    Indicator --> Panel
    Keybind --> Panel
    Overview --> Panel
    Ext --> Monitor
    Ext --> Panel
    Ext --> Storage
    Selection --> Monitor
    Monitor --> Storage
    Monitor --> Ext
    Panel --> History
    Panel --> Notes
    Panel --> I18n
    History --> Editor
    History --> Confirm
    History --> Helpers
    History --> Utils
    Notes --> Editor
    Notes --> Confirm
    Notes --> Helpers
    Notes --> Utils
    Editor --> Storage
    PrefsWin --> I18n
    Storage --> HistFile
    Storage --> NotesFile
```

---

## 3. Módulos y Responsabilidades

| Componente | Archivo | Responsabilidad | Toolkits / APIs |
| :--- | :--- | :--- | :--- |
| **Ciclo de Vida e Indicador** | [extension.js](../extension.js) | Arranque y limpieza en `enable()`/`disable()`, indicador con contador en vivo en barra superior, keybindings y sincronización de retención | GNOME Shell ESM, `Meta`, `Shell`, `St` |
| **Motor de Persistencia** | [src/storageManager.js](../src/storageManager.js) | Escritura atómica JSON (`0700`/`0600`), CRUD, deduplicación, integridad referencial y purga periódica | GJS, `GLib`, `Gio` |
| **Monitor de Portapapeles** | [src/clipboardMonitor.js](../src/clipboardMonitor.js) | Listener de `owner-changed`, filtro MIME de texto plano UTF-8, bloqueo anti-bucle (`_ignoreNextChange`) y callback `onItemCaptured` | `Meta.Selection`, `St.Clipboard` |
| **Panel Lateral y Navegación** | [src/sidebarPanel.js](../src/sidebarPanel.js) | Contenedor lateral (`380px`) en monitor activo, backdrop click-outside, cierre en Overview, animación slide, búsqueda y pestañas con contadores | `St`, `Clutter`, `Main` |
| **Vista de Historial** | [src/historyView.js](../src/historyView.js) | Alta manual (`Enter`), barra de retención con limpieza masiva, tarjetas con detección de comandos, timestamps relativos, expansión y guardado como nota | `St`, `Clutter`, `GLib` |
| **Vista de Notas y Carpetas** | [src/notesView.js](../src/notesView.js) | Selector desplegable de carpetas, alta inline/borrado contextual de carpetas, píldoras deterministas y tarjetas de notas con estilo para comandos y Markdown | `St`, `Clutter` |
| **Editor Emergente Modal** | [src/noteEditorDialog.js](../src/noteEditorDialog.js) | Diálogo modal (`620px`) para crear/editar notas y editar clips del historial con `St.ScrollView` independiente, auto-scroll al cursor y contador en vivo | `ModalDialog`, `GObject`, `Pango`, `St` |
| **Modal de Confirmación** | [src/confirmDialog.js](../src/confirmDialog.js) | Diálogo modal con insignia de advertencia para confirmar acciones destructivas, con liberación explícita de recursos | `ModalDialog`, `GObject`, `Pango`, `St` |
| **Helpers de UI** | [src/uiHelpers.js](../src/uiHelpers.js) | Construcción reutilizable de botones, botones con icono, ajuste de wrap y banner de copia | `St`, `Clutter`, `Pango` |
| **Internacionalización** | [src/i18n.js](../src/i18n.js) | Diccionarios simétricos `en`/`es`, fallback a inglés, interpolación de parámetros y reactividad vinculada a GSettings | GJS puro + `Gio.Settings` |
| **Utilidades Puras** | [src/utils.js](../src/utils.js) | Filtros, truncado, derivación de título, validación MIME, detección de comandos/Markdown, tiempo relativo, formato de atajos, variante de carpeta y estadísticas de texto | GJS puro |
| **Preferencias Gráficas** | [prefs.js](../prefs.js) | Ventana en proceso separado para idioma, retención y atajo global (grabador `Gtk.EventControllerKey` y normalización de aceleradores) | `Adw` (Libadwaita), `Gtk` 4, `Gdk` 4 |
| **Esquema GSettings** | [gschema.xml](../schemas/org.gnome.shell.extensions.clipboard-notes.gschema.xml) | Claves `retention-period`, `toggle-sidebar-shortcut` y `language` | XML, GSettings |
| **Estilos Visuales** | [stylesheet.css](../stylesheet.css) | Paleta oscura por capas compatible con `St`, anulando estilos heredados de `StEntry` y `modal-dialog-content-box` | CSS `St` |

---

## 4. Principios de Diseño

- **Separación de procesos y capas:** El proceso de GNOME Shell usa exclusivamente `St`/`Clutter`/`Meta`/`Shell`; GTK4/Libadwaita queda aislado en `prefs.js`. La lógica pura (`src/utils.js`, `src/i18n.js`) y la persistencia (`src/storageManager.js`) pueden probarse en modo headless con `gjs -m`.
- **Seguridad POSIX y atomicidad:** Directorio de datos con permisos `0700` y archivos JSON con permisos `0600`, escritos mediante `GLib.file_set_contents`.
- **Prevención de bucle de auto-copia:** `copyText()` activa `_ignoreNextChange = true` para evitar que una copia interna vuelva a registrarse o altere el orden del historial.
- **Integridad referencial y deduplicación:** Las notas pertenecen a una carpeta existente o a `folderId: null`. Se impiden duplicados exactos dentro de la misma carpeta (`DUPLICATE_NOTE_IN_FOLDER`), permitiéndose en carpetas distintas.
- **Filtro MIME estricto:** Se aceptan únicamente tipos textuales (`text/plain`, `utf8_string`, `string`), rechazando `text/uri-list`, `image/*`, `application/octet-stream` y `application/x-rootwindow-drop`.
- **Interacción y repintado en Mutter/GNOME Shell 46:**
  - Backdrop reactivo bajo el panel para cerrar al hacer clic fuera y cierre automático en `Main.overview` (`showing`).
  - Edición de textos largos en `NoteEditorDialog` (sin anidar `St.ScrollView`) con alineación superior, auto-scroll al cursor (`position_to_coords`) y estadísticas en vivo.
  - `clip_to_allocation: true` y `queue_redraw()` en `notify::value` del `vadjustment` en ambos `St.ScrollView`, sin `transition-duration` en tarjetas scrolleables, para evitar franjas congeladas durante el scroll.
- **Limpieza estricta del ciclo de vida:** `disable()` desconecta todas las señales, timers, keybindings, actores de `Main.layoutManager` y destruye el indicador y los modales tras cerrarlos.

---

## 5. Requerimientos No Funcionales

| Categoría | Objetivo | Mecanismo |
| :--- | :--- | :--- |
| **Latencia I/O** | `< 20ms` en operaciones locales | Caché en memoria y JSON local en `$XDG_DATA_HOME`. |
| **Huella en Shell** | Mínima y sin fugas en lock/unlock | Liberación explícita en `disable()` y `destroy()`. |
| **Atomicidad** | Resistencia a cortes o corrupción | `GLib.file_set_contents` y recuperación a estado vacío. |
| **Seguridad local** | Acceso exclusivo del usuario | Permisos `0700` en directorio y `0600` en archivos. |
| **Compatibilidad** | GNOME Shell `46`, `47`, `48` | Módulos ES y widgets nativos `St`/`Clutter`. |

---

## 6. Modelos de Datos

### 6.1 `history.json` (Sujeto a purga)

```json
{
  "version": 1,
  "items": [
    {
      "id": "uuid-v4",
      "content": "nmap -sV -p 22,80,443 192.168.1.1",
      "createdAt": "2026-12-23T12:00:00.000Z",
      "updatedAt": "2026-12-23T12:15:00.000Z"
    }
  ]
}
```

### 6.2 `notes.json` (Permanente)

```json
{
  "version": 1,
  "folders": [
    {
      "id": "folder-uuid-1",
      "name": "Comandos Linux"
    }
  ],
  "notes": [
    {
      "id": "note-uuid-1",
      "folderId": "folder-uuid-1",
      "title": "Actualización de sistema",
      "content": "sudo apt update && sudo apt upgrade -y",
      "createdAt": "2026-12-23T12:00:00.000Z",
      "updatedAt": "2026-12-23T12:00:00.000Z"
    }
  ]
}
```

---

## 7. Documentación Relacionada

- [README.md](../README.md) — Descripción general, instalación rápida, GSettings y atajos.
- [ADR-0001 — UI Nativa, Vistas Desacopladas y Editor Modal](adr/0001-arquitectura-ui-nativa-y-editor-modal.md)
- [CONTRIBUTING.md](../CONTRIBUTING.md) — Convenciones de ramas, commits, pruebas y PRs.
