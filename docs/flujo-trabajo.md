# Protocolo de Flujo de Trabajo en Git

Este documento describe el flujo de desarrollo, ramificación y compuertas de integración que deben seguirse en el repositorio.

---

## 1. Diagrama de Estados de Integración

```mermaid
gitGraph
   commit id: "semilla"
   branch develop
   checkout develop
   commit id: "init-develop"
   branch feat/scaffolding
   checkout feat/scaffolding
   commit id: "feat-base"
   commit id: "feat-schemas"
   checkout develop
   merge feat/scaffolding id: "merge-feat"
   checkout main
   merge develop id: "release-v0.1"
```

---

## 2. Reglas del Flujo Operativo

1. **Creación de Rama:**
   - Siempre rama efímera a partir de `develop`:
     ```bash
     git checkout develop
     git pull origin develop
     git checkout -b feat/nombre-funcionalidad
     ```
2. **Desarrollo y Commits Atómicos:**
   - Trabajar por capas lógicas aisladas.
   - Respetar la convención de commits en español y código en inglés.
3. **Verificación Previa a la Integración:**
   - Compilación correcta de esquemas: `glib-compile-schemas schemas/`.
   - Validación sintáctica de archivos ESM mediante intérprete GJS o linter.
   - Ausencia de residuos en `.agents/` o directorios temporales.
4. **Integración en `develop`:**
   - La rama de trabajo se fusiona a `develop` únicamente tras haber superado las verificaciones.
5. **Promoción a `main`:**
   - `main` solo recibe fusiones estables desde `develop`. Queda bloqueada la integración directa sin paso previo por `develop`.
