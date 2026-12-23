# Guía de Contribución — Clipboard & Notes Sidebar

Gracias por tu interés en contribuir a **Clipboard & Notes Sidebar** (`clipboard-notes@local`), una extensión nativa para GNOME Shell 46–48.

---

## Contenido

- [1. Reporte de Errores y Propuestas](#1-reporte-de-errores-y-propuestas)
- [2. Entorno Local](#2-entorno-local)
- [3. Estándares de Código](#3-estándares-de-código)
- [4. Flujo de Ramas](#4-flujo-de-ramas)
- [5. Commits Convencionales](#5-commits-convencionales)
- [6. Pruebas y Verificación](#6-pruebas-y-verificación)
- [7. Reglas para Pull Requests](#7-reglas-para-pull-requests)

---

## 1. Reporte de Errores y Propuestas

- **Idioma:** Issues, PRs y documentación en **español**.
- **Errores (bugs):** Incluye pasos para reproducir, comportamiento esperado vs. observado, versión de GNOME Shell, sesión (Wayland o X11) y logs relevantes (`journalctl /usr/bin/gnome-shell`).
- **Nuevas funcionalidades:** Describe el problema de usuario, el alcance propuesto y criterios de aceptación claros antes de abrir un PR grande.

---

## 2. Entorno Local

```bash
git clone https://github.com/ChGSufro/clipboard-extension.git
cd clipboard-extension
glib-compile-schemas --strict schemas/
for f in tests/test_*.js; do gjs -m "$f"; done
```

---

## 3. Estándares de Código

- **Idioma:** Código fuente en **inglés** (archivos, funciones, clases, variables y tests). Documentación y comentarios técnicos en **español** (evitando comentarios obvios).
- **Separación de toolkits:** No importes GTK ni Libadwaita fuera de `prefs.js`. Mantén la lógica pura y la persistencia desacopladas de `St`/`Clutter` para que sigan siendo ejecutables con `gjs -m`.
- **Modularidad:** Funciones cortas y cohesivas (idealmente `<= 50` líneas) y archivos JS `<= 400` líneas.
- **Seguridad POSIX:** Todo acceso a archivos en `$XDG_DATA_HOME` debe preservar permisos `0700` para el directorio y `0600` para los archivos JSON.
- **CSS de GNOME Shell (`St`):** No uses propiedades no soportadas por `St` (`display: grid`, variables CSS `var()`, `backdrop-filter`, `line-clamp`).

---

## 4. Flujo de Ramas

- `main`: Rama estable para versiones publicadas.
- `develop`: Rama de integración para cambios en curso.
- **Ramas de trabajo:** Crea una rama corta desde `develop` con el formato `<tipo>/<descripcion-corta>` (tipos: `feat/`, `fix/`, `refactor/`, `test/`, `docs/`, `chore/`).

```bash
git checkout develop
git pull origin develop
git checkout -b feat/mi-cambio
```

---

## 5. Commits Convencionales

El proyecto usa [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) en texto plano (sin emojis ni shortcodes):

```text
<tipo>(<alcance-opcional>): <descripción concisa en español>

- <Cambio técnico realizado>
- <Motivo o caso borde resuelto>
```

Tipos permitidos: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `perf`, `build`, `ci`.

---

## 6. Pruebas y Verificación

Antes de abrir un PR ejecuta:

```bash
# Validar esquemas GSettings
glib-compile-schemas --strict schemas/

# Validar sintaxis ESM
for f in extension.js prefs.js src/*.js tests/*.js; do
  node --input-type=module --check < "$f"
done

# Ejecutar las 6 suites de pruebas headless (38 tests)
for f in tests/test_*.js; do
  gjs -m "$f"
done
```

---

## 7. Reglas para Pull Requests

1. Apunta el PR hacia `develop`.
2. Mantén los cambios acotados al propósito del PR y con commits atómicos.
3. Incluye evidencia de las pruebas ejecutadas y actualiza [README.md](README.md) o [docs/arquitectura.md](docs/arquitectura.md) si cambian contratos, estructura o claves GSettings.
4. En Wayland, verifica visualmente la extensión reinstalada tras cerrar e iniciar sesión.
