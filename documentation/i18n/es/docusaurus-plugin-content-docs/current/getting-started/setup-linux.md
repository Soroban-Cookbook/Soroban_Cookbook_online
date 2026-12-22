---
time: 20
sidebar_position: 1
title: Configuración en Linux
description: "Configure su entorno de desarrollo Soroban en Linux: guía completa para Ubuntu, Debian y otras distribuciones."
---

# Configuración del entorno Linux

Configure su entorno de desarrollo Soroban en Linux para comenzar a crear contratos inteligentes. Esta guía cubre distribuciones basadas en Ubuntu/Debian con notas para otras distribuciones Linux. Después de la configuración, siga [Creación y compilación](./building-and-compilation) y [Herramientas de desarrollo](./development-tools).

<PrerequisitesChecker />


## Requisitos previos

Antes de comenzar, asegúrese de tener:

- **Linux OS** - Ubuntu 20.04+, Debian 11+ u otras distribuciones modernas
- **Rust** - Última cadena de herramientas **estable** a través de rustup (este repositorio no tiene `rust-toolchain.toml`; CI usa estable)
- **Stellar CLI** (`stellar`): interfaz de línea de comandos para la creación e implementación de contratos
- **wasm32-unknown-unknown** - Objetivo WASM requerido (consulte la lista de verificación a continuación)
- **Editor de código** - VS Code o su editor preferido, con [rust-analyzer](#6-rust-analyzer)
- **Rust** - Última versión estable
- **Stellar CLI**: interfaz de línea de comandos para contratos inteligentes Stellar y Soroban
- **Editor de código** - VS Code o su editor preferido
- **Git** - Control de versiones
- **Herramientas de compilación**: paquetes de desarrollo esenciales

## Requisitos del sistema

- **RAM**: mínimo 2 GB (se recomiendan más de 4 GB)
- **Espacio en disco**: Al menos 2 GB de espacio libre
- **Internet**: Requerido para descargar dependencias

## Pasos de instalación

### 1. Actualizar paquetes del sistema

Primero, actualice su administrador de paquetes para asegurarse de tener las listas de paquetes más recientes:

**Ubuntu/Debian:**

```bash
sudo apt update
sudo apt upgrade -y
```

**Fedora/RHEL/CentOS:**

```bash
sudo dnf update -y
```

**Arco Linux:**

```bash
sudo pacman -Syu
```

### 2. Instalar herramientas de compilación y dependencias

Necesitará bibliotecas y herramientas de compilación esenciales para compilar Rust y Stellar CLI.

**Ubuntu/Debian:**

```bash
sudo apt install -y build-essential pkg-config libssl-dev curl git
```

**Fedora/RHEL/CentOS:**

```bash
sudo dnf install -y gcc gcc-c++ make pkg-config openssl-devel curl git
```

**Arco Linux:**

```bash
sudo pacman -S base-devel openssl curl git
```

**Alpino Linux:**

```bash
apk add --no-cache build-base openssl-dev curl git
```

### 3. Instalar Rust

Descargue e instale Rust usando rustup (el instalador oficial de Rust):

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

Cuando se le solicite, seleccione la opción de instalación predeterminada presionando Enter.

Después de la instalación, cargue Rust en su sesión actual de shell:

```bash
source $HOME/.cargo/env
```

**Nota:** Para instalaciones no interactivas (por ejemplo, en scripts), utilice:

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
```

Verifique la instalación de Rust:

```bash
rustc --version
cargo --version
```

Deberías ver los números de versión de ambos comandos.

### 4. Instalar Stellar CLI

Instale Stellar CLI usando Cargo (el mismo comando que [Creación y compilación](./building-and-compilation)):
Instale Stellar CLI con soporte de optimización Wasm usando Cargo:

```bash
cargo install --locked stellar-cli --features opt
```

Esto puede tardar varios minutos mientras se compila desde el código fuente.

Verificar la instalación:

```bash
stellar --version
```

Se reemplaza el antiguo nombre binario `soroban`. **`soroban contract build` ahora es `stellar contract build`.**

### 5. Configurar el destino de WebAssembly (obligatorio)

Los ejemplos de este repositorio, CI (`.github/workflows/ci.yml`) y `scripts/test-examples.sh` se compilan para **`wasm32-unknown-unknown`**. Añade ese objetivo:

```bash
rustup target add wasm32-unknown-unknown
```

Verifique con el mismo comando usado en macOS y Windows:

```bash
rustup target list --installed
```

La salida **debe** incluir `wasm32-unknown-unknown`. También puedes filtrar el catálogo completo:

```bash
rustup target list | grep wasm32-unknown-unknown
```

Deberías ver `wasm32-unknown-unknown (installed)`.

### 6. rust-analyzer

Instale la extensión [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer). El espacio de trabajo Rust de este libro de cocina es `examples/Cargo.toml`. Si abre la raíz del repositorio en VS Code, vincule ese espacio de trabajo:

```json
{
  "rust-analyzer.linkedProjects": ["examples/Cargo.toml"]
}
```

Confirme que `soroban_sdk` se resuelva y luego ejecute `cargo test --package hello-world` desde `examples/`.

## Verifique su configuración completa

Ejecute esta verificación integral para asegurarse de que todo esté instalado correctamente:

```bash
echo "=== Rust Verification ==="
rustc --version
cargo --version

echo "=== Stellar CLI Verification ==="
stellar --version

echo "=== WebAssembly Target Verification ==="
rustup target list --installed
rustup target list | grep wasm32-unknown-unknown

echo "=== Git Verification ==="
git --version

echo "=== Build Tools Verification ==="
gcc --version
```

Todos los comandos deberían devolver información de la versión sin errores.

## Lista de verificación de validación del entorno

Utilice esta lista de verificación para confirmar que su entorno esté listo:

- [ ] Rust instalado: `rustc --version` devuelve un número de versión (cadena de herramientas estable; sin repositorio `rust-toolchain.toml`)
- [ ] Cargo instalado: `cargo --version` devuelve un número de versión
- [ ] Stellar CLI instalado: `stellar --version` devuelve un número de versión
- [ ] Destino WebAssembly instalado: `rustup target list --installed` incluye `wasm32-unknown-unknown`
- [ ] rust-analyzer puede resolver el espacio de trabajo `examples`
- [ ] Destino de WebAssembly disponible: `rustup target list | grep wasm32-unknown-unknown` muestra `(installed)`
- [ ] Git instalado: `git --version` devuelve un número de versión
- [ ] Herramientas de compilación disponibles: `gcc --version` devuelve un número de versión
- [ ] Conectividad a Internet: `curl https://www.google.com` triunfa

## Solución de problemas

### Problemas de permisos

**Problema:** `Permission denied` al ejecutar comandos de instalación

**Solución:**

```bash
# For curl/rustup installation, ensure you have write permissions to home directory
ls -la ~/.cargo

# If permissions are wrong, fix them:
chmod -R u+w ~/.cargo

# For system package installation, use sudo:
sudo apt install package-name
```

### Problemas con PATH

**Problema:** `command not found: stellar` o `command not found: rustc`

**Solución:**

```bash
# Ensure Cargo bin directory is in your PATH
echo $PATH | grep ".cargo/bin"

# If not present, add it to your shell profile:
# For bash, add to ~/.bashrc:
export PATH="$HOME/.cargo/bin:$PATH"

# For zsh, add to ~/.zshrc:
export PATH="$HOME/.cargo/bin:$PATH"

# Then reload your shell:
source ~/.bashrc  # or source ~/.zshrc
```

### Errores de certificado SSL/TLS

**Problema:** `SSL: CERTIFICATE_VERIFY_FAILED` al descargar Rust

**Solución:**

```bash
# Update CA certificates
sudo apt install -y ca-certificates  # Ubuntu/Debian
sudo dnf install -y ca-certificates  # Fedora/RHEL

# Try the installation again
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

### La instalación de Cargo se bloquea o se agota el tiempo de espera

**Problema:** `cargo install stellar-cli` tarda demasiado o se agota el tiempo de espera

**Solución:**

```bash
# Increase the timeout and use verbose output
cargo install --locked stellar-cli --features opt -v

# If still failing, check your internet connection:
ping -c 3 github.com
```

### La compilación falla con "enlazador no encontrado"

**Problema:** Error como `error: linker 'cc' not found`

**Solución:**

```bash
# Reinstall build tools
sudo apt install -y build-essential  # Ubuntu/Debian
sudo dnf install -y gcc gcc-c++ make  # Fedora/RHEL
sudo pacman -S base-devel  # Arch Linux
```

### Problemas de espacio en disco

**Problema:** `No space left on device` durante la instalación

**Solución:**

```bash
# Check available disk space
df -h

# Clean up package manager cache
sudo apt clean  # Ubuntu/Debian
sudo dnf clean all  # Fedora/RHEL
sudo pacman -Sc  # Arch Linux

# Remove old Rust toolchains if needed
rustup toolchain list
rustup toolchain uninstall <toolchain-name>
```

## Notas de distribución múltiple

### Ubuntu/Debian (Recomendado para principiantes)

- Más ampliamente probado con el desarrollo Soroban
- Excelente disponibilidad de paquetes
- Gran apoyo comunitario
- Utilice `apt` para la gestión de paquetes

### Fedora/RHEL/CentOS

- Utiliza `dnf` en lugar de `apt`
- Puede requerir repositorios adicionales para algunos paquetes
- Fuerte apoyo empresarial
- Paquetes ligeramente más nuevos que Ubuntu

### Arco Linux

- Modelo de lanzamiento continuo (siempre los paquetes más recientes)
- Sistema básico mínimo (instale solo lo que necesita)
- Excelente documentación (Arch Wiki)
- Utilice `pacman` para la gestión de paquetes

### Alpino Linux

- Ligero y minimalista
- Utiliza `apk` para la gestión de paquetes.
- Bueno para el desarrollo en contenedores
- Puede requerir paquetes de desarrollo adicionales

### openSUSE

- Utiliza `zypper` para la gestión de paquetes.
- Buena estabilidad del sistema
- Instale herramientas de compilación con: `sudo zypper install -t pattern devel_basis`

## Próximos pasos

Ahora que su entorno Linux está listo:

1. [Crea tu primer contrato](./first-contract)
2. [Construcción y compilación](./building-and-compilation)
3. [Herramientas de desarrollo](./development-tools)
4. [Aprenda conceptos básicos](../concepts/overview)
5. [Implementar en testnet](./deploy-testnet)

## Recursos adicionales

- [Guía de instalación Rust](https://www.rust-lang.org/tools/install)
- [Documentación oficial Soroban](https://developers.stellar.org/docs/build/smart-contracts)
- [Comunidad Stellar Discord](https://discord.gg/stellardev)
- [Guía de administración de paquetes Linux](https://wiki.archlinux.org/title/Pacman/Rosetta)

## ¿Necesita ayuda?

Si encuentra problemas que no se tratan en esta guía:

1. Consulte la [Documentación Soroban](https://developers.stellar.org/docs/build/smart-contracts)
2. Pregunta en el [Stellar Discord](https://discord.gg/stellardev)
3. Buscar [Problemas GitHub](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/issues) existentes
4. Cree una nueva edición con mensajes de error detallados y su información de distribución Linux

## Guía de manejo clave

Varios comandos en esta página firman con una clave secreta Stellar (`S…`). **No** envíe una clave secreta o frase inicial a su repositorio, péguela en un script shell o expórtela como una variable shell de larga duración. Prefiera una identidad con nombre a través de Stellar CLI (`stellar keys generate --global <alias>`) o, para dapps de navegador, deje que una extensión de billetera como Freighter tenga la clave; el dapp solo debería ver la transacción firmada XDR, nunca el secreto en sí. Consulte [Seguridad API](../getting-started/api-security) para conocer la misma regla aplicada al paquete de navegador e [Implementar en Mainnet](../getting-started/deploy-mainnet) antes de ejecutar cualquier implementación de mainnet.
