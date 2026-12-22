---
time: 5
sidebar_position: 0
title: Configuración del entorno
description: "Configure su entorno de desarrollo Soroban: instale Rust, Stellar CLI, el objetivo WASM y rust-analyzer."
---

Para obtener instrucciones específicas de la plataforma, consulte [Linux](./setup-linux), [macOS](./setup-macos) o [Windows](./setup-windows). Una vez instaladas las herramientas, compile con [Creación y compilación](./building-and-compilation).
# Configuración del entorno

Para obtener instrucciones específicas de la plataforma, consulte [Configuración del entorno macOS](/docs/getting-started/setup-macos), [Configuración del entorno Linux](/docs/getting-started/setup-linux) o [Configuración del entorno Windows](/docs/getting-started/setup-windows). Si está actualizando desde herramientas anteriores, consulte la [Guía de migración Stellar CLI](./stellar-cli-migration).

<PrerequisitesChecker />

## Requisitos previos

Antes de comenzar, asegúrese de tener:

- **Rust** — última cadena de herramientas **estable** a través de [rustup](https://www.rust-lang.org/tools/install)
- **Stellar CLI** (`stellar`): interfaz de línea de comandos para la creación e implementación de contratos
- **wasm32-unknown-unknown** — Objetivo WASM utilizado por este repositorio
- **Editor de código** — VS Code u otro editor con rust-analyzer
- **Git** — control de versiones

## Cadena de herramientas del repositorio

Este repositorio **actualmente no incluye** un archivo `rust-toolchain` o `rust-toolchain.toml`. CI instala Rust **estable** más `wasm32-unknown-unknown` (ver `.github/workflows/ci.yml`). Ejemplo crates utiliza la edición **2021** y **soroban-sdk 27.0.3**. Utilice rustup estable; no agregue un pin de la cadena de herramientas a menos que los mantenedores agreguen uno al repositorio.

## Descripción general de la instalación

- **Rust** - Última versión estable
- **Stellar CLI**: interfaz de línea de comandos para contratos inteligentes Stellar y Soroban
- **Editor de código** - VS Code o su editor preferido
- **Git** - Control de versiones

Estos comandos tienen la misma idea en todos los sistemas operativos. Siga la guía del sistema operativo para administradores de paquetes y los detalles de PATH.

## Claves y seguridad de la red

La instalación de las herramientas es segura. El riesgo comienza en el momento en que agrega una identidad, apunta a un punto final RPC o implementa:

- **No confirme ni pegue secretos.** Mantenga las claves secretas y las frases iniciales de `S…` fuera de los archivos fuente, confirmaciones, solicitudes de extracción, problemas, capturas de pantalla y el historial de shell. Prefiere identidades con nombre (`stellar keys generate <name> --secure-store`) o una extensión de billetera como Freighter: los comandos hacen referencia a la identidad *nombre*, no a la clave en sí.
- **Testnet primero, mainnet al final.** Testnet XLM es gratuito y desechable; mainnet es permanente, cuesta XLM real y no se puede deshacer. Los puntos finales RPC públicos o de terceros son una conveniencia, no un sustituto del manejo cuidadoso de las claves y un runbook operativo.

Consulte [Seguridad API](./api-security) para mantener los secretos fuera de las interfaces y [Implementar en Mainnet](./deploy-mainnet) para obtener la lista de verificación completa previa a la implementación.

### 1. Instalar Rust

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

Verificar:

```bash
rustc --version
cargo --version
```

### 2. Instalar Stellar CLI

Instale el Stellar CLI oficial con funciones de optimización Wasm integradas:

```bash
cargo install --locked stellar-cli --features opt
```

Verificar:

```bash
stellar --version
```

Se reemplaza el nombre anterior `soroban` CLI. **`soroban contract build` ahora es `stellar contract build`.**

### 3. Agregue el objetivo WASM (obligatorio)

Ejemplos de libros de cocina, CI y `scripts/test-examples.sh` compilados para `wasm32-unknown-unknown`. Instálelo explícitamente:

```bash
rustup target add wasm32-unknown-unknown
```

Verifique (la misma verificación en Linux, macOS y Windows):

```bash
rustup target list --installed
```

La lista **debe** incluir `wasm32-unknown-unknown`. El catálogo completo también muestra la bandera:

```bash
rustup target list
```

Busque `wasm32-unknown-unknown (installed)`.
estelar --ayuda

```

You should see the Stellar CLI help output with contract, keys, network, and account subcommands.

## rust-analyzer

Install the [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer) extension (VS Code / compatible editors). CodeLLDB is optional for debugging.

This repo's Rust **workspace** is `examples/Cargo.toml`, not the git root. If you open the whole cookbook, link that workspace so rust-analyzer can resolve `soroban_sdk`:
1. [Cree su primer contrato](./first-contract)
2. [Revise las herramientas de desarrollo](./development-tools)
3. [Aprenda los conceptos básicos](../concepts/overview)
4. [Explore los patrones](../patterns/overview)

```json
{
  "rust-analyzer.linkedProjects": ["ejemplos/Cargo.toml"]
}
```

Confirme que el servidor de lenguaje carga sin errores `can't find crate` y luego ejecute `cargo test --package hello-world` desde `examples/`.

## Verify your setup

```bash
rustc --version
cargo --version
stellar --version
rustup target list --installed
estelar --ayuda
```

Debería ver la salida de versión y `wasm32-unknown-unknown` entre los objetivos instalados.

## Próximos pasos

1. [Create your first contract](./first-contract) — `examples/hello-world`
2. [Building and Compilation](./building-and-compilation)
3. [Development Tools](./development-tools) — rust-analyzer and Stellar CLI
4. [Learn core concepts](../concepts/overview)
5. [Explore patterns](../patterns/overview)

## Troubleshooting

**Rust installation fails:**

- Check your internet connection
- Ensure you have write permissions
- Try manual installation from [rust-lang.org](https://www.rust-lang.org/tools/install)

**`stellar` not found:**

- Restart your terminal after installation
- Ensure `$HOME/.cargo/bin` (or `%USERPROFILE%\.cargo\bin` on Windows) is on `PATH`
  **Stellar CLI not found:**

- Restart your terminal after installation
- Check if the Cargo bin directory (`~/.cargo/bin`) is in your `PATH`
- Verify with `cargo install --list`

**Need Help?**

- [Stellar Discord](https://discord.gg/stellardev)
- [Soroban Documentation](https://developers.stellar.org/docs/build/smart-contracts)

## Frequently Asked Questions

### How do I install Rust for Soroban development?

You can install Rust by running:

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

And verify with `rustc --version`.

### How do I install the Stellar CLI?

You can install it via Cargo:

```bash
cargo install --locked stellar-cli --features opt
```

### Why do I need the wasm32-unknown-unknown target?

Soroban smart contracts are compiled to WebAssembly (WASM). The `wasm32-unknown-unknown` target tells the Rust compiler to target WASM bytecode instead of native machine code.

<script type="application/ld+json">
{JSON.stringify({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {
      "@type": "Question",
      "name": "How do I install Rust for Soroban development?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "You can install Rust by running curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh and verify it with rustc --version."
      }
    },
    {
      "@type": "Question",
      "name": "How do I install the Stellar CLI?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "You can install it by running cargo install --locked stellar-cli --features opt."
      }
    },
    {
      "@type": "Question",
      "name": "Why do I need the wasm32-unknown-unknown target?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Soroban smart contracts are compiled to WebAssembly (WASM). The wasm32-unknown-unknown target tells the Rust compiler to target WASM bytecode instead of native machine code."
      }
    }
  ]
})}
</script>
