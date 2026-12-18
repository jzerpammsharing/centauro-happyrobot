# Prompts versionados

Copia del prompt del nodo «Prompt» de «Voltio Chat (prototipo)» en cada versión, para tener histórico y poder comparar
con `git diff`. Estructura: `prompts/voltio-chat/<versión>/prompt.md`. Cada fichero empieza con una cabecera
`<!-- … -->` con el workflow, la rama, el nodo y la fecha de la copia; el resto es el texto exacto del nodo.

| Versión | Fichero | Notas |
|---|---|---|
| v1 | `voltio-chat/v1/prompt.md` | Antes de la ronda 3 (108.443 caracteres) |
| v2 | `voltio-chat/v2/prompt.md` | Tras la ronda 3 (108.900 caracteres); desplegada en development. `config-nodo-*.md`: el modelo y el prompt del nodo antes de cada cambio de modelo, con cómo volver |
| v3 | `voltio-chat/v3/prompt.md` | v2 + reglas para la puerta de pruebas de producción (D-020) |
| voz v2 | `voltio-voz/v2/prompt.md` | Prompt de voz con las mismas reglas que el chat v3 (D-020); el conocimiento va en el componente «Conocimiento Voltio» v1 |
| chat v4 | `voltio-chat/v4/prompt.md` | v3 + zonas también en el mapa de la web (D-022); sin desplegar |
| voz v4 | `voltio-voz/v4/prompt.md` | v3 + zonas también en el mapa de la web (D-022); sin desplegar |
| voz v3 | `voltio-voz/v3/prompt.md` | v2 con el personaje Volti, en masculino, en lugar de Vera (D-021); sin desplegar |

La sección `<conocimiento>` del prompt sale de `../conocimiento/conocimiento-voltio.md`, pero no es una copia literal
(está recortada y tiene cambios propios): lo que lee el bot es lo de aquí. Tabla completa de versiones:
`../docs/workflows.md`.
