---
time: 15
sidebar_position: 3
title: Tu primer contrato
description: "Cree, cree y pruebe su primer contrato inteligente Soroban desde cero: una introducción al desarrollo de contratos para principiantes."
---

Este tutorial recorre el contrato canónico Hello World del libro de cocina: `examples/hello-world`. La implementación almacena un saludo en **almacenamiento de instancia** bajo la clave `"msg"`, expone `hello` y `set_message` y envía dos pruebas unitarias en el mismo crate.

Si no ha terminado la configuración del entorno, comience con la guía [Configuración del entorno](./setup) y luego regrese aquí. Los detalles de la compilación se encuentran en [Creación y compilación](./building-and-compilation).

## El crate canónico

La fuente de la verdad es:

- [`examples/hello-world/src/lib.rs`](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/blob/main/examples/hello-world/src/lib.rs)
- [`examples/hello-world/Cargo.toml`](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/blob/main/examples/hello-world/Cargo.toml)

De un clon de este repositorio:

```bash
cd examples/hello-world
stellar contract init my-first-contract
cd my-first-contract
```

Ese crate usa `soroban-sdk` `27.0.3` (ver su `Cargo.toml`) y es miembro del espacio de trabajo `examples` Cargo.

Para crear un **nuevo** proyecto vacío en lugar de usar el libro de recetas crate, el comando Stellar CLI actual es `stellar contract init my-first-contract`. Después del inicio, reemplace la muestra generada con Hello World API a continuación para que el tutorial y el crate permanezcan alineados.

## Manejo de claves y seguridad de la red.

Este tutorial crea y prueba un contrato local, por lo que aún no se requieren claves secretas. Antes de pasar a implementar o invocar contratos en cualquier red, tenga en cuenta estas reglas:

- **Nunca confirmes ni pegues claves secretas o frases iniciales.** Esto incluye registrarlas en git, pegarlas en la línea de comando o compartirlas en chats, incidencias o capturas de pantalla. Una clave comprometida queda comprometida en el momento en que se presiona.
- **Prefiera identidades con nombre o una extensión de billetera.** Utilice `stellar keys generate --name <identity>` y haga referencia a la identidad por nombre en los comandos en lugar de insertar una clave secreta sin formato. Cuando esté disponible un flujo de trabajo del navegador, utilice una extensión de billetera para que la clave nunca salga de la billetera.
- **Trate las redes públicas como públicas.** Testnet es para experimentos; mainnet tiene un valor real. Vuelva a verificar la red y la cuenta antes de cualquier implementación o invocación, y nunca reutilice una clave mainnet para realizar pruebas.
- **Mantenga los puntos finales y las claves RPC separados.** Configure la red y el punto final RPC explícitamente (por ejemplo, a través de `stellar network` o `--network`) en lugar de confiar en un valor predeterminado que podría apuntar a mainnet.

Para obtener la lista de verificación completa, consulte las guías de seguridad de introducción canónicas en [Implementar en testnet](./deploy-testnet) y la [guía de seguridad de API](../security/fundamentals). Las reglas anteriores se aplican incluso si no sigue esos enlaces.

## Contrato API

`HelloWorld` expone dos métodos:

| Método        | Argumentos         | Devoluciones  | Comportamiento                                                                   |
| ------------- | ----------------- | -------- | -------------------------------------------------------------------------- |
| `hello`       | _(ninguno)_          | `String` | Lee la clave de almacenamiento de instancia `"msg"`. Si no está configurado, devuelve `"Hello, Soroban!"`. |
| `set_message` | `message: String` | `()`     | Escribe `message` en el almacenamiento de instancias en `"msg"`.                        |

**No** hay punto de entrada `hello(to: String)` o `hello(to: Symbol)`. Esas firmas son de tutoriales más antiguos y no coinciden con este crate.

## Entendiendo el código

Abra `examples/hello-world/src/lib.rs`:

```rust
#![no_std]
use soroban_sdk:{contract, contractimpl, Env, String};

#[contract]
pub struct HelloWorld;

#[contractimpl]
impl HelloWorld {
    /// Return a greeting stored in instance storage, or a default greeting.
    pub fn hello(env: Env) -> String {
        env.storage()
            .instance()
            .get(&"msg")
            .unwrap_or(String::from_str(&env, "Hello, Soroban!"))
    }

    /// Store a custom greeting message.
    pub fn set_message(env: Env, message: String) {
        env.storage().instance().set(&"msg", &message);
    }
}
```

Notas que coinciden con este archivo:

- La clave de almacenamiento es el símbolo corto `"msg"`, no una clave `String`.
- El almacenamiento es almacenamiento de **instancia** (`env.storage().instance()`), compartido por la instancia del contrato.
- `hello` solo toma `env`; no toma un argumento `to`.
- Las pruebas se encuentran en el mismo archivo en `#[cfg(test)]`. No hay ningún `src/test.rs` en este crate.

El mismo patrón está documentado con fragmentos con pestañas en [Hello World Storage](../patterns/hello-world).

## Probando el contrato

```bash
stellar contract build
```

El crate define dos pruebas:

- `test_default_greeting` — `hello()` devuelve `"Hello, Soroban!"` antes de cualquier escritura
- `test_custom_greeting` - `set_message` luego `hello()` devuelve la cadena almacenada

Registran el contrato con `env.register(HelloWorld, ())` (no con el `register_contract` PI anterior):

```rust
#[cfg(test)]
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

Ejecútelos desde el directorio crate (o desde el espacio de trabajo con `--package hello-world`):

```bash
cd examples/hello-world
cargo test
```

```bash
cd examples
cargo test --package hello-world
```

Deberías ver pasar tanto `test_default_greeting` como `test_custom_greeting`.

## Construyendo el contrato

Desde `examples/hello-world` (o el espacio de trabajo `examples`), use el Stellar CLI actual:

```bash
stellar contract build
```

En el espacio de trabajo también puedes apuntar únicamente a este crate:

```bash
cd examples
stellar contract build --package hello-world
```

El comando anterior `soroban contract build` es el mismo flujo de trabajo que `stellar contract build`. Utilice `stellar` en el futuro.

Debido a que `examples` es un espacio de trabajo Cargo, el artefacto WASM se escribe en el directorio del espacio de trabajo `target`:

```
examples/target/wasm32-unknown-unknown/release/hello_world.wasm
```

`stellar contract build` optimiza el WASM de forma predeterminada. Direct `cargo build --target wasm32-unknown-unknown --release` también funciona y es lo que [scripts/test-examples.sh](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/blob/main/scripts/test-examples.sh) utiliza para este repositorio.

Consulte [Creación y compilación](./building-and-compilation) para conocer indicadores, perfiles y errores comunes.

## Próximos pasos

- [Patrón de almacenamiento Hello World](../patterns/hello-world): contrato con pestañas y pruebas para este crate
- [Construcción y compilación](./building-and-compilation): compila tu contrato en WASM
- [Guía de pruebas por contrato](./contract-testing): cómo escribir y ejecutar pruebas
- [Implementar en testnet](./deploy-testnet)
- [Más información sobre el almacenamiento](../concepts/storage)
- [Explorar patrones](../patterns/overview)

## Próximos pasos

- [Guía de pruebas por contrato](./contract-testing): aprenda a escribir y ejecutar pruebas
- [Construcción y compilación](./building-and-compilation): compila tu contrato en WASM
- [Implementar en testnet](./deploy-testnet)
- [Argumentos del constructor (`__constructor`) frente a `initialize` retrasado](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/blob/main/examples/constructor-init/src/lib.rs): pase los valores de configuración a su contrato en el momento de la implementación con `__constructor` y vea por qué el patrón anterior `initialize` necesita una protección de doble inicio
- [Más información sobre el almacenamiento](../concepts/storage)
- [Explorar patrones](../patterns/overview)

## Verificación de conocimientos

Pruebe lo que ha aprendido sobre la creación de su primer contrato Soroban.

<Quiz title="Evaluación de conocimientos del primer contrato" questions={[
{
id: "fc-q1",
question: "¿Qué comando inicializa un nuevo proyecto de contrato inteligente Soroban?",
options: [
"stellar init my-first-contract",
"stellar contract init my-first-contract",
"cargo new my-first-contract",
"stellar new my-first-contract",
],
correctIndex: 1,
explanation: "El comando correcto es `stellar contract init my-first-contract`. Inicializa un nuevo proyecto Soroban con la estructura adecuada: Cargo.toml, src/lib.rs y Cargo.lock.",
},
{
id: "fc-q2",
question: "¿En qué formato de archivo compila Soroban los contratos?",
options: [
"Binario nativo (.exe)",
"WebAssembly (.wasm)",
"JavaScript (.js)",
"LLVM IR (.ll)",
],
correctIndex: 1,
explanation: "Los contratos Soroban se compilan a WebAssembly (.wasm), lo que permite una ejecución eficiente y segura en la red Stellar.",
},
{
id: "fc-q3",
question: "¿Cómo se ejecutan las pruebas de un contrato Soroban?",
options: [
"stellar test",
"cargo test",
"rustc --test src/lib.rs",
"npm test",
],
correctIndex: 1,
explanation: "Soroban usa las pruebas estándar de Rust. Ejecuta `cargo test`; las pruebas se definen en un bloque `#[cfg(test) mod test` dentro del archivo fuente del contrato.",
},
]} />

## Recursos

- [Documentación Soroban SDK](https://docs.rs/soroban-sdk)
- [Ejemplo de libro de cocina Hola mundo](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/tree/main/examples/hello-world)
