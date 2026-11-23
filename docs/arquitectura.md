# Arquitectura Técnica — Clipboard & Notes Sidebar

Este documento detalla el diseño arquitectónico, los subsistemas modulares, el ciclo de vida y las reglas de integridad de datos para la extensión **Clipboard & Notes Sidebar** (`clipboard-notes@local`), dirigida a GNOME Shell 46 en Wayland.

---

## 1. Visión General de Subsistemas (Living Architecture)

En cumplimiento de las directivas S01 y S08, las relaciones operativas implementadas se presentan de forma diferenciada respecto a las integraciones en desarrollo marcadas con `[PROYECTADO]`:

```mermaid
flowchart TD
    subgraph GNOME Shell 46
        Indicator["Botón Indicador (Main.panel) [PROYECTADO]"]
        Keybind["Atajo Global (GSettings) [PROYECTADO]"]
        Display["Meta.Display / Selection [PROYECTADO]"]
    end

    subgraph "clipboard-notes@local"
        Ext["extension.js (Ciclo de Vida) [PROYECTADO]"]
        Monitor["clipboardMonitor.js [PROYECTADO]"]
        Panel["sidebarPanel.js (UI / St) [PROYECTADO]"]
        Storage["storageManager.js [IMPLEMENTADO]"]
        Dialog["confirmDialog.js (Modal) [PROYECTADO]"]
        TestSuite["tests/test_storage.js [IMPLEMENTADO]"]
    end

    subgraph "Almacenamiento Local (XDG_DATA_HOME)"
        HistoryFile["history.json (Permisos 0600) [IMPLEMENTADO]"]
        NotesFile["notes.json (Permisos 0600) [IMPLEMENTADO]"]
    end

    TestSuite -->|Auditoría determinista| Storage
    Storage -->|Lectura / Escritura atómica (0600)| HistoryFile
    Storage -->|Lectura / Escritura atómica (0600)| NotesFile
    Monitor -.->|Capturar texto [PROYECTADO]| Storage
    Panel -.->|Consultar y mutar datos [PROYECTADO]| Storage
    Panel -.->|Confirmar eliminación [PROYECTADO]| Dialog
    Indicator -.->|Alternar visibilidad [PROYECTADO]| Panel
    Keybind -.->|Alternar visibilidad [PROYECTADO]| Panel
    Ext -.->|enable / disable [PROYECTADO]| Monitor
    Ext -.->|enable / disable [PROYECTADO]| Panel
    Display -.->|owner-changed [PROYECTADO]| Monitor
```

---

## 2. Componentes y Responsabilidades

### 2.1 `src/storageManager.js` [IMPLEMENTADO Y CERTIFICADO]
- **Responsabilidad:** Motor central de persistencia, deduplicación, validación de integridad referencial y purga periódica.
- **Ubicación en Disco:** `$XDG_DATA_HOME/clipboard-notes@local/` (`~/.local/share/clipboard-notes@local/`), configurable en el constructor para testing aislado (`customBasePath`).
- **Seguridad POSIX:**
  - Directorio base asegurado con permisos octales `0700` (`rwx------`).
  - Archivos JSON (`history.json` y `notes.json`) asegurados con permisos octales `0600` (`rw-------`).
- **Escritura Atómica:** Implementada mediante `GLib.file_set_contents` y preservación de permisos tras sobrescritura.
- **Resiliencia:** Recuperación automática ante ficheros vacíos o JSON malformados, retornando estructuras por defecto sin provocar fallos de ejecución.
- **API Pública Consolidada:**
  - **Historial:** `getHistory()`, `getHistoryItemById(id)`, `addHistoryItem(content)`, `updateHistoryItem(id, newContent)`, `deleteHistoryItem(id)`, `clearHistory()`, `purgeOldHistory(retentionPeriod, referenceTimestampMs)`.
  - **Carpetas (Un Solo Nivel):** `getFolders()`, `getFolderById(id)`, `createFolder(name)`, `updateFolder(id, newName)`, `deleteFolder(id, cascadeAction)`.
  - **Notas:** `getNotes(folderId)`, `getNoteById(id)`, `addNote({ folderId, title, content })`, `updateNote(id, { folderId, title, content })`, `deleteNote(id)`, `clearNotes()`.

### 2.2 `tests/test_storage.js` [IMPLEMENTADO Y CERTIFICADO]
- **Responsabilidad:** Arnés de pruebas unitarias y de integración headless en GJS ESM.
- **Escenarios Validados (10/10):**
  1. Permisos POSIX en directorio base (`0700`) y ficheros JSON atómicos (`0600`).
  2. Resiliencia ante JSON corrupto o inexistente con recuperación limpia.
  3. CRUD de historial y rechazo de cadenas vacías o espacios.
  4. Deduplicación exacta de historial con promoción al índice `0` y preservación de ID original.
  5. Purga determinista diaria (24h) y semanal (7d) con timestamps simulados.
  6. CRUD de carpetas de un solo nivel y prevención de nombres duplicados (case-insensitive).
  7. CRUD de notas con filtrado por carpeta o notas en raíz.
  8. Detección de colisiones de deduplicación intra-carpeta (`DUPLICATE_NOTE_IN_FOLDER`).
  9. Autorización de notas idénticas en carpetas diferentes.
  10. Integridad referencial al eliminar carpetas: soporte de orfandad (`orphan`, `folderId = null`) y borrado en cascada (`cascade`).

### 2.3 `src/clipboardMonitor.js` [ANDAMIAJE / PROYECTADO]
- **Responsabilidad:** Escuchar eventos `owner-changed` en `Meta.Selection` para `Meta.SelectionType.SELECTION_CLIPBOARD`.
- **Mecanismo Anti-Bucle:**
  - Al realizar una copia desde la interfaz mediante `St.Clipboard.set_text()`, se activa la bandera interna `_ignoreNextChange = true`.
  - El listener descarta la notificación originada por la propia extensión, evitando duplicaciones o promociones no deseadas.
- **Filtro de Contenido:** Solo procesa contenido de texto plano (`text/plain;charset=utf-8`), descartando cadenas vacías o compuestas exclusivamente por espacios.

### 2.4 `src/sidebarPanel.js` [ANDAMIAJE / PROYECTADO]
- **Responsabilidad:** Renderizado y gestión de eventos del panel lateral vertical.
- **Toolkit:** Basado en `St` (Shell Toolkit) y `Clutter`, anclado a `Main.layoutManager.uiGroup`.
- **Vistas:** Pestaña Historial y pestaña Notas (clasificada por carpetas de nivel único).

### 2.5 `src/confirmDialog.js` [ANDAMIAJE / PROYECTADO]
- **Responsabilidad:** Modal de advertencia derivado de `ModalDialog.ModalDialog` para confirmación previa a eliminaciones destructivas.

### 2.6 `extension.js` [ANDAMIAJE / PROYECTADO]
- **Responsabilidad:** Punto de entrada según el estándar GNOME Shell 46 ESM.
- **Ciclo de Vida:** Orquestación de `enable()` y `disable()`, garantizando desconexión limpia de señales, eliminación de keybindings y destrucción de actores.

### 2.7 `prefs.js` [ANDAMIAJE / PROYECTADO]
- **Responsabilidad:** Ventana de configuración Libadwaita (`Adw.PreferencesWindow`) para retención (`daily` o `weekly`) y atajos.

---

## 3. Modelos de Persistencia

### 3.1 `history.json`
```json
{
  "version": 1,
  "items": [
    {
      "id": "uuid-v4",
      "content": "nmap -sV -p 22,80,443 192.168.1.1",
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
