# Guía de Contribución y Desarrollo

Este documento establece las políticas de desarrollo, control de versiones, estándares de codificación y criterios de integración para el proyecto **Clipboard & Notes Sidebar**.

---

## 1. Topología de Ramas y Restricciones de Integración

El repositorio opera bajo un modelo adaptado de GitFlow simplificado con dos ramas principales y ramas efímeras de trabajo:

```
[main] (Tronco protegido / Solo releases estables)
  ^
  | (Merge restringido y validado)
[develop] (Rama activa de integración continua)
  ^
  | (Merge tras completar propósito y verificación)
[feat/*, fix/*, chore/*, refactor/*] (Ramas efímeras de trabajo)
```

### Reglas de Ramificación:
1. **Rama `main` (Tronco Protegido):**
   - Prohibido realizar commits directos sobre `main`.
   - Únicamente recibe integraciones validadas provenientes de `develop` mediante Pull Requests o merges de versión estable.
2. **Rama `develop` (Integración):**
   - Prohibido desarrollar directamente sobre `develop`.
   - Actúa como base común para iniciar ramas de trabajo y como destino final de integración.
3. **Ramas Efímeras de Trabajo:**
   - Todo desarrollo, corrección o refactorización debe nacer en una rama efímera creada a partir de `develop`:
     - Nuevas características: `feat/<nombre-descriptivo>`
     - Corrección de anomalías: `fix/<nombre-descriptivo>`
     - Mantenimiento y configuración: `chore/<nombre-descriptivo>`
     - Refactorizaciones sin cambio de comportamiento: `refactor/<nombre-descriptivo>`
4. **Criterio Estricto de Integración:**
   - Una rama efímera solo se integrará en `develop` cuando:
     - El objetivo técnico declarado en su alcance esté completamente implementado.
     - Se hayan ejecutado y superado satisfactoriamente las compuertas de verificación y pruebas deterministas.
     - El árbol de trabajo esté libre de artefactos temporales y archivos no rastreados.

---

## 2. Convención de Idiomas

Para garantizar consistencia y mantenibilidad:

- **Código Fuente en Inglés:**
  - Todos los identificadores (nombres de variables, constantes, funciones, métodos, clases e interfaces) deben escribirse en inglés.
  - Los nombres de archivos y rutas de código deben estar en inglés (`clipboardMonitor.js`, `storageManager.js`, etc.).
  - Los comentarios internos y técnicos dentro del código deben redactarse en inglés.
- **Documentación en Español:**
  - Toda la documentación técnica, guías de usuario, manuales de arquitectura y especificaciones funcionales (`README.md`, `docs/*`, etc.) deben redactarse íntegramente en español.
- **Mensajes de Commit en Español:**
  - Todos los mensajes de commit deben formularse en español respetando el estándar Conventional Commits.

---

## 3. Estándar de Mensajes de Commit

Los mensajes de commit deben cumplir estrictamente el estándar **Conventional Commits**, sin caracteres ideográficos ni emojis, formulados en minúsculas y sin punto final en la primera línea.

### Estructura:
```text
<tipo>(<alcance-opcional>): <descripción concisa en español>

[cuerpo explicativo opcional en español]
```

### Tipos Permitidos:
- `feat`: Nueva funcionalidad o componente.
- `fix`: Corrección de un fallo o error en el código.
- `docs`: Modificaciones o adiciones en documentación.
- `style`: Formateo de código sin alteración de lógica (espacios, comas, etc.).
- `refactor`: Refactorización de código sin añadir funcionalidades ni corregir errores.
- `perf`: Mejoras de rendimiento.
- `test`: Creación o modificación de suites de pruebas.
- `build`: Cambios que afectan el empaquetado o dependencias externas.
- `ci`: Cambios en la configuración de integración continua.
- `chore`: Tareas de mantenimiento, configuración o herramientas auxiliares.

### Ejemplos Válidos:
- `feat(storage): implementar persistencia atómica con permisos 0600`
- `fix(monitor): corregir bucle al sincronizar texto interno`
- `docs: actualizar arquitectura con flujo de retención`
- `chore: configurar esquemas gsettings iniciales`

---

## 4. Higiene y Protocolo Step-Commit

1. **Aislamiento de Entorno Operativo:**
   - Prohibido comitear cualquier archivo o subdirectorio perteneciente a `.agents/`.
   - `.agents/` debe mantenerse estrictamente listado en `.gitignore`.
2. **Commits Atómicos (Step-Commit):**
   - Agrupar los cambios en commits pequeños, cohesivos e independientes por capa lógica (no realizar commits masivos que mezclen múltiples responsabilidades).
   - Máximo de 5 archivos y 300 líneas de diff por commit estándar para mantener trazabilidad granular.
