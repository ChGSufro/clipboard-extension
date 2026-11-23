# Clipboard & Notes Sidebar (`clipboard-notes@local`)

Extensión nativa para **GNOME Shell 46** (Ubuntu 24.04 LTS, sesión Wayland) desarrollada en GJS (ESM). Despliega un panel lateral derecho vertical para gestionar el historial reciente del portapapeles en texto plano y una colección persistente de notas y comandos organizados en carpetas de un solo nivel.

---

## 1. Características Principales

- **Panel Lateral Derecho:** Integración directa en el entorno de escritorio de GNOME Shell mediante un indicador en la barra superior (`Main.panel.addToStatusArea`) y atajo de teclado configurable vía GSettings.
- **Historial de Portapapeles:** Captura automática de texto plano (`Meta.Selection`), con mecanismo de prevención de bucles de auto-copia y deduplicación en tiempo real.
- **Notas y Comandos Persistentes:** Almacenamiento local estructurado en carpetas de nivel único con operaciones CRUD completas y modal de confirmación antes de eliminaciones.
- **Política de Retención Configurable:** Purga automática del historial (diaria: 24 horas, o semanal: 7 días), preservando indefinidamente las notas del usuario.
- **Seguridad en Almacenamiento:** Persistencia atómica en archivos JSON dentro de `$XDG_DATA_HOME/clipboard-notes@local/` con permisos restringidos `0600` (directorio `0700`).

---

## 2. Requisitos del Sistema

- **Entorno:** GNOME Shell 46 o superior.
- **Sistema Operativo:** Ubuntu 24.04 LTS o distribuciones equivalentes con soporte para sesión Wayland.
- **Dependencias del Runtime:**
  - `gjs` (GNOME JavaScript con soporte de módulos ECMAScript).
  - `libadwaita-1` y `gtk4` (para la ventana de preferencias `prefs.js`).
  - Utilidades de compilación de esquemas: `glib-compile-schemas` (paquete `libglib2.0-bin`).

---

## 3. Inicio Rápido (Despliegue Local)

Para compilar e instalar la extensión en el entorno de usuario local:

```bash
# 1. Compilar los esquemas GSettings
glib-compile-schemas schemas/

# 2. Crear enlace simbólico al directorio de extensiones de GNOME Shell
mkdir -p ~/.local/share/gnome-shell/extensions
ln -s "$(pwd)" ~/.local/share/gnome-shell/extensions/clipboard-notes@local

# 3. Reiniciar sesión de GNOME Shell (en Wayland cerrar sesión e iniciar nuevamente)
# 4. Habilitar la extensión
gnome-extensions enable clipboard-notes@local
```

---

## 4. Estructura del Proyecto

```text
clipboard-notes@local/
├── metadata.json                 # Metadatos, UUID y versiones de GNOME Shell soportadas
├── extension.js                  # Punto de entrada y ciclo de vida de la extensión (enable/disable)
├── prefs.js                      # Configuración gráfica con Libadwaita (preferencias)
├── stylesheet.css                # Estilos del panel lateral, tarjetas y modales
├── schemas/
│   └── org.gnome.shell.extensions.clipboard-notes.gschema.xml
├── src/
│   ├── clipboardMonitor.js       # Captura de Meta.Selection y bloqueo anti-bucle
│   ├── storageManager.js         # Persistencia atómica JSON y motor de purga
│   ├── sidebarPanel.js           # Contenedor lateral derecho y vistas de navegación
│   └── confirmDialog.js          # Modal de confirmación para borrado seguro
└── docs/
    ├── arquitectura.md           # Especificación arquitectónica y modelos de datos
    └── flujo-trabajo.md          # Protocolo de ramas y control de versiones
```

---

## 5. Normas del Repositorio

- **Flujo de Trabajo:** Consultar [CONTRIBUTING.md](file:///home/chrisg/Antigravity/clipboard-extension/CONTRIBUTING.md) para conocer las pautas de ramificación, commits e integración.
- **Arquitectura Detallada:** Consultar [docs/arquitectura.md](file:///home/chrisg/Antigravity/clipboard-extension/docs/arquitectura.md).
