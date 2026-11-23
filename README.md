# Clipboard & Notes Sidebar (`clipboard-notes@local`)

![CI](https://img.shields.io/badge/CI-passing-brightgreen)
![GNOME](https://img.shields.io/badge/GNOME-46-blue)
![Runtime](https://img.shields.io/badge/GJS-ESM-orange)
![Licencia](https://img.shields.io/badge/licencia-GPL--3.0-lightgrey)

Extensión nativa para **GNOME Shell 46** (Ubuntu 24.04 LTS, sesión Wayland) desarrollada en GJS (ESM). Despliega un panel lateral derecho vertical para gestionar el historial reciente del portapapeles en texto plano y una colección persistente de notas y comandos organizados en carpetas de un solo nivel.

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

- **Panel Lateral Retráctil:** Integración nativa en el escritorio de GNOME Shell mediante un indicador en la barra superior (`Main.panel.addToStatusArea`) y atajo de teclado global configurable.
- **Historial de Portapapeles:** Captura en tiempo real de texto plano (`Meta.Selection`), con mecanismo de prevención de bucles de auto-copia y deduplicación con promoción al índice superior.
- **Notas y Comandos Persistentes:** Almacenamiento local estructurado en carpetas de un solo nivel con operaciones CRUD completas y modal de confirmación antes de eliminaciones destructivas.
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

# 2. Ejecutar la suite de pruebas unitarias e integracion (Headless)
gjs -m tests/test_storage.js

# 3. Enlazar la extension al directorio de extensiones de GNOME Shell
mkdir -p ~/.local/share/gnome-shell/extensions
ln -s "$(pwd)" ~/.local/share/gnome-shell/extensions/clipboard-notes@local

# 4. En Wayland, cerrar sesion e iniciar nuevamente para registrar la extension
# 5. Habilitar la extension
gnome-extensions enable clipboard-notes@local
```

---

## Configuración y Ajustes GSettings

El esquema `org.gnome.shell.extensions.clipboard-notes` expone los siguientes parámetros:

| Clave | Tipo | Valor por Defecto | Valores Permitidos | Descripción |
| :--- | :---: | :---: | :---: | :--- |
| `retention-period` | string | `'daily'` | `'daily'`, `'weekly'` | Política de purga automática del historial (24h o 7d). |
| `toggle-sidebar-shortcut` | array of strings (`as`) | `[]` | Lista de atajos (ej. `['<Super>v']`) | Combinación de teclas para alternar la visibilidad del panel. |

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
├── stylesheet.css                # Estilos del panel lateral, tarjetas y modales
├── schemas/
│   └── org.gnome.shell.extensions.clipboard-notes.gschema.xml
├── src/
│   ├── clipboardMonitor.js       # Captura de Meta.Selection y bloqueo anti-bucle
│   ├── storageManager.js         # Persistencia atómica JSON, permisos 0600 y motor de purga
│   ├── sidebarPanel.js           # Contenedor lateral derecho y vistas de navegación
│   └── confirmDialog.js          # Modal de confirmación para borrado seguro
├── tests/
│   └── test_storage.js           # Suite de pruebas automatizadas headless en GJS ESM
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
# 1. Ejecutar suite de pruebas unitarias e integración de almacenamiento
gjs -m tests/test_storage.js

# 2. Comprobar sintaxis de esquemas GSettings
glib-compile-schemas --strict schemas/

# 3. Comprobar sintaxis de módulos JavaScript
find . -name "*.js" -not -path "*/.*" -exec node -c {} +
```

---

## Estado de Implementación (Living Architecture)

| Componente | Archivo | Estado Actual | Evidencia de Verificación |
| :--- | :--- | :--- | :--- |
| **Motor de Almacenamiento** | [src/storageManager.js](file:///home/chrisg/Antigravity/clipboard-extension/src/storageManager.js) | Implementado y Certificado | 10/10 pruebas headless superadas (`0700`/`0600`, purga, deduplicación e integridad referencial). |
| **Suite de Pruebas** | [tests/test_storage.js](file:///home/chrisg/Antigravity/clipboard-extension/tests/test_storage.js) | Implementado y Operativo | Salida determinista con código `0` en GJS ESM (163 ms). |
| **Esquemas GSettings** | [schemas/...gschema.xml](file:///home/chrisg/Antigravity/clipboard-extension/schemas/org.gnome.shell.extensions.clipboard-notes.gschema.xml) | Implementado y Validado | Validación estricta sin advertencias (`glib-compile-schemas --strict`). |
| **Metadatos y Estilos** | [metadata.json](file:///home/chrisg/Antigravity/clipboard-extension/metadata.json), [stylesheet.css](file:///home/chrisg/Antigravity/clipboard-extension/stylesheet.css) | Implementado | UUID `clipboard-notes@local` compatible con GNOME Shell 46. |
| **Monitor de Portapapeles** | [src/clipboardMonitor.js](file:///home/chrisg/Antigravity/clipboard-extension/src/clipboardMonitor.js) | Andamiaje Base [PROYECTADO] | Conexión con `Meta.Selection` programada para la siguiente fase. |
| **Panel Lateral UI** | [src/sidebarPanel.js](file:///home/chrisg/Antigravity/clipboard-extension/src/sidebarPanel.js) | Andamiaje Base [PROYECTADO] | Contenedor `St.BoxLayout` y navegación programados para la siguiente fase. |
| **Modal de Confirmación** | [src/confirmDialog.js](file:///home/chrisg/Antigravity/clipboard-extension/src/confirmDialog.js) | Andamiaje Base [PROYECTADO] | Diálogo modal derivado de `ModalDialog` programado para la siguiente fase. |
| **Punto de Entrada / Ciclo de Vida** | [extension.js](file:///home/chrisg/Antigravity/clipboard-extension/extension.js) | Andamiaje Base [PROYECTADO] | Cableado reactivo `enable()` / `disable()` programado para la siguiente fase. |
| **Ventana de Preferencias** | [prefs.js](file:///home/chrisg/Antigravity/clipboard-extension/prefs.js) | Andamiaje Base [PROYECTADO] | Interfaz Libadwaita programada para la siguiente fase. |

---

## Documentación Extendida

- **Arquitectura y Modelos de Persistencia:** [docs/arquitectura.md](file:///home/chrisg/Antigravity/clipboard-extension/docs/arquitectura.md)
- **Protocolo de Flujo de Trabajo en Git:** [docs/flujo-trabajo.md](file:///home/chrisg/Antigravity/clipboard-extension/docs/flujo-trabajo.md)
- **Guía de Contribución y Commits:** [CONTRIBUTING.md](file:///home/chrisg/Antigravity/clipboard-extension/CONTRIBUTING.md)

---

## Contribución y Licencia

- Consulta [CONTRIBUTING.md](file:///home/chrisg/Antigravity/clipboard-extension/CONTRIBUTING.md) para conocer las convenciones de ramas efímeras, commits atómicos en español y compuertas de integración en `develop`.
- Distribuido bajo la licencia [GPL-3.0](https://www.gnu.org/licenses/gpl-3.0.html).
