<!-- workflow: 019f7594-… · rama: v29 (01a24162-ad20-…) · salidas de ejemplo para quitar las 7 referencias a variables que faltan · escrito: 2026-12-04 -->

# Salidas de ejemplo para la rama v29 de Minibús ES

La validación de la rama da 7 referencias a variables que faltan. **También salen en `production-branch`.**
- Las variables existen cuando el bot está en marcha.
- El fallo es que los nodos de origen no tienen una salida de ejemplo guardada con esos campos.
- El MCP de HappyRobot no tiene herramienta para poner una salida de ejemplo en una rama, así que **lo tiene que hacer
  una persona en el editor:**
  1. Abrir la rama «v29 · v27 + dirección de Palma».
  2. Abrir el nodo y, en el panel de pruebas, pulsar el icono `{ }` (Custom Output), que está junto al selector de
     versión de la salida.
  3. Pegar el JSON de abajo y guardar.
  4. Hacer commit de la rama.

Son datos de prueba, sin datos reales: el teléfono es inventado. Lo único que importa son los nombres de los campos.

## 1. «Preparar WhatsApp minibús» (`01a13c84-bf1a-7251-9177-dd5fb8af2fa2`)

Lo usa «Enviar WhatsApp del punto de encuentro» (`var_aeropuerto`, `var_indicaciones`, `var_descripcion`,
`var_frecuencia`). El código solo añade las `var_*` cuando el punto está en PUNTOS.
- El `test_node` del 04/12/2026 volvió a guardar el ejemplo corto (punto NINGUNO, sin las `var_*`).
- Con el MCP no se puede elegir un conjunto de entradas de prueba (input preset) para este nodo: da «Input schema not
  found». Por eso hay que hacerlo a mano.

```json
{
  "enviar": true,
  "motivo_no_envio": "ninguno",
  "telefono": "+34600000000",
  "punto": "MAD-T1",
  "var_aeropuerto": "Madrid, Terminal 1",
  "var_indicaciones": "Indicaciones de ejemplo",
  "var_descripcion": "Descripción de ejemplo del minibús",
  "var_frecuencia": "15 o 20 minutos"
}
```

## 2. Los tres «Initiate customer connection» sin ejemplo

Cada uno se usa en un nodo:

| Nodo | Lo usa |
|---|---|
| `019f8463-09df-7f93-bb39-83985f3097a4` | «Registrar resultado de la llamada» |
| `01a103fb-1a5d-7024-8833-b57401e93937` | «Registrar resultado de la llamada» |
| `01a118bb-77ea-7f44-bf28-ea4f1e6b9bb8` | «Registrar consultas del alquiler» |

- Su `test_node` falla siempre en el entorno de pruebas: «room name is required for inbound voice agents».
- Para los tres sirve la misma salida. Es la del nodo hermano `019fd42c-c2e5-7940-b44c-d2ab6ddbb8fb`, que sí la tiene
  (24/10/2026), quitando el mensaje del whisper.

```json
{
  "uui": "",
  "error": "",
  "number": "sip:18056@hrpbx.buscentauro.com",
  "extension": "",
  "room_name": "test-room",
  "session_id": "00000000-0000-0000-0000-000000000000",
  "uui_params": {},
  "handoff_room": "",
  "uui_encoding": "ascii",
  "warm_handoff": false,
  "agent_voice_id": "gjc70xusrf87",
  "handoff_message": "",
  "uui_data_format": "text",
  "whisper_message": "Llamada del asistente de minibús.",
  "transfer_timeout": 300,
  "whisper_transfer": true,
  "transfer_succeeded": true,
  "transfer_completed_at": "",
  "warm_handoff_pressed_one": false,
  "warm_handoff_pressed_nine": false,
  "stop_recording_on_transfer": false,
  "warm_handoff_rep_picked_up": false,
  "record_transfer_conversation": true,
  "out_of_business_hours_blocked": false,
  "warm_handoff_rep_call_connected": false,
  "warm_handoff_rep_left_before_transferring": false
}
```

Después, `validate_workflow_completeness` de la rama ya no debería dar ninguna referencia a variables que falte.
