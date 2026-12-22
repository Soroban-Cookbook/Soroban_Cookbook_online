---
time: 30
sidebar_position: 2
title: Configuración en Windows
description: "Configure su entorno de desarrollo Soroban en Windows: guías para la instalación de WSL 2 y Windows nativo."
---

# Configuración del entorno Windows

Configure su entorno de desarrollo Soroban en Windows. Esta guía cubre tanto WSL (Subsistema Windows para Linux), el enfoque recomendado, como la instalación nativa de Windows. Después de la configuración, siga [Creación y compilación](./building-and-compilation) y [Herramientas de desarrollo](./development-tools).

<PrerequisitesChecker />


## Decisión rápida: WSL vs Nativo

| Aspecto           | WSL 2 (Recomendado) | Nativo Windows |
| ---------------- | ------------------- | -------------- |
| Complejidad de configuración | moderado            | Alto           |
| Rendimiento      | Excelente           | bueno           |
| Compatibilidad    | Mejor (basado en Linux)  | Limitado        |
| Solución de problemas  | Más fácil              | Más problemas    |
| Recomendado para  | La mayoría de los desarrolladores     | Usuarios avanzados |

**Recomendación**: Utilice WSL 2 para disfrutar de la experiencia más fluida. La configuración nativa de Windows es más compleja debido a diferencias en la cadena de herramientas.

## Requisitos previos

Antes de comenzar, asegúrese de tener:

- **Windows 10 (compilación 19041+) o Windows 11** - Para compatibilidad con WSL 2
- **Acceso de administrador** - Requerido para la instalación de WSL
- **Conexión a Internet** - Para descargar dependencias
- **Espacio en disco**: al menos 5 GB libres (WSL) o 3 GB (nativo)
- **RAM** - Mínimo 4 GB (se recomiendan más de 8 GB)
- **Rust** - Última cadena de herramientas **estable** (este repositorio no tiene `rust-toolchain.toml`; CI usa estable)
- **Stellar CLI** (`stellar`) y **wasm32-unknown-unknown**: consulte los pasos a continuación
- **rust-analyzer** — consulte [Herramientas de desarrollo](./development-tools#rust-analyzer)

## Parte 1: Configuración de WSL 2 (recomendado)

### Paso 1: habilite WSL 2

Abra PowerShell como administrador y ejecute:

```powershell
wsl --install
```

Este comando:

- Habilita la función WSL 2
- Instala Ubuntu como distribución predeterminada de Linux.
- Establece WSL 2 como la versión predeterminada

Resultado esperado:

```
Installing: Virtual Machine Platform
Virtual Machine Platform has been installed.
Installing: Windows Subsystem for Linux
Windows Subsystem for Linux has been installed.
Downloading: Ubuntu
Installing: Ubuntu
Ubuntu has been installed.
Launching Ubuntu...
```

### Paso 2: Complete la configuración de Ubuntu

Después de la instalación, se iniciará Ubuntu. Se le pedirá que:

1. Cree un nombre de usuario (use minúsculas, sin espacios)
2. Cree una contraseña (la necesitará para los comandos `sudo`)

Ejemplo:

```
Installing, this may take a few minutes...
Please create a default UNIX user account. The username does not need to match your Windows user name.
For more information visit: https://aka.ms/wsldocs
Enter new UNIX username: soroban
New password: ••••••••
Retype new password: ••••••••
passwd: password updated successfully
Installation successful!
```

### Paso 3: actualice WSL Ubuntu

Dentro del terminal WSL, actualiza tu sistema:

```bash
sudo apt update
sudo apt upgrade -y
```

### Paso 4: instalar herramientas de compilación

Instale paquetes de desarrollo esenciales:

```bash
sudo apt install -y build-essential pkg-config libssl-dev curl git
```

### Paso 5: Instale Rust

Descargue e instale Rust:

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

### Paso 6: Instale Stellar CLI

Instale usando Cargo (el mismo comando que [Creación y compilación](./building-and-compilation)):
Instale usando Cargo con funciones de optimización Wasm:

```bash
cargo install --locked stellar-cli --features opt
```

Esto puede tardar varios minutos.

Verificar la instalación:

```bash
stellar --version
```

Se reemplaza el antiguo nombre binario `soroban`. **`soroban contract build` ahora es `stellar contract build`.**

### Paso 7: configurar el destino de WebAssembly (obligatorio)

Los ejemplos de este repositorio, CI y `scripts/test-examples.sh` se compilan para **`wasm32-unknown-unknown`**. Añade ese objetivo:

```bash
rustup target add wasm32-unknown-unknown
```

Verifique con el mismo comando usado en Linux y macOS:

```bash
rustup target list --installed
```

La lista **debe** incluir `wasm32-unknown-unknown`. También puedes filtrar:

```bash
rustup target list | grep wasm32-unknown-unknown
```

### Paso 8: rust-analyzer

Instale la extensión [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer) (use VS Code Remote - WSL para que la extensión se ejecute dentro de WSL). El espacio de trabajo Rust de este libro de cocina es `examples/Cargo.toml`:

```json
{
  "rust-analyzer.linkedProjects": ["examples/Cargo.toml"]
}
```

### Paso 9: acceda a sus archivos Windows desde WSL

Sus unidades Windows se montan automáticamente en WSL. Accede a ellos a través de:

```bash
# Navigate to Windows home directory
cd /mnt/c/Users/YourUsername

# Or use the shortcut
cd ~
```

### Paso 10: configure su espacio de trabajo de desarrollo

Cree un directorio de espacio de trabajo:

```bash
# Create in your WSL home directory (recommended)
mkdir -p ~/soroban-projects
cd ~/soroban-projects

# Or create in Windows and access via WSL
mkdir -p /mnt/c/Users/YourUsername/soroban-projects
cd /mnt/c/Users/YourUsername/soroban-projects
```

### Verificar la configuración de WSL

Ejecute este script de verificación:

```bash
echo "=== WSL Verification ==="
wsl --list --verbose
echo ""
echo "=== Rust Verification ==="
rustc --version
cargo --version
echo ""
echo "=== Stellar CLI Verification ==="
stellar --version
echo ""
echo "=== WebAssembly Target Verification ==="
rustup target list --installed
rustup target list | grep wasm32-unknown-unknown
```

La salida esperada incluye la salida de la versión `stellar` (lo que haya instalado) y `wasm32-unknown-unknown` en `rustup target list --installed`. No trate los números de versión de muestra como un pin obligatorio.
Resultado esperado:

```
=== WSL Verification ===
  * Ubuntu                            Running           2

=== Rust Verification ===
rustc 1.75.0 (1d8b05fc5 2023-12-21)
cargo 1.75.0 (ecb9851af 2023-10-18)

=== Stellar CLI Verification ===
stellar 21.0.0

=== WebAssembly Target Verification ===
wasm32-unknown-unknown (installed)
```

---

## Parte 2: Configuración nativa de Windows (alternativa)

**Nota**: Este enfoque es más complejo. Se recomienda encarecidamente WSL 2.

### Paso 1: Instale Rust para Windows

Descargue el instalador Rust desde [rust-lang.org](https://www.rust-lang.org/tools/install):

1. Descargar `rustup-init.exe`
2. Ejecute el instalador
3. Cuando se le solicite, seleccione la opción `1` (instalación predeterminada)
4. El instalador descargará e instalará Rust.

Verifique la instalación abriendo un nuevo PowerShell y ejecutando:

```powershell
rustc --version
cargo --version
```

### Paso 2: instalar herramientas de compilación

Necesita herramientas de compilación de Microsoft C++. Descargar desde [Visual Studio](https://visualstudio.microsoft.com/downloads/):

1. Descargar "Herramientas de compilación para Visual Studio"
2. Ejecute el instalador
3. Seleccione "Desarrollo de escritorio con C++"
4. Completa la instalación

### Paso 3: instalar Git

Descargue Git desde [git-scm.com](https://git-scm.com/download/win):

1. Ejecute el instalador
2. Utilice la configuración predeterminada (importante: mantenga habilitada la conversión de final de línea)
3. Instalación completa

Verificar:

```powershell
git --version
```

### Paso 4: Instale Stellar CLI

Abra PowerShell y ejecute:

```powershell
cargo install --locked stellar-cli --features opt
```

Esto puede tardar varios minutos.

Verificar:

```powershell
stellar --version
```

### Paso 5: configurar el destino de WebAssembly (obligatorio)

```powershell
rustup target add wasm32-unknown-unknown
```

Verifique (la misma verificación que Linux y macOS):

```powershell
rustup target list --installed
```

También puedes filtrar:

```powershell
rustup target list | Select-String "wasm32-unknown-unknown"
```

### Paso 6: rust-analyzer

Instale la extensión rust-analyzer VS Code. Si abre este libro de recetas en la raíz del repositorio:

```json
{
  "rust-analyzer.linkedProjects": ["examples/Cargo.toml"]
}
```

### Paso 7: configurar los finales de línea de Git

**Importante**: Configure Git para manejar los finales de línea correctamente:

```powershell
git config --global core.autocrlf true
```

Esto evita problemas al trabajar con herramientas basadas en Unix.

### Paso 8: configure su espacio de trabajo de desarrollo

Cree un directorio de espacio de trabajo:

```powershell
mkdir C:\soroban-projects
cd C:\soroban-projects
```

### Verificar la configuración nativa

Ejecute este script de verificación en PowerShell:

```powershell
Write-Host "=== Rust Verification ===" -ForegroundColor Green
rustc --version
cargo --version
Write-Host ""
Write-Host "=== Stellar CLI Verification ===" -ForegroundColor Green
stellar --version
Write-Host ""
Write-Host "=== WebAssembly Target Verification ===" -ForegroundColor Green
rustup target list --installed
rustup target list | Select-String "wasm32-unknown-unknown"
Write-Host ""
Write-Host "=== Git Verification ===" -ForegroundColor Green
git --version
```

---

## Accediendo a su editor de código

### VS Code con WSL

**Configuración recomendada para usuarios de WSL:**

1. Instale VS Code en Windows desde [code.visualstudio.com](https://code.visualstudio.com)
2. Instale la extensión "Remote - WSL" en VS Code
3. Abra VS Code y haga clic en el icono verde en la esquina inferior izquierda
4. Seleccione "Conectar a WSL"
5. Abra la carpeta de su proyecto en WSL

Esto le brinda lo mejor de ambos mundos: interfaz de usuario Windows con entorno de desarrollo Linux.

### VS Code con Windows nativo

1. Instale VS Code en Windows
2. Instale la extensión "Rust-analyzer"
3. Abra la carpeta de su proyecto directamente

### Otros editores

- **JetBrains CLion**: Funciona con WSL y nativo
- **Vim/Neovim**: Disponible en terminal WSL
- **Sublime Text**: Funciona tanto con WSL como con formato nativo

---

## Lista de verificación de verificación

Utilice esta lista de verificación para confirmar que su configuración esté completa:

### Configuración de WSL

- [ ] WSL 2 instalado: `wsl --list --verbose` muestra Ubuntu con la versión 2
- [ ] Ubuntu actualizado: `sudo apt update && sudo apt upgrade -y` completado
- [ ] Rust instalado: `rustc --version` devuelve un número de versión
- [ ] Cargo instalado: `cargo --version` devuelve un número de versión
- [ ] Stellar CLI instalado: `stellar --version` devuelve un número de versión
- [ ] Destino WebAssembly instalado: `rustup target list --installed` incluye `wasm32-unknown-unknown`
- [ ] rust-analyzer puede resolver `examples/Cargo.toml`
- [ ] Objetivo de WebAssembly: `rustup target list | grep wasm32-unknown-unknown` muestra `(installed)`
- [ ] Git instalado: `git --version` devuelve un número de versión
- [ ] VS Code Extensión remota WSL instalada (opcional pero recomendada)

### Configuración nativa de Windows

- [ ] Rust instalado: `rustc --version` devuelve un número de versión
- [ ] Cargo instalado: `cargo --version` devuelve un número de versión
- [ ] Herramientas de compilación instaladas: Visual Studio Build Tools presentes
- [ ] Stellar CLI instalado: `stellar --version` devuelve un número de versión
- [ ] Destino WebAssembly instalado: `rustup target list --installed` incluye `wasm32-unknown-unknown`
- [ ] rust-analyzer puede resolver `examples/Cargo.toml`
- [ ] Objetivo de WebAssembly: `rustup target list | grep wasm32-unknown-unknown` muestra `(installed)`
- [ ] Git instalado: `git --version` devuelve un número de versión
- [ ] Finales de línea de Git configurados: `git config --global core.autocrlf` devuelve `true`

---

## Solución de problemas

### Problemas con WSL

#### La instalación de WSL falla

**Problema**: `Error: The system cannot find the file specified` o la instalación se bloquea

**Solución**:

```powershell
# Ensure you're running PowerShell as Administrator
# Check Windows version
[System.Environment]::OSVersion.Version

# Should be 10.0.19041 or higher for WSL 2
# If older, update Windows first

# Try manual installation
wsl --install -d Ubuntu
```

#### WSL 2 No disponible

**Problema**: `Error: WSL 2 requires an update to its kernel component`

**Solución**:

```powershell
# Download and install WSL 2 kernel update
# Visit: https://aka.ms/wsl2kernel

# After installation, set WSL 2 as default
wsl --set-default-version 2

# Verify
wsl --list --verbose
```

#### No se puede acceder a archivos Windows desde WSL

**Problema**: `/mnt/c` no existe o es inaccesible

**Solución**:

```bash
# Check if mount exists
ls /mnt

# If not present, restart WSL
wsl --shutdown

# Then reopen WSL terminal
```

#### La instalación de Rust falla en WSL

**Problema**: `error: could not compile 'stellar-cli'`

**Solución**:

```bash
# Update build tools
sudo apt update
sudo apt install -y build-essential pkg-config libssl-dev

# Clean and retry
cargo clean
cargo install --locked stellar-cli --features opt -v
```

#### Rendimiento lento en WSL

**Problema**: los comandos son lentos, especialmente las operaciones con archivos

**Solución**:

```bash
# Store projects in WSL filesystem, not Windows
# Good: ~/soroban-projects
# Avoid: /mnt/c/Users/...

# Check disk usage
df -h

# If full, clean up
cargo clean
```

### Problemas nativos de Windows

#### La instalación de Rust falla

**Problema**: `error: Microsoft Visual C++ 14.0 or greater is required`

**Solución**:

1. Descargue herramientas de compilación para Visual Studio desde [visualstudio.microsoft.com](https://visualstudio.microsoft.com/downloads/)
2. Ejecute el instalador y seleccione "Desarrollo de escritorio con C++"
3. Instalación completa
4. Reinicie PowerShell y vuelva a intentar la instalación de Rust

#### Stellar CLI Instalación Cuelga

**Problema**: `cargo install stellar-cli` tarda demasiado o se agota el tiempo de espera

**Solución**:

```powershell
# Try with verbose output
cargo install --locked stellar-cli --features opt -v

# Check internet connection
Test-NetConnection -ComputerName github.com -Port 443

# If network is slow, try again later
```

#### Problemas con PATH: comandos no encontrados

**Problema**: `stellar: The term 'stellar' is not recognized`

**Solución**:

```powershell
# Check if Cargo bin is in PATH
$env:PATH -split ';' | Select-String 'cargo'

# If not present, add it manually
$CargoPath = "$env:USERPROFILE\.cargo\bin"
[Environment]::SetEnvironmentVariable("PATH", "$env:PATH;$CargoPath", "User")

# Restart PowerShell for changes to take effect
```

#### Problemas con el final de línea

**Problema**: Los scripts fallan con caracteres `^M` o errores de "intérprete incorrecto"

**Solución**:

```powershell
# Configure Git to handle line endings
git config --global core.autocrlf true

# For existing repositories
git config core.autocrlf true

# Convert existing files
git add --renormalize .
git commit -m "Normalize line endings"
```

#### Errores de permiso denegado

**Problema**: `Permission denied` al ejecutar scripts

**Solución**:

```powershell
# Check execution policy
Get-ExecutionPolicy

# If Restricted, change it
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser

# For scripts in current directory
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope Process
```

#### La compilación falla con "enlazador no encontrado"

**Problema**: `error: linker 'cc' not found` o similar

**Solución**:

```powershell
# Ensure Build Tools are installed
# Download from: https://visualstudio.microsoft.com/downloads/

# Verify installation
rustc --version --verbose

# Should show MSVC version information
```

### Problemas multiplataforma

#### Conflictos de final de línea

**Problema**: Los archivos tienen diferentes finales de línea en Windows y WSL

**Solución**:

```bash
# In WSL, configure Git
git config --global core.autocrlf input

# In PowerShell, configure Git
git config --global core.autocrlf true

# This ensures consistent line endings across platforms
```

#### Interferencia antivirus

**Problema**: La instalación es lenta o falla de forma intermitente

**Solución**:

1. Agregue el directorio de su proyecto a las exclusiones de antivirus
2. Desactivar temporalmente el antivirus durante la instalación
3. Verifique los registros antivirus para detectar operaciones bloqueadas

#### Problemas de espacio en disco

**Problema**: `No space left on device` durante la instalación

**Solución**:

```powershell
# Check available space
Get-Volume

# Clean up
# Delete old Rust toolchains
rustup toolchain list
rustup toolchain uninstall <old-version>

# Clean Cargo cache
cargo clean
```

---

## Referencia de comando

### Comandos WSL

| Comando                       | Propósito                      |
| ----------------------------- | ---------------------------- |
| `wsl --install`               | Instale WSL 2 con Ubuntu    |
| `wsl --list --verbose`        | Listar distribuciones instaladas |
| `wsl --shutdown`              | Apague todas las instancias WSL  |
| `wsl -d Ubuntu`               | Lanzar distribución específica |
| `wsl --set-default-version 2` | Establecer WSL 2 como predeterminado         |

### Comandos Rust (igual en WSL y nativo)

| Comando                                    | Propósito                |
| ------------------------------------------ | ---------------------- |
| `rustc --version`                          | Verifique la versión Rust     |
| `cargo --version`                          | Verifique la versión Cargo    |
| `rustup target add wasm32-unknown-unknown` | Agregar destino WebAssembly |
| `rustup target list --installed`           | Mostrar objetivos instalados (debe incluir wasm32-unknown-unknown) |
| `rustup toolchain list`                    | Listar cadenas de herramientas Rust   |

### Comandos Stellar CLI (igual en WSL y nativo)
### Comandos Stellar (igual en WSL y nativo)

| Comando                             | Propósito                    |
| ----------------------------------- | -------------------------- |
| `stellar --version`                 | Consultar versión Stellar CLI  |
| `stellar contract init my-contract` | Crear nuevo contrato        |
| `stellar contract build`            | Construir contrato para WASM     |
| `stellar contract deploy`           | Implementar contrato en testnet |

---

## Comparación de WSL y nativo

### WSL 2 Ventajas

- ✅ Mejor compatibilidad con las herramientas Soroban
- ✅ Tiempos de construcción más rápidos
- ✅ Solución de problemas más sencilla (basada en Linux)
- ✅ Mejor rendimiento para operaciones de archivos
- ✅ Integración perfecta con VS Code
- ✅ Menos PATH y problemas de permisos

### WSL 2 Desventajas

- ❌ Requiere Windows 10/11 con virtualización habilitada
- ❌ Ligeramente más complejidad de configuración
- ❌ Requiere aprender los comandos básicos de Linux

### Ventajas nativas de Windows

- ✅ Sin gastos generales de virtualización
- ✅ Integración directa Windows
- ✅ Herramientas familiares Windows

### Desventajas nativas de Windows

- ❌ Configuración de cadena de herramientas más compleja
- ❌ Más PATH y problemas de permisos
- ❌ Complicaciones al finalizar la línea
- ❌ Construcciones más lentas
- ❌ Se necesitan más soluciones a los problemas

---

## Próximos pasos

Ahora que su entorno Windows está configurado:

1. [Crea tu primer contrato](./first-contract)
2. [Construcción y compilación](./building-and-compilation)
3. [Herramientas de desarrollo](./development-tools)
4. [Implementar en testnet](./deploy-testnet)
5. [Aprenda conceptos básicos](../concepts/overview)

## Recursos adicionales

- [Documentación WSL](https://learn.microsoft.com/en-us/windows/wsl/)
- [Guía de instalación Rust](https://www.rust-lang.org/tools/install)
- [Documentación Soroban CLI](https://developers.stellar.org/docs/build/smart-contracts/getting-started/setup#install-the-stellar-cli)
- [VS Code Remoto WSL](https://code.visualstudio.com/docs/remote/wsl)
- [Git para Windows](https://git-scm.com/download/win)
- [Comunidad Stellar Discord](https://discord.gg/stellardev)

## ¿Necesita ayuda?

Si encuentra problemas que no se tratan en esta guía:

1. Consulte la [Documentación Soroban](https://developers.stellar.org/docs/build/smart-contracts)
2. Buscar [Problemas GitHub](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/issues)
3. Pregunta en el [Stellar Discord](https://discord.gg/stellardev)
4. Cree un nuevo problema con su mensaje de error y la información de la versión Windows

## Guía de manejo clave

Varios comandos en esta página firman con una clave secreta Stellar (`S...`). **No** envíe una clave secreta o frase inicial a su repositorio, péguela en un script shell o expórtela como una variable shell de larga duración. Prefiera una identidad con nombre a través de Stellar CLI (`stellar keys generate --global <alias>`) o, para dapps de navegador, deje que una extensión de billetera como Freighter tenga la clave; el dapp solo debería ver la transacción firmada XDR, nunca el secreto en sí. Consulte [Seguridad API](./api-security) para conocer la misma regla aplicada al paquete de navegador e [Implementar en Mainnet](./deploy-mainnet) antes de ejecutar cualquier implementación de mainnet.
