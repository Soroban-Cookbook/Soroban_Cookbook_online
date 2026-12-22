---
time: 20
title: Construcción y compilación
description: "Una guía completa para compilar contratos inteligentes Soroban, desde el origen hasta el artefacto WebAssembly, que incluye indicadores, estrategias de optimización y corrección de errores de compilación comunes."
sidebar_position: 4
---

Esta guía recorre el proceso de compilación completo para los contratos Soroban: desde el código fuente de Rust hasta un artefacto WebAssembly implementable (WASM). Aprenderá cómo funciona cada paso de compilación, cómo controlar los indicadores de compilación para la depuración versus la salida de lanzamiento y cómo diagnosticar errores de compilación comunes.

Los pasos de instalación específicos del sistema operativo y las listas de verificación de destino de rust-analyzer y WASM se encuentran en las guías [Configuración del entorno](./setup): [Linux](./setup-linux), [macOS](./setup-macos), [Windows](./setup-windows).

## Cadena de herramientas del repositorio

Este libro de cocina **actualmente no incluye** un pin `rust-toolchain` o `rust-toolchain.toml` en la raíz del repositorio. CI instala **Rust estable** y el objetivo `wasm32-unknown-unknown` a través de `dtolnay/rust-toolchain@stable` en [`.github/workflows/ci.yml`](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/blob/main/.github/workflows/ci.yml). El ejemplo crates usa **Rust edición 2021** y **soroban-sdk 27.0.3** (ver `examples/hello-world/Cargo.toml`).

Utilice la última cadena de herramientas **estable** de rustup cuando contribuya. No invente un pin diferente a menos que el repositorio agregue un archivo de cadena de herramientas.

## Requisitos previos

Antes de construir, asegúrese de tener instalado lo siguiente:

- **Rust** (cadena de herramientas estable) — [instalar mediante rustup](https://www.rust-lang.org/tools/install)
- **Objetivo wasm32-unknown-unknown**: requerido por los ejemplos de este repositorio, CI y `scripts/test-examples.sh`
- **Stellar CLI** (`stellar`): se utiliza para invocar la canalización de construcción del contrato.

```bash
# Add the WASM compilation target used by this repository
rustup target add wasm32-unknown-unknown

# Install the Stellar CLI (requires Cargo)
cargo install --locked stellar-cli --features opt
```

Verifique la instalación (imprima las versiones que tenga; no trate los comentarios como un pin obligatorio):

```bash
rustc --version
stellar --version
rustup target list --installed
```

`rustup target list --installed` debe incluir `wasm32-unknown-unknown`. También puedes consultar el catálogo completo:

```bash
rustup target list
```

Busque `wasm32-unknown-unknown (installed)`.

El binario Stellar CLI actual es `stellar`. El antiguo `soroban` CLI es la misma línea de productos: **`soroban contract build` ahora es `stellar contract build`**. Utilice `stellar` para todos los trabajos nuevos. Algunas versiones más recientes de CLI pueden tener por defecto un objetivo WASM diferente (por ejemplo, `wasm32v1-none`); **El CI y los ejemplos de este libro de cocina se compilan para `wasm32-unknown-unknown`**. Al crear el libro de recetas crates con Cargo, pase ese objetivo explícitamente como se muestra a continuación.

## Cómo funciona la compilación Soroban

Un contrato Soroban pasa por tres etapas antes de estar listo para su implementación:

```
Rust source (.rs)
      │
      ▼  cargo build --target wasm32-unknown-unknown --release
Raw WASM artifact (target/.../release/*.wasm)
      │
      ▼  stellar contract build   (cargo + WASM optimize by default)
Optimised WASM (*.wasm in the cargo target dir, copied if --out-dir is set)
      │
      ▼  stellar contract deploy
Deployed contract (on-chain)
```

`stellar contract build` compila crates con `crate-type = ["cdylib"]` para el objetivo WASM y **optimiza el WASM generado de forma predeterminada**. Los comandos independientes más antiguos `stellar contract optimize` / `soroban contract optimize` están obsoletos en la ayuda actual de Stellar CLI; prefiera `stellar contract build` (pase `--optimize=false` solo cuando necesite una iteración no optimizada más rápida).

## Construyendo con el Stellar CLI (recomendado)

La forma más sencilla de crear un contrato es con el comando `stellar contract build` desde el directorio del proyecto:

```bash
cd my-contract
stellar contract build
```

Este comando (de la ayuda actual de Stellar CLI):

1. Compilaciones crates a las que hace referencia `Cargo.toml` que tienen `cdylib` como tipo de caja.
2. Utiliza el perfil **lanzamiento** a menos que pase `--profile`.
3. Optimiza el WASM generado de forma predeterminada (`--optimize` por defecto es `true`).
4. Escribe artefactos en el directorio de destino Cargo. Con `--out-dir`, también copia allí los archivos WASM.

Para este repositorio, el espacio de trabajo de ejemplos se encuentra en `examples/`. Construye Hola Mundo con:

```bash
cd examples
stellar contract build --package hello-world
```

La ruta del artefacto producido por Cargo utilizada por las pruebas de este repositorio es:

```
examples/target/wasm32-unknown-unknown/release/hello_world.wasm
```

### Especificación del directorio de salida

```bash
stellar contract build --out-dir ./artifacts
```

`--out-dir` copia los archivos WASM al directorio indicado **además del** directorio de destino Cargo.

### Construyendo un contrato específico en un espacio de trabajo

En un espacio de trabajo Cargo con múltiples contratos, cree solo un paquete:

```bash
stellar contract build --package hello-world
```

Si se omite `--package`, CLI construye cada `cdylib` crate en el espacio de trabajo. Otras banderas útiles de la ayuda actual de CLI: `--manifest-path`, `--profile`, `--locked`, `--features`, `--all-features`, `--no-default-features`, `--print-commands-only`.

## Construyendo con Cargo directamente

También puede invocar `cargo` directamente, lo que le brinda más control sobre indicadores individuales.

### Versión de lanzamiento

```bash
cargo build \
  --target wasm32-unknown-unknown \
  --release
```

El archivo WASM está escrito en:

```
target/wasm32-unknown-unknown/release/<crate-name>.wasm
```

### compilación de depuración

Una compilación de depuración omite las optimizaciones y conserva los símbolos de depuración. Esto es útil cuando necesita mensajes de pánico más detallados o desea una iteración más rápida:

```bash
cargo build --target wasm32-unknown-unknown
```

> **Nota:** Las compilaciones de depuración producen archivos binarios significativamente más grandes y no son adecuadas para su implementación. Úselos sólo para investigaciones locales.

### Comprobando el tamaño del artefacto

```bash
ls -lh target/wasm32-unknown-unknown/release/*.wasm
```

Un contrato bien optimizado suele tener entre 10 y 200 KB. Si su binario es inesperadamente grande, consulte la sección [reducción del tamaño binario](#reducing-binary-size) a continuación.

## Indicadores de compilación útiles

### `RUSTFLAGS`

Establezca indicadores de compilador adicionales a través de la variable de entorno `RUSTFLAGS`:

```bash
# Enable link-time optimisation (LTO) explicitly
RUSTFLAGS="-C lto=fat" cargo build --target wasm32-unknown-unknown --release

# Show all codegen options
RUSTFLAGS="--print codegen-units" cargo build --target wasm32-unknown-unknown --release
```

### Configuración del perfil Cargo

Puede ajustar el perfil de lanzamiento en `Cargo.toml`. Las siguientes configuraciones son la base recomendada para los contratos Soroban:

```toml
[profile.release]
opt-level = "z"        # optimise for binary size
overflow-checks = true # panic on integer overflow
debug = 0              # strip DWARF information
strip = "symbols"      # remove symbol table
debug-assertions = false
panic = "abort"        # smaller panic handler
codegen-units = 1      # better inter-procedural optimisation
lto = true             # full link-time optimisation
```

`opt-level = "z"` apunta al binario más pequeño posible. Utilice `opt-level = 3` si está perfilando código vinculado a la CPU y necesita la máxima velocidad a expensas del tamaño.

### Habilitación de funciones

```bash
# Build with a specific feature enabled
cargo build --target wasm32-unknown-unknown --release --features my-feature

# Build with all features enabled
cargo build --target wasm32-unknown-unknown --release --all-features
```

## Optimización del binario WASM

Stellar CLI actual **se optimiza durante `stellar contract build` de forma predeterminada**. Omita eso solo para una iteración local rápida:

```bash
stellar contract build --optimize=false
```

`stellar contract optimize` todavía existe en la ayuda de CLI pero está **obsoleto** en favor de `build --optimize`. Si compiló solo con Cargo (no `stellar contract build`), aún puede ejecutar:

```bash
stellar contract optimize \
  --wasm target/wasm32-unknown-unknown/release/hello_world.wasm
```

Eso escribe un hermano `*.optimized.wasm` cuando se usa el comando obsoleto. Prefiere implementar el artefacto producido por `stellar contract build`.

## Estructura de salida

Después de una compilación exitosa, el directorio del proyecto se ve así:

```
my-contract/
├── Cargo.toml
├── Cargo.lock
├── src/
│   └── lib.rs
└── target/
    └── wasm32-unknown-unknown/
        └── release/
            ├── hello_world.wasm               ← contract WASM (optimized when built with stellar contract build)
            └── ...                            ← linker / debug files
```

## Inspeccionar el contrato compilado.

Antes de implementar, inspeccione la interfaz del contrato para confirmar que la ABI sea correcta:

```bash
stellar contract info interface \
  --wasm target/wasm32-unknown-unknown/release/hello_world.wasm
```

`stellar contract inspect` todavía existe pero está **obsoleto** en la ayuda actual de CLI; utilice `stellar contract info` (`interface`, `meta`, `hash` y subcomandos relacionados).

Interfaz de ejemplo para Hello World crate de este repositorio:

```
hello() -> String
set_message(message: String)
```

## Reducir el tamaño binario

Si su contrato es mayor de lo esperado, pruebe estas técnicas en orden:

| Técnica                         | como                                  |
| --------------------------------- | ------------------------------------ |
| `opt-level = "z"`                 | Ambientado en `[profile.release]`           |
| `lto = true`                      | Ambientado en `[profile.release]`           |
| `codegen-units = 1`               | Ambientado en `[profile.release]`           |
| `strip = "symbols"`               | Ambientado en `[profile.release]`           |
| `panic = "abort"`                 | Elimina el formato de los pánicos.       |
| Eliminar dependencias no utilizadas        | Auditar `Cargo.toml` con `cargo tree` |
| Minimizar `std` / usar `#![no_std]` | Reduce la sobrecarga del tiempo de ejecución             |
| Ejecute `stellar contract build`      | Optimiza WASM por defecto            |

## Errores de compilación comunes y solución

### `error[E0463]: can't find crate for 'std'`

**Causa:** Intentando compilar un `#![no_std]` crate con un objetivo que no tiene `std`. Generalmente significa que el objetivo WASM no está instalado.

**Arreglo:**

```bash
rustup target add wasm32-unknown-unknown
```

---

### `error: failed to get 'soroban-sdk' as a dependency`

**Causa:** Problema de red o especificador de versión incorrecto.

**Arreglo:**

```bash
# Update the registry
cargo update

# Check the crate name and version at crates.io
cargo search soroban-sdk
```

Asegúrese de que su `Cargo.toml` especifique una versión compatible de SDK, por ejemplo:

```toml
[dependencies]
soroban-sdk = "27.0.3"
```

---

### `WASM binary too large`/despliegue rechaza el archivo

**Causa:** El binario excede los límites de tamaño en cadena (actualmente 64 KB para el artefacto comprimido).

**Solución:** Aplique la configuración de optimización en la tabla [reducción del tamaño binario](#reducing-binary-size) anterior y luego vuelva a ejecutar `stellar contract build`.

---

### `error: linker 'cc' not found`

**Causa:** No hay un enlazador C en el sistema PATH. Esto es común en imágenes de CI mínimas.

**Solución (Debian/Ubuntu):**

```bash
sudo apt-get install -y build-essential
```

**Solución (macOS):**

```bash
xcode-select --install
```

---

### `overflow` o `attempt to add with overflow` en tiempo de ejecución

**Causa:** El contrato realiza aritmética no controlada y se configuró `overflow-checks = false`.

**Solución:** Agregue `overflow-checks = true` a `[profile.release]` en `Cargo.toml` para convertir desbordamientos en pánicos en lugar de una solución envolvente silenciosa.

---

### `error[E0277]: the trait bound 'T: IntoVal<Env, Val>' is not satisfied`

**Causa:** Un tipo utilizado como argumento de función de contrato o valor de retorno no implementa las características de serialización Soroban SDK.

**Solución:** Derivar los rasgos requeridos:

```rust
use soroban_sdk::contracttype;

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct MyStruct {
    pub field: u32,
}
```

---

### La construcción se bloquea o tarda mucho

**Causa:** LTO completo (`lto = true`) con muchas dependencias puede ser lento.

**Solución para desarrollo:** Cree un perfil `dev` independiente que omita LTO:

```toml
[profile.dev]
opt-level = 0
lto = false
codegen-units = 16
```

Luego ejecute `cargo build` (no `--release`) para una iteración rápida.

---

### `cargo test` pasa pero `stellar contract build` falla

**Causa:** Las pruebas se compilan con respecto al destino nativo (`x86_64` o `aarch64`), mientras que `stellar contract build` se compila para `wasm32-unknown-unknown`. Algunos crates no son compatibles con WASM.

**Solución:** Identifique crates ofensivo con `cargo tree --target wasm32-unknown-unknown` y colóquelos detrás de `#[cfg(test)]` o una función Cargo.

## Ejemplo completo de flujo de trabajo de compilación

```bash
# 1. In this repository, use the canonical Hello World crate
cd examples

# 2. Compile the hello-world package
stellar contract build --package hello-world

# 3. Verify the artifact (workspace target dir)
ls -lh target/wasm32-unknown-unknown/release/hello_world.wasm

# 4. Inspect the ABI
stellar contract info interface \
  --wasm target/wasm32-unknown-unknown/release/hello_world.wasm

# 5. Run unit tests (native target — fast feedback loop)
cargo test --package hello-world

# Optional: scaffold a new empty project (not the cookbook crate)
# stellar contract init my-counter
```

Implemente solo después de que pasen las pruebas. Los pasos de Testnet se encuentran en [Implementar en Testnet](/docs/getting-started/deploy-testnet). No coloque claves privadas ni frases iniciales en estos comandos ni en el repositorio.

## Crear lista de verificación

- [ ] Rust estable a través de rustup (`rustc --version`): este repositorio no tiene `rust-toolchain.toml`
- [ ] Objetivo `wasm32-unknown-unknown` instalado (`rustup target list --installed`)
- [ ] Stellar CLI instalado (`stellar --version`): no el nombre binario heredado `soroban`
- [ ] `[profile.release]` configurado con ajustes de tamaño y seguridad
- [ ] `cargo test` pasa el objetivo nativo
- [ ] `stellar contract build` se completa sin errores
- [ ] El tamaño del artefacto está dentro de los límites de la cadena después de la optimización
- [ ] ABI inspeccionado con `stellar contract info interface` y coincide con el crate
- [ ] Artefacto validado en testnet antes de cualquier intento de mainnet

## Próximos pasos

- [Configuración del entorno](/docs/getting-started/setup): cadenas de herramientas Linux, macOS y Windows, destino WASM, rust-analyzer
- [Herramientas de desarrollo](./development-tools) — Stellar CLI, rust-analyzer, cadena de herramientas del repositorio
- [Su primer contrato](/docs/getting-started/first-contract) — Tutorial de Hello World crate
- [Pruebas y simulación locales](/docs/getting-started/local-testing-and-simulation): prueba antes de implementar
- [Implementar en Testnet](/docs/getting-started/deploy-testnet): coloque su contrato compilado en la red
- [Interacción de contrato](/docs/getting-started/contract-interaction): invocar funciones en un contrato implementado
- [Gestión de recursos y gas](/docs/concepts/gas-and-resources): comprenda y optimice los costos en cadena
- [Guía de optimización](/docs/patterns/optimization-playbook): patrones avanzados de tamaño y rendimiento

## Recursos adicionales

- [Referencia Soroban CLI](https://developers.stellar.org/docs/build/smart-contracts/getting-started/setup#install-the-stellar-cli)
- [Perfiles Cargo](https://doc.rust-lang.org/cargo/reference/profiles.html)
- [wasm-opt — Binaryen](https://github.com/WebAssembly/binaryen)
- [Soroban SDK en docs.rs](https://docs.rs/soroban-sdk/latest)
