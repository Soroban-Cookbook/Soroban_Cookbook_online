---
time: 15
sidebar_position: 5.6
keywords:
  - soroban local testing
  - stellar contract invoke
  - stellar simulate
  - ledger snapshot
  - soroban debugging
title: Pruebas y simulación locales
description: "Esta página se trasladó a la guía de pruebas local canónica y redirige al flujo de trabajo de simulación compartido."
image: /img/soroban-social-card.png
---

# Pruebas y simulación locales

Esta guía se centra en bucles de retroalimentación locales rápidos utilizando `stellar contract invoke`, `--simulate` e instantáneas de libro mayor reutilizables.

Para flujos de trabajo de solución de problemas más amplios, continúe con la [Guía de depuración](./debugging) o consulte la [Guía de migración Stellar CLI](./stellar-cli-migration).

> **¿Qué red?** Consulte la matriz [Redes Stellar](./networks) para cada
> RPC URL, frase de contraseña y friendbot de la red.

Esta página se ha trasladado a la guía canónica para pruebas y simulación de contratos locales.

Utilice la guía actualizada aquí:

- [Pruebas y simulación locales](./local-testing-and-simulation)

La simulación local le ayuda a validar el comportamiento del contrato antes del envío a la red:

- Sin latencia testnet
- Consumo sin comisión
- Reproducción determinista para casos extremos

## Construye tu artefacto de contrato

Compile el contrato antes de la invocación local:

```bash
stellar contract build
```

Ubicación esperada del artefacto (ejemplo):

```text
target/wasm32-unknown-unknown/release/<contract>.optimized.wasm
```

## Invocar localmente con `stellar contract invoke`(

Utilice la invocación local para ejecutar funciones en un libro mayor de sandbox:

```bash
stellar contract invoke \
  --wasm target/wasm32-unknown-unknown/release/counter.optimized.wasm \
  -- \
  increment
```

Para contratos implementados, invoque por ID de contrato:

```bash
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$SOURCE_ACCOUNT" \
  --network testnet \
  -- \
  get_count
```

## Ejecución de verificación previa con `--simulate`

Utilice `--simulate` para obtener una vista previa de la ejecución, inspeccionar diagnósticos y detectar fallas antes de enviar una transacción.

```bash
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$SOURCE_ACCOUNT" \
  --network testnet \
  --simulate \
  -- \
  increment
```

Utilice la simulación cuando necesite:

- Validar rutas de autenticación y codificación de argumentos.
- Estimar el uso de recursos antes del envío
- Inspeccionar el resultado esperado y las razones del fallo.

## Trabajar con instantáneas del libro mayor

Las instantáneas del libro mayor le permiten reproducir el mismo estado repetidamente, lo cual es ideal para la depuración de regresión.

### Flujo de trabajo de instantáneas

1. Cree o identifique un estado del libro mayor conocido como correcto.
2. Exporte o almacene esa instantánea de estado en el directorio de su dispositivo de prueba.
3. Vuelva a ejecutar los comandos locales de invocación/simulación en la misma instantánea.
4. Compare los resultados antes y después de los cambios de código.

### Estrategia práctica de instantáneas

- Mantenga una instantánea de referencia por área de funciones (autenticación, almacenamiento, transferencias).
- Nombra instantáneas con intención de escenario, por ejemplo `snapshot-transfer-underflow.json`.
- Empareje cada instantánea con un pequeño script de comando que reproduzca el problema.

## Bucle de comando sugerido

```bash
# 1) Build
stellar contract build

# 2) Simulate write path
stellar contract invoke --id "$CONTRACT_ID" --source "$SOURCE_ACCOUNT" --network testnet --simulate -- increment

# 3) Invoke locally for rapid state checks
stellar contract invoke --wasm target/wasm32-unknown-unknown/release/counter.optimized.wasm -- get
```

Cuando aparezca una falla, consulte la [Guía de depuración](./debugging) para conocer los patrones de aislamiento de la causa raíz.
La página canónica cubre el flujo de trabajo local completo, incluido `cargo test`, la invocación de la zona de pruebas local y los bucles de depuración rápida antes de la implementación de testnet.
