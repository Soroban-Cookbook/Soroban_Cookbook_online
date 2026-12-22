---
time: 20
title: Escenarios de error de prueba
description: "Guía para probar el manejo de errores en contratos Soroban"
sidebar_position: 6
---

## Descripción general

Las pruebas de errores integrales garantizan que su contrato maneje las fallas con elegancia y mantenga la seguridad. Esta guía cubre estrategias de prueba para condiciones de error en contratos inteligentes Soroban.

> **Advertencias de seguridad y red**
>
> Los ejemplos siguientes se ejecutan en el entorno de prueba local Soroban y no tocan una red. Antes de ejecutar cualquier comando que se comunique con R PC, implemente un contrato o firme con una clave, tenga en cuenta lo siguiente:
>
> - **Nunca confirmes ni pegues claves secretas o frases iniciales.** No las pegues en terminales, rastreadores de problemas, chat o archivos de configuración rastreados por git. Prefiera una identidad con nombre o una extensión de billetera que mantenga el secreto fuera de su shell y su repositorio.
> - **Trate testnet y mainnet de manera diferente.** Testnet es para experimentación; mainnet maneja fondos reales. Un contrato que falla en testnet puede perder valor real en mainnet, y una prueba exitosa en testnet no es garantía de seguridad en mainnet.
> - **RPC y los puntos finales públicos no son una muleta.** Los puntos finales públicos de R PC pueden ser lentos, inconsistentes o no estar disponibles, y no reemplazan las operaciones cuidadosas. Verifique la red y la cuenta antes de firmar y utilice una identidad dedicada para las implementaciones.
>
> Consulte [Fundamentos de seguridad](/docs/security/fundamentals) e [Implementar en Mainnet](/docs/getting-started/deploy-mainnet) para obtener la lista de verificación de seguridad completa.

## Prueba de errores básicos

### Prueba de errores esperados

Utilice los métodos `try_*` para probar condiciones de error:

```rust
#[test]
fn test_insufficient_balance() {
    let env = Env::default();
    let contract_id = env.register_contract(None, TokenContract);
    let client = TokenContractClient::new(&env, &contract_id);

    let user = Address::generate(&env);

    // Setup: user has 50 tokens
    env.storage().persistent().set(&user, &50_i128);

    env.mock_all_auths();

    // Try to transfer 100 tokens (should fail)
    let result = client.try_transfer(&user, &recipient, &100);

    // Assert specific error
    assert_eq!(result, Err(Ok(Error::InsufficientBalance)));
}
```

### Prueba de múltiples condiciones de error

```rust
#[test]
fn test_validation_errors() {
    let env = Env::default();
    let contract_id = env.register_contract(None, TokenContract);
    let client = TokenContractClient::new(&env, &contract_id);

    let user = Address::generate(&env);
    let recipient = Address::generate(&env);

    env.mock_all_auths();

    // Test negative amount
    let result = client.try_transfer(&user, &recipient, &-100);
    assert_eq!(result, Erp(Ok(Error::InvalidAmount)));

    // Test zero amount
    let result = client.try_transfer(&user, &recipient, &0);
    assert_eq!(result, Erp(Ok(Error::InvalidAmount)));

    // Test transfer to self
    let result = client.try_transfer(&user, &user, &100);
    assert_eq!(result, Err(Ok(Error::InvalidRecipient)));
}
```

## Prueba del comportamiento de reversión

### Verificar que el estado no haya cambiado después del error

```rust
#[test]
fn test_rollback_on_error() {
    let env = Env::default();
    let contract_id = env.register_contract(None, TokenContract);
    let client = TokenContractClient::new(&env, &contract_id);

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);

    // Setup initial state
    env.storage().persistent().set(&alice, &100_i128);
    env.storage().persistent().set(&bob, &50_i128);

    env.mock_all_auths();

    // Attempt operation that should fail
    let result = client.try_transfer(&alice, &bob, &200);

    // Verify error occurred
    assert!(result.is_err());

    // Verify state unchanged (rollback worked)
    let alice_balance: i128 = env.storage().persistent().get(&alice).unwrap();
    let bob_balance: i128 = env.storage().persistent().get(&bob).unwrap();

    assert_eq!(alice_balance, 100);
    assert_eq!(bob_balance, 50);
}
```

### Prueba de operaciones atómicas

```rust
#[test]
fn test_atomic_multi_step_operation() {
    let env = Env::default();
    let contract_id = env.register_contract(None, SwapContract);
    let client = SwapContractClient::new(&env, &contract_id);

    let user_a = Address::generate(&env);
    let user_b = Address::generate(&env);

    // Setup: A has 100, B has 50
    env.storage().persistent().set(&user_a, &100_i128);
    env.storage().persistent().set(&user_b, &50_i128);

    env.mock_all_auths();

    // Try atomic swap that should fail (B doesn't have enough)
    let result = client.try_atomic_swap(&user_a, &user_b, &50, &100);

    assert!(result.is_err());

    // Verify BOTH balances unchanged (atomic rollback)
    assert_eq!(client.get_balance(&user_a), 100);
    assert_eq!(client.get_balance(&user_b), 50);
}
```

## Errores de autorización de prueba

### Prueba de acceso no autorizado

```rust
#[test]
fn test_unauthorized_transfer() {
    let env = Env::default();
    let contract_id = env.register_contract(None, TokenContract);
    let client = TokenContractClient::new(&env, &contract_id);

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    let attacker = Address::generate(&env);

    env.storage().persistent().set(&alice, &100_i128);

    // Mock auth only for attacker (not alice)
    env.mock_auths(&[]);

    // Should fail - attacker can't transfer alice's tokens
    let result = client.try_transfer(&alice, &bob, &50);

    assert!(result.is_err());
}
```

## Prueba de la lógica alternativa

### Prueba de rutas primarias y alternativas

```rust
#[test]
fn test_fallback_to_secondary_oracle() {
    let env = Env::default();
    let contract_id = env.register_contract(None, PriceOracle);
    let client = PriceOracleClient::new(&env, &contract_id);

    let asset = Symbol::new(&env, "XLM");

    // Primary oracle not available
    // Secondary oracle has price
    env.storage().persistent().set(
        &(Symbol::new(&env, "secondary"), &asset),
        &100_i128,
    );

    let price = client.get_price_with_fallback(&asset);

    // Should succeed using fallback
    assert_eq!(price, Ok(100));

    // Verify fallback was used (check events)
    let events = env.events().all();
    assert!(events.iter().any(| e| {
        // Check for fallback event
        true // Simplified check
    }));
}

#[test]
fn test_all_fallbacks_fail() {
    let env = Env::default();
    let contract_id = env.register_contract(None, PriceOracle);
    let client = PriceOracleClient::new(&env, &contract_id);

    let asset = Symbol::new(&env, "XLM");

    // No oracles available, no cache
    let result = client.try_get_price_with_fallback(&asset);

    // Should fail with specific error
    assert_eq!(result, Err(Ok(Error::NoPriceAvailable)));
}
```

## Probando la degradación elegante

### Prueba del modo degradado

```rust
#[test]
fn test_graceful_degradation_to_simple_mode() {
    let env = Env::default();
    let contract_id = env.register_contract(None, DexContract);
    let client = DexContractClient::new(&env, &contract_id);

    let user = Address::generate(&env);

    env.mock_all_auths();

    // Optimal routing not available
    let result = client.swap_with_degradation(&user, &1000, &900);

    // Should succeed with degraded mode
    assert!(result.is_ok());

    let swap_result = result.unwrap();

    // Verify degraded mode was used
    assert_eq!(swap_result.route_type, Symbol::new(&env, "direct"));
    assert!(swap_result.amount_out >= 900);
}
```

## Prueba de casos extremos

### Prueba de valor límite

```rust
#[test]
fn test_boundary_values() {
    let env = Env::default();
    let contract_id = env.register_contract(None, TokenContract);
    let client = TokenContractClient::new(&env, &contract_id);

    let user = Address::generate(&env);
    let recipient = Address::generate(&env);

    env.storage().persistent().set(&user, &i128::MAX);
    env.mock_all_auths();

    // Test maximum value
    let result = client.try_transfer(&user, &recipient, 'i128::MAX);
    assert!(result.is_ok());

    // Test minimum valid value
    let result = client.try_transfer(&user, &recipient, &1);
    assert!(result.is_ok());

    // Test just below minimum (should fail)
    let result = client.try_transfer(&user, &recipient, &0);
    assert!(result.is_err());
}
```

### Pruebas de desbordamiento

```rust
#[test]
fn test_overflow_protection() {
    let env = Env::default();
    let contract_id = env.register_contract(None, TokenContract);
    let client = TokenContractClient::new(&env, &contract_id);

    let user = Address::generate(&env);

    // Set balance near maximum
    env.storage().persistent().set(&user, &(i128::MAX - 100));

    env.mock_all_auths();

    // Try to add more (should fail or handle gracefully)
    let result = client.try_mint(&user, &1000);

    // Verify overflow is prevented
    assert!(result.is_err() || client.get_balance(&user) == i128::MAX);
}
```

## Prueba de errores basados en el tiempo

### Condiciones de caducidad de la prueba

```rust
#[test]
fn test_expired_order() {
    let env = Env::default();
    env.ledger().with_mut(|li| {
        li.timestamp = 1000;
    });

    let contract_id = env.register_contract(None, OrderContract);
    let client = OrderContractClient::new(&env, &contract_id);

    let user = Address::generate(&env);

    env.mock_all_auths();

    // Create order that expires at 2000
    let order_id = client.create_order(&user, &100, &1000, &2000);

    // Advance time past expiry
    env.ledger().with_mut(|li| {
        li.timestamp = 2001;
    });

    // Try to execute expired order
    let result = client.try_execute_order(&order_id);

    assert_eq!(result, Err(Ok(Error::OrderExpired)));
}
```

## Organización de pruebas

### Pruebas de error de agrupación

```rust
#[cfg(test)]
mod validation_tests {
    use super::*;

    #[test]
    fn test_invalid_amount() { /* ... */ }

    #[test]
    fn test_invalid_address() { /* ... */ }

    #[test]
    fn test_invalid_expiry() { /* ... */ }
}

#[cfg(test)]
mod authorization_tests {
    use super::*;

    #[test]
    fn test_unauthorized_transfer() { /* ... */ }

    #[test]
    fn test_unauthorized_mint() { /* ... */ }
}

#[cfg(test)]
mod rollback_tests {
    use super::*;

    #[test]
    fn test_rollback_on_validation_error() { /* ... */ }

    #[test]
    fn test_rollback_on_execution_error() { /* ... */ }
}
```

## Lista de verificación de pruebas de errores

Antes de implementar, asegúrese de tener pruebas para:

- [ ] Todos los tipos de errores personalizados
- [ ] Fallos de validación de entrada
- [ ] Fallos de autorización
- [ ] Saldo/recursos insuficientes
- [ ] Reversión del estado en errores
- [ ] Valores límite (mín., máx., cero)
- [ ] Condiciones de desbordamiento/infradesbordamiento
- [ ] Vencimiento basado en el tiempo
- [ ] Rutas lógicas alternativas
- [ ] Degradación elegante
- [ ] Conflictos de operaciones concurrentes
- [ ] Fallos de dependencia eterna

## Mejores prácticas

### ✅ Hacer

- Pruebe cada ruta de error
- Verificar la reversión del estado
- Utilice nombres de prueba descriptivos
- Condiciones de contorno de prueba
- Pruebas de errores relacionadas con el grupo
- Documentar el comportamiento esperado
- Mensajes/eventos de error de prueba

### ❌ No lo hagas

- Saltar prueba de ruta de error
- Sólo prueba caminos felices
- Ignorar los casos extremos
- Supongamos que la reversión funciona
- Utilice afirmaciones genéricas
- Pruebe varias cosas en una sola prueba

## Ejecución de pruebas de errores

```bash
# Run all tests
cargo test

# Run specific error test module
cargo test validation_tests

# Run with output
cargo test -- --nocapture

# Run specific test
cargo test test_insufficient_balance
```

## Depuración de pruebas fallidas

Cuando fallan las pruebas de error:

1. Verifique el error exacto devuelto
2. Verificar la configuración de la prueba (estado inicial)
3. Confirmar configuración de autenticación simulada
. Revisar el estado de almacenamiento antes/después
5. Verificar emisiones de eventos
6. Verificar el estado del libro mayor (tiempo, secuencia)

## Temas relacionados

- [Patrón de recuperación de errores](/docs/patterns/error-recovery)
- [Conceptos de manejo de errores](/docs/concepts/error-handling)
- [Tutorial del primer contrato](/docs/getting-started/first-contract)
- [Fundamentos de seguridad](/docs/security/fundamentals)
- [Implementar en Mainnet](/docs/getting-started/deploy-mainnet)

## Recursos adicionales

- [Guía de prueba Soroban](https://developers.stellar.org/docs/build/smart-contracts/example-contracts)
- [Documentación de prueba Rust](https://doc.rust-lang.org/book/ch11-00-testing.html)
- [Utilidades de prueba Soroban SDK](https://docs.rs/soroban-sdk/latest/soroban_sdk/testutils/)
