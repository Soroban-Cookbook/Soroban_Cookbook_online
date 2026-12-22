---
time: 20
sidebar_position: 7
title: Implementar en Testnet
description: "Implemente contratos inteligentes Soroban en Stellar testnet para validación, pruebas y verificación del entorno en vivo antes de la implementación de mainnet."
---

# Implementar en Testnet

Implemente su contrato Soroban en Stellar testnet para su validación en un entorno de red en vivo. Esta guía cubre el flujo de trabajo completo, desde la creación de artefactos del contrato hasta la verificación.

## Requisitos previos

Antes de implementar, asegúrese de tener:

- **Stellar CLI** - Instalado (`stellar --version`)
- **Artefacto WASM construido** - De `stellar contract build`
- **Cuenta Testnet** - Con testnet XLM para tarifas de transacción
- **Acceso a la red** - A Stellar testnet RPC

---

## Paso 1: prepare su contrato

### Construya su contrato

Primero, construya su contrato en un artefacto WebAssembly optimizado:

```bash
cd my-first-contract
stellar contract build
```

Resultado esperado:

```
Compiling my-first-contract v0.1.0
Finished release [optimized] target(s) in 2.34s
```

El archivo WASM compilado se encuentra en:

```
target/wasm32-unknown-unknown/release/my_first_contract.wasm
```

### Verificar la compilación

Verifique que se haya creado el archivo WASM:

```bash
ls -lh target/wasm32-unknown-unknown/release/*.wasm
```

Resultado esperado:

```
-rw-r--r-- 1 user group 123K Mar 23 10:30 target/wasm32-unknown-unknown/release/my_first_contract.wasm
```

---

## Paso 2: configure su cuenta Testnet

### Crear una cuenta Testnet

Si no tiene una cuenta testnet, cree una usando Stellar CLI:

```bash
stellar keys generate --global my-testnet-account
```

Esto genera un nuevo par de claves y lo almacena de forma segura en su configuración local.

Para ver la dirección pública:

```bash
stellar keys address my-testnet-account
```

Resultado esperado:

```
GXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
```

### Deposite fondos en su cuenta

Puede depositar fondos en su cuenta testnet directamente utilizando Stellar CLI:

```bash
stellar keys fund my-testnet-account --network testnet
```

Alternativamente, use Stellar Friendbot a través de `curl`:

```bash
curl "https://friendbot.stellar.org?addr=$(stellar keys address my-testnet-account)"
```

---

## Paso 3: Configurar la red para Testnet

> Consulte la matriz [Redes Stellar](./networks) para RPC URL de cada red,
> frase de contraseña y amigo robot.

### Verificar la configuración de la red

Compruebe que testnet esté configurado correctamente:

```bash
stellar network ls
```

Resultado esperado:

```
testnet
  RPC URL: https://soroban-testnet.stellar.org
  Network Passphrase: Test SDF Network ; September 2015
```

Si testnet no aparece en la lista, agréguelo:

```bash
stellar network add --global testnet \
  --rpc-url https://soroban-testnet.stellar.org \
  --network-passphrase "Test SDF Network ; September 2015"
```

---

## Paso 4: implemente su contrato

### Implementar el contrato

Implemente su contrato en testnet:

```bash
stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/my_first_contract.wasm \
  --source my-testnet-account \
  --network testnet
```

Resultado esperado:

```
Contract deployed successfully.
Contract ID: CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4
```

**Guarde su ID de contrato**: lo necesitará para todas las interacciones con este contrato.

Esta ID no es aleatoria: se deriva de manera determinista de su cuenta de origen y de un salt de implementación interno, por lo que volver a implementarlo con la misma cuenta y salt en la misma red siempre reproduce la misma dirección. Consulte [ID de contrato e implementación de Salt](../concepts/contract-ids) si necesita predecir la dirección de un contrato antes de implementarlo (por ejemplo, para agregarlo a una lista de permitidos por adelantado).

### Almacenar ID de contrato para uso posterior

Guarde el ID del contrato en una variable de entorno para mayor comodidad:

```bash
export CONTRACT_ID="CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4"
```

O guárdelo en un archivo:

```bash
echo "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4" > contract-id.txt
```

---

## Paso 5: verificar la implementación

### Comprobar que el contrato existe

Verifique que su contrato se haya implementado correctamente:

```bash
stellar contract info --id $CONTRACT_ID --network testnet
```

### Inspeccionar metadatos del contrato

Obtenga metadatos de interfaz detallados sobre su contrato:

```bash
stellar contract inspect --id $CONTRACT_ID --network testnet
```

Esto muestra:

- Especificación del contrato
- Funciones disponibles y nombres de parámetros
- Requisitos de autorización

Salida de ejemplo para el libro de recetas [`hello-world`](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/tree/main/examples/hello-world) crate:

```
Functions:
  hello() -> String
  set_message(message: String) -> ()
```

`hello` no acepta argumentos `to`. La firma `hello(to: Symbol)` anterior no coincide con este repositorio.
---

## Paso 6: interactúe con su contrato

### Invocar una función de solo lectura

Llame a una función de solo lectura para verificar la ejecución del contrato:

```bash
stellar contract invoke \
  --id $CONTRACT_ID \
  --source my-testnet-account \
  --network testnet \
  -- hello
```

Resultado esperado para `examples/hello-world` (almacenamiento de instancia predeterminado):

```
"Hello, Soroban!"
```

Para cambiar el saludo, invoque `set_message` y luego llame nuevamente a `hello`. No pase `--to`; ese argumento no forma parte de este contrato.

### Invocar una función de modificación de estado

Si su contrato tiene funciones que modifican el estado, invoquelas:

```bash
stellar contract invoke \
  --id $CONTRACT_ID \
  --source my-testnet-account \
  --network testnet \
  -- increment
```

Resultado esperado:

```
1
```

### Verificar cambios de estado

Llame a la función de lectura nuevamente para verificar que el estado persista:

```bash
stellar contract invoke \
  --id $CONTRACT_ID \
  --source my-testnet-account \
  --network testnet \
  -- get_count
```

Resultado esperado:

```
1
```

---

## Ejemplo completo de flujo de trabajo de implementación

Aquí hay un script completo que se puede copiar y pegar de principio a fin:

```bash
# 1. Build contract
cd my-first-contract
stellar contract build

# 2. Create and fund account
stellar keys generate --global my-testnet-account
stellar keys fund my-testnet-account --network testnet

# 3. Configure network (if not already present)
stellar network add --global testnet \
  --rpc-url https://soroban-testnet.stellar.org \
  --network-passphrase "Test SDF Network ; September 2015"

# 4. Deploy contract
CONTRACT_ID=$(stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/my_first_contract.wasm \
  --source my-testnet-account \
  --network testnet)

echo "Contract deployed: $CONTRACT_ID"

# 5. Verify deployment
stellar contract info --id $CONTRACT_ID --network testnet

# 6. Invoke contract
stellar contract invoke \
  --id $CONTRACT_ID \
  --source my-testnet-account \
  --network testnet \
  -- hello --to World
```

---

## Lista de verificación de verificación

Utilice esta lista de verificación para confirmar que su implementación esté completa y funcionando:

- [ ] Contrato construido exitosamente: `stellar contract build` completado sin errores
- [ ] El archivo WASM existe: `ls target/wasm32-unknown-unknown/release/*.wasm` muestra el archivo
- [ ] Cuenta Testnet creada: `stellar keys ls` muestra tu cuenta
- [ ] Cuenta financiada: `stellar keys fund my-testnet-account --network testnet` tiene éxito
- [ ] Red configurada: `stellar network ls` muestra testnet
- [ ] Contrato implementado: `stellar contract deploy` devolvió un ID de contrato
- [ ] Implementación verificada: `stellar contract info --id $CONTRACT_ID --network testnet` exitosa
- [ ] Contrato invocable: `stellar contract invoke` devuelve el resultado esperado
- [ ] El estado persiste: múltiples invocaciones muestran cambios de estado consistentes

---

## Solución de problemas

### Errores de compilación

**Problema:** `error: could not compile 'my-first-contract'`

**Solución:**

```bash
# Update Soroban SDK to latest version
cargo update

# Check Rust version
rustc --version

# Ensure WebAssembly target is installed
rustup target add wasm32-unknown-unknown

# Clean and rebuild
cargo clean
stellar contract build
```

### Cuenta no financiada

**Problema:** `Error: Account not found` o `Error: Insufficient balance`

**Solución:**

```bash
# Fund using Stellar CLI
stellar keys fund my-testnet-account --network testnet

# Or via Friendbot curl
curl "https://friendbot.stellar.org?addr=$(stellar keys address my-testnet-account)"
```

### Problemas de configuración de red

**Problema:** `Error: Network 'testnet' not found`

**Solución:**

```bash
# Add testnet network
stellar network add --global testnet \
  --rpc-url https://soroban-testnet.stellar.org \
  --network-passphrase "Test SDF Network ; September 2015"

# Verify it was added
stellar network ls
```

### La implementación falla con "WASM no válido"

**Problema:** `Error: Invalid WASM binary`

**Solución:**

```bash
# Ensure you're using the correct WASM file
ls -lh target/wasm32-unknown-unknown/release/*.wasm

# Rebuild the contract
cargo clean
stellar contract build

# Verify the file size is reasonable (typically 10KB-200KB)
```

### Tiempo de espera de implementación del contrato

**Problema:** `Error: Request timeout` o `Error: Network error`

**Solución:**

```bash
# Check network connectivity
ping -c 3 soroban-testnet.stellar.org

# Try again
stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/my_first_contract.wasm \
  --source my-testnet-account \
  --network testnet

# Check Stellar network status: https://status.stellar.org
```

### Error de autorización de invocación de contrato

**Problema:** `Error: Authorization failed` o `Error: Unauthorized`

**Solución:**

```bash
# Verify you're using the correct source account
stellar keys address my-testnet-account

# Re-fund if account ran out of transaction fees
stellar keys fund my-testnet-account --network testnet
```

### Contrato no encontrado después de la implementación

**Problema:** `Error: Contract not found` al intentar invocar

**Solución:**

```bash
# Verify the contract ID is correct
echo $CONTRACT_ID

# Check that the contract exists on testnet
stellar contract info --id $CONTRACT_ID --network testnet

# Check the deployment on Stellar Expert:
# https://stellar.expert/explorer/testnet/contract/$CONTRACT_ID
```

---

## Patrones de implementación comunes

### Implementación de múltiples contratos

```bash
# Deploy first contract
CONTRACT_1=$(stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/contract1.wasm \
  --source my-testnet-account \
  --network testnet)

# Deploy second contract
CONTRACT_2=$(stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/contract2.wasm \
  --source my-testnet-account \
  --network testnet)

# Save both IDs
echo "Contract 1: $CONTRACT_1" > contract-ids.txt
echo "Contract 2: $CONTRACT_2" >> contract-ids.txt
```

### Implementación con inicialización personalizada

```bash
stellar contract invoke \
  --id $CONTRACT_ID \
  --source my-testnet-account \
  --network testnet \
  -- initialize --admin $(stellar keys address my-testnet-account)
```

---

## Usando el ejemplo del grifo

Si necesita tokens de prueba para su dApp durante el desarrollo, implemente el
**grifo** ejemplo de contrato. Distribuye tokens en testnet con incorporado
limitación de velocidad (enfriamiento por dirección) y un límite de distribución global.

```bash
# Build the faucet
cargo build --manifest-path examples/faucet/Cargo.toml --target wasm32-unknown-unknown --release

# Deploy
FAUCET_ID=$(soroban contract deploy \
  --wasm examples/target/wasm32-unknown-unknown/release/faucet.wasm \
  --source my-testnet-account \
  --network testnet)

# Initialise: 100 tokens per claim, 100-ledger cooldown, 1 M token cap
soroban contract invoke \
  --id $FAUCET_ID \
  --source my-testnet-account \
  --network testnet \
  -- init \
  --admin my-testnet-account \
  --drip_amount 100 \
  --cooldown_ledgers 100 \
  --max_total_claims 1000000
```

> **Nota:** El faucet es solo para testnet. Distribuye tokens informativos a
> ayudar a los desarrolladores a experimentar: no transfiere valor real.

Consulte el [ejemplo de grifo] completo (https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/tree/main/examples/faucet) para obtener el código fuente y detalles de uso adicionales.

## Próximos pasos

Ahora que su contrato está implementado:

1. **Prueba minuciosamente**: invoca todas las funciones del contrato y verifica el comportamiento
2. **Comprenda la transacción** — [Anatomía de la transacción: invocación de un contrato](./invoke-host-function): consulte el XDR y la estructura operativa que el CLI crea para usted
3. **Monitorear eventos**: verifique los eventos y registros del contrato
4. **Prepárese para mainnet**: [Implementar en Mainnet](/docs/getting-started/deploy-mainnet) cuando se complete la validación
5. **Más información** — Explora [Conceptos básicos](/docs/concepts/overview) y [Patrones](/docs/patterns/overview)
6. **Monitorear eventos**: verifique los eventos y registros del contrato con `stellar events --id $CONTRACT_ID --network testnet`
7. **Prepárese para mainnet**: [Implementar en Mainnet](/docs/getting-started/deploy-mainnet) cuando se complete la validación
8. **Más información** — Explora [Conceptos básicos](/docs/concepts/overview) y [Patrones](/docs/patterns/overview)

## Recursos adicionales

- [Documentación Stellar CLI](https://developers.stellar.org/docs/tools/developer-tools/cli/stellar-cli)
- [Guía de migración Stellar CLI](./stellar-cli-migration)
- [Guía Stellar Testnet](https://developers.stellar.org/docs/fundamentals-and-concepts/testnet-public-network)
- [Referencia Soroban SDK](https://docs.rs/soroban-sdk)
- [Stellar Experto Testnet Explorador](https://stellar.expert/explorer/testnet)
- [Comunidad Stellar Discord](https://discord.gg/stellardev)

## Guía de manejo clave

Varios comandos en esta página firman con una clave secreta Stellar (`S...`). **No** envíe una clave secreta o frase inicial a su repositorio, péguela en un script shell o expórtela como una variable shell de larga duración. Prefiera una identidad con nombre a través de Stellar CLI (`stellar keys generate --global <alias>`) o, para dapps de navegador, deje que una extensión de billetera como Freighter tenga la clave; el dapp solo debería ver la transacción firmada XDR, nunca el secreto en sí. Consulte [Seguridad API](./api-security) para conocer la misma regla aplicada al paquete de navegador e [Implementar en Mainnet](./deploy-mainnet) antes de ejecutar cualquier implementación de mainnet.
