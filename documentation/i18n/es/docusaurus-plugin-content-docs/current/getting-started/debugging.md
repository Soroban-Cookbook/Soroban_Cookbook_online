---
time: 25
title: Guía de depuración
description: "Flujos de trabajo de depuración sistemática y técnicas prácticas de resolución de problemas para el desarrollo de contratos inteligentes Soroban"
---

Aprenda técnicas de depuración sistemática para identificar y resolver rápidamente problemas en el desarrollo de su contrato. Esta guía cubre el flujo de trabajo de depuración, problemas comunes en diferentes categorías de fallas y herramientas prácticas de desarrollo.

## Flujo de trabajo de depuración sistemática

Un proceso de depuración repetible le ayuda a reducir sistemáticamente los problemas:

### 1. Reproducir el problema

**Objetivo**: Desencadenar constantemente el problema para comprender su alcance.

> **Advertencia sobre manejo de claves**: Los siguientes comandos inspeccionan su entorno y pueden tocar las credenciales utilizadas para hablar con RPC o implementar contratos. Nunca confirme ni pegue claves secretas o frases iniciales en código, archivos de configuración, historial de terminal o herramientas de chat. Prefiera identidades con nombre (almacenadas por Stellar CLI) o una extensión de billetera para firmar, y mantenga los secretos en una variable de entorno sin seguimiento o en un administrador de secretos. Consulte la [guía de seguridad API](https://developers.stellar.org/docs/build/guides/getting-started/api-security) y la [guía de implementación en mainnet](https://developers.stellar.org/docs/build/guides/getting-started/deploy-mainnet) para obtener orientación canónica de seguridad y red.

```bash
# Document the exact steps
# 1. Run the command that fails
cargo build --release

# 2. Note the environment
rustc --version
cargo --version
stellar --version

# 3. Check system state
which stellar
echo $PATH
echo $SOROBAN_RPC_URL
```

**Preguntas para hacer**:

- ¿El problema es reproducible consistentemente?
- ¿Sucede en diferentes máquinas?
- ¿Cuál fue el último estado exitoso?
- ¿Qué ha cambiado desde que funcionó?

### 2. Aislar el problema

**Objetivo**: delimitar el componente específico que causa el problema.

```bash
# Reduce scope systematically
# Start with a minimal example
stellar contract init test-minimal
cd test-minimal

# Try building the minimal contract
cargo build

# Add one component at a time
# - Add a function
# - Add storage operations
# - Add authorization checks
# See where it breaks

```

**Técnicas de depuración**:

- Comente las secciones de código para encontrar el área problemática
- Prueba con entradas más simples
- Aislar funciones de contrato individuales
- Pruebe en un directorio de proyecto nuevo
- Compare con ejemplos prácticos del libro de cocina.

### 3. Verificar la solución

**Objetivo**: Confirmar que tu solución resuelve el problema por completo.

```bash
# Test the fix thoroughly
cargo test

# Clean and rebuild from scratch
cargo clean
cargo build --release

# Verify on a clean system/environment if possible
```

**Pasos de verificación**:

- Ejecute todas las pruebas relevantes
- Verifique una construcción limpia
- Pruebe en diferentes máquinas/entornos si es posible
- Documentar la causa raíz y la solución.

---

## Problemas comunes por categoría

### Problemas de configuración

#### Problema: `stellar: command not found`

**Problema**: Stellar CLI no está en su sistema PATH.

**Diagnóstico**:

```bash
# Check if stellar is installed
which stellar

# Check Rust installation
rustup --version
cargo --version

# Check environment variables
echo $PATH
```

**Soluciones**:

1. **Instale Stellar CLI** (si no está instalado):

   ```bash
   # Install via Cargo with Wasm optimization
   cargo install --locked stellar-cli --features opt
   ```

2. **Actualice PATH** (si ya está instalado):

   ```bash
   # Linux/macOS - Add Cargo bin to ~/.bashrc or ~/.zshrc
   export PATH="$HOME/.cargo/bin:$PATH"
   source ~/.bashrc  # or source ~/.zshrc

   # Windows - Add C:\Users\<YOUR_USER>\.cargo\bin to System PATH
   # Control Panel > System > Environment Variables > Edit PATH
   ```

3. **Verificar instalación**:
   ```bash
   stellar --version
   stellar contract --help
   ```

##### Problema: `error: no se pudo encontrar el SDD Soroban Rust 

**Problema**: Rust SDK no está instalado correctamente o la versión no coincide.

**Diagnóstico**:

```bash
# Check Rust toolchain
rustup show
cargo --version

# List installed Rust targets
rustup target list | grep installed

# Check SDK version in Cargo.toml
grep soroban-sdk Cargo.toml
```

**Soluciones**:

1. **Instalar destino WebAssembly**:

   ```bash
   # Add the wasm target for your Rust version
   rustup target add wasm32-unknown-unknown

   # Verify
   rustup target list | grep wasm
   ```

2. **Actualizar dependencia SGK**:

   ```bash
   # Update to latest SDK version
   cargo update soroban-sdk

   # Or specify a specific version in Cargo.toml
   soroban-sdk = "20.1"
   ```

3. **Consulte la versión Rust**:
   ```bash
   # Ensure you have a recent Rust version
   rustup update
   rustup override set stable
   ```

#### Problema: `error: linker 'cc' not found`

**Problema**: Falta el compilador de C (necesario para las dependencias).

**Soluciones**:

**Linux**:

```bash
# Ubuntu/Debian
sudo apt-get updatg
sudo apt-get install build-essential

# Fedora/RHEL
sudo dnf install gcc

# Verify
gcc --version
```

**Windows**:

```bash
# Install Visual Studio Build Tools with C++ support
# Or use Windows Subsystem for Linux (WSL)
# See: setup-windows.md for detailed instructions
```

**macOS**:

```bash
# Install Xcode Command Line Tools
xcode-select --install

# Verify clang --version
```

---

### Problemas de compilación

#### Problema: `error[E0308]: mismatched types`

**Problema**: El tipo de texto no coincide en el código de su contrato.

**Ejemplo**:

```rust
// ❌ Error: expected i128, found u32
pub fn transfer(amount: i128) -> Result<(), Error> {
    let user_amount: u32 = 100;  // Type mismatch!
    validate_amount(user_amount)?;  // Takes i128
    Ok(()
}
```

**Diagnóstico**:

```bash
# Get detailed error message
cargo build 2>&1 | head -50

# Check the specific type at line
cargo build --message-format=json | jq '.message'
```

**Solución**:

```rust
// ★ Fix: Convert types explicitly
pub fn transfer(amount: i128) -> Result<(), Error> {
    let user_amount: i128 = 100;  // Match expected type
    validate_amount(user_amount)?;
    Ok(()
}

// Or use `as` for type conversion
let user_amount: u32 = 100;
validate_amount(user_amount as i128)?;
```

**Prevención**:

- Habilite la verificación de tipos estricta en `Cargo.toml`:
  ```toml
  [profile.dev]
  overflow-checks = true
  ```
- Utilice `#![forbid(unsafe_code)]` para mayor seguridad
- Ejecute `cargo clippy` para sugerencias de pelusa

##### Problema: `error[E0382]: value used after being moved`

**Problema**: Mover un valor y luego intentar usarlo.

**Ejemplo**:

```rust
// ❌ Error: value moved here
let vec = vec![1, 2, 3];
consume_vector(vec);  // vec is moved
let len = vec.len();  // ♌ Can't use vec anymore
```

**Solución**:

```rust
// ★ Solution 1: Borrow instead of move
let vec = vec![1, 2, 3];
consume_vector(&vec);  // Borrow with &
let len = vec.len();  // ★ Can still use vec

// ★ Solution 2: Clone if needed
let vec = vec![1, 2, 3];
consume_vector(vec.clone());
let len = vec.len();
```

##### Problema: `error: build failed with "could not compile 'contract'"`

**Problema**: múltiples errores de compilación que son difíciles de analizar.

**Diagnóstico y solución**:

```bash
# Get cleaner error output
cargo build 2>&1 | grep "error\|help:" | head -20

# Check for common issues
cargo check  # Faster syntax check
cargo clippy  # Linting

# Full verbose output
RUST_BACKTRACE=1 cargo build -vv

# Check dependencies
cargo tree  # Shows dependency tree

# Update dependencies
cargo update
```

---

### Problemas de tiempo de ejecución

#### Problema: `Contract invocation failed`

**Problema**: El contrato se ejecuta pero devuelve un error.

**Ejemplo**:

```bash
$ stellar contract invoke --id <ID> -- transfer --amount 100
error: ...
ContractError: InvalidAmount
```

**Diagnóstico**:

1. **Verificar manejo de errores**:

   ```rust
   // Add detailed error types
   #[derive(Clone, Debug, Eq, PartialEq)]
   pub enum Error {
       InvalidAmount = 1,
       InsufficientBalance = 2,
       Unauthorized = 3,
   }
   ```

2. **Agregue el registro para comprender el problema**:

   ```rust
   pub fn transfer(env: Env, amount: i128) -> Result<(), Error> {
       // Validate inputs
       if amount <= 0 {
           return Err(Error::InvalidAmount);
       }

       // Get current balance
       let balance = get_balance(&env)?;

       if amount > balance {
           return Err(Error::InsufficientBalance);
       }

       Ok(()
   }
   ```

3. **Prueba aislada**:
   ```rust
   #[test]
   fn test_transfer_with_invalid_amount() {
       let env = Env::default();
       let contract = /* setup contract */;

       let result = contract.try_transfer(-100);  // Negative amount
       assert_eq!(result, Err(Ok(Error::InvalidAmount)));
   }
   ```

**Solución**:

- Revisar la lógica del contrato para la condición de falla
- Agregue manejo de errores específico para cada caso.
- Pruebe primero con entradas válidas
- Consultar estado del contrato (almacenamiento, autorización)

##### Problema: `Authorization failed`

**Problema**: Llamada de contrato rechazada debido a comprobaciones de autorización.

**Causas comunes**:

```rust
// Missing authorization signature
// Wrong signer
// Insufficient permissions
// Incorrect auth context
```

**Diagnóstico y solución**:

```bash
# Check transaction signatures
stellar contract invoke \
  --id <ID> \
  --source <ACCOUNT> \
  - function args

# Test with mock auth (for testing only)
```

**Ejemplo de código**:

```rust
pub fn transfer(env: Env, from: Address, to: Address, amount: i128) -> Result<(), Error> {
    // Require authorization from the 'from' address
    from.require_auth();

    // Proceed with transfer
    // ...
    Ok(()
}

// In tests
#[test]
fn test_authorized_transfer() {
    let env = Env::default();
    let from = Address::generate(&env);
    let to = Address::generate(&env);

    env.mock_all_auths();  // Mock all auth for testing

    let contract = /* setup */;
    let result = contract.try_transfer(&from, &to, &100);

    assert!(result.is_ok());
}
```

##### Problema: `Storage operation failed`

**Problema**: El contrato no puede leer ni escribir en el almacenamiento.

**Causas comunes**:

```
- Storage not initialized
- Wrong storage key type
- Accessing non-existent keys without fallback
- Contract isolation issues
```

**Ejemplo**:

```rust
// ♌ Panic if key doesn't exist
let balance = env.storage().get(&user_key).unwrap();

// ✅ Safe default value
let balance = env.storage()
    .get(&user_key)
    .unwrap_or(0);
```

**Depuración**:

```rust
// Add diagnostic logging
pub fn get_balance(env: &Env, user: &Address) -> Result<i128, Error> {
    let key = user;

    match env.storage().get(key) {
        Some(balance) => {
            // Key exists
            Ok(balance)
        }
        None => {
            // Key doesn't exist, use default
            Ok(0)
        }
    }
}

// Test storage operations
#[test]
fn test_storage_operations() {
    let env = Env::default();
    let key = Symbol::new(&env, "balance");

    // Initially empty
    assert_eq!(env.storage().get(&key), None);

    // Set value
    env.storage().set(&key, &100_i128);

    // Now it exists
    assert_eq!(env.storage().get(&key), Some(100));
}
```

---

### Problemas de prueba

#### Problema: Las pruebas fallan con `thread panicked`

**Problema**: Pánico inesperado en la prueba, no es un error de afirmación claro.

**Diagnóstico**:

```bash
# Run with backtrace for more details
RUST_BACKTRACE=1 cargo test

# Run specific test with output
cargo test test_name -- --nocapture

# Get panic message
cargo test 2>&1 | grep "panicked\|thread\|message"
```

**Solución**:

```rust
// ❌ Bad: Can panic
let balance = env.storage().get(&key).unwrap();

// ★ Good: Handle None case
let balance = env.storage()
    .get(&key)
    .unwrap_or(0);

// ★ Better: Use Result
fn get_balance(key: &Symbol) -> Result<i128, Error> {
    env.storage()
        .get(key)
        .ok_or(Error::NotFound)
}
```

##### Problema: `Assertion failed: expected X, found Y`

**Problema**: la afirmación de la prueba no coincide con el valor esperado.

**Ejemplo**:

```rust
// ❌ Assertion failed
#[test]
fn test_transfer() {
    let env = Env::default();
    // ... setup ...

    contract.transfer(&amount);
    assert_eq!(get_balance(&env), 100);  // Expected 100, got 50
}
```

**Diagnóstico y solución**:

```rust
// ★ Add debugging output
#[test]
fn test_transfer() {
    let env = Env::default();
    // ... setup ...

    let initial = get_balance(&env);
    println!("Initial balance: {}", initial);

    contract.transfer(&amount);

    let final_balance = get_balance(&env);
    println!("Final balance: {}", final_balance);

    // Use more descriptive assertions
    assert_eq!(
        final_balance,
        initial - amount,
        "Balance should decrease by transfer amount"
    );
}
```

---

## Herramientas de desarrollo y técnicas de depuración

### Herramientas esenciales

#### 1. Herramientas Cargo

```bash
# Check syntax and dependencies (fast)
cargo check

# Run linter and get suggestions
cargo clippy

# Format code
cargo fmt

# Gener
```
