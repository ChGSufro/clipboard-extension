# Guía de Contribución: Clipboard & Notes Sidebar (`clipboard-notes@local`)

Esta guía establece los estándares técnicos, convenciones y flujos de trabajo acordados para colaborar en el desarrollo de la extensión **Clipboard & Notes Sidebar** para GNOME Shell 46.

---

## Contenido

- [1. Gestión de Requerimientos e Issues](#1-gestión-de-requerimientos-e-issues)
- [2. Configuración del Entorno Local](#2-configuración-del-entorno-local)
- [3. Estándares Transversales de Codificación](#3-estándares-transversales-de-codificación)
- [4. Nomenclatura de Ramas y Trabajo Colaborativo](#4-nomenclatura-de-ramas-y-trabajo-colaborativo)
- [5. Commits Convencionales](#5-commits-convencionales)
- [6. Pruebas y Documentación](#6-pruebas-y-documentación)
- [7. Reglas de Integración (Pull Requests)](#7-reglas-de-integración-pull-requests)

---

## 1. Gestión de Requerimientos e Issues

Antes de iniciar cualquier desarrollo, verifica la especificación técnica en [.agents/SPEC.md](file:///home/chrisg/Antigravity/clipboard-extension/.agents/SPEC.md) o el requerimiento asociado para evitar desviaciones y asegurar trazabilidad exacta (Zero-Drift).

- **Idioma:** Documentación y especificaciones redactadas en **español**.
- **Reporte de Errores:** Debe incluir pasos exactos de reproducción, comportamiento esperado vs. obtenido, logs relevantes (`journalctl /usr/bin/gnome-shell`) y versión de GNOME Shell.
- **Nuevas Funcionalidades:** Debe describir el problema de usuario, criterios de aceptación verificables y fronteras de Anti-Scope antes de comenzar la implementación.

---

## 2. Configuración del Entorno Local

1. **Clonar repositorio y preparar entorno:**
   ```bash
   git clone <url-del-repositorio>
   cd clipboard-extension
   ```
2. **Compilar esquemas GSettings locales:**
   ```bash
   glib-compile-schemas schemas/
   ```
3. **Verificar el estado base mediante la suite de pruebas:**
   Ejecuta la suite determinista para confirmar que la capa de persistencia opera con código de salida 0:
   ```bash
   gjs -m tests/test_storage.js
   ```

---

## 3. Estándares Transversales de Codificación

### 3.1 Idioma
- **Código fuente:** En **inglés** (archivos, módulos, funciones, variables, clases, métodos y nombres de tests).
- **Documentación y comentarios:** En **español**. Los comentarios deben aportar contexto sobre decisiones de arquitectura o restricciones de GNOME Shell (ej. Wayland vs X11); se prohíbe comentar obviedades.

### 3.2 Calidad y Formato
- **Validación sintáctica:**
  ```bash
  find . -name "*.js" -not -path "*/.*" -exec node -c {} +
  ```
- **Diseño modular:** Funciones atómicas (SRP), preferentemente menores a 50 líneas y baja complejidad ciclomática.
- **Seguridad POSIX:** Toda manipulación de ficheros en `$XDG_DATA_HOME` debe forzar permisos `0700` para carpetas y `0600` para archivos JSON.

---

## 4. Nomenclatura de Ramas y Trabajo Colaborativo

El proyecto utiliza un flujo adaptado con ramas principales protegidas y ramas efímeras de trabajo:

### 4.1 Ramas Principales
- `main`: Rama de producción estable. Prohibido realizar commits directos tras la semilla inicial (bloqueado por hook `pre-commit`).
- `develop`: Rama base activa para integración continua de funcionalidades y pruebas consolidadas.

### 4.2 Ramas Efímeras de Trabajo
Toda modificación debe nacer a partir de `develop`:
```text
<tipo>/<descripcion-corta>
```
*(Ejemplos: `feat/clipboard-monitor`, `feat/sidebar-ui`, `fix/internal-copy-loop`, `chore/schemas-update`).*

- **Tipos de ramas:** `feat/`, `fix/`, `refactor/`, `test/`, `docs/`, `chore/`.

> **Aislamiento en Git Worktrees:** Para tareas agénticas o desarrollo aislado sin alterar la rama activa del usuario:
> ```bash
> git worktree add .agents/worktrees/<slug-rama> -b <tipo>/<slug-rama>
> ```
> El directorio `.agents/worktrees/` se encuentra estrictamente excluido en `.gitignore`. Al concluir y validar, el worktree se desmantela con `git worktree remove`.

---

## 5. Commits Convencionales

Se establece el estándar [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) en texto plano sobrio:

```text
<tipo>(<alcance-opcional>): <descripción concisa en español>

[Cuerpo explicativo opcional detallando el motivo y contexto técnico]
```

- **Tipos autorizados:** `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `perf`, `build`, `ci`.
- **Sobriedad Técnica:** Queda estrictamente prohibido el uso de emojis o shortcodes decorativos (`:sparkles:`, `:bug:`, etc.) en mensajes de commit o descripciones técnicas.

---

## 6. Pruebas y Documentación

- **Pruebas deterministas:** Toda nueva funcionalidad de almacenamiento o modelo debe contar con cobertura en `tests/test_storage.js` u otros arneses headless.
- **Anti-False Green:** Prohibido silenciar excepciones en bloques `catch` devolviendo mocks o fixtures fijas en código de producción.
- **Actualización documental:** Si un cambio altera la estructura de archivos, esquemas GSettings o contratos de persistencia, se debe actualizar obligatoriamente el [README.md](file:///home/chrisg/Antigravity/clipboard-extension/README.md) y [docs/arquitectura.md](file:///home/chrisg/Antigravity/clipboard-extension/docs/arquitectura.md).

---

## 7. Reglas de Integración (Pull Requests)

Toda integración se realiza hacia la rama base `develop`.

- **Criterio Estricto de Integración:** Una rama de trabajo solo se fusiona en `develop` cuando:
  1. Su propósito técnico está 100% completado.
  2. La suite de pruebas headless ejecuta con código de salida `0` (`gjs -m tests/test_storage.js`).
  3. Los esquemas compilan limpiamente (`glib-compile-schemas --strict schemas/`).
  4. El árbol de trabajo está libre de archivos temporales o residuos en `.agents/`.
- **Formato:** Títulos y cuerpos de PRs deben redactarse en texto plano formal sin emojis.
