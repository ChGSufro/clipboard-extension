---
title: Arquitectura General del Sistema — Clipboard & Notes Sidebar
owner: "[@equipo-desarrollo]"
status: active
last_reviewed: "2026-11-23"
---

# Arquitectura General del Sistema: Clipboard & Notes Sidebar

Este documento describe la estructura fundamental, las fronteras operativas, el ciclo de vida y las reglas de integridad de datos para la extensión **Clipboard & Notes Sidebar** (`clipboard-notes@local`), dirigida a GNOME Shell 46 en sesión Wayland.

---

## 1. Propósito y Misión del Sistema

Proveer una extensión nativa para GNOME Shell 46 (Ubuntu 24.04 LTS, sesión Wayland) desarrollada en GJS (ESM) que integre un panel lateral derecho retráctil para gestionar el historial reciente de portapapeles en texto plano y notas permanentes organizadas en carpetas de un solo nivel, garantizando persistencia atómica con permisos restringidos `0600` sin dependencias de servicios externos ni frameworks pesados.

---

## 2. Diagrama de Subsistemas y Fronteras (Living Architecture)

En cumplimiento de las directivas S01 y S08, todos los componentes del sistema se encuentran plenamente implementados, certificados e integrados:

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
        TestSuiteStorage["tests/test_storage.js"]
        TestSuiteSidebar["tests/test_sidebar_logic.js"]
    end

    subgraph "Almacenamiento Local (XDG_DATA_HOME)"
        HistoryFile["history.json (Permisos 0600)"]
        NotesFile["notes.json (Permisos 0600)"]
    end

    TestSuiteStorage -->|Auditoría determinista| Storage
    TestSuiteSidebar -->|Auditoría de filtros y lógica| Panel
    Indicator -->|Alternar visibilidad| Panel
    Keybind -->|Alternar visibilidad| Panel
    Ext -->|enable / disable| Monitor
    Ext -->|enable / disable| Panel
    Display -->|owner-changed| Monitor
    Monitor -->|Capturar nuevo texto UTF-8| Storage
    Panel -->|Consultar y mutar datos| Storage
    Panel -->|Confirmar eliminación| Dialog
    Storage -->|Lectura / Escritura atómica (0600)| HistoryFile
    Storage -->|Lectura / Escritura atómica (0600)| NotesFile
```

---

## 3. Componentes y Contenedores Modulares

| Componente | Archivo | Responsabilidad Principal | Tecnologías / Protocolos | Estado |
| :--- | :--- | :--- | :--- | :--- |
| **Motor de Persistencia** | [src/storageManager.js](file:///home/chrisg/Antigravity/clipboard-extension/src/storageManager.js) | Lectura/escritura atómica, deduplicación, permisos POSIX, purga e integridad referencial | GJS, GLib, Gio, JSON | `[IMPLEMENTADO Y CERTIFICADO]` |
| **Arnés de Almacenamiento** | [tests/test_storage.js](file:///home/chrisg/Antigravity/clipboard-extension/tests/test_storage.js) | Verificación headless de permisos POSIX, purga, deduplicación y CRUD (10 tests) | GJS ESM, GLib | `[IMPLEMENTADO Y CERTIFICADO]` |
| **Arnés de Lógica de UI** | [tests/test_sidebar_logic.js](file:///home/chrisg/Antigravity/clipboard-extension/tests/test_sidebar_logic.js) | Verificación headless de filtros de búsqueda, truncado multilínea, colisiones, tipos MIME y normalización de atajos | GJS ESM | `[IMPLEMENTADO Y CERTIFICADO]` |
| **Monitor de Portapapeles** | [src/clipboardMonitor.js](file:///home/chrisg/Antigravity/clipboard-extension/src/clipboardMonitor.js) | Listener de `Meta.Selection`, filtro UTF-8 estricto y prevención de bucle anti-captura (`_ignoreNextChange`) | Meta, St, Shell | `[IMPLEMENTADO Y CERTIFICADO]` |
| **Panel Lateral Derecho** | [src/sidebarPanel.js](file:///home/chrisg/Antigravity/clipboard-extension/src/sidebarPanel.js) | Renderizado lateral adaptativo en monitor Wayland, búsqueda reactiva, pestañas y CRUD | St, Clutter, Shell | `[IMPLEMENTADO Y CERTIFICADO]` |
| **Modal de Confirmación** | [src/confirmDialog.js](file:///home/chrisg/Antigravity/clipboard-extension/src/confirmDialog.js) | Modal de advertencia para confirmación obligatoria en operaciones destructivas | ModalDialog, Clutter | `[IMPLEMENTADO Y CERTIFICADO]` |
| **Ciclo de Vida** | [extension.js](file:///home/chrisg/Antigravity/clipboard-extension/extension.js) | Punto de entrada ESM, gestión de señales y keybindings (`enable`/`disable`) | GNOME Shell 46 ESM | `[IMPLEMENTADO Y CERTIFICADO]` |
| **Preferencias Gráficas** | [prefs.js](file:///home/chrisg/Antigravity/clipboard-extension/prefs.js) | Ventana de ajustes Libadwaita para retención de historial y atajo de teclado | Libadwaita (`Adw`), Gtk4 | `[IMPLEMENTADO Y CERTIFICADO]` |
| **Esquemas GSettings** | [schemas/...gschema.xml](file:///home/chrisg/Antigravity/clipboard-extension/schemas/org.gnome.shell.extensions.clipboard-notes.gschema.xml) | Definición declarativa de ajustes de usuario (`retention-period`, `toggle-sidebar-shortcut`) | XML, GSettings | `[IMPLEMENTADO Y CERTIFICADO]` |

---

## 4. Principios y Patrones Arquitectónicos

- **Separación de Capas (Clean Architecture):** El motor de datos (`storageManager.js`) y las funciones puras de procesamiento de UI (`test_sidebar_logic.js`) están desacoplados de las dependencias gráficas de Shell (`St`, `Clutter`), permitiendo ejecución de pruebas 100% headless con `gjs -m`.
- **Seguridad POSIX Restrictiva:**
  - Directorio base creado con permisos `0700` (`rwx------`).
  - Archivos JSON (`history.json` y `notes.json`) escritos con permisos `0600` (`rw-------`).
- **Persistencia Atómica:** La escritura en disco emplea `GLib.file_set_contents`, previniendo archivos corruptos o a medio escribir ante caídas súbitas del entorno.
- **Prevención Determinista de Bucle de Auto-Copia:** Cuando el usuario copia un elemento desde el panel a través de `St.Clipboard.set_text()`, se marca una bandera `_ignoreNextChange = true` para no retroalimentar el historial ni alterar el orden.
- **Integridad Referencial Estricta:** Las notas solo pueden pertenecer a una carpeta existente o a la raíz (`folderId: null`). Al eliminar una carpeta, se puede optar por preservar las notas convirtiéndolas en huérfanas (`orphan`) o eliminarlas en cascada (`cascade`).
- **Deduplicación Intra-Carpeta:** Se prohíbe tener dos notas con contenido idéntico en la misma carpeta (`DUPLICATE_NOTE_IN_FOLDER`), permitiendo notas con el mismo contenido en carpetas diferentes.
- **Filtrado Estricto de Tipos MIME:** Se rechaza de forma determinista cualquier contenido que provenga de listas de URIs (`text/uri-list`), binarios o imágenes, procesando exclusivamente cadenas de texto plano UTF-8.
- **Sincronización Reactiva de Retención:** La extensión escucha cambios en GSettings (`changed::retention-period`) sincronizando inmediatamente la política en `StorageManager` y ajustando la cadencia de purga periódica sin requerir reinicio de sesión.
- **Gestión Estricta del Ciclo de Vida y Destrucción de Modales:** Todo diálogo de confirmación (`ConfirmDialog`) invoca explícitamente `this.destroy()` tras `this.close()`, liberando recursos de Clutter y evitando fugas de memoria o retención de eventos modales.
- **Grabación y Normalización Interactiva de Aceleradores:** Para solventar restricciones de foco con teclas especiales (`Tab`) o modificadores (`Ctrl`, `Alt`, `Super`, `Shift`), la interfaz de preferencias emplea un controlador `Gtk.EventControllerKey` que captura el evento puro antes de la propagación del foco, transformándolo deterministamente a aceleradores canónicos de GTK vía `Gtk.accelerator_name` y una función pura de normalización (`normalizeAccelerator`).
- **Retroalimentación Visual Inmediata de Copia:** Al activar la acción de copiado sobre un registro de historial o nota, el sistema ejecuta tres niveles coordinados de confirmación sin bloquear la interfaz: activación de clase CSS transitoria (`.clipboard-card-copied`) para realce cromático de la tarjeta, conmutación temporal de la etiqueta a "✓ Copied to clipboard!" durante 1200 ms, y despacho de notificación nativa OSD en el compositor a través de `Main.osdWindowManager.show()`.
- **Manejo Dinámico y Truncado Reactivo de Bloques Multilínea:** Los elementos que contienen saltos de línea o superan el umbral inicial de 3 líneas o 200 caracteres incorporan un control de alternancia interactivo (`▼ Expandir` / `▲ Colapsar`). Al activarse, se elimina la restricción de altura y elipsis, permitiendo la visualización íntegra del bloque de código o texto. Adicionalmente, el formulario de creación/edición de notas habilita `single_line_mode = false` y `line_wrap = true` sobre `Clutter.Text` para captura cómoda de comandos multilínea.

---

## 5. Matriz de Requerimientos No Funcionales (NFR)

| Categoría | Métrica Objetivo | Mecanismo de Garantía |
| :--- | :--- | :--- |
| **Tiempo de Respuesta I/O** | `< 20ms` en lecturas/escrituras locales | Archivos JSON planos en disco local y caché en memoria. |
| **Consumo de Memoria** | `< 15 MB` de huella en GNOME Shell | Limpieza estricta de señales y referencias en `disable()`. |
| **Atomicidad de Escritura** | 100% libre de corrupción por caída | `GLib.file_set_contents` sobre sistema de ficheros POSIX. |
| **Seguridad de Datos** | Acceso exclusivo al usuario de la sesión | Permisos octales `0600` en ficheros y `0700` en directorio. |
| **Compatibilidad** | GNOME Shell 46 / Wayland / Ubuntu 24.04 | Módulos ECMAScript y widgets nativos `St`/`Clutter`. |

---

## 6. Modelos de Persistencia

### 6.1 `history.json` (Purga Configurable)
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
      "createdAt": "2026-11-23T12:00:00.000Z",
      "updatedAt": "2026-11-23T12:00:00.000Z"
    }
  ]
}
```

---

## 7. Documentación Relacionada y Trazabilidad

- **Especificación Original de Requerimientos:** [.agents/SPEC.md](file:///home/chrisg/Antigravity/clipboard-extension/.agents/SPEC.md)
- **Protocolo de Ramas y Control de Versiones:** [docs/flujo-trabajo.md](file:///home/chrisg/Antigravity/clipboard-extension/docs/flujo-trabajo.md)
- **Guía de Contribución y Estándares:** [CONTRIBUTING.md](file:///home/chrisg/Antigravity/clipboard-extension/CONTRIBUTING.md)
