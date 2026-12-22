---
time: 25
title: Guia de Depuração
description: Fluxos de trabalho sistemáticos de depuração e técnicas práticas de solução de problemas para desenvolvimento de contratos inteligentes Soroban
---

Aprenda técnicas sistemáticas de depuração para identificar e resolver rapidamente problemas no desenvolvimento de seus contratos. Este guia cobre o fluxo de trabalho de depuração, problemas comuns em diferentes categorias de falha e ferramentas práticas de desenvolvimento.

## Fluxo de Trabalho Sistemático de Depuração

Um processo de depuração repetível ajuda você a estreitar sistematicamente os problemas:

### 1. Reproduzir o Problema

**Objetivo**: Acionar o problema de forma consistente para entender seu escopo.

> **Aviso sobre gerenciamento de chaves**: Os comandos abaixo inspecionam seu ambiente e podem tocar credenciais usadas para falar com RPC ou implantar contratos. Nunca commite ou cole chaves secretas ou frases seed em código, arquivos de configuração, histórico do terminal ou ferramentas de chat. Prefira identidades nomeadas (armazenadas pelo Stellar CLI) ou uma extensão de carteira para assinar, e mantenha segredos em uma variável de ambiente não rastreada ou gerenciador de segredos. Veja o [guia de segurança de API](https://developers.stellar.org/docs/build/guides/getting-started/api-security) e o [guia de implantação na mainnet](https://developers.stellar.org/docs/build/guides/getting-started/deploy-mainnet) para as orientações canônicas de segurança e rede.

```bash
# Documentar os passos exatos
# 1. Executar o comando que falha
cargo build --release

# 2. Anotar o ambiente
rustc --version
cargo --version
stellar --version

# 3. Verificar o estado do sistema
which stellar
echo $PATH
echo $SOROBAN_RPC_URL
```

**Perguntas a fazer**:

- O problema é reproduzível de forma consistente?
- Acontece em máquinas diferentes?
- Qual foi o último estado bem-sucedido?
- O que mudou desde que funcionou?

### 2. Isolar o Problema

**Objetivo**: Estreitar o componente específico que está causando o problema.

```bash
# Reduzir o escopo sistematicamente
# Começar com um exemplo mínimo
stellar contract init test-minimal
cd test-minimal

# Tentar compilar o contrato mínimo
cargo build

# Adicionar um componente por vez
# - Adicionar uma função
# - Adicionar operações de armazenamento
# - Adicionar verificações de autorização
# Ver onde quebra
```

**Técnicas de depuração**:

- Comentar seções de código para encontrar a área problemática
- Testar com entradas mais simples
- Isolar funções individuais do contrato
- Testar em um diretório de projeto limpo
- Comparar com exemplos funcionais do cookbook

### 3. Verificar a Correção

**Objetivo**: Confirmar que sua solução resolve o problema completamente.

```bash
# Testar a correção completamente
cargo test

# Limpar e recompilar do zero
cargo clean
cargo build --release

# Verificar em um sistema/ambiente limpo se possível
```

**Etapas de verificação**:

- Executar todos os testes relevantes
- Verificar em um build limpo
- Testar em máquinas/ambientes diferentes se possível
- Documentar a causa raiz e a solução

---

## Problemas Comuns por Categoria

### Problemas de Configuração

#### Problema: `stellar: command not found`

**Problema**: O Stellar CLI não está no PATH do sistema.

**Diagnóstico**:

```bash
# Verificar se o stellar está instalado
which stellar

# Verificar a instalação do Rust
rustup --version
cargo --version

# Verificar variáveis de ambiente
echo $PATH
```

**Soluções**:

1. **Instalar o Stellar CLI** (se não estiver instalado):

   ```bash
   # Instalar via Cargo com otimização Wasm
   cargo install --locked stellar-cli --features opt
   ```

2. **Atualizar o PATH** (se já estiver instalado):

   ```bash
   # Linux/macOS - Adicionar o bin do Cargo ao ~/.bashrc ou ~/.zshrc
   export PATH="$HOME/.cargo/bin:$PATH"
   source ~/.bashrc  # ou source ~/.zshrc

   # Windows - Adicionar C:\Users\<SEU_USUARIO>\.cargo\bin ao PATH do Sistema
   # Painel de Controle > Sistema > Variáveis de Ambiente > Editar PATH
   ```

3. **Verificar a instalação**:
   ```bash
   stellar --version
   stellar contract --help
   ```

#### Problema: `error: could not find Soroban Rust SDK`

**Problema**: O SDK Rust não está instalado corretamente ou há incompatibilidade de versão.

**Diagnóstico**:

```bash
# Verificar a toolchain Rust
rustup show
cargo --version

# Listar alvos Rust instalados
rustup target list | grep installed

# Verificar a versão do SDK no Cargo.toml
grep soroban-sdk Cargo.toml
```

**Soluções**:

1. **Instalar o alvo WebAssembly**:

   ```bash
   # Adicionar o alvo wasm para sua versão do Rust
   rustup target add wasm32-unknown-unknown

   # Verificar
   rustup target list | grep wasm
   ```

2. **Atualizar a dependência do SDK**:

   ```bash
   # Atualizar para a versão mais recente do SDK
   cargo update soroban-sdk

   # Ou especificar uma versão específica no Cargo.toml
   soroban-sdk = "20.1"
   ```

3. **Verificar a versão do Rust**:
   ```bash
   # Garantir que você tem uma versão recente do Rust
   rustup update
   rustup override set stable
   ```

#### Problema: `error: linker 'cc' not found`

**Problema**: O compilador C está ausente (necessário para dependências).

**Soluções**:

**Linux**:

```bash
# Ubuntu/Debian
sudo apt-get update
sudo apt-get install build-essential

# Fedora/RHEL
sudo dnf install gcc

# Verificar
gcc --version
```

**Windows**:

```bash
# Instalar Visual Studio Build Tools com suporte a C++
# Ou usar o Windows Subsystem for Linux (WSL)
# Veja: setup-windows.md para instruções detalhadas
```

**macOS**:

```bash
# Instalar Xcode Command Line Tools
xcode-select --install

# Verificar clang --version
```

---

### Problemas de Build

#### Problema: `error[E0308]: mismatched types`

**Problema**: Incompatibilidade de tipos no código do contrato.

**Exemplo**:

```rust
// ❌ Erro: esperado i128, encontrado u32
pub fn transfer(amount: i128) -> Result<(), Error> {
    let user_amount: u32 = 100;  // Incompatibilidade de tipo!
    validate_amount(user_amount)?;  // Recebe i128
    Ok(())
}
```

**Diagnóstico**:

```bash
# Obter mensagem de erro detalhada
cargo build 2>&1 | head -50

# Verificar o tipo específico na linha
cargo build --message-format=json | jq '.message'
```

**Solução**:

```rust
// ✅ Correção: Converter tipos explicitamente
pub fn transfer(amount: i128) -> Result<(), Error> {
    let user_amount: i128 = 100;  // Corresponder ao tipo esperado
    validate_amount(user_amount)?;
    Ok(())
}

// Ou usar `as` para conversão de tipo
let user_amount: u32 = 100;
validate_amount(user_amount as i128)?;
```

**Prevenção**:

- Habilitar verificação estrita de tipos no `Cargo.toml`:
  ```toml
  [profile.dev]
  overflow-checks = true
  ```
- Usar `#![forbid(unsafe_code)]` para segurança extra
- Executar `cargo clippy` para sugestões de linting

#### Problema: `error[E0382]: value used after being moved`

**Problema**: Mover um valor e depois tentar usá-lo.

**Exemplo**:

```rust
// ❌ Erro: valor movido aqui
let vec = vec![1, 2, 3];
consume_vector(vec);  // vec é movido
let len = vec.len();  // ❌ Não pode usar vec mais
```

**Solução**:

```rust
// ✅ Solução 1: Emprestar em vez de mover
let vec = vec![1, 2, 3];
consume_vector(&vec);  // Emprestar com &
let len = vec.len();  // ✅ Ainda pode usar vec

// ✅ Solução 2: Clonar se necessário
let vec = vec![1, 2, 3];
consume_vector(vec.clone());
let len = vec.len();
```

#### Problema: `error: build failed with "could not compile 'contract'"`

**Problema**: Múltiplos erros de compilação que são difíceis de analisar.

**Diagnóstico e solução**:

```bash
# Obter saída de erro mais limpa
cargo build 2>&1 | grep "error\|help:" | head -20

# Verificar problemas comuns
cargo check   # Verificação de sintaxe mais rápida
cargo clippy  # Linting

# Saída verbosa completa
RUST_BACKTRACE=1 cargo build -vv

# Verificar dependências
cargo tree  # Mostra a árvore de dependências

# Atualizar dependências
cargo update
```

---

### Problemas de Runtime

#### Problema: `Contract invocation failed`

**Problema**: O contrato executa mas retorna um erro.

**Exemplo**:

```bash
$ stellar contract invoke --id <ID> -- transfer --amount 100
error: ...
ContractError: InvalidAmount
```

**Diagnóstico**:

1. **Verificar o tratamento de erros**:

   ```rust
   // Adicionar tipos de erro detalhados
   #[derive(Clone, Debug, Eq, PartialEq)]
   pub enum Error {
       InvalidAmount = 1,
       InsufficientBalance = 2,
       Unauthorized = 3,
   }
   ```

2. **Adicionar logging para entender o problema**:

   ```rust
   pub fn transfer(env: Env, amount: i128) -> Result<(), Error> {
       // Validar entradas
       if amount <= 0 {
           return Err(Error::InvalidAmount);
       }

       // Obter saldo atual
       let balance = get_balance(&env)?;

       if amount > balance {
           return Err(Error::InsufficientBalance);
       }

       Ok(())
   }
   ```

3. **Testar em isolamento**:
   ```rust
   #[test]
   fn test_transfer_with_invalid_amount() {
       let env = Env::default();
       let contract = /* configurar contrato */;

       let result = contract.try_transfer(-100);  // Valor negativo
       assert_eq!(result, Err(Ok(Error::InvalidAmount)));
   }
   ```

**Solução**:

- Revisar a lógica do contrato para a condição de falha
- Adicionar tratamento de erro específico para cada caso
- Testar com entradas válidas primeiro
- Verificar o estado do contrato (armazenamento, autorização)

#### Problema: `Authorization failed`

**Problema**: Chamada ao contrato rejeitada devido a verificações de autorização.

**Causas comuns**:

```rust
// Assinatura de autorização ausente
// Signatário errado
// Permissões insuficientes
// Contexto de auth incorreto
```

**Diagnóstico e solução**:

```bash
# Verificar assinaturas da transação
stellar contract invoke \
  --id <ID> \
  --source <ACCOUNT> \
  -- function args

# Testar com mock de auth (apenas para testes)
```

**Exemplo de código**:

```rust
pub fn transfer(env: Env, from: Address, to: Address, amount: i128) -> Result<(), Error> {
    // Exigir autorização do endereço 'from'
    from.require_auth();

    // Prosseguir com a transferência
    // ...
    Ok(())
}

// Nos testes
#[test]
fn test_authorized_transfer() {
    let env = Env::default();
    let from = Address::generate(&env);
    let to = Address::generate(&env);

    env.mock_all_auths();  // Mock de toda auth para testes

    let contract = /* configurar */;
    let result = contract.try_transfer(&from, &to, &100);

    assert!(result.is_ok());
}
```

#### Problema: `Storage operation failed`

**Problema**: O contrato não consegue ler/escrever no armazenamento.

**Causas comuns**:

```
- Armazenamento não inicializado
- Tipo de chave de armazenamento errado
- Acessar chaves inexistentes sem fallback
- Problemas de isolamento do contrato
```

**Exemplo**:

```rust
// ❌ Panic se a chave não existir
let balance = env.storage().get(&user_key).unwrap();

// ✅ Valor padrão seguro
let balance = env.storage()
    .get(&user_key)
    .unwrap_or(0);
```

**Depuração**:

```rust
// Adicionar logging de diagnóstico
pub fn get_balance(env: &Env, user: &Address) -> Result<i128, Error> {
    let key = user;

    match env.storage().get(key) {
        Some(balance) => {
            // Chave existe
            Ok(balance)
        }
        None => {
            // Chave não existe, usar padrão
            Ok(0)
        }
    }
}

// Testar operações de armazenamento
#[test]
fn test_storage_operations() {
    let env = Env::default();
    let key = Symbol::new(&env, "balance");

    // Inicialmente vazio
    assert_eq!(env.storage().get(&key), None);

    // Definir valor
    env.storage().set(&key, &100_i128);

    // Agora existe
    assert_eq!(env.storage().get(&key), Some(100));
}
```

---

### Problemas de Testes

#### Problema: Testes falham com `thread panicked`

**Problema**: Panic inesperado no teste, não uma falha de asserção clara.

**Diagnóstico**:

```bash
# Executar com backtrace para mais detalhes
RUST_BACKTRACE=1 cargo test

# Executar teste específico com saída
cargo test test_name -- --nocapture

# Obter mensagem de panic
cargo test 2>&1 | grep "panicked\|thread\|message"
```

**Solução**:

```rust
// ❌ Ruim: Pode causar panic
let balance = env.storage().get(&key).unwrap();

// ✅ Bom: Tratar caso None
let balance = env.storage()
    .get(&key)
    .unwrap_or(0);

// ✅ Melhor: Usar Result
fn get_balance(key: &Symbol) -> Result<i128, Error> {
    env.storage()
        .get(key)
        .ok_or(Error::NotFound)
}
```

#### Problema: `Assertion failed: expected X, found Y`

**Problema**: A asserção do teste não corresponde ao valor esperado.

**Exemplo**:

```rust
// ❌ Asserção falhou
#[test]
fn test_transfer() {
    let env = Env::default();
    // ... configuração ...

    contract.transfer(&amount);
    assert_eq!(get_balance(&env), 100);  // Esperado 100, obtido 50
}
```

**Diagnóstico e solução**:

```rust
// ✅ Adicionar saída de depuração
#[test]
fn test_transfer() {
    let env = Env::default();
    // ... configuração ...

    let initial = get_balance(&env);
    println!("Saldo inicial: {}", initial);

    contract.transfer(&amount);

    let final_balance = get_balance(&env);
    println!("Saldo final: {}", final_balance);

    // Usar asserções mais descritivas
    assert_eq!(
        final_balance,
        initial - amount,
        "O saldo deve diminuir pelo valor da transferência"
    );
}
```

---

## Ferramentas de Desenvolvimento e Técnicas de Depuração

### Ferramentas Essenciais

#### 1. Ferramentas do Cargo

```bash
# Verificar sintaxe e dependências (rápido)
cargo check

# Executar linter e obter sugestões
cargo clippy

# Formatar código
cargo fmt
```

Para mais ferramentas e configurações de depuração, veja o [Guia de Ferramentas de Desenvolvimento](./development-tools.md).
