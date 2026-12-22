---
time: 25
sidebar_position: 8
title: "Anatomía de la transacción: invocación de un contrato"
description: "Comprenda cómo una cuenta Stellar clásica invoca un contrato Soroban mediante la operación InvokeHostFunction, incluida la estructura XDR, el tutorial de CLI y la inspección del laboratorio Stellar."
image: /img/soroban-social-card.png
---

# Anatomía de la transacción: invocación de un contrato

Cuando ejecuta `stellar contract invoke`, CLI crea y envía silenciosamente una **transacción** Stellar en su nombre. Esta página abre ese cuadro negro: verá la estructura XDR exacta de la operación `InvokeHostFunction`, seguirá un tutorial paso a paso de CLI que captura y decodifica XDR en cada etapa y aprenderá cómo inspeccionar cualquier transacción de invocación en Stellar Lab.

## Por qué esto importa

Los desarrolladores nativos estelares ya piensan en términos de operaciones y transacciones. Soroban no es una red separada: cada llamada de contrato es una transacción Stellar ordinaria que contiene una operación `InvokeHostFunction`. Comprender esto le permitirá:

- Cree transacciones de operaciones múltiples que combinen operaciones Stellar clásicas con llamadas de contrato.
- Integre firmantes personalizados, billeteras de hardware o flujos de trabajo multifirma.
- Depure errores de autorización y tarifa leyendo el archivo XDR sin formato.
- Verifique exactamente qué ejecutará la red antes de firmar.

## Anatomía de la transacción

Cada transacción Stellar que llama a un contrato sigue la misma jerarquía de sobres:

```mermaid
graph TD
    A["TransactionEnvelope"]
    A --> B["TransactionV1"]
    B --> C["sourceAccount"]
    B --> D["fee (uint32)"]
    B --> E["seqNum"]
    B --> F["timeBounds / ledgerBounds"]
    B --> G["sorobanData (SorobanTransactionData)"]
    B --> H["operations [ ]"]
    H --> I["Operation"]
    I --> J["body: InvokeHostFunction"]
    J --> K["hostFunction: InvokeContract"]
    K --> L["contractAddress"]
    K --> M["functionName (Symbol)"]
    K --> N["args (ScVal[])"]
    J --> O["auth (SorobanAuthorizationEntry[])"]
    B --> P["signatures (DecoratedSignature[])"]
```

### Referencia del campo XDR

| campo | tipo XDR | Descripción |
|---|---|---|
| `sourceAccount` | `MuxedAccount` | La cuenta clásica o muxed que paga la tarifa y el número de secuencia |
| `fee` | `uint32` | Tarifa base en tropas; Soroban agrega una tarifa de recursos además |
| `seqNum` | `SequenceNumber` | Debe ser exactamente `sourceAccount.seqNum + 1` |
| `sorobanData` | `SorobanTransactionData` | Límites de recursos (CPU, memoria, E/S del libro mayor) y huella |
| `sorobanData.resourceFee` | `int64` | Tarifa máxima de recursos que el remitente está dispuesto a pagar |
| `sorobanData.resources.footprint.readOnly` | `LedgerKey[]` | Asientos del libro mayor que el contrato lee pero no escribe |
| `sorobanData.resources.footprint.readWrite` | `LedgerKey[]` | Asientos del libro mayor que puede escribir el contrato |
| `InvokeHostFunction.hostFunction` | `HostFunction` | Unión discriminada: aquí se utiliza la variante `INVOKE_CONTRACT` |
| `InvokeContractArgs.contractAddress` | `ScAddress` | El ID del contrato implementado como `ScAddress` |
| `InvokeContractArgs.functionName` | `ScSymbol` | Nombre de la función de contrato a llamar |
| `InvokeContractArgs.args` | `ScVal[]` | Argumentos posicionales codificados como valores Soroban |
| `auth` | `SorobanAuthorizationEntry[]` | Firmas de autorización para verificaciones de autenticación a nivel de contrato |

> [!NOTA]
> Una sola transacción puede contener **como máximo** una operación `InvokeHostFunction`. No puede agrupar varias llamadas de contrato en una sola transacción, pero puede combinar una llamada de contrato con operaciones clásicas como `Payment` o `ChangeTrust` en la misma transacción.

## Requisitos previos

- Stellar CLI instalado (`cargo install --locked stellar-cli` o `brew install stellar-cli`)
- Una cuenta testnet financiada configurada en Stellar CLI
- Un contrato de hola mundo implementado en testnet: siga primero [Implementar en Testnet](./deploy-testnet)

```bash
# Confirm your setup
stellar --version
stellar keys list
stellar network ls
```

## Tutorial de CLI

Invocaremos la función `hello` del contrato hello-world e inspeccionaremos el XDR en cada paso. Primero configure sus variables de entorno:

```bash
export NETWORK=testnet
export SOURCE=my-testnet-account
export CONTRACT_ID=<your-contract-id>
```

### Paso 1: Simular la transacción

La simulación llama al punto final `simulateTransaction` del nodo RPC sin transmitir nada. El nodo ejecuta el contrato en un entorno limitado y devuelve la huella de recursos y la tarifa recomendada.

```bash
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$SOURCE" \
  --network "$NETWORK" \
  --build-only \
  -- hello --to World
```

El indicador `--build-only` se detiene después de la simulación e imprime la transacción ensamblada (pero sin firmar) XDR en la salida estándar. Guárdalo:

```bash
UNSIGNED_XDR=$(stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$SOURCE" \
  --network "$NETWORK" \
  --build-only \
  -- hello --to World)

echo "$UNSIGNED_XDR"
```

Resultado esperado: una cadena larga XDR codificada en base64 que comienza con `AAAA...`.

### Paso 2: decodifica e inspecciona la transacción XDR

Decodifique el XDR a JSON legible por humanos para ver la estructura completa:

```bash
stellar xdr decode \
  --type TransactionEnvelope \
  --output json-formatted \
  <<< "$UNSIGNED_XDR"
```

Deberías ver un resultado similar a:

```json
{
  "v1": {
    "tx": {
      "source_account": "GA...",
      "fee": 100,
      "seq_num": 1234567890,
      "operations": [
        {
          "body": {
            "invoke_host_function": {
              "host_function": {
                "invoke_contract": {
                  "contract_address": {
                    "contract_id": "C..."
                  },
                  "function_name": "hello",
                  "args": [
                    {
                      "symbol": "World"
                    }
                  ]
                }
              },
              "auth": []
            }
          }
        }
      ],
      "ext": {
        "soroban_data": {
          "resources": {
            "footprint": {
              "read_only": [ "..." ],
              "read_write": []
            },
            "instructions": 600000,
            "read_bytes": 0,
            "write_bytes": 0
          },
          "resource_fee": 420
        }
      }
    },
    "signatures": []
  }
}
```

Aspectos clave a tener en cuenta:
- `fee` es la **tarifa base** en stroops (100 stroops = 0,00001 XLM).
- `sorobanData.resource_fee` es la **tarifa de recursos** que se cobra además de la tarifa base.
- `signatures` está vacío; esto es antes de firmar.
- `args[0]` es `{ "symbol": "World" }`, el argumento codificado como `ScVal`.

### Paso 3: firme la transacción

Firme la transacción ensamblada con su clave de cuenta:

```bash
SIGNED_XDR=$(stellar tx sign \
  --source "$SOURCE" \
  --network "$NETWORK" \
  <<< "$UNSIGNED_XDR")

echo "$SIGNED_XDR"
```

Decodifica nuevamente para confirmar que se agregó la firma:

```bash
stellar xdr decode \
  --type TransactionEnvelope \
  --output json-formatted \
  <<< "$SIGNED_XDR" | grep -A5 '"signatures"'
```

Ahora debería ver una entrada `DecoratedSignature` con un `hint` (primeros 4 bytes de la clave pública) y un `signature` de 64 bytes.

### Paso 4: envíe la transacción firmada

Envíe el XDR firmado a la red y capture el resultado:

```bash
stellar tx submit \
  --network "$NETWORK" \
  <<< "$SIGNED_XDR"
```

Resultado esperado:

```
Transaction submitted successfully.
Transaction hash: abc123...
Ledger: 12345678
Result: ["Hello", "World"]
```

### Paso 5: inspecciona el resultado XDR

El resultado XDR codifica el valor de retorno del contrato. Decodificarlo para verificar:

```bash
# Get the result XDR from the horizon response
RESULT_XDR="<result_meta_xdr_from_response>"

stellar xdr decode \
  --type TransactionResult \
  --output json-formatted \
  <<< "$RESULT_XDR"
```

## Tutorial de laboratorio Stellar

[Stellar Lab](https://lab.stellar.org) proporciona una interfaz visual para crear, firmar y enviar transacciones. Puede pegar cualquier transacción XDR para inspeccionarla o volver a firmarla.

### Inspeccionar una transacción sin firmar

1. Abra [https://lab.stellar.org/transaction/build](https://lab.stellar.org/transaction/build) y seleccione **Testnet**.
2. Haga clic en **"Importar XDR"** y pegue su valor de `$UNSIGNED_XDR`.
3. Lab analizará y mostrará cada campo: cuenta de origen, tarifa, número de secuencia, operaciones y datos de Soroban.
4. Expanda la operación **`InvokeHostFunction`** para ver la dirección del contrato, el nombre de la función, los argumentos y las entradas de autenticación.
5. Expanda **Datos de transacción Soroban** para revisar los límites de recursos y la huella.

### Firmar y enviar a través de Lab

1. En la pestaña **Firmar**, ingrese su clave secreta (use únicamente las claves testnet; nunca pegue las claves mainnet en ninguna interfaz web).
2. Haga clic en **Firmar transacción**: Lab agrega la firma al XDR.
3. Cambie a la pestaña **Enviar** y haga clic en **Enviar transacción**.
4. Lab muestra la secuencia del libro mayor, el hash de la transacción y el resultado XDR en caso de éxito.

> [!IMPORTANTE]
> Nunca pegue una clave secreta mainnet en ninguna interfaz web, incluido Stellar Lab. Para mainnet, utilice el laboratorio Stellar **Keypair Signer** o una integración de billetera de hardware.

## Entradas de autorización

Para contratos que requieren autorización de cuenta (por ejemplo, transferencias de tokens), el campo `auth` de `InvokeHostFunction` debe contener objetos `SorobanAuthorizationEntry` firmados.

Cada entrada registra:
- **credenciales**: ya sea `SourceAccount` (el origen de la transacción) o `Address` (una cuenta explícita, con una firma).
- **rootInvocation**: la llamada del contrato que se autoriza, incluida la función y los argumentos.

El Stellar CLI maneja la construcción de entrada de autenticación automáticamente cuando usa `stellar contract invoke`. Para firmantes personalizados, debe:

1. Ejecute la simulación para obtener las entradas `auth` que deben firmarse.
2. Firme cada `SorobanAuthorizationEntry` con la clave de la cuenta autorizadora.
3. Inserte las entradas firmadas nuevamente en la transacción antes de enviarla.

Ejemplo: inspeccionar los requisitos de autenticación a partir del resultado de la simulación:

```bash
# Decode the simulated transaction to find auth entries
stellar xdr decode \
  --type TransactionEnvelope \
  --output json-formatted \
  <<< "$UNSIGNED_XDR" \
  | python3 -c "
import json, sys
env = json.load(sys.stdin)
auth = env['v1']['tx']['operations'][0]['body']['invoke_host_function']['auth']
print(json.dumps(auth, indent=2))
"
```

Si `auth` está vacío, el contrato no requiere autorización explícita (como ocurre con la función hola mundo). Si hay entradas, cada una debe firmarse antes de que la transacción sea válida.

## Solución de problemas

### `tx_insufficient_fee`

La tarifa base o la tarifa de recursos es demasiado baja.

```bash
# Re-simulate to get fresh resource estimates, then increase the fee cap
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$SOURCE" \
  --network "$NETWORK" \
  --fee 1000000 \
  -- hello --to World
```

### `txBAD_SEQ`

El número de secuencia de la transacción no coincide con el número de secuencia actual de la cuenta.

```bash
# Check current sequence number
stellar account info --account "$SOURCE" --network "$NETWORK"
```

Reconstruya la transacción: no reutilice XDR obsoleto.

### `tx_failed` / `invoke_host_function_trapped`

La ejecución del contrato en sí falló (una devolución Rust `panic!` o `Err`).

```bash
# Decode the result XDR for the error code
stellar xdr decode \
  --type TransactionResultMeta \
  --output json-formatted \
  <<< "$RESULT_META_XDR"
```

El campo `soroban_diagnostic_events` (disponible cuando `--diagnostic-events` se pasa a simulación) proporciona la pila de errores completa.

### `tx_bad_auth` / falta entrada de autenticación

Falta una entrada de autorización requerida por el contrato o tiene una firma no válida.

Vuelva a ejecutar la simulación, capture las entradas de autenticación requeridas, firme cada una y reconstruya.

### La decodificación XDR falla

Si `stellar xdr decode` produce errores con `unknown type`, asegúrese de que el indicador `--type` coincida con el tipo de sobre XDR real. Tipos comunes:

| Bandera CLI | cuando usar |
|---|---|
| `TransactionEnvelope` | Transacción completa firmada o sin firmar |
| `TransactionResult` | Resultado de una transacción enviada |
| `TransactionResultMeta` | Resultado completo, incluidos cambios y eventos en el libro mayor. |
| `SorobanAuthorizationEntry` | Una única entrada de autenticación |

## Resumen

| paso | Comando | lo que obtienes |
|---|---|---|
| simular | `stellar contract invoke --build-only` | Montado sin firmar XDR + estimaciones de recursos |
| decodificar | `stellar xdr decode --type TransactionEnvelope` | JSON legible por humanos de cada campo |
| firmar | `stellar tx sign` | Firmado XDR con `DecoratedSignature` |
| Enviar | `stellar tx submit` | Hash de transacción + resultado |
| inspeccionar | Laboratorio Stellar → Importar XDR | Vista visual campo por campo |

## Próximos pasos

- **[Tutorial de interacción de contrato](./contract-interaction)** — Patrones CLI y SDK de nivel superior
- **[Implementar en Testnet](./deploy-testnet)**: flujo de trabajo de implementación completo desde WASM hasta el contrato activo
- **[Conceptos de autorización](../concepts/authorization)** — Profundización en el modelo de autenticación de Soroban
- **[Invocación entre contratos](../concepts/cross-contract-invocation)** — Cómo los contratos llaman a otros contratos

## Recursos adicionales

- [Referencia Stellar XDR](https://developers.stellar.org/docs/data/xdr) — Definiciones completas del tipo XDR
- [Laboratorio Stellar](https://lab.stellar.org) — Generador e inspector de transacciones visuales
- [Soroban RPC `simulateTransaction`](https://developers.stellar.org/docs/data/rpc/api-reference/methods/simulateTransaction) — Referencia del punto final de simulación
- [Referencia Stellar CLI](https://developers.stellar.org/docs/tools/cli) — Todos los comandos e indicadores de CLI
