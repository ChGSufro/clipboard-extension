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

## 3. Componentes y Contenedores Modulares

| Componente | Archivo | Responsabilidad Principal | Tecnologías / Protocolos | Estado |
| :--- | :--- | :--- | :--- | :--- |
| **Motor de Persistencia** | [src/storageManager.js](file:///home/chrisg/Antigravity/clipboard-extension/src/storageManager.js) | Lectura/escritura atómica, deduplicación, permisos POSIX, purga e integridad referencial | GJS, GLib, Gio, JSON | `[IMPLEMENTADO]` |
| **Arnés de Pruebas** | [tests/test_storage.js](file:///home/chrisg/Antigravity/clipboard-extension/tests/test_storage.js) | Verificación automatizada headless sin dependencias gráficas | GJS ESM, GLib | `[IMPLEMENTADO]` |
| **Esquemas GSettings** | [schemas/...gschema.xml](file:///home/chrisg/Antigravity/clipboard-extension/schemas/org.gnome.shell.extensions.clipboard-notes.gschema.xml) | Definición declarativa de ajustes de usuario | XML, GSettings | `[IMPLEMENTADO]` |
| **Monitor de Portapapeles** | [src/clipboardMonitor.js](file:///home/chrisg/Antigravity/clipboard-extension/src/clipboardMonitor.js) | Listener de `Meta.Selection` con prevención de bucles de auto-copia (`_ignoreNextChange`) | Meta, St, Shell | `[PROYECTADO]` |
| **Panel Lateral Derecho** | [src/sidebarPanel.js](file:///home/chrisg/Antigravity/clipboard-extension/src/sidebarPanel.js) | Renderizado del contenedor lateral retráctil, pestañas y listas | St, Clutter, Shell | `[PROYECTADO]` |
| **Modal de Confirmación** | [src/confirmDialog.js](file:///home/chrisg/Antigravity/clipboard-extension/src/confirmDialog.js) | Modal de advertencia para operaciones de borrado seguro | ModalDialog, Clutter | `[PROYECTADO]` |
| **Ciclo de Vida** | [extension.js](file:///home/chrisg/Antigravity/clipboard-extension/extension.js) | Punto de entrada ESM, gestión de señales y keybindings (`enable`/`disable`) | GNOME Shell 46 ESM | `[PROYECTADO]` |
| **Preferencias Gráficas** | [prefs.js](file:///home/chrisg/Antigravity/clipboard-extension/prefs.js) | Ventana de ajustes de usuario desacoplada | Libadwaita (`Adw`), Gtk4 | `[PROYECTADO]` |

---

## 4. Principios y Patrones Arquitectónicos

- **Separación de Capas (Clean Architecture):** El motor de datos (`storageManager.js`) está completamente desacoplado de las librerías gráficas de Shell (`St`, `Clutter`). Esto permite ejecutar pruebas 100% headless con `gjs -m`.
- **Seguridad POSIX Restrictiva:**
  - Directorio base creado con permisos `0700` (`rwx------`).
  - Archivos JSON (`history.json` y `notes.json`) escritos con permisos `0600` (`rw-------`).
- **Persistencia Atómica:** La escritura en disco emplea `GLib.file_set_contents`, previniendo archivos corruptos o a medio escribir ante caídas súbitas del entorno.
- **Prevención de Bucle de Auto-Copia:** Cuando el usuario copia un elemento desde el panel a través de `St.Clipboard.set_text()`, se marca una bandera `_ignoreNextChange = true` para no retroalimentar el historial ni alterar el orden.
- **Integridad Referencial Estricta:** Las notas solo pueden pertenecer a una carpeta existente o a la raíz (`folderId: null`). Al eliminar una carpeta, se puede optar por preservar las notas convirtiéndolas en huérfanas (`orphan`) o eliminarlas en cascada (`cascade`).
- **Deduplicación Intra-Carpeta:** Se prohíbe tener dos notas con contenido idéntico en la misma carpeta (`DUPLICATE_NOTE_IN_FOLDER`), permitiendo notas con el mismo contenido en carpetas diferentes.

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
