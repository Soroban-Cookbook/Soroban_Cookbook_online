---
time: 25
title: Configuración en macOS
description: "Configure su entorno de desarrollo Soroban en macOS: Intel y Apple Silicon."
---

# Configuración del entorno macOS

Configure su entorno de desarrollo Soroban en macOS. Esta guía cubre Mac Intel y Apple Silicon (M1/M2/M3) que ejecutan macOS 11 (Big Sur) o posterior. Después de la configuración, siga [Construcción y compilación](./building-and-compilation) y [Herramientas de desarrollo](./development-tools).

<PrerequisitesChecker />

## Requisitos previos

Antes de comenzar, asegúrese de tener:

- **macOS 11 (Big Sur) o posterior**: compatible con Intel y Apple Silicon
- **Herramientas de línea de comandos de Xcode**: necesarias para la compilación
- **Homebrew** - Administrador de paquetes para macOS
- **Rust** - Última cadena de herramientas **estable** a través de rustup (este repositorio no tiene `rust-toolchain.toml`; CI usa estable)
- **Stellar CLI** (`stellar`): interfaz de línea de comandos para la creación e implementación de contratos
- **wasm32-unknown-unknown** - Objetivo WASM requerido (consulte la lista de verificación a continuación)
- **Editor de código** - VS Code o su editor preferido, con [rust-analyzer](#7-rust-analyzer)
- **Rust** - Última versión estable
- **Stellar CLI**: interfaz de línea de comandos para contratos inteligentes Stellar y Soroban
- **Editor de código** - VS Code o su editor preferido
- **Git** - Control de versiones (incluido con Xcode)

## Requisitos del sistema

- **RAM**: mínimo 2 GB (se recomiendan más de 4 GB)
- **Espacio en disco**: Al menos 3 GB de espacio libre
- **Internet**: Requerido para descargar dependencias
- **Nota de Apple Silicon**: la mayoría de las herramientas ahora son compatibles con M1/M2/M3 nativo, pero algunas pueden necesitar Rosetta 2

## Pasos de instalación

### 1. Instalar herramientas de línea de comandos de Xcode

Las herramientas de línea de comandos de Xcode proporcionan herramientas de compilación esenciales y Git. Estos son necesarios antes de instalar Rust y otras dependencias.

Compruebe si ya está instalado:

```bash
xcode-select --version
```

Si no está instalado, instálelo usando:

```bash
xcode-select --install
```

Aparecerá un cuadro de diálogo. Haga clic en "Instalar" y espere a que finalice (esto puede tardar entre 10 y 15 minutos).

Verificar la instalación:

```bash
gcc --version
make --version
git --version
```

Todos los comandos deben devolver información de la versión.

### 2. Instalar Homebrew

Homebrew es el administrador de paquetes de macOS, lo que facilita la instalación de herramientas de desarrollo.

Instale Homebrew ejecutando:

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

**Usuarios de Apple Silicon**: Después de la instalación, agregue Homebrew a su PATH agregando la siguiente línea a su perfil shell (`~/.zprofile` o `~/.bashrc`):

```bash
export PATH="/opt/homebrew/bin:$PATH"
```

Recarga tu shell:

```bash
source ~/.zprofile  # or source ~/.bashrc
```

**Usuarios de Intel Mac**: Homebrew se instala en `/usr/local/bin` que ya está en su PATH.

Verificar la instalación:

```bash
brew --version
```

### 3. Instale OpenSSL (opcional pero recomendado)

Algunos paquetes Rust se benefician de OpenSSL proporcionado por el sistema:

```bash
brew install openssl
```

### 4. Instalar Rust

Utilice Homebrew para instalar Rust (método más sencillo para macOS):

```bash
brew install rust
```

Alternativamente, use rustup (instalador oficial de Rust) para tener más control:

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

Cuando se le solicite, seleccione la opción de instalación predeterminada presionando Enter.

Cargue Rust en su sesión actual:

```bash
source $HOME/.cargo/env
```

Verificar la instalación:

```bash
rustc --version
cargo --version
```

Ambos comandos deberían devolver números de versión.

### 5. Instalar Stellar CLI

Instale Stellar CLI usando Cargo (el mismo comando que [Creación y compilación](./building-and-compilation)):
Instale Stellar CLI con soporte de optimización Wasm usando Cargo:

```bash
cargo install --locked stellar-cli --features opt
```

Esto puede tardar varios minutos mientras se compila desde el código fuente. Para Apple Silicon, esto compilará binarios nativos.

Verificar la instalación:

```bash
stellar --version
```

Se reemplaza el antiguo nombre binario `soroban`. **`soroban contract build` ahora es `stellar contract build`.**

### 6. Configurar el destino de WebAssembly (obligatorio)

Los ejemplos de este repositorio, CI (`.github/workflows/ci.yml`) y `scripts/test-examples.sh` se compilan para **`wasm32-unknown-unknown`**. Añade ese objetivo:

```bash
rustup target add wasm32-unknown-unknown
```

Verifique con el mismo comando usado en Linux y Windows:

```bash
rustup target list --installed
```

La salida **debe** incluir `wasm32-unknown-unknown`. También puedes filtrar el catálogo completo:

```bash
rustup target list | grep wasm32-unknown-unknown
```

Deberías ver `wasm32-unknown-unknown (installed)`.

### 7. rust-analyzer

Instale la extensión [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer). El espacio de trabajo Rust de este libro de cocina es `examples/Cargo.toml`. Si abre la raíz del repositorio en VS Code, vincule ese espacio de trabajo:

```json
{
  "rust-analyzer.linkedProjects": ["examples/Cargo.toml"]
}
```

Confirme que `soroban_sdk` se resuelva y luego ejecute `cargo test --package hello-world` desde `examples/`.

### 8. Configure su espacio de trabajo de desarrollo

Cree un directorio de espacio de trabajo para sus proyectos Soroban:

```bash
mkdir -p ~/soroban-projects
cd ~/soroban-projects
```

## Manejo de claves y seguridad de la red

Antes de crear, implementar o comunicarse con cualquier punto final RPC, lea esta sección. Los flujos de trabajo Stellar CLI siguientes (`cargo install --locked stellar-cli`, `stellar contract build`, `stellar contract deploy`) eventualmente le solicitarán una identidad y una red para firmar y enviar transacciones. Trate esas credenciales como secretos de producción desde el principio.

- Prefiera una extensión de billetera (por ejemplo, Freighter, LOBE o billeteras de hardware) o una identidad con nombre administrada por Stellar CLI (`stellar keys generate <identity>`, `stellar keys add <identity>`) en lugar de manejar claves secretas sin formato en los comandos shell.
- Nunca confirme ni pegue claves secretas, frases iniciales o archivos `.env` que las contengan en el chat, incidencias, solicitudes de extracción o el repositorio. Agréguelos a `.gitignore` y guárdelos en un administrador secreto o en una extensión de billetera.
- Utilice identidades separadas para testnet y mainnet. Nunca reutilice una clave mainnet en testnet o en ejemplos.
- Trate las redes públicas (Stellar mainnet y Soroban mainnet RPC) como producción. No experimente con fondos reales ni implemente contratos desechables allí. Utilice Futurenet o Testnet para el desarrollo.
- Al configurar un punto final RPC, prefiera las URL oficiales Stellar RPC para la red que desea utilizar y verifique la frase de contraseña de la red antes de firmar cualquier cosa. Una transacción firmada para la red incorrecta puede perder fondos o fallar inesperadamente.

Para obtener orientación canónica, consulte la página [Seguridad API](./api-security) y la lista de verificación [Implementar en Mainnet](./deploy-mainnet). Esas páginas cubren la póliza completa; Las reglas anteriores son las mínimas que debe aplicar al completar esta configuración de macOS.

## Verifique su configuración completa

Ejecute esta verificación integral para asegurarse de que todo esté instalado correctamente:

```bash
echo "=== Xcode Command Line Tools Verification ==="
xcode-select --version
gcc --version

echo "=== Homebrew Verification ==="
brew --version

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
```

Todos los comandos deberían devolver información de la versión sin errores.

## Lista de verificación de validación del entorno

Utilice esta lista de verificación para confirmar que su entorno esté listo:

- [ ] Herramientas de línea de comandos de Xcode: `xcode-select --version` devuelve un número de versión
- [ ] Homebrew instalado: `brew --version` devuelve un número de versión
- [ ] Rust instalado: `rustc --version` devuelve un número de versión (cadena de herramientas estable; sin repositorio `rust-toolchain.toml`)
- [ ] Cargo instalado: `cargo --version` devuelve un número de versión
- [ ] Stellar CLI instalado: `stellar --version` devuelve un número de versión
- [ ] Destino WebAssembly instalado: `rustup target list --installed` incluye `wasm32-unknown-unknown`
- [ ] rust-analyzer puede resolver el espacio de trabajo `examples`
- [ ] Destino de WebAssembly disponible: `rustup target list | grep wasm32-unknown-unknown` muestra `(installed)`
- [ ] Git instalado: `git --version` devuelve un número de versión
- [ ] Conectividad a Internet: `curl https://www.google.com` triunfa
- [ ] Manejo de claves: no se confirman ni se pegan claves secretas, frases iniciales ni archivos `.env` en el repositorio
- [ ] Seguridad de la red: las identidades de testnet están separadas de mainnet y la frase de contraseña de red RPC ha sido verificada

## Notas específicas de Apple Silicon (M1/M2/M3)

### Nativo vs Rosetta 2

La mayoría de las herramientas de desarrollo ahora tienen soporte nativo para Apple Silicon. Homebrew instala automáticamente los binarios nativos cuando están disponibles.

**Comprueba tu arquitectura:**

```bash
uname -m
```

- Devuelve `arm64` = Apple Silicon (nativo)
- Devuelve `x86_64` = Intel o Rosetta 2

### Instalación de binarios nativos

Homebrew normalmente maneja esto automáticamente. Si necesita forzar la instalación nativa:

```bash
# Remove and reinstall with native binaries
brew uninstall rust
brew install rust
```

### Configuración de ruta para Apple Silicon

Si Homebrew está instalado en `/opt/homebrew/bin` y no se encuentran las herramientas, agregue a su perfil shell:

```bash
# Add to ~/.zprofile or ~/.bashrc
export PATH="/opt/homebrew/bin:$PATH"
```

Luego recarga:

```bash
source ~/.zprofile
```

## Solución de problemas

### Problemas de instalación de las herramientas de línea de comandos de Xcode

#### La instalación falla o se bloquea

**Problema**: `xcode-select --install` no abre el cuadro de diálogo o se bloquea

**Solución**:

```bash
# Try removing and reinstalling
sudo rm -rf /Library/Developer/CommandLineTools
xcode-select --install

# Or download directly from Apple
# Visit: https://developer.apple.com/download/

# Check installation path
xcode-select -p
# Should return: /Library/Developer/CommandLineTools
```

#### Error "No se puede encontrar el paquete para instalar"

**Problema**: el cuadro de diálogo muestra "No se puede encontrar el paquete para instalar"

**Solución**:

```bash
# Accept Xcode license
sudo xcode-select --reset
sudo xcodebuild -license accept

# Then try installation again
xcode-select --install
```

### Problemas con Homebrew

#### La instalación de Homebrew falla

**Problema**: el comando curl falla o la instalación se bloquea

**Solución**:

```bash
# Check internet connection
ping -c 3 apple.com

# Try alternative installation method
ruby -e "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/master/install)"

# Or visit https://brew.sh for latest instructions
```

#### M1/M2 Homebrew en ubicación incorrecta

**Problema**: Homebrew instalado en `/usr/local` en lugar de `/opt/homebrew`

**Solución**:

```bash
# Check Homebrew location
which brew

# If in /usr/local, uninstall and reinstall
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/uninstall.sh)"

# Then reinstall
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Add to PATH if needed
echo 'export PATH="/opt/homebrew/bin:$PATH"' >> ~/.zprofile
source ~/.zprofile
```

#### "Permiso denegado" al instalar paquetes

**Problema**: `brew install` devuelve un error de permiso

**Solución**:

```bash
# Check Homebrew directory ownership
ls -la /usr/local/Cellar

# Fix permissions
sudo chown -R $(whoami) /usr/local/Cellar
sudo chown -R $(whoami) /usr/local/bin

# Or reinstall Homebrew with correct permissions
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/uninstall.sh)"
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

### Problemas de instalación de Rust

#### La instalación de Rust a través de Homebrew falla

**Problema**: `brew install rust` falla o es lento

**Solución**:

```bash
# Try official rustup installer instead
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

# Then reload shell
source $HOME/.cargo/env

# Verify
rustc --version
```

#### "Comando no encontrado: Rustc"

**Problema**: `rustc: command not found` después de la instalación

**Solución**:

```bash
# Source Rust environment
source $HOME/.cargo/env

# Add to shell profile to persist
echo 'source $HOME/.cargo/env' >> ~/.zprofile

# Reload shell
source ~/.zprofile

# Verify
rustc --version
```

#### M1/M2 Rust Compilación lenta

**Problema**: La creación de proyectos Rust lleva mucho tiempo en Apple Silicon

**Solución**:

```bash
# Ensure you have the cookbook WASM target
rustup target list --installed
# Must include: wasm32-unknown-unknown

# Update toolchain
rustup update

# Clean and rebuild
cargo clean
cargo build --release
```

### Problemas con Stellar CLI

#### La instalación de Stellar CLI se bloquea o se agota el tiempo de espera

**Problema**: `cargo install --locked stellar-cli --features opt` tarda demasiado o se agota el tiempo de espera
**Problema**: `cargo install --locked stellar-cli` tarda demasiado o se agota el tiempo de espera

**Solución**:

```bash
# Try with verbose output
cargo install --locked stellar-cli --features opt -v

# Check internet connection
ping -c 3 github.com
```

#### "Comando estelar no encontrado"

#### "Comando Stellar no encontrado"

**Problema**: `stellar: command not found`

**Solución**:

```bash
# Check if Cargo bin is in PATH
echo $PATH | grep cargo

# If not, add it
echo 'export PATH="$HOME/.cargo/bin:$PATH"' >> ~/.zprofile
source ~/.zprofile

# Verify
stellar --version
```

#### La compilación falla con un error del vinculador

**Problema**: `error: linker 'cc' not found` o similar

**Solución**:

```bash
# Ensure Xcode Command Line Tools are installed
xcode-select --install

# Verify installation
gcc --version

# Try installation again
cargo install --locked stellar-cli --features opt
```

### PATH y problemas medioambientales

#### Herramientas instaladas pero no encontradas

**Problema**: Comandos como `rustc` o `stellar` no se encuentran a pesar de la instalación

**Solución**:

```bash
# Check your shell
echo $SHELL

# For zsh (default on macOS 10.15+)
# Add to ~/.zprofile:
export PATH="$HOME/.cargo/bin:$PATH"
export PATH="/opt/homebrew/bin:$PATH"  # For M1/M2

# For bash
# Add to ~/.bash_profile or ~/.bashrc:
export PATH="$HOME/.cargo/bin:$PATH"
export PATH="/usr/local/bin:$PATH"  # For Intel

# Reload configuration
source ~/.zprofile  # or source ~/.bash_profile
```

#### Conflicto de instalaciones múltiples de Rust

**Problema**: Tanto Homebrew como rustup Rust instalados, causan conflictos

**Solución**:

```bash
# Remove Homebrew version
brew uninstall rust

# Use only rustup version
# Verify
rustc --version
which rustc

# Should return ~/.cargo/bin/rustc
```

### Problemas con certificados/SSL

#### Error en la verificación del certificado SSL

**Problema**: `SSL: CERTIFICATE_VERIFY_FAILED` al descargar dependencias

**Solución**:

```bash
# Update CA certificates (usually automatic on macOS)
# If issue persists, try:
/Applications/Python\ 3.x/Install\ Certificates.command

# Or update Git
brew install git

# Try installation again
cargo install --locked stellar-cli --features opt
```

### Problemas de espacio en disco

#### Error "No queda espacio en el dispositivo"

**Problema**: La instalación falla debido a espacio insuficiente en el disco

**Solución**:

```bash
# Check available space
df -h

# Clean up Cargo cache
cargo clean

# Remove old Rust toolchains
rustup toolchain list
rustup toolchain uninstall <old-toolchain>

# Clean Homebrew cache
brew cleanup
```

### Configuración del editor de código

#### Problemas con el analizador VS Code Rust

**Problema**: El analizador Rust no funciona en VS Code

**Solución**:

1. Instale la extensión rust-analyzer en VS Code
2. Si abrió este libro de recetas en la raíz del repositorio, configure `"rust-analyzer.linkedProjects": ["examples/Cargo.toml"]`
3. Instale CodeLLDB si necesita depurar
4. Recargar VS Code
5. Compruebe que Rust esté en PATH:

```bash
# In VS Code Terminal
which rustc
which cargo
```

#### El terminal VS Code no ve las herramientas

**Problema**: El terminal en VS Code no puede encontrar `rustc` o `stellar`

**Solución**:

1. Cerrar VS Code completamente
2. Abra la terminal y verifique que las herramientas funcionen: `rustc --version`
3. Reabrir VS Code
4. Abrir terminal integrado (Ctrl+`)
5. Las herramientas ahora deberían estar disponibles

Si aún no funciona, agregue a la configuración de VS Code:

```json
"terminal.integrated.inheritEnv": true
```

## Consejos específicos para macOS

### Uso eficiente de perfiles de terminal

Cree un perfil de terminal dedicado para el desarrollo de Soroban:

```bash
# Open ~/.zprofile (or ~/.bash_profile for bash)
nano ~/.zprofile

# Add these lines at the end:
export SOROBAN_RPC_HOST="http://localhost:8000"
export SOROBAN_NETWORK_PASSPHRASE="Test SDF Network ; September 2015"

# Save and reload
source ~/.zprofile
```

### Acelerar las compilaciones

```bash
# Use all CPU cores for building
cargo build --release -j $(sysctl -n hw.ncpu)

# Or set in Cargo.toml
[profile.release]
codegen-units = 1
lto = true
```

### Supervisión del rendimiento de la compilación

```bash
# Use cargo-tree to understand dependencies
cargo install cargo-tree
cargo tree

# Check build times
cargo build -v

# Profile compilation
cargo build -v --timings
```

## Próximos pasos

Ahora que su entorno macOS está listo:

1. [Crea tu primer contrato](./first-contract)
2. [Construcción y compilación](./building-and-compilation)
3. [Herramientas de desarrollo](./development-tools)
4. [Aprenda conceptos básicos](../concepts/overview)
5. [Implementar en testnet](./deploy-testnet)

## Recursos adicionales

- [Documentación Homebrew](https://docs.brew.sh/)
- [Guía de instalación Rust](https://www.rust-lang.org/tools/install)
- [Documentación oficial Soroban](https://developers.stellar.org/docs/smart-contracts)
- [Comunidad Stellar Discord](https://discord.gg/stellardev)
- [Documentación para desarrolladores de Apple](https://developer.apple.com/documentation/)
- [Referencia de línea de comandos macOS](https://ss64.com/osx/)

## ¿Necesita ayuda?

Si encuentra problemas que no se tratan en esta guía:

1. Consulte la [Documentación Soroban](https://developers.stellar.org/docs/smart-contracts)
2. Pregunta en el [Stellar Discord](https://discord.gg/stellardev)
3. Buscar [Problemas GitHub](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/issues) existentes
4. Cree un nuevo problema con mensajes de error detallados y su versión de macOS (ejecute `sw_vers`)

## Guía de manejo clave

Varios comandos en esta página firman con una clave secreta Stellar (`S...`). **No** envíe una clave secreta o frase inicial a su repositorio, péguela en un script shell o expórtela como una variable shell de larga duración. Prefiera una identidad con nombre a través de Stellar CLI (`stellar keys generate --global <alias>`) o, para dapps de navegador, deje que una extensión de billetera como Freighter tenga la clave; el dapp solo debería ver la transacción firmada XDR, nunca el secreto en sí. Consulte [Seguridad API](./api-security) para conocer la misma regla aplicada al paquete de navegador e [Implementar en Mainnet](./deploy-mainnet) antes de ejecutar cualquier implementación de mainnet.
