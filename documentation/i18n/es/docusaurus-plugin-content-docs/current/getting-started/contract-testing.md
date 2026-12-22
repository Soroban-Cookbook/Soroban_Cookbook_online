---
time: 25
sidebar_position: 5
title: Guía de pruebas de contrato
description: "Escriba pruebas de contrato Soroban con Env::default(), env.register, clientes generados, simulacros de autenticación y asistentes de instantáneas que coincidan con los ejemplos de este repositorio."
image: /img/soroban-social-card.png
---

# Guía de pruebas de contrato

Esta guía muestra los patrones de prueba utilizados en este repositorio actualmente:

- `Env::default()` para una nueva caja de arena Soroban
- `env.register(...)` para implementar un contrato en ese sandbox
- clientes generados como `HelloWorldClient`
- `env.mock_all_auths()` para pruebas con mucha autenticación
- pruebas instantáneas que configuran el libro mayor y verifican lecturas históricas

Si desea ejecutar cada ejemplo crate de la misma manera que lo hace CJ, use `./scripts/test-examples.sh`.

## La forma de prueba básica

Cada prueba de contrato comienza con un `Env` limpio, registra el contrato y crea un cliente.

El ejemplo más pequeño de este repositorio es `examples/hello-world`.

```rust
#[test]
mod tests {
    use super::*;
    use soroban_sdk::Env;

    #[test]
    fn test_default_greeting() {
        let env = Env::default();
        let contract_id = env.register(HelloWorld, ());
        let client = HelloWorldClient::new(&env, &contract_id);

        assert_eq!(
            client.hello(),
            String::from_str(&env, "Hello, Soroban!")
        );
    }

    #[test]
    fn test_custom_greeting() {
        let env = Env::default();
        let contract_id = env.register(HelloWorld, ());
        let client = HelloWorldClient::new(&env, &contract_id);

        client.set_message(&String::from_str(&env, "Greetings from Soroban!"));

        assert_eq!(
            client.hello(),
            String::from_str(&env, "Greetings from Soroban!")
        );
    }
}
```

La parte importante es el flujo:

1. Crear `Env::default()`
2. Registrar el contrato con `env.register(ContractName, ())`
3. Construya el cliente generado con `ContractNameClient::new(&env, &contract_id)`
4. Llamar a métodos a través del cliente y hacer valer los resultados.

Ese patrón reemplaza el estilo `register_contract` anterior de ejemplos anteriores de SDK.

## Prueba de contratos con mucha autenticación

Cuando un contrato usa `require_auth`, el repositorio generalmente habilita la burla de autenticación en pruebas que no verifican específicamente fallas de permisos.

`examples/token-transfer` es un buen ejemplo.

```rust
#[config(test)]
mod tests {
    use super::*;
    use soroban_sdk:{testutils::Address as _, Env};

    fn setup() -> (Env, TokenTransferClient<'static>) {
        let env = Env::default();
        env.mock_all_auths();
        let contract_id = env.register(TokenTransfer, ());
        let client = TokenTransferClient::new(&env, &contract_id);
        (env, client)
    }

    #[test]
    fn test_transfer_moves_tokens() {
        let (env, client) = setup();
        let alice = Address::generate(&env);
        let bob = Address::generate(&env);

        client.mint(&alice, &1000);
        client.transfer(&alice, &bob, &400);

        assert_eq!(client.balance(&alice), 600);
        assert_eq!(client.balance(&bob), 400);
    }

    #[test]
    fn test_transfer_from_fails_on_insufficient_allowance() {
        let (env, client) = setup();
        let alice = Address::generate(&env);
        let bob = Address::generate(&env);
        let carol = Address::generate(&env);

        client.mint(&alice, &1000);
        client.approve(&alice, &bob, &200);

        let result = client.try_transfer_from(&bob, &alice, &carol, &300);

        assert_eq!(result, Err(Ok(Error::InsufficientAllowance)));
        assert_eq!(client.balance(&alice), 1000);
        assert_eq!(client.allowance(&alice, &bob), 200);
    }
}
```

Utilice `env.mock_all_auths()` cuando la prueba deba centrarse en el comportamiento del contrato en lugar de en la verificación de firmas.

Si desea probar las fallas de autenticación, omita el simulacro y confirme el resultado de `try_*`.

## Instantáneas de prueba

Algunos contratos en este repositorio almacenan el estado de un momento dado y exponen lecturas de instantáneas. Los ejemplos instantáneos muestran dos ideas importantes:

- configurar el libro mayor antes de tomar una instantánea
- verificar que la lectura histórica esté congelada después de cambios de estado posteriores

De `examples/balance-snapshot`:

```rust
#[test]
mod tests {
    use super::*;
    use soroban_sdk {
        testutils:{Address as _, Ledger, LedgerInfo},
        vec, Env,
    };

    fn setup() -> (Env, BalanceSnapshotClient<'static>) {
        let env = Env::default();
        env.mock_all_auths();
        let contract_id = env.register(BalanceSnapshot, ());
        let client = BalanceSnapshotClient::new(&env, &contract_id);
        (env, client)
    }

    fn set_ledger(env: &Env, seq: u32, timestamp: u64) {
        env.ledger().set(LedgerInfo {
            timestamp,
            protocol_version: 22,
            sequence_number: seq,
            network_id: Default::default(),
            base_reserve: 10,
            min_temp_entry_ttl: 1,
            min_persistent_entry_ttl: 1,
            max_entry_ttl: 6_312_000,
        });
    }

    #[test]
    fn test_snapshot_preserves_historical_state() {
        let (env, client) = setup();
        let alice = Address::generate(&env);
        let bob = Address::generate(&env);

        client.mint(&alice, &1000);

        let snapshot_id = client.take_snapshot(&vec[&env, alice.clone(), bob.clone()]);

        client.transfer(&alice, &bob, &400);

        assert_eq!(client.snapshot_balance(&snapshot_id, &alice), Some(1000));
        assert_eq!(client.snapshot_balance(&snapshot_id, &bob), Some(0));
        assert_eq!(client.balance(&alice), 600);
        assert_eq!(client.balance(&bob), 400);
    }
}
```

El mismo patrón funciona para `examples/token-snapshot`:

- crear un ayudante que registre el contrato
- configure el libro mayor antes de la instantánea si necesita metadatos estables
- afirmar en recuentos de instantáneas, saldos y metadatos

## Manejo de claves y seguridad de la red.

Antes de pasar del `Env` en memoria a cualquier comando que afecte a una billetera, R(punto final de PC o una red implementada, tenga en cuenta estas reglas:

- **Nunca confirme ni pegue claves secretas o frases iniciales.** Esto incluye accesorios de prueba, historial de shell, registros de CI, hilos de chat y comentarios de problemas. Trate cualquier clave expuesta como comprometida y rótela inmediatamente.
- **Prefiera identidades con nombre o una extensión de billetera.** Utilice el soporte de identidad con nombre de CLI o una extensión de billetera del navegador en lugar de claves secretas en línea en los comandos. Mantenga las identidades de prueba separadas de cualquier identidad utilizada en mainnet.
- **Utilice testnet para experimentos.** Los faucets y tokens de prueba Testnet existen para que nunca necesite experimentar con fondos reales. Las implementaciones de Mainnet cuestan tarifas reales y son irreversibles.
- **RPC y los puntos finales públicos no sustituyen las operaciones cuidadosas.** Un punto final público RPC puede ralentizarse, limitarse u observarse. No le envíe secretos y no trate una transacción testnet exitosa como prueba de que el mismo comando es seguro en mainnet.
- **Verifique la red antes de firmar.** Confirme la frase de contraseña de la red y R(PC URL en su configuración antes de cualquier comando que firme o envíe una transacción.

Estas pautas se aplican a los comandos de la siguiente sección y a cualquier flujo de trabajo de implementación que cree sobre los patrones de prueba anteriores.

## Ejecución de pruebas

Para ejecutar un ejemplo crate directamente:

```bash
cargo test --manifest-path examples/hello-world/Cargo.toml
```

Para ejecutar cada ejemplo crate como lo hace CJ:

```bash
./scripts/test-examples.sh
```

Para ejecutar un único ejemplo a través del script compartido:

```bash
./scripts/test-examples.sh hello-world
```

El script también maneja ejemplos que primero necesitan pasos de compilación adicionales, como `contract-factory` y `upgradeable`.

## Buenos hábitos

- Mantenga el ayudante `setup()` pequeño y reutilizable.
- Utilice un comportamiento por prueba cuando sea posible.
- Prefiera los métodos `try_*` cuando desee afirmar fallas.
- Afirmar que el estado no cambia después de las operaciones rechazadas.
- Utilice ayudas específicas de instantáneas para lecturas históricas en lugar de reutilizar aserciones de saldo actual.
- [Pruebas y simulación locales](./local-testing-and-simulation): flujo de trabajo local canónico
- [Escenarios de errores de prueba](./testing-errors) - Patrones de prueba de errores
- [Construcción y compilación](./building-and-compilation) - Detalles del sistema de compilación

## Documentos relacionados

- [Pruebas y simulación locales](./local-testing-and-simulation)
- [Escenarios de error de prueba](./testing-errors)
- [Agregar un ejemplo de código probado](/docs/contributing/add-tested-example)
- [Seguridad API](https://developers.stellar.org/docs/learn-and-build/guides-and-tutorials/api-security)
- [Implementar en Mainnet](https://developers.stellar.org/docs/learn-and-build/guides-and-tutorials/deploy-to-mainnet)
