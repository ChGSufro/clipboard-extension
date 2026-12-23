# Clipboard & Notes Sidebar

![GNOME](https://img.shields.io/badge/GNOME-46%E2%80%9348-blue)
![Runtime](https://img.shields.io/badge/GJS-ESM-orange)
![Tests](https://img.shields.io/badge/tests-38%2F38%20passing-brightgreen)
![Licencia](https://img.shields.io/badge/licencia-GPL--3.0-lightgrey)

Extensión nativa para **GNOME Shell 46–48** (verificada en Ubuntu 24.04.5 LTS, sesión Wayland) desarrollada en GJS (ESM). Añade un panel lateral derecho retráctil para gestionar el historial reciente del portapapeles en texto plano y notas persistentes organizadas en carpetas de un solo nivel, con persistencia local atómica (`0700`/`0600`) y sin servicios externos.

---

## Tabla de Contenidos

- [Características](#características)
- [Capturas de Pantalla](#capturas-de-pantalla)
- [Requisitos Previos](#requisitos-previos)
- [Instalación Rápida](#instalación-rápida)
- [Configuración (GSettings)](#configuración-gsettings)
- [Atajos de Teclado](#atajos-de-teclado)
- [Estructura del Repositorio](#estructura-del-repositorio)
- [Pruebas y Validación](#pruebas-y-validación)
- [Documentación](#documentación)
- [Contribución y Licencia](#contribución-y-licencia)

---

## Características

- **Panel lateral nativo:** `380px` anclado al borde derecho del monitor activo, con animación de entrada/salida, cierre al hacer clic fuera (backdrop reactivo) y cierre automático al abrir *Activities Overview*.
- **Indicador en barra superior y atajo global:** Icono con contador de historial en tiempo real y atajo configurable (`toggle-sidebar-shortcut`, vacío por defecto para evitar colisiones).
- **Historial de portapapeles:**
  - Captura automática de texto plano UTF-8 (`Meta.Selection`), descartando imágenes, binarios y listas de archivos (`text/uri-list`).
  - Bloqueo anti-bucle para evitar re-capturar copias hechas desde la propia extensión.
  - Deduplicación exacta (`trim()`), alta manual (`Enter`), timestamps relativos, detección de comandos en bloque monoespaciado, expansión/colapso (`Más`/`Menos`), conversión directa a nota y feedback verde + OSD sin ocultar el contenido.
  - Purga automática configurable: diaria (`24h`) o semanal (`7d`).
- **Notas persistentes y carpetas:** Sin caducidad, organizadas en carpetas de un solo nivel con selector desplegable (`Todas`, `Sin carpeta` o carpeta específica), creación inline, borrado contextual (`orphan`), detección de duplicados por carpeta y estilo diferenciado para comandos y encabezados Markdown.
- **Editor emergente modal (`NoteEditorDialog`):** Ventana modal de `620px` para crear/editar notas y editar clips del historial con scroll vertical independiente, auto-scroll al cursor y contador en vivo de líneas y caracteres.
- **Confirmación de borrado (`ConfirmDialog`):** Diálogo modal nativo para eliminar clips, notas, carpetas o vaciar el historial.
- **Internacionalización (`en` / `es`) y preferencias GTK4/Libadwaita:** Cambio de idioma reactivo sin reiniciar GNOME Shell y ventana de preferencias para idioma, retención y grabador interactivo de atajos.
- **Privacidad local:** Datos guardados en `$XDG_DATA_HOME/clipboard-notes@local/` (`history.json` y `notes.json`) con escritura atómica y permisos POSIX `0700`/`0600`.

---

## Capturas de Pantalla

| Historial | Notas y carpetas |
| :---: | :---: |
| ![Panel lateral — Historial](docs/images/history-panel.png) | ![Panel lateral — Notas y carpetas](docs/images/notes-panel.png) |

### Editor emergente de notas y clips

![Editor emergente modal](docs/images/note-editor-dialog.png)

---

## Requisitos Previos

- **Entorno:** Ubuntu 24.04 LTS o distribución Linux con **GNOME Shell `46`, `47` o `48`**.
- **Herramientas:** `gjs`, `glib-compile-schemas` (`libglib2.0-bin`), `libadwaita-1` y `gtk4`.
- **Opcional (validación sintáctica):** `node`.

---

## Instalación Rápida

```bash
# 1. Clonar y compilar esquemas GSettings
git clone https://github.com/ChGSufro/clipboard-extension.git
cd clipboard-extension
glib-compile-schemas --strict schemas/

# 2. Empaquetar e instalar la extensión
gnome-extensions pack --extra-source=src \
  --schema=schemas/org.gnome.shell.extensions.clipboard-notes.gschema.xml \
  --force -o /tmp .
gnome-extensions install -f /tmp/clipboard-notes@local.shell-extension.zip
rm -f /tmp/clipboard-notes@local.shell-extension.zip

# 3. En Wayland, cerrar sesión e iniciar nuevamente para recargar GNOME Shell
# 4. Habilitar y abrir preferencias si lo deseas
gnome-extensions enable clipboard-notes@local
gnome-extensions prefs clipboard-notes@local
```

---

## Configuración (GSettings)

Esquema: `org.gnome.shell.extensions.clipboard-notes`

| Clave | Tipo | Default | Valores | Descripción |
| :--- | :---: | :---: | :---: | :--- |
| `retention-period` | `s` | `'daily'` | `'daily'`, `'weekly'` | Retención del historial antes de purga (`24h` o `7d`). |
| `toggle-sidebar-shortcut` | `as` | `[]` | Ej.: `['<Super>v']` | Atajo global para alternar el panel lateral. |
| `language` | `s` | `'en'` | `'en'`, `'es'` | Idioma de la interfaz actualizado en vivo. |

---

## Atajos de Teclado

| Contexto | Atajo / Acción | Acción |
| :--- | :--- | :--- |
| Global | Atajo configurado o icono en barra superior | Abre / cierra el panel |
| Panel abierto | Clic fuera o abrir *Activities Overview* | Cierra el panel |
| Panel abierto | `Esc` | Cierra formulario/desplegable → limpia búsqueda → cierra panel |
| Panel abierto | `Ctrl+F` o `/` (fuera de inputs) | Enfoca el buscador |
| Alta manual / Nueva carpeta | `Enter` | Agrega el clip / crea la carpeta |
| Editor modal | `Tab` | Salta del título al contenido |
| Editor modal | `Ctrl+Enter` | Guarda cambios |
| Editor modal | `Esc` | Cancela y cierra el modal |

---

## Estructura del Repositorio

```text
clipboard-extension/
├── metadata.json                     # UUID, nombre, shell-version y settings-schema
├── extension.js                      # Ciclo de vida enable()/disable(), indicador y keybindings
├── prefs.js                          # Preferencias GTK4 / Libadwaita
├── stylesheet.css                    # Estilos nativos para GNOME Shell St
├── schemas/
│   └── org.gnome.shell.extensions.clipboard-notes.gschema.xml
├── src/
│   ├── clipboardMonitor.js           # Listener Meta.Selection, filtro MIME y anti-bucle
│   ├── storageManager.js             # Persistencia atómica JSON (0700/0600) y purga
│   ├── sidebarPanel.js               # Panel lateral, backdrop, animación y navegación
│   ├── historyView.js                # Vista de Historial
│   ├── notesView.js                  # Vista de Notas y selector desplegable de carpetas
│   ├── noteEditorDialog.js           # Editor modal para notas y clips del historial
│   ├── confirmDialog.js              # Diálogo modal de confirmación de borrado
│   ├── uiHelpers.js                  # Helpers reutilizables de widgets St
│   ├── i18n.js                       # Diccionarios en/es reactivos
│   └── utils.js                      # Funciones puras desacopladas de UI
├── tests/                            # 6 suites headless en GJS (38 tests)
├── docs/
│   ├── arquitectura.md               # Diagrama, módulos, principios y modelos JSON
│   ├── images/                       # Capturas de pantalla para el README
│   └── adr/
│       └── 0001-arquitectura-ui-nativa-y-editor-modal.md
├── CONTRIBUTING.md                   # Guía de contribución, ramas y commits
└── README.md
```

---

## Pruebas y Validación

```bash
glib-compile-schemas --strict schemas/
for f in extension.js prefs.js src/*.js tests/*.js; do
  node --input-type=module --check < "$f"
done
for f in tests/test_*.js; do gjs -m "$f"; done
```

Resultado actual: **6/6 suites, 38/38 pruebas pasando**.

---

## Documentación

- [Arquitectura del Sistema](docs/arquitectura.md) — Diagrama de componentes, responsabilidades, principios de diseño, NFR y esquemas JSON.
- [ADR-0001 — UI Nativa, Vistas Desacopladas y Editor Modal](docs/adr/0001-arquitectura-ui-nativa-y-editor-modal.md) — Decisiones del rediseño visual y solución al repintado en scroll.
- [Guía de Contribución](CONTRIBUTING.md) — Ramas, commits convencionales, estándares y reglas para PRs.

---

## Contribución y Licencia

Revisa [CONTRIBUTING.md](CONTRIBUTING.md) antes de abrir un Pull Request hacia `develop`.

Licencia: [GPL-3.0](https://www.gnu.org/licenses/gpl-3.0.html).
