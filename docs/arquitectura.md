# Arquitectura Técnica — Clipboard & Notes Sidebar

Este documento detalla el diseño arquitectónico, los subsistemas modulares, el ciclo de vida y las reglas de integridad de datos para la extensión **Clipboard & Notes Sidebar** (`clipboard-notes@local`), dirigida a GNOME Shell 46 en Wayland.

---

## 1. Visión General de Subsistemas

```mermaid
flowchart TD
    subgraph GNOME Shell 46
        Indicator["Botón Indicador (Main.panel)"]
        Keybind["Atajo Global (GSettings)"]
        Display["Meta.Display / Selection"]
    end

    subgraph "clipboard-notes@local"
        Ext["extension.js (Ciclo de Vida)"]
        Monitor["clipboardMonitor.js"]
        Panel["sidebarPanel.js (UI / St)"]
        Storage["storageManager.js"]
        Dialog["confirmDialog.js (Modal)"]
    end

    subgraph "Almacenamiento Local (XDG_DATA_HOME)"
        HistoryFile["history.json (0600)"]
        NotesFile["notes.json (0600)"]
    end

    Indicator -->|Alternar visibilidad| Panel
    Keybind -->|Alternar visibilidad| Panel
    Ext -->|enable / disable| Monitor
    Ext -->|enable / disable| Panel
    Display -->|owner-changed| Monitor
    Monitor -->|Capturar nuevo texto| Storage
    Storage -->|Lectura / Escritura atómica| HistoryFile
    Storage -->|Lectura / Escritura atómica| NotesFile
    Panel -->|Consultar y actualizar| Storage
    Panel -->|Confirmar eliminación| Dialog
```

---

## 2. Componentes y Responsabilidades

### 2.1 `extension.js`
- **Responsabilidad:** Punto de entrada canónico de la extensión según el estándar GNOME Shell 45+ ESM.
- **Ciclo de Vida:**
  - `enable()`: Inicializa el gestor de almacenamiento (`storageManager`), suscribe el monitor del portapapeles (`clipboardMonitor`), registra el botón en la barra superior (`Main.panel.addToStatusArea`) y enlaza el atajo de teclado vía GSettings.
  - `disable()`: Destruye actores visuales, desvincula señales de `Meta.Selection`, limpia timeouts de `GLib` y desregistra los keybindings para evitar fugas de memoria.

### 2.2 `prefs.js`
- **Responsabilidad:** Interfaz de configuración gráfica para el usuario.
- **Implementación:** Construida con `Adw` (Libadwaita) y `Gtk4`, desacoplada del proceso principal de GNOME Shell. Permite configurar:
  1. Período de retención del historial (`daily` o `weekly`).
  2. Atajo de teclado global asignado a la acción de alternar el panel.

### 2.3 `src/clipboardMonitor.js`
- **Responsabilidad:** Escuchar eventos `owner-changed` en `Meta.Selection` para `Meta.SelectionType.SELECTION_CLIPBOARD`.
- **Mecanismo Anti-Bucle:**
  - Al realizar una copia desde la interfaz mediante `St.Clipboard.set_text()`, se activa la bandera interna `_ignoreNextChange = true`.
  - El listener descarta la notificación originada por la propia extensión, evitando duplicaciones o promociones no deseadas.
- **Filtro de Contenido:** Solo procesa contenido de texto plano (`text/plain;charset=utf-8`), descartando cadenas vacías o solo compuestas por espacios.

### 2.4 `src/storageManager.js`
- **Responsabilidad:** Gestión de persistencia, deduplicación y purga programada.
- **Ubicación:** `$XDG_DATA_HOME/clipboard-notes@local/` (`~/.local/share/clipboard-notes@local/`).
- **Seguridad en Disco:** Directorio configurado con permisos `0700` y archivos JSON con permisos `0600` para salvaguardar información sensible.
- **Escritura Atómica:** Utiliza `GLib.file_set_contents` o reemplazo sobre archivo temporal para prevenir corrupción ante caídas imprevistas de la sesión.
- **Purga Periódica:** Temporizador `GLib.timeout_add_seconds` que evalúa registros caducados según el intervalo seleccionado (`daily` = 86,400 s, `weekly` = 604,800 s).

### 2.5 `src/sidebarPanel.js`
- **Responsabilidad:** Renderizado y gestión de eventos del panel lateral vertical.
- **Toolkit:** Basado en `St` (Shell Toolkit) y `Clutter`, anclado a `Main.layoutManager.uiGroup`.
- **Vistas:**
  - Pestaña **Historial**: Lista ordenada temporalmente con búsqueda y eliminación.
  - Pestaña **Notas**: Colección persistente clasificada por carpetas de nivel único, creación manual y edición.

### 2.6 `src/confirmDialog.js`
- **Responsabilidad:** Modal de advertencia para operaciones de borrado.
- **Política:** Toda eliminación de notas o vaciado masivo de historial exige confirmación explícita antes de persistir los cambios en disco.

---

## 3. Modelos de Persistencia

### 3.1 `history.json`
```json
{
  "version": 1,
  "items": [
    {
      "id": "uuid-v4",
      "content": "texto copiado",
      "createdAt": "2026-11-23T12:00:00.000Z",
      "updatedAt": "2026-11-23T12:15:00.000Z"
    }
  ]
}
```

### 3.2 `notes.json`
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
      "createdAt": "2026-11-23T12:00:00.000Z",
      "updatedAt": "2026-11-23T12:00:00.000Z"
    }
  ]
}
```
