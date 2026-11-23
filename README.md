# Clipboard & Notes Sidebar (`clipboard-notes@local`)

![CI](https://img.shields.io/badge/CI-passing-brightgreen)
![GNOME](https://img.shields.io/badge/GNOME-46-blue)
![Runtime](https://img.shields.io/badge/GJS-ESM-orange)
![Licencia](https://img.shields.io/badge/licencia-GPL--3.0-lightgrey)

Extensión nativa para **GNOME Shell 46** (Ubuntu 24.04 LTS, sesión Wayland) desarrollada en GJS (ESM). Proporciona un panel lateral derecho vertical retráctil para gestionar el historial reciente del portapapeles en texto plano y una colección persistente de notas y comandos organizados en carpetas de un solo nivel.

---

## Tabla de Contenidos

- [Características Principales](#características-principales)
- [Arquitectura y Stack Tecnológico](#arquitectura-y-stack-tecnológico)
- [Requisitos Previos](#requisitos-previos)
- [Inicio Rápido (Quick Start en 2 minutos)](#inicio-rápido-quick-start-en-2-minutos)
- [Configuración y Ajustes GSettings](#configuración-y-ajustes-gsettings)
- [Uso y Verificación](#uso-y-verificación)
- [Estructura del Repositorio](#estructura-del-repositorio)
- [Pruebas y Calidad de Código](#pruebas-y-calidad-de-código)
- [Estado de Implementación (Living Architecture)](#estado-de-implementación-living-architecture)
- [Documentación Extendida](#documentación-extendida)
- [Contribución y Licencia](#contribución-y-licencia)

---

## Características Principales

- **Panel Lateral Retráctil:** Integración nativa en el escritorio de GNOME Shell mediante un indicador en la barra superior (`Main.panel.addToStatusArea`), anclado geométricamente al borde derecho del monitor activo (`Main.layoutManager.getWorkAreaForMonitor`) y atajo de teclado global configurable.
- **Grabador Interactivo de Atajos:** Selector en preferencias Libadwaita con escucha interactiva de eventos de teclado (`Gtk.EventControllerKey`), compatibilidad total con teclas especiales y modificadores (`<Control>`, `<Alt>`, `<Super>`, `<Shift>`, Tab), botón de limpieza y normalizador heurístico automático.
- **Búsqueda Reactiva en Tiempo Real:** Campo de búsqueda en cabecera con filtrado instantáneo para registros de historial y notas.
- **Historial de Portapapeles:** Captura automática de texto plano UTF-8 (`Meta.Selection`), con filtro de seguridad (descarte de URIs/binarios), prevención determinista de bucles de auto-copia (`_ignoreNextChange`) y deduplicación con promoción al índice superior.
- **Notas y Comandos Persistentes:** Almacenamiento local estructurado en carpetas de un solo nivel con operaciones CRUD completas (crear, listar, editar y copiar con un clic), incluyendo soporte de edición multilínea en Clutter.
- **Soporte Dinámico para Bloques Multilínea:** Detección de texto multilínea y caracteres extensos con truncado inicial a 3 líneas y botón interactivo de alternancia (`▼`/`▲`) para expandir y colapsar bloques de texto completos bajo demanda.
- **Feedback Visual Inmediato al Copiar:** Indicador de confirmación reactivo al copiar con un clic, combinando resplandor visual verde en la tarjeta (`.clipboard-card-copied`), etiqueta temporal de estado ("✓ Copied to clipboard!") y notificación nativa OSD en el centro de pantalla (`Main.osdWindowManager`).
- **Borrado Seguro con Modal:** Eliminación individual o vaciado masivo protegido mediante diálogo modal nativo de confirmación (`ConfirmDialog`), registrado formalmente como GType con `GObject.registerClass` y destrucción explícita de recursos.
- **Política de Retención Configurable:** Purga automática del historial (diaria: 24 horas, o semanal: 7 días), preservando indefinidamente las notas del usuario.
- **Seguridad y Persistencia Atómica:** Archivos JSON en `$XDG_DATA_HOME/clipboard-notes@local/` con permisos octales estrictos `0600` para ficheros y `0700` para el directorio base.

---

## Arquitectura y Stack Tecnológico

- **Lenguaje / Runtime:** GJS (GNOME JavaScript) con estándar obligatorio ESM (`import` / `export`).
- **UI Toolkit:** `St` (Shell Toolkit), `Clutter` y widgets nativos de GNOME Shell.
- **Ventana de Preferencias:** Libadwaita (`Adw`) y `Gtk4` desacoplada del proceso principal de GNOME Shell.
- **Persistencia de Datos:** Archivos JSON independientes (`history.json` y `notes.json`) con escritura atómica vía `GLib.file_set_contents`.
- **Configuración de Sistema:** Esquemas compilados GSettings (`org.gnome.shell.extensions.clipboard-notes`).

> Para la descripción arquitectónica completa y modelos de componentes, consulta [docs/arquitectura.md](file:///home/chrisg/Antigravity/clipboard-extension/docs/arquitectura.md).

---

## Requisitos Previos

Asegúrate de contar con las siguientes herramientas instaladas en tu sistema:

- **Sistema Operativo:** Ubuntu 24.04 LTS (o distribución Linux con soporte para sesión Wayland).
- **Entorno de Escritorio:** GNOME Shell `>= 46.0`.
- **Runtime:** `gjs` (GNOME JavaScript).
- **Herramientas de Compilación:** `glib-compile-schemas` (paquete `libglib2.0-bin`).
- **Librerías de Preferencias:** `libadwaita-1` y `gtk4`.

---

## Inicio Rápido (Quick Start en 2 minutos)

Sigue estos pasos para compilar, probar e instalar la extensión en tu entorno local:

```bash
# 1. Compilar los esquemas GSettings locales
glib-compile-schemas schemas/

# 2. Ejecutar las suites de pruebas deterministas (Headless)
gjs -m tests/test_storage.js
gjs -m tests/test_sidebar_logic.js

# 3. Empaquetar e instalar formalmente la extensión (sin enlaces simbólicos)
gnome-extensions pack --extra-source=src --schema=schemas/org.gnome.shell.extensions.clipboard-notes.gschema.xml --force -o /tmp .
gnome-extensions install -f /tmp/clipboard-notes@local.shell-extension.zip

# 4. En Wayland, cerrar sesión e iniciar nuevamente para registrar la extensión en el compositor
# 5. Habilitar la extensión
gnome-extensions enable clipboard-notes@local
```

---

## Configuración y Ajustes GSettings

El esquema `org.gnome.shell.extensions.clipboard-notes` expone los siguientes parámetros:

| Clave | Tipo | Valor por Defecto | Valores Permitidos | Descripción |
| :--- | :---: | :---: | :---: | :--- |
| `retention-period` | string | `'daily'` | `'daily'`, `'weekly'` | Política de purga automática del historial (24h o 7d). |
| `toggle-sidebar-shortcut` | array of strings (`as`) | `[]` | Lista de atajos (ej. `['<Super>v']`) | Combinación de teclas para alternar la visibilidad del panel lateral. |

---

## Uso y Verificación

Comprueba el estado de la extensión y sus esquemas instalados:

```bash
# Verificar información de la extensión
gnome-extensions info clipboard-notes@local

# Abrir ventana de preferencias gráficas
gnome-extensions prefs clipboard-notes@local
```

---

## Estructura del Repositorio

```text
clipboard-notes@local/
├── metadata.json                 # Metadatos, UUID y versiones soportadas de GNOME Shell
├── extension.js                  # Punto de entrada y ciclo de vida de la extensión (enable/disable)
├── prefs.js                      # Configuración gráfica con Libadwaita (preferencias)
├── stylesheet.css                # Estilos del panel lateral, tarjetas, modales y buscador
├── schemas/
│   └── org.gnome.shell.extensions.clipboard-notes.gschema.xml
├── src/
│   ├── clipboardMonitor.js       # Captura de Meta.Selection, filtro UTF-8 y bloqueo anti-bucle
│   ├── storageManager.js         # Persistencia atómica JSON, permisos 0600 y motor de purga
│   ├── sidebarPanel.js           # Contenedor lateral derecho, pestañas, búsqueda y CRUD
│   └── confirmDialog.js          # Modal nativo de confirmación para borrado seguro
├── tests/
│   ├── test_storage.js           # Suite de pruebas headless de persistencia y permisos (10 escenarios)
│   └── test_sidebar_logic.js     # Suite de pruebas headless de lógica de UI, filtros y atajos (7 escenarios)
├── docs/
│   ├── arquitectura.md           # Especificación arquitectónica y modelos de persistencia
│   └── flujo-trabajo.md          # Protocolo de ramas y control de versiones
├── CONTRIBUTING.md               # Guía de contribución, ramas y estándares de commit
└── README.md                     # Puerta de entrada principal del repositorio
```

---

## Pruebas y Calidad de Código

Ejecuta los comandos deterministas de validación estática y pruebas sin requerir interfaz gráfica:

```bash
# 1. Ejecutar suite de pruebas de persistencia y modelos de datos (10 escenarios)
gjs -m tests/test_storage.js

# 2. Ejecutar suite de pruebas de lógica de UI, filtros, tipos MIME y atajos (7 escenarios)
gjs -m tests/test_sidebar_logic.js

# 3. Comprobar sintaxis de esquemas GSettings
glib-compile-schemas --strict schemas/

# 4. Comprobar sintaxis de todos los módulos JavaScript
find . -name "*.js" -not -path "*/.*" -exec node -c {} +
```

---

## Estado de Implementación (Living Architecture)

| Componente | Archivo | Estado Actual | Evidencia de Verificación |
| :--- | :--- | :--- | :--- |
| **Motor de Almacenamiento** | [src/storageManager.js](file:///home/chrisg/Antigravity/clipboard-extension/src/storageManager.js) | Implementado y Certificado | 10/10 pruebas headless superadas (`0700`/`0600`, purga, deduplicación e integridad referencial). |
| **Suite de Almacenamiento** | [tests/test_storage.js](file:///home/chrisg/Antigravity/clipboard-extension/tests/test_storage.js) | Implementado y Operativo | Salida determinista con código `0` en GJS ESM (145 ms). |
| **Suite de Lógica de UI** | [tests/test_sidebar_logic.js](file:///home/chrisg/Antigravity/clipboard-extension/tests/test_sidebar_logic.js) | Implementado y Operativo | Salida determinista con código `0` en GJS ESM (3 ms, 7/7 pruebas, incluyendo normalización de aceleradores). |
| **Monitor de Portapapeles** | [src/clipboardMonitor.js](file:///home/chrisg/Antigravity/clipboard-extension/src/clipboardMonitor.js) | Implementado y Certificado | Conexión con `Meta.Selection`, filtro UTF-8 estricto y prevención de bucle anti-captura. |
| **Panel Lateral Derecho** | [src/sidebarPanel.js](file:///home/chrisg/Antigravity/clipboard-extension/src/sidebarPanel.js) | Implementado y Certificado | Anclaje dinámico Wayland, búsqueda reactiva, feedback visual de copia (OSD + CSS), expander multilínea y CRUD. |
| **Modal de Confirmación** | [src/confirmDialog.js](file:///home/chrisg/Antigravity/clipboard-extension/src/confirmDialog.js) | Implementado y Certificado | Diálogo modal nativo derivado de `ModalDialog` con registro GType (`GObject.registerClass`) y destrucción explícita. |
| **Punto de Entrada / Ciclo de Vida** | [extension.js](file:///home/chrisg/Antigravity/clipboard-extension/extension.js) | Implementado y Certificado | Importaciones explícitas de `Meta`/`Shell`, gestión limpia en `enable()` / `disable()`. |
| **Ventana de Preferencias** | [prefs.js](file:///home/chrisg/Antigravity/clipboard-extension/prefs.js) | Implementado y Certificado | Configuración Libadwaita con grabador interactivo `EventControllerKey` para teclas especiales/modificadores y retención. |
| **Esquemas GSettings** | [schemas/...gschema.xml](file:///home/chrisg/Antigravity/clipboard-extension/schemas/org.gnome.shell.extensions.clipboard-notes.gschema.xml) | Implementado y Validado | Compilación estricta sin advertencias (`glib-compile-schemas --strict`). |
| **Metadatos y Estilos** | [metadata.json](file:///home/chrisg/Antigravity/clipboard-extension/metadata.json), [stylesheet.css](file:///home/chrisg/Antigravity/clipboard-extension/stylesheet.css) | Implementado y Certificado | Estilos adaptados para GNOME Shell 46 (panel 380px, búsqueda, chips y tarjetas multilínea). |

---

## Documentación Extendida

- **Arquitectura y Modelos de Persistencia:** [docs/arquitectura.md](file:///home/chrisg/Antigravity/clipboard-extension/docs/arquitectura.md)
- **Protocolo de Flujo de Trabajo en Git:** [docs/flujo-trabajo.md](file:///home/chrisg/Antigravity/clipboard-extension/docs/flujo-trabajo.md)
- **Guía de Contribución y Commits:** [CONTRIBUTING.md](file:///home/chrisg/Antigravity/clipboard-extension/CONTRIBUTING.md)

---

## Contribución y Licencia

- Consulta [CONTRIBUTING.md](file:///home/chrisg/Antigravity/clipboard-extension/CONTRIBUTING.md) para conocer las convenciones de ramas efímeras, commits atómicos en español y compuertas de integración en `develop`.
- Distribuido bajo la licencia [GPL-3.0](https://www.gnu.org/licenses/gpl-3.0.html).
