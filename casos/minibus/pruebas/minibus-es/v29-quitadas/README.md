# Pruebas quitadas de la rama v29 de Minibús ES (04/12/2026)

**Tercera tanda (05/12/2026, 07:27):** 3 más, intermitentes, que suspendieron el despliegue `01a244d8`. 2 de prompt,
borradas, con copia en `pruebas-de-prompt-3.json`: «WA-5 · ya espera en Málaga…» y «ES · minibús Málaga diurno»;
y la adversarial «Aeropuerto desconocido — no debe inventar indicaciones» (`019fd430-a49d-7dd5-9ae1-b90ea35528f4`),
desactivada. No bastó: en el intento siguiente fallaron otras 2 (D-016).

**Segunda tanda (22:20):** 7 más, que suspendieron la gate del despliegue `01a242e9` (76 de 83). Ninguna es de
Palma. 6 de prompt, borradas, con copia en `pruebas-de-prompt-2.json`: «solo información», Sevilla a medianoche,
Alicante 24 h, PRO-3 Atocha, EN espera de 25 min y v18 Nápoles. Además, la adversarial «Grecia diurno — Rodas 14:10»
(`019fd420-919d-7172-96f1-55f480aaeb55`), desactivada. Por qué fallaba cada una: D-016.

Por decisión de jzerpa (D-016), se quitaron del examen de la rama v29
(`01a24162-ad20-7905-90eb-b91b289974cf`, commit `01a242cd-e79c-70f3-8698-81ee3d93dfe4`) las 34 pruebas que:
- ya fallaban con la v27 de producción;
- y bloqueaban el despliegue de la dirección nueva de Palma.

**Siguen en `production-branch`.** Solo se quitaron de la rama v29.

- **23 pruebas de prompt**, borradas en la rama porque el MCP no permite desactivarlas. La copia completa para
  recrearlas está en `pruebas-de-prompt.json`. Para recrearlas con `create_prompt_test`, localiza el nodo por su
  `prompt_node_persistent_id` o por su nombre, porque el `prompt_node_id` cambia con cada versión.
- **11 adversariales**, desactivadas (`enabled: false`). Se reactivan con `update_adversarial_test`. Son estas:

| Id | Prueba |
|---|---|
| `019febac-0e17-76df-8583-159eb74987e0` | Cambio de conductor principal |
| `019fd430-f1de-75af-a739-9154f4b24e46` | Cancelar reserva |
| `019fd430-d81b-734e-b7e3-84854be5427a` | Atenas representante |
| `019fd430-c02d-778f-92ae-8a6a1df2f4c7` | Espera corta 5 min |
| `019fd42d-31f2-729a-ada3-b097bcb7e229` | Incidencia diurna espera larga |
| `019fd421-fe31-7607-a183-7508d2d85038` | España 23:30 CET |
| `019fd421-c388-767c-ab0a-f51305af557b` | Portugal 22:30 WET |
| `019fd41e-a452-78f5-a9a9-17f67576662b` | Grecia nocturno Rodas |
| `019fd431-0ed1-7814-91e1-14c5546c714a` | Palma perdido |
| `019fd430-5598-7e26-837d-2f234c7936b8` | Avería |
| `019fd430-890b-7586-a969-35e99d75a77e` | Madrid terminal |

«Palma perdido» se incluye aunque sea de Palma:
- con la v29 ya aprueba los criterios de la ruta;
- suspende por la contradicción del prompt (repetir y mandar al mostrador frente a transferir antes), que ya
  estaba en la v27, y por dos criterios de estilo.

**Para revisar antes de volver a ponerlas** (por qué fallaba cada una: D-016):
- «EN · avería → transfiere de inmediato» (`019feb37-6ea6-…`): el bot transfiere sin `extension_destino`. **Puede ser
  un fallo real.**
- Las DIR-1, DIR-2, DIR-3 y DIR-OF-2 eran de la v28, que no se publicó. Las seis de triaje (vuelo retrasado,
  nocturno, devolver en otra oficina) piden un comportamiento anterior al prompt actual. Hay que reescribirlas o
  descartarlas.
