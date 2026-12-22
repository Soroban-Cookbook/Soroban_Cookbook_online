---
time: 15
sidebar_position: 1.8
title: Guía de migración de Stellar CLI vs Legacy Soroban CLI
description: "Guía completa de migración y mapeo de comandos del legado soroban-cli (soroban) al unificado stellar-cli (stellar)."
keywords:
  - stellar cli
  - soroban cli
  - cli migration
  - stellar contract
  - soroban command mapping
  - stellar-cli vs soroban-cli
image: /img/soroban-social-card.png
---

# Stellar CLI y Legacy Soroban CLI

Esta guía proporciona una descripción general completa de la migración y una tabla de asignación de comandos entre el **`soroban-cli`** histórico (invocado como `soroban`) y el **`stellar-cli`** oficial actual (invocado como `stellar`).

---

## Antecedentes y unificación

Durante las primeras versiones de Soroban testnet, las herramientas de contrato inteligente se distribuyeron en un crate independiente llamado `soroban-cli` que proporcionaba el binario `soroban`.

Para unificar contratos inteligentes y operaciones de red clásicas bajo una cadena de herramientas de desarrollador única y cohesiva, la Fundación de Desarrollo Stellar cambió el nombre y amplió el paquete a **`stellar-cli`**, al que se accede a través del binario **`stellar`**.

```bash
# Current, recommended installation
cargo install --locked stellar-cli --features opt
```

> [!NOTA]
> Todas las guías y ejemplos del libro de cocina Soroban están estandarizados en el binario `stellar`. Si encuentra documentación o scripts antiguos que hacen referencia a `soroban`, utilice la tabla de mapeo a continuación para encontrar el equivalente moderno exacto.

---

## Tabla de asignación de comandos

| categoría | Comando `soroban` heredado | Comando `stellar` moderno | Descripción / Notas |
| :--- | :--- | :--- | :--- |
| **Instalación** | `cargo install --locked soroban-cli` | `cargo install --locked stellar-cli --features opt` | Instala CLI con soporte de optimización Wasm |
| **Versión** | `soroban --version` | `stellar --version` | Muestra la versión instalada de CLI y el hash de confirmación. |
| **Ayuda y documentos** | `soroban contract --help` | `stellar contract --help` | Muestra el uso de comandos y los subcomandos disponibles. |
| **Inicio del proyecto** | `soroban contract init <name>` | `stellar contract init <name>` | Arma un nuevo espacio de trabajo de contrato inteligente |
| **Construcción de contrato** | `soroban contract build` | `stellar contract build` | Compila código Rust en un binario `.wasm` optimizado |
| **Optimización de contrato** | `soroban contract optimize ...` | `stellar contract optimize ...` | Ejecuta pases `wasm-opt` para reducir el tamaño del código de bytes. |
| **Generar par de claves** | `soroban keys generate --global <name>` | `stellar keys generate --global <name>` | Genera y protege un nuevo par de claves pública/secreta |
| **Listar pares de claves** | `soroban keys list` / `soroban keys ls` | `stellar keys ls` | Enumera todas las identidades almacenadas localmente |
| **Mostrar clave pública** | `soroban keys show <name>` | `stellar keys address <name>` | Genera la dirección `G...` Stellar para una identidad |
| **Cuenta de fondos** | `soroban config identity fund <name> ...` | `stellar keys fund <name> --network testnet` | Utiliza Friendbot para financiar la cuenta testnet/futurenet |
| **Agregar red** | `soroban network add --name testnet ...` | `stellar network add --global testnet ...` | Configura el punto final RPC y la frase de contraseña de red |
| **Listar redes** | `soroban network ls` | `stellar network ls` | Muestra todos los puntos finales de red configurados |
| **Contrato de implementación** | `soroban contract deploy --wasm <file> ...` | `stellar contract deploy --wasm <file> ...` | Implementa el código de bytes Wasm y devuelve el ID del contrato (`C...`) |
| **Instalar código de bytes** | `soroban contract install --wasm <file> ...` | `stellar contract install --wasm <file> ...` | Carga el código de bytes Wasm sin inicializar la instancia. |
| **Invocar función** | `soroban contract invoke --id <id> -- <fn>` | `stellar contract invoke --id <id> -- <fn>` | Invoca un método de contrato público |
| **Simular ejecución**| `soroban contract invoke ... --simulate` | `stellar contract invoke ... --simulate` | Realiza una simulación de ensayo sin enviar tx |
| **Zona de pruebas local** | `soroban contract invoke --wasm <file> ...` | `stellar contract invoke --wasm <file> ...` | Ejecuta contrato en sandbox local sin red |
| **Inspeccionar contrato** | `soroban contract inspect --id <id>` | `stellar contract inspect --id <id>` | Inspecciona funciones, tipos y metadatos de contratos. |
| **Leer información del contrato**| `soroban contract info --id <id>` | `stellar contract info --id <id>` | Obtiene metadatos y hash de código de bytes en cadena |
| **Obtener eventos** | `soroban events --id <id> ...` | `stellar events --id <id> ...` | Transmite o consulta registros de eventos de contratos |
| **Administrar instantáneas** | `soroban snapshot ...` | `stellar snapshot ...` | Exporta/importa instantáneas del libro mayor local |

---

## Comparaciones detalladas de comandos

### 1. Inicialización y compilación del proyecto

#### Legado:
```bash
soroban contract init my-token
cd my-token
soroban contract build
```

#### Moderno (`stellar`):
```bash
stellar contract init my-token
cd my-token
stellar contract build
```

El archivo de salida Wasm se genera en `target/wasm32-unknown-unknown/release/my_token.wasm`.

---

### 2. Gestión de identidad y financiación Testnet

#### Legado:
```bash
soroban keys generate --global alice
soroban config identity fund alice --network testnet
soroban account balance --account alice --network testnet
```

#### Moderno (`stellar`):
```bash
# Generate keypair
stellar keys generate --global alice

# Fund with testnet Friendbot
stellar keys fund alice --network testnet

# Inspect public address
stellar keys address alice
```

---

### 3. Implementar e interactuar con contratos

#### Legado:
```bash
CONTRACT_ID=$(soroban contract deploy \
  --wasm target/wasm32-unknown-unknown/release/my_token.wasm \
  --source alice \
  --network testnet)

soroban contract invoke \
  --id "$CONTRACT_ID" \
  --source alice \
  --network testnet \
  -- mint \
  --to $(soroban keys show alice) \
  --amount 1000
```

#### Moderno (`stellar`):
```bash
CONTRACT_ID=$(stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/my_token.wasm \
  --source alice \
  --network testnet)

stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source alice \
  --network testnet \
  -- mint \
  --to $(stellar keys address alice) \
  --amount 1000
```

---

## Pasos de migración para desarrolladores

Si está actualizando una máquina de desarrollo existente de `soroban-cli` heredado a `stellar-cli`:

1. **Desinstale el `soroban-cli` heredado** (opcional, para evitar confusiones):
   ```bash
   cargo uninstall soroban-cli
   ```

2. **Instalar el `stellar-cli` actual**:
   ```bash
   cargo install --locked stellar-cli --features opt
   ```

3. **Verificar instalación**:
   ```bash
   stellar --version
   ```

4. **Agregar un alias de Shell (opcional)**:
   Si tiene scripts heredados o memoria muscular que utiliza `soroban`, puede asignar un alias de `soroban` a `stellar` en su perfil shell (`~/.zshrc`, `~/.bashrc` o PowerShell `$PROFILE`):
   ```bash
   alias soroban='stellar'
   ```

---

## Preguntas frecuentes

### ¿Aún se mantiene `soroban-cli`?
No. `soroban-cli` está en desuso en favor de `stellar-cli`. Todas las funciones nuevas, actualizaciones de seguridad, correcciones de protocolos y mejoras de rendimiento se publican exclusivamente en `stellar-cli`.

### ¿Se transfieren mis identidades y configuraciones de red existentes?
Sí. Ambas CLI almacenan identidades y configuraciones de red en ubicaciones de configuración de plataforma estándar (`~/.config/soroban` o `~/.config/stellar`). `stellar-cli` lee automáticamente las identidades existentes generadas con herramientas anteriores.

### ¿Qué hace `--features opt` durante la instalación?
El indicador `--features opt` incorpora `wasm-opt` (a través de binarioen) directamente en `stellar-cli`, lo que permite a `stellar contract build` y `stellar contract optimize` reducir automáticamente el código de bytes de su contrato al tamaño mínimo de gas sin necesidad de instalaciones manuales de la cadena de herramientas C++.

---

## Documentación relacionada

- [Configuración del entorno](./setup): guía de configuración completa para todas las plataformas
- [Construcción y compilación](./building-and-compilation) — optimización avanzada de Wasm
- [Implementar en Testnet](./deploy-testnet): tutorial de implementación completo
- [Interacción de contrato](./contract-interaction) — Patrones de invocación CLI y SDK
