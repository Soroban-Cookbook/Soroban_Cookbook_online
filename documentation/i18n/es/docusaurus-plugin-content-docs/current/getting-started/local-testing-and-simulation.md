---
time: 25
sidebar_position: 5.5
title: Pruebas y simulación locales
description: "Pruebe y simule sus contratos Soroban localmente antes de implementarlos en testnet. Cubre la invocación de sandbox, pruebas unitarias, inspección de estado y flujos de trabajo de desarrollo iterativos."
image: /img/soroban-social-card.png
---

Pruebe sus contratos Soroban en un entorno sandbox local antes de implementarlos en testnet. Esta guía cubre el flujo de trabajo de desarrollo local completo, desde las pruebas unitarias y la invocación del sandbox CLI hasta la inspección de estado y los bucles de depuración.

> **¿Qué red?** Consulte la matriz [Redes Stellar](./networks) para conocer
> RPC URL, frase de contraseña y friendbot de cada red antes de cambiar entre
> local, testnet, futurenet y mainnet.

## Requisitos previos

- [Soroban CLI instalado](./setup) (`stellar --version`)
- [Proyecto de contrato inicializado](./first-contract) o utilice el ejemplo de contador de este repositorio
- Cadena de herramientas Rust con objetivo `wasm32-unknown-unknown`

## Flujo de trabajo de desarrollo local

El bucle de prueba local sigue este flujo:

```
Write/Edit Code → Build → Run Tests → Inspect State → Fix → Repeat
                                          ↓
                                  Deploy to Testnet
```

Cada iteración ocurre completamente en su máquina: sin conexión de red, sin fondos testnet, sin esperas por los libros de contabilidad.

## Pruebas unitarias con `cargo test`

Los contratos Soroban se compilan en código nativo durante `cargo test`, lo que le brinda retroalimentación rápida sin compilación WASM.

### Configuración de prueba básica

Cada prueba comienza con un sandbox `Env`:

```rust
#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::Env;

    #[test]
    fn test_initial_value() {
        let env = Env::default();                // fresh sandbox
        let contract_id = env.register(Counter, ());  // deploy in sandbox
        let client = CounterClient::new(&env, &contract_id);

        assert_eq!(client.get(), 0);
    }
}
```

`Env::default()` crea una zona de pruebas con un libro de contabilidad simulado. Los contratos registrados aquí sólo existen en la memoria, no hay ninguna red involucrada.

### Ejecución de pruebas

```bash
# Run all tests
cargo test

# Run a specific test
cargo test test_initial_value

# Run tests with stdout output visible
cargo test -- --nocapture

# Run tests single-threaded (useful when debugging)
cargo test -- --test-threads=1 --nocapture
```

### Prueba de cambios de estado

Pruebe secuencias de operaciones y verifique el estado después de cada paso:

```rust
#[test]
fn test_increment_sequence() {
    let env = Env::default();
    let contract_id = env.register(Counter, ());
    let client = CounterClient::new(&env, &contract_id);

    assert_eq!(client.increment(), 1);
    assert_eq!(client.increment(), 2);
    assert_eq!(client.increment(), 3);
    assert_eq!(client.get(), 3);      // read-only check

    client.reset();
    assert_eq!(client.get(), 0);      // verify reset
}
```

Cada prueba obtiene su propio `Env` aislado: el estado de una prueba nunca se filtra a otra.

## Manejo de claves y seguridad de la red

`cargo test` y el sandbox `--local` nunca tocan una tecla o una red, por lo que todo lo anterior es seguro para ejecutarse libremente. En el momento en que abandona `--local` y pasa `--source`, `--network` o RPC URL, está firmando transacciones reales. Lea esto antes de ejecutar las secciones CLI que siguen:

- **Nunca confirme ni pegue una clave secreta o frase inicial.** Eso incluye claves y mnemotécnicos `S…` en archivos fuente, archivos `.env`, historial de shell, registros de CI, salida de terminal pegada, capturas de pantalla, comentarios de problemas y chat. Agregue patrones de archivos clave y mnemotécnicos a `.gitignore` y mantenga un escaneo en CI. Si un secreto llega a cualquiera de esos lugares, trate la cuenta como comprometida y rote la clave; eliminar la confirmación no es suficiente.
- **Prefiera una identidad con nombre o una extensión de billetera a una clave en línea.** El CLI resuelve `--source <alias>` en una clave que almacena fuera del repositorio, por lo que los comandos se pueden compartir y revisar:

  ```bash
  # Interactive prompt — never types the secret into the command line
  stellar keys generate --global <alias>

  # Resolve the alias to a public address only
  stellar keys public-key <alias>
  ```

  Para un navegador dapp, la extensión de billetera (por ejemplo, Freighter) contiene la clave: el dapp genera la transacción, la billetera la firma y la aplicación solo ve el XDR firmado. Consulte [Seguridad API](./api-security).

- **Mantenga una identidad de prueba y una identidad mainnet separadas.** Genere una identidad descartable para el trabajo de testnet, financíela desde el amigobot y nunca la reutilice para una implementación de mainnet. Una clave que ha tocado una red pública ya no es una clave temporal.
- **Confirme la red antes de firmar.** Verifique la frase de contraseña de la red y RPC URL en su configuración de `~/.config/stellar/`, y prefiera un `--network testnet` explícito en lugar de confiar en cualquier configuración predeterminada. Una implementación de mainnet cobra tarifas reales y es efectivamente irreversible.
- **Un punto final público RPC no es un canal privado.** Los puntos finales públicos pueden tener una velocidad limitada, registrarse o reemplazarse. No envíe secretos, tokens API ni fuentes de contratos no publicadas a través de un punto final que no controle, y no trate una transacción testnet pasajera como prueba de que el mismo comando está seguro en mainnet.

[Seguridad API](./api-security) cubre cómo mantener los secretos fuera del paquete del navegador y elegir entre RPC público y dedicado, y [Implementar en Mainnet](./deploy-mainnet) cubre la lista de verificación final previa a la implementación. Las reglas anteriores se sostienen por sí solas; Utilice esas páginas para obtener todos los detalles.

## Caja de arena Soroban CLI

Más allá de las pruebas unitarias, Soroban CLI proporciona un modo sandbox que invoca su WASM compilado localmente, brindándole la misma ruta de ejecución que se ejecuta en testnet.

### Construyendo para el Sandbox

Primero, cree el artefacto WASM optimizado:

```bash
stellar contract build
```

### Invocar en el Sandbox

Utilice `--local` para ejecutar en el entorno limitado local en lugar de en una red:

```bash
stellar contract invoke \
  --wasm target/wasm32-unknown-unknown/release/counter.optimized.wasm \
  --local \
  -- increment
```

Resultado esperado:

```
1
```

Cada invocación de `--local` comienza con una nueva zona de pruebas. El estado no persiste entre llamadas.

### Invocación Sandbox vs Testnet

| Aspecto           | Caja de arena `--local`     | `--network testnet`     |
| ---------------- | --------------------- | ----------------------- |
| Se requiere red | No                    | si                     |
| Tarifas cobradas     | No                    | Sí (testnet XLM)       |
| El estado persiste   | Por invocación        | indefinidamente            |
| Velocidad            | Instantáneo               | ~3-5 segundos por libro mayor |
| Ideal para        | Desarrollo iterativo | Validación final        |

### Simulación local de varios pasos

Operaciones en cadena para simular una sesión real:

```bash
# Increment multiple times
stellar contract invoke \
  --wasm target/wasm32-unknown-unknown/release/counter.optimized.wasm \
  --local \
  -- increment

stellar contract invoke \
  --wasm target/wasm32-unknown-unknown/release/counter.optimized.wasm \
  --local \
  -- increment

# Read current value
stellar contract invoke \
  --wasm target/wasm32-unknown-unknown/release/counter.optimized.wasm \
  --local \
  -- get
```

### Inspeccionar el contrato ABI localmente

Verifique la interfaz del contrato antes de implementar:

```bash
stellar contract inspect \
  --wasm target/wasm32-unknown-unknown/release/counter.optimized.wasm
```

Resultado esperado:

```
Functions:
  increment() -> u32
  get() -> u32
  reset() -> ()
```

## Técnicas de depuración

### Imprimir salida en pruebas

Utilice `println!` en pruebas y ejecute con `--nocapture`:

```rust
#[test]
fn test_with_debug_output() {
    let env = Env::default();
    let contract_id = env.register(Counter, ());
    let client = CounterClient::new(&env, &contract_id);

    let result = client.increment();
    println!("After increment: {}", result);

    let state = client.get();
    println!("Current state: {}", state);

    assert_eq!(state, 1);
}
```

```bash
cargo test test_with_debug_output -- --nocapture
```

### Inspeccionar eventos

Emita eventos en su contrato para rastrear la ejecución:

```rust
use soroban_sdk::{symbol_short, Symbol};

pub fn increment(env: Env) -> u32 {
    let count = env.storage().instance()
        .get(&symbol_short!("count"))
        .unwrap_or(0);
    let new_count = count + 1;
    env.storage().instance().set(&symbol_short!("count"), &new_count);

    // Emit event for observability
    env.events().publish(
        (symbol_short!("increment"),),
        new_count,
    );

    new_count
}
```

En las pruebas, inspeccione los eventos emitidos:

```rust
#[test]
fn test_events_emitted() {
    let env = Env::default();
    let contract_id = env.register(Counter, ());
    let client = CounterClient::new(&env, &contract_id);

    client.increment();

    let events = env.events().all();
    assert_eq!(events.len(), 1);

    let (contract, topics, data) = &events[0];
    assert_eq!(*contract, contract_id);
    assert_eq!(topics, &(symbol_short!("increment"),).into_val(&env));
    assert_eq!(data, 1_u32.into_val(&env));
}
```

### Usando `RUST_BACKTRACE`

Cuando una prueba entra en pánico, obtenga el seguimiento completo:

```bash
RUST_BACKTRACE=1 cargo test
```

Para compilaciones de depuración del contrato en sí, use `RUST_BACKTRACE=full`:

```bash
RUST_BACKTRACE=full cargo test -- --nocapture
```

### Iteración rápida con `cargo watch`

Vuelva a ejecutar pruebas automáticamente cuando cambie el código:

```bash
# Install cargo-watch
cargo install cargo-watch

# Auto-test on every save
cargo watch -x test

# Auto-test with output
cargo watch -x "test -- --nocapture"
```

## Inspección estatal

### Acceso directo al almacenamiento en pruebas

Lea y verifique el almacenamiento del contrato directamente desde el código de prueba:

```rust
#[test]
fn test_storage_inspection() {
    let env = Env::default();
    let contract_id = env.register(Counter, ());
    let client = CounterClient::new(&env, &contract_id);

    client.increment();

    // Read storage directly
    let count: u32 = env.storage().instance()
        .get(&symbol_short!("count"))
        .unwrap_or(0);
    assert_eq!(count, 1);
}
```

### Instantáneas de prueba de SDK

Con la función Soroban SDK `testutils` habilitada, el SDK bloqueado del repositorio escribe automáticamente un estado del entorno de prueba significativo en `test_snapshots/` cuando se elimina la referencia de prueba final `Env`. El SDK actual no utiliza `SOROBAN_SNAPSHOT_DIR` o `UPDATE_EXPECT` como puerta de aprobación. Ejecute la prueba Cargo correspondiente normalmente, luego inspeccione los cambios del archivo generado en Git antes de confirmarlos.

Consulte [Revisión de instantáneas de prueba de Soroban](../contributing/soroban-test-snapshots) para conocer el flujo de trabajo de transferencia de tokens exacto y la lista de verificación de autorización, libro mayor y revisión de eventos.

### Inspección de la tabla estatal

Para contratos con estado complejo, registre el almacenamiento completo en puntos clave:

```rust
fn dump_storage(env: &Env) {
    // This is a conceptual helper — actual keys depend on your contract
    let keys = vec![&env, symbol_short!("count")];
    for key in keys.iter() {
        if let Some(val) = env.storage().instance().get(&key) {
            let value: u32 = val;
            println!("  {} = {:?}", key, value);
        }
    }
}
```

## Simulación de condiciones de Testnet

### Configuración del libro mayor

Controle el estado del libro mayor para simular diferentes condiciones:

```rust
#[test]
fn test_ledger_configuration() {
    let env = Env::default();

    // Set specific ledger timestamp
    env.ledger().with_mut(|li| {
        li.timestamp = 1700000000;
        li.sequence_number = 100000;
        li.max_entry_ttl = 31104000;  // ~1 year
    });

    let contract_id = env.register(Counter, ());
    let client = CounterClient::new(&env, &contract_id);

    // Contract sees the configured ledger state
    // ...
}
```

### Autorización de burla

Soroban requiere autorización para determinadas operaciones. En las pruebas, utilice `mock_all_auths()` para omitir la verificación de firma:

```rust
#[test]
fn test_authorized_operation() {
    let env = Env::default();
    let contract_id = env.register(Counter, ());
    let client = CounterClient::new(&env, &contract_id);

    env.mock_all_auths();  // Skip real signature checks

    // All authorization checks pass
    client.increment();
}
```

Para un control más granular, simule autenticaciones específicas:

```rust
#[test]
fn test_specific_auth() {
    let env = Env::default();
    let contract_id = env.register(Counter, ());
    let admin = Address::generate(&env);

    env.mock_auths(&[MockAuth {
        address: &admin,
        invoke: &MockAuthInvoke {
            contract: &contract_id,
            fn_name: "admin_operation",
            args: (admin.clone(),).into_val(&env),
            sub_invokes: &[],
        },
    }]);

    let client = CounterClient::new(&env, &contract_id);
    // admin_operation(&admin) will succeed for this specific caller
}
```

### Simulación de múltiples cuentas

Genere y utilice varias direcciones para probar escenarios multiusuario:

```rust
#[test]
fn test_multi_user_scenario() {
    let env = Env::default();
    env.mock_all_auths();

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    let charlie = Address::generate(&env);

    let contract_id = env.register(Counter, ());
    let client = CounterClient::new(&env, &contract_id);

    // Alice and Bob interact independently
    client.increment();
    client.increment();
    assert_eq!(client.get(), 2);
}
```

### Pruebas con presupuestos de tarifas realistas

Establezca límites de recursos para simular restricciones de testnet:

```rust
#[test]
fn test_with_budget() {
    let env = Env::default();

    // Set CPU and memory limits matching testnet
    env.budget().reset_unlimited();
    env.budget().set_cpu_limit(100_000_000);
    env.budget().set_memory_limit(100_000_000);

    let contract_id = env.register(Counter, ());
    let client = CounterClient::new(&env, &contract_id);

    let result = client.try_increment();
    assert!(result.is_ok());

    // Check how much budget was consumed
    let cpu_remaining = env.budget().get_cpu_remaining();
    println!("CPU remaining: {}", cpu_remaining);
}
```

## Ejemplo de desarrollo iterativo

Este recorrido completo demuestra el ciclo completo del desarrollo local.

### 1. Inicializar el contrato

```bash
stellar contract init my-counter && cd my-counter
```

### 2. Revisar el código predeterminado

`src/lib.rs` contiene un contrato de incremento básico. Reemplácelo con:

```rust
#![no_std]
use soroban_sdk::{contract, contractimpl, symbol_short, Env, Symbol};

const COUNTER: Symbol = symbol_short!("count");

#[contract]
pub struct Counter;

#[contractimpl]
impl Counter {
    pub fn increment(env: Env) -> u32 {
        let count: u32 = env.storage().instance()
            .get(&COUNTER)
            .unwrap_or(0);
        let new_count = count + 1;
        env.storage().instance().set(&COUNTER, &new_count);

        env.events().publish((symbol_short!("inc"),), new_count);
        new_count
    }

    pub fn get(env: Env) -> u32 {
        env.storage().instance()
            .get(&COUNTER)
            .unwrap_or(0)
    }

    pub fn reset(env: Env) {
        env.storage().instance().set(&COUNTER, &0_u32);
    }
}
```

### 3. Escribir pruebas

Agregue pruebas a `src/lib.rs`:

```rust
#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::testutils::Events;
    use soroban_sdk::Env;

    #[test]
    fn test_initial_state() {
        let env = Env::default();
        let contract_id = env.register(Counter, ());
        let client = CounterClient::new(&env, &contract_id);

        assert_eq!(client.get(), 0);
    }

    #[test]
    fn test_increment() {
        let env = Env::default();
        let contract_id = env.register(Counter, ());
        let client = CounterClient::new(&env, &contract_id);

        assert_eq!(client.increment(), 1);
        assert_eq!(client.increment(), 2);
        assert_eq!(client.increment(), 3);
    }

    #[test]
    fn test_reset() {
        let env = Env::default();
        let contract_id = env.register(Counter, ());
        let client = CounterClient::new(&env, &contract_id);

        client.increment();
        client.increment();
        client.reset();

        assert_eq!(client.get(), 0);
    }

    #[test]
    fn test_events() {
        let env = Env::default();
        let contract_id = env.register(Counter, ());
        let client = CounterClient::new(&env, &contract_id);

        client.increment();

        let events = env.events().all();
        assert_eq!(events.len(), 1);

        let (id, topics, data) = &events[0];
        assert_eq!(topics, &(symbol_short!("inc"),).into_val(&env));
        assert_eq!(*data, 1_u32.into_val(&env));
    }
}
```

### 4. Ejecutar pruebas

```bash
cargo test
```

Resultado esperado:

```
running 4 tests
test tests::test_events ... ok
test tests::test_initial_state ... ok
test tests::test_increment ... ok
test tests::test_reset ... ok

test result: ok. 4 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out
```

### 5. Construir para Sandbox

```bash
stellar contract build
```

### 6. Prueba con la zona de pruebas CLI

```bash
stellar contract invoke \
  --wasm target/wasm32-unknown-unknown/release/my_counter.optimized.wasm \
  --local \
  -- increment
```

### 7. Introduce un error y atrápalo

Modifique `increment` para devolver accidentalmente el valor anterior:

```rust
pub fn increment(env: Env) -> u32 {
    let count: u32 = env.storage().instance()
        .get(&COUNTER)
        .unwrap_or(0);
    let new_count = count + 1;
    env.storage().instance().set(&COUNTER, &new_count);
    count  // BUG: returning old value instead of new
}
```

Ejecutar pruebas:

```bash
cargo test
```

La prueba `test_increment` falla:

```
test tests::test_increment ... FAILED

failures:
---- tests::test_increment stdout ----
thread 'tests::test_increment' panicked at src/lib.rs:54:9:
assertion `left == right` failed
  left: 0
 right: 1
```

La prueba detectó la regresión al instante: no fue necesario implementar testnet.

### 8. Reparar y verificar

Corrija el error, vuelva a ejecutar las pruebas y luego verifique con el sandbox:

```bash
cargo test                                    # fast feedback
cargo test -- --nocapture                     # see debug output
stellar contract build                        # rebuild WASM
stellar contract invoke --wasm ... --local -- increment  # sandbox check
```

## Puente hacia Testnet

Una vez que las pruebas locales pasan consistentemente, la transición a testnet es sencilla. También es el primer punto de esta página donde un comando necesita una cuenta con fondos, así que vuelva a leer [Manejo de claves y seguridad de la red](#key-handling-and-network-safety) antes de agregar `--source`: haga referencia a la cuenta por alias, confirme que está en testnet y nunca pegue la clave secreta en el comando. Las principales diferencias son:

| locales                    | Testnet                                |
| ------------------------ | -------------------------------------- |
| Caja de arena `Env::default()` | En vivo Stellar testnet                   |
| Bandera `--local`           | `--network testnet --source <account>` |
| Tarifas cero                | Testnet XLM requerido                   |
| No se necesita cuenta        | Se requiere cuenta financiada                |
| Ejecución instantánea        | ~3-5 segundos se cierra el libro mayor              |
| Aislado por carrera         | Estado persistente                       |

### Lista de verificación de progresión

- [ ] `cargo test` pasa todas las pruebas
- [ ] `stellar contract build` produce un WASM optimizado
- [ ] `stellar contract inspect --wasm ...` muestra el ABI esperado
- [ ] Las invocaciones del sandbox CLI producen resultados correctos
- [ ] Las emisiones del evento se verifican en pruebas.
- [ ] Se prueba la lógica de autorización (si corresponde)
- [ ] Se cubren los casos extremos y las rutas de error
- [ ] El uso del presupuesto/recursos está dentro de los límites

Cuando esté listo, proceda a:

- [Implementar en Testnet](./deploy-testnet): coloque su contrato en el testnet en vivo
- [Interacción de contrato](./contract-interaction): invocar funciones en contratos implementados

## Recursos adicionales

- [Utilidades de prueba Soroban SDK](https://docs.rs/soroban-sdk/latest/soroban_sdk/testutils/index.html)
- [Referencia Soroban CLI](https://developers.stellar.org/docs/build/smart-contracts/getting-started/setup#install-the-stellar-cli)
- [Documentación de prueba Rust](https://doc.rust-lang.org/book/ch11-00-testing.html)
- [Guía de depuración](./debugging)
- [Escenarios de error de prueba](./testing-errors)
- [Seguridad API](./api-security): mantener los secretos fuera del navegador y fuera del público RPC
- [Implementar en Mainnet](./deploy-mainnet) — Lista de verificación previa a la implementación de mainnet
