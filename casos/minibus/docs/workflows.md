# Workflows de Minibús (ES · IT · PT)

Atienden a clientes que normalmente están en el aeropuerto esperando el minibús de Centauro. Los
tres tienen la misma estructura y cada uno tiene su propio agente «Daniel».

## Flujo
1. **Inbound Call** (`from_number`) → Calcular horario nocturno e idioma → Resolver colas por
   idioma → Horario de atención.
2. **Dentro de horario:** Receive Customer Call (Daniel, fase «Triaje y horario»).
   - Si el cliente busca el minibús: `buscar_punto_de_encuentro` cambia a la fase «Punto de
     encuentro».
   - Si hay que pasarle a una persona: `transfer_to_human_agent` (nodo «Initiate customer
     connection»; cada intento es un output).
   - Al final de la llamada: «Registrar resultado de la llamada» (AI Extract).
3. **Fuera de horario:** «Derivacion nocturna ES/EN» → `transferir_a_cola_nocturna`.
4. **ES v19 y siguientes:** añaden la fase «Prolongación y consultas» (`consultas_alquiler`,
   `informacion_oficina`) y el nodo «Registrar consultas del alquiler».
5. **ES v28:** «Punto de encuentro» también tiene `informacion_oficina`, que cambia a «Información
   de oficina» para dar la dirección de una oficina, también la de su aeropuerto (D-014).

## Comportamiento esperado de Daniel
1. Identificar el MOTIVO antes de preguntar el aeropuerto.
2. Transferir de inmediato si es gestión de reserva, avería, reserva nueva o si piden hablar con
   una persona.
3. Si es por el minibús, preguntar el aeropuerto.
4. Si es horario nocturno, transferir sin dar indicaciones; si no, ejecutar
   `buscar_punto_de_encuentro`.
5. Dar el punto de encuentro una sola vez y cerrar sin pedir confirmación.

## Campos del extract
resumen, flujo_correcto, aeropuerto_detectado, aeropuerto_sin_datos, punto_encuentro_entregado,
ultima_herramienta, herramientas_con_error, reintentos_herramienta, hubo_transferencia,
cola_destino, motivo_transferencia, fase_transferencia, motivo_no_resuelto, extension_vacia,
pregunta_repetida, preguntas_innecesarias, invento_informacion, verbalizacion_acciones_internas,
cliente_molesto, llamada_fuera_de_alcance, turnos_agente.

Desde ES v19 también: motivo_llamada, modo_virtual, oficina_consultada, terminal_detectada,
informacion_oficina_entregada, valido_antes_de_informar, muletillas, tono_agente.

## Versiones

### España (`019f7594-2cce-7eed-b995-dd9ea64a1062`)
| Versión | Slug | Nombre / cambio | Estado (25/10/2026) |
|---|---|---|---|
| v16 | dlcl04sr1x8s | borrador: información de oficinas | — |
| v17 | i0syf61bujsz | horario 08-23 y modo virtual | publicada hasta el 11/10 |
| v18 | 21atxbf5mw1n | puntos de encuentro + idioma | recibió llamadas el 09/10 |
| v19 | viuq0asx7ggf | v17 + prolongaciones y consultas + mejoras del análisis | recibió llamadas sin estar publicada (hasta el 10/10) |
| v20 | 4onx46ig1kz4 | v19 + WhatsApp del punto de encuentro | — |
| v21 | djfjfsx8zq2f | v19 + voz, Palma y respuestas validadas | recibió llamadas sin estar publicada (hasta el 10/10) |
| v22 | 2l6skwt8wphb | v21 + horario de la cola de Gestión | publicada desde la noche del 11 al 12/10; ya no está en producción |
| v23 | 3o04zrwgfj0g | v22 + saltos entre módulos | borrador completo, sin probar |
| v24 | 5g6422lgdcem | v23 + WhatsApp del punto de encuentro con geolocalización (MAD, SVQ, AGP) | estuvo en el test A/B con v22 (C-008); sustituida por v25 (D-010, D-011) |
| v25 | k2in5n9kk01x | v24 + rama por defecto en ¿Enviar WhatsApp? | estuvo en producción hasta el 24/10/2026; sustituida por v26 (D-011) |
| v26 | fw02geuq54cv | v25 + servicio de espera y avisos de retraso a la cola de Minibús | estuvo en producción del 24 al 25/10/2026; sustituida por v27 (D-012) |
| **v27** | e4qv98cib2dm | v26 + WhatsApp como cierre normal y para el cliente que ya espera | **publicada** (en producción el 25/10/2026) (D-013) |
| v28 | arjyj8ufclwz | v27 + dirección de las oficinas desde Punto de encuentro | sin publicar y no se sigue: la línea pasa al bot único, que ya lo hace (D-014) |
| v29 | rama `01a24162-ad20-7905-90eb-b91b289974cf` | v27 + dirección de Palma | rama de HappyRobot (no versión: el espacio de trabajo usa ramas desde el 24/11/2026) creada desde `production-branch` el 04/12/2026; commit `01a24162-ad27-788a-9f8b-2482a696c3ce`, y `01a24163-465e-7449-996a-bc85e798a3aa` con la prueba y los criterios de Palma actualizados; desplegada desde la rama el 05/12/2026 a las 07:45 (commit `01a244d8-e263-717c-92d6-3cca83a6323c`), con el examen en «Warn only» y 44 pruebas quitadas de la rama; **en producción** (D-016) |

### Italia (`01a03a65-3700-74c1-9c7b-e9c708833c4b`)
| Versión | Slug | Estado |
|---|---|---|
| v1 | yqq5wmz4g4x8 | — |
| Version 2 | v9c38tkjwxae | estuvo en producción hasta el 04/12/2026 (desde el 24/11/2026, como `production-branch` «legacy»); sustituida por la rama v4 |
| v3 | jgkjecsoaxp4 | borrador: v2 + flujo de ES v22 con colas italianas (D-015) |
| **v4** | rama `01a24225-c048-7783-8936-a55f95e39b81` | rama «v4 · Version 2 + dirección de Palma» desde `production-branch` el 04/12/2026; commit `01a24225-c04c-…`; **en producción desde el 04/12/2026 a las 21:28** (despliegue `01a242be-c813-7e5d-8562-c11f975e6caf`, 100 %, principal), desplegada desde la rama sin pasar por el PR (D-016) |

### Portugal (`01a05977-3a33-76da-acb2-a757f3947cf9`)
| Versión | Slug | Estado |
|---|---|---|
| **v1** | ql6fasoxl1ql | **publicada** (desde el 24/11/2026 es `production-branch`) |
| Version 2 | jaiwiyqhjvo0 | borrador |
| v3 | 2139o3pf25qm | borrador: v1 + flujo de ES v22 con colas portuguesas (D-015) |
| v4 | rama `01a24225-c406-7e40-9eaa-e082359ad3bb` | rama «v4 · v1 + dirección de Palma» desde `production-branch` el 04/12/2026; commit `01a24225-c40a-…`; el despliegue del 04/12 a las 21:27 se paró en las pruebas (2 de 4); con el examen en «Warn only», **en producción desde el 05/12/2026, ~08:50** (D-016) |
