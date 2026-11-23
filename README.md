# Clipboard & Notes Sidebar (`clipboard-notes@local`)

Extensión nativa para **GNOME Shell 46** (Ubuntu 24.04 LTS, sesión Wayland) desarrollada en GJS (ESM). Proporciona un panel lateral derecho vertical para gestionar el historial reciente del portapapeles en texto plano y una colección persistente de notas y comandos organizados en carpetas de un solo nivel.

---

## 1. Características Principales

- **Panel Lateral Derecho:** Integración directa en el entorno de escritorio de GNOME Shell mediante un indicador en la barra superior (`Main.panel.addToStatusArea`) y atajo de teclado global configurable vía GSettings.
- **Historial de Portapapeles:** Captura automática de texto plano (`Meta.Selection`), con mecanismo de prevención de bucles de auto-copia y deduplicación en tiempo real.
- **Notas y Comandos Persistentes:** Almacenamiento local estructurado en carpetas de nivel único con operaciones CRUD completas y modal de confirmación antes de eliminaciones.
- **Política de Retención Configurable:** Purga automática del historial (diaria: 24 horas, o semanal: 7 días), preservando indefinidamente las notas del usuario.
- **Seguridad en Almacenamiento:** Persistencia atómica en archivos JSON dentro de `$XDG_DATA_HOME/clipboard-notes@local/` con permisos restringidos `0600` para ficheros y `0700` para el directorio.

---

## 2. Requisitos del Sistema

- **Entorno de Escritorio:** GNOME Shell 46 o superior.
- **Sistema Operativo:** Ubuntu 24.04 LTS o distribuciones Linux equivalentes en sesión Wayland.
- **Dependencias del Runtime:**
  - `gjs` (GNOME JavaScript con soporte nativo de módulos ECMAScript).
  - `libadwaita-1` y `gtk4` (para la ventana de preferencias `prefs.js`).
  - Utilidades de compilación de esquemas: `glib-compile-schemas` (paquete `libglib2.0-bin`).

---

## 3. Inicio Rápido (Despliegue y Pruebas en 2 Minutos)

### 3.1. Ejecutar Suite de Pruebas Automatizadas
La capa de persistencia y lógica de negocio cuenta con un arnés de pruebas headless ejecutable sin requerir sesión gráfica:

```bash
# Ejecutar los 10 escenarios de pruebas deterministas
gjs -m tests/test_storage.js
```

### 3.2. Compilación e Instalación Local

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

## 4. Estado de Implementación (Living Architecture)

| Componente | Archivo | Estado Actual | Verificación |
| :--- | :--- | :--- | :--- |
| **Motor de Almacenamiento** | [src/storageManager.js](file:///home/chrisg/Antigravity/clipboard-extension/src/storageManager.js) | Implementado y Certificado | 10/10 pruebas headless superadas (`0700`/`0600`, purga, deduplicación e integridad referencial). |
| **Suite de Pruebas** | [tests/test_storage.js](file:///home/chrisg/Antigravity/clipboard-extension/tests/test_storage.js) | Implementado y Operativo | Salida determinista con código `0` en GJS ESM. |
| **Esquemas GSettings** | [schemas/...gschema.xml](file:///home/chrisg/Antigravity/clipboard-extension/schemas/org.gnome.shell.extensions.clipboard-notes.gschema.xml) | Implementado | Validación estricta con `glib-compile-schemas --strict`. |
| **Metadatos y Estilos** | [metadata.json](file:///home/chrisg/Antigravity/clipboard-extension/metadata.json), [stylesheet.css](file:///home/chrisg/Antigravity/clipboard-extension/stylesheet.css) | Implementado | UUID `clipboard-notes@local` compatible con GNOME Shell 46. |
| **Monitor de Portapapeles** | [src/clipboardMonitor.js](file:///home/chrisg/Antigravity/clipboard-extension/src/clipboardMonitor.js) | Andamiaje Base [PROYECTADO] | Conexión con `Meta.Selection` programada para la siguiente fase. |
| **Panel Lateral UI** | [src/sidebarPanel.js](file:///home/chrisg/Antigravity/clipboard-extension/src/sidebarPanel.js) | Andamiaje Base [PROYECTADO] | Contenedor `St.BoxLayout` y navegación programados para la siguiente fase. |
| **Modal de Confirmación** | [src/confirmDialog.js](file:///home/chrisg/Antigravity/clipboard-extension/src/confirmDialog.js) | Andamiaje Base [PROYECTADO] | Diálogo modal derivado de `ModalDialog` programado para la siguiente fase. |
| **Punto de Entrada / Ciclo de Vida** | [extension.js](file:///home/chrisg/Antigravity/clipboard-extension/extension.js) | Andamiaje Base [PROYECTADO] | Cableado reactivo `enable()` / `disable()` programado para la siguiente fase. |
| **Ventana de Preferencias** | [prefs.js](file:///home/chrisg/Antigravity/clipboard-extension/prefs.js) | Andamiaje Base [PROYECTADO] | Interfaz Libadwaita programada para la siguiente fase. |

---

## 5. Estructura del Proyecto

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
└── docs/
    ├── arquitectura.md           # Especificación arquitectónica y modelos de datos
    └── flujo-trabajo.md          # Protocolo de ramas y control de versiones
```

---

## 6. Normas del Repositorio y Gobernanza

- **Flujo de Trabajo y Contribución:** Consultar [CONTRIBUTING.md](file:///home/chrisg/Antigravity/clipboard-extension/CONTRIBUTING.md) para conocer la topología de ramas (`main`, `develop`, ramas efímeras `feat/*`), estándar de commits en español, código en inglés y compuertas de integración.
- **Especificación de Arquitectura:** Consultar [docs/arquitectura.md](file:///home/chrisg/Antigravity/clipboard-extension/docs/arquitectura.md).
