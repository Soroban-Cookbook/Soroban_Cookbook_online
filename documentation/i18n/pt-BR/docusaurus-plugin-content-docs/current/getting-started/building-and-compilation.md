---
time: 20
title: Build e Compilação
description: Um guia completo para compilar contratos inteligentes Soroban — do código-fonte ao artefato WebAssembly, incluindo flags, estratégias de otimização e correção de erros comuns de build.
sidebar_position: 4
---

Este guia percorre o pipeline completo de compilação para contratos Soroban: do código-fonte Rust a um artefato WebAssembly (WASM) implantável. Você aprenderá como cada etapa de build funciona, como controlar flags de build para saída de debug versus release, e como diagnosticar erros comuns de compilação.

Etapas de instalação específicas por SO, rust-analyzer e checklists do alvo WASM estão nos guias de [Configuração do Ambiente](./setup): [Linux](./setup-linux.md), [macOS](./setup-macos.md), [Windows](./setup-windows.md).

## Toolchain do repositório

Este cookbook **não inclui atualmente** um pin `rust-toolchain` ou `rust-toolchain.toml` na raiz do repositório. O CI instala **Rust stable** e o alvo `wasm32-unknown-unknown` via `dtolnay/rust-toolchain@stable` em [`.github/workflows/ci.yml`](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/blob/main/.github/workflows/ci.yml). Os crates de exemplo usam **Rust edition 2021** e **soroban-sdk 27.0.3** (veja `examples/hello-world/Cargo.toml`).

Use a toolchain **stable** mais recente do rustup ao contribuir. Não invente um pin diferente a menos que o repositório adicione um arquivo de toolchain.

## Pré-requisitos

Antes de compilar, certifique-se de ter o seguinte instalado:

- **Rust** (toolchain stable) — [instale via rustup](https://www.rust-lang.org/tools/install)
- **alvo wasm32-unknown-unknown** — exigido pelos exemplos deste repositório, CI e `scripts/test-examples.sh`
- **Stellar CLI** (`stellar`) — usado para invocar o pipeline de build do contrato

```bash
# Adicionar o alvo de compilação WASM usado por este repositório
rustup target add wasm32-unknown-unknown

# Instalar o Stellar CLI (requer Cargo)
cargo install --locked stellar-cli --features opt
```

Verifique a instalação (imprima as versões que você realmente tem; não trate os comentários como um pin obrigatório):

```bash
rustc --version
stellar --version
rustup target list --installed
```

`rustup target list --installed` deve incluir `wasm32-unknown-unknown`. Você também pode inspecionar o catálogo completo:

```bash
rustup target list
```

Procure por `wasm32-unknown-unknown (installed)`.

O binário atual do Stellar CLI é `stellar`. O CLI `soroban` mais antigo é a mesma linha de produto: **`soroban contract build` agora é `stellar contract build`**. Use `stellar` para todo trabalho novo. Algumas versões mais recentes do CLI podem usar um alvo WASM diferente por padrão (por exemplo `wasm32v1-none`); **o CI e os exemplos deste cookbook compilam para `wasm32-unknown-unknown`**. Ao compilar crates do cookbook com Cargo, passe esse alvo explicitamente como mostrado abaixo.

## Como funciona a compilação Soroban

Um contrato Soroban passa por três estágios antes de estar pronto para implantação:

```
Fonte Rust (.rs)
      │
      ▼  cargo build --target wasm32-unknown-unknown --release
Artefato WASM bruto (target/.../release/*.wasm)
      │
      ▼  stellar contract build   (cargo + otimização WASM por padrão)
WASM Otimizado (*.wasm no diretório target do cargo, copiado se --out-dir for definido)
      │
      ▼  stellar contract deploy
Contrato implantado (on-chain)
```

`stellar contract build` compila crates com `crate-type = ["cdylib"]` para o alvo WASM e **otimiza o WASM gerado por padrão**. Os comandos antigos `stellar contract optimize` / `soroban contract optimize` estão obsoletos na ajuda atual do Stellar CLI; prefira `stellar contract build` (passe `--optimize=false` apenas quando precisar de uma iteração mais rápida sem otimização).

## Compilando com o Stellar CLI (recomendado)

A maneira mais simples de compilar um contrato é com o comando `stellar contract build` de dentro do diretório do projeto:

```bash
cd my-contract
stellar contract build
```

Este comando (da ajuda atual do Stellar CLI):

1. Compila crates referenciados pelo `Cargo.toml` que têm `cdylib` como seu crate-type.
2. Usa o perfil **release** a menos que você passe `--profile`.
3. Otimiza o WASM gerado por padrão (`--optimize` padrão é `true`).
4. Escreve artefatos no diretório target do Cargo. Com `--out-dir`, também copia os arquivos WASM para lá.

Para este repositório, o workspace de exemplos fica em `examples/`. Compile o Hello World com:

```bash
cd examples
stellar contract build --package hello-world
```

O caminho do artefato produzido pelo Cargo usado pelos testes deste repositório é:

```
examples/target/wasm32-unknown-unknown/release/hello_world.wasm
```

### Especificando o diretório de saída

```bash
stellar contract build --out-dir ./artifacts
```

`--out-dir` copia arquivos WASM para o diretório fornecido **além do** diretório target do Cargo.

### Compilando um contrato específico em um workspace

Em um workspace Cargo com múltiplos contratos, compile apenas um pacote:

```bash
stellar contract build --package hello-world
```

Se `--package` for omitido, o CLI compila todos os crates `cdylib` no workspace. Outras flags úteis da ajuda atual do CLI: `--manifest-path`, `--profile`, `--locked`, `--features`, `--all-features`, `--no-default-features`, `--print-commands-only`.

## Compilando com Cargo diretamente

Você também pode invocar `cargo` diretamente, o que lhe dá mais controle sobre flags individuais.

### Build de release

```bash
cargo build \
  --target wasm32-unknown-unknown \
  --release
```

O arquivo WASM é escrito em:

```
target/wasm32-unknown-unknown/release/<nome-do-crate>.wasm
```

### Build de debug

Um build de debug pula otimizações e retém símbolos de debug. Isso é útil quando você precisa de mensagens de panic mais detalhadas ou quer iteração mais rápida:

```bash
cargo build --target wasm32-unknown-unknown
```

> **Nota:** Builds de debug produzem binários significativamente maiores e não são adequados para implantação. Use-os apenas para investigação local.

### Verificando o tamanho do artefato

```bash
ls -lh target/wasm32-unknown-unknown/release/*.wasm
```

Um contrato bem otimizado tem tipicamente 10–200 KB. Se seu binário for inesperadamente grande, veja a seção [reduzindo o tamanho do binário](#reduzindo-o-tamanho-do-binário) abaixo.

## Flags úteis do compilador

### `RUSTFLAGS`

Defina flags extras do compilador através da variável de ambiente `RUSTFLAGS`:

```bash
# Habilitar link-time optimisation (LTO) explicitamente
RUSTFLAGS="-C lto=fat" cargo build --target wasm32-unknown-unknown --release

# Mostrar todas as opções de codegen
RUSTFLAGS="--print codegen-units" cargo build --target wasm32-unknown-unknown --release
```

### Configurações de perfil do Cargo

Você pode ajustar o perfil de release no `Cargo.toml`. As configurações abaixo são a linha de base recomendada para contratos Soroban:

```toml
[profile.release]
opt-level = "z"        # otimizar para tamanho do binário
overflow-checks = true # panic em overflow de inteiro
debug = 0              # remover informações DWARF
strip = "symbols"      # remover tabela de símbolos
debug-assertions = false
panic = "abort"        # handler de panic menor
codegen-units = 1      # melhor otimização inter-procedural
lto = true             # link-time optimisation completo
```

`opt-level = "z"` visa o menor binário possível. Use `opt-level = 3` se você estiver perfilando código intensivo em CPU e precisar de velocidade máxima em detrimento do tamanho.

### Habilitando features

```bash
# Compilar com uma feature específica habilitada
cargo build --target wasm32-unknown-unknown --release --features my-feature

# Compilar com todas as features habilitadas
cargo build --target wasm32-unknown-unknown --release --all-features
```

## Otimizando o binário WASM

O Stellar CLI atual **otimiza durante `stellar contract build` por padrão**. Pule isso apenas para iteração local rápida:

```bash
stellar contract build --optimize=false
```

`stellar contract optimize` ainda existe na ajuda do CLI mas está **obsoleto** em favor de `build --optimize`. Se você compilou apenas com Cargo (sem `stellar contract build`), ainda pode executar:

```bash
stellar contract optimize \
  --wasm target/wasm32-unknown-unknown/release/hello_world.wasm
```

Isso escreve um `*.optimized.wasm` irmão ao usar o comando obsoleto. Prefira implantar o artefato produzido por `stellar contract build`.

## Estrutura de saída

Após um build bem-sucedido, o diretório do projeto fica assim:

```
my-contract/
├── Cargo.toml
├── Cargo.lock
├── src/
│   └── lib.rs
└── target/
    └── wasm32-unknown-unknown/
        └── release/
            ├── hello_world.wasm               ← WASM do contrato (otimizado quando compilado com stellar contract build)
            └── ...                            ← arquivos de linker / debug
```

## Inspecionando o contrato compilado

Antes de implantar, inspecione a interface do contrato para confirmar que o ABI está correto:

```bash
stellar contract info interface \
  --wasm target/wasm32-unknown-unknown/release/hello_world.wasm
```

`stellar contract inspect` ainda existe mas está **obsoleto** na ajuda atual do CLI; use `stellar contract info` (`interface`, `meta`, `hash` e subcomandos relacionados).

Exemplo de interface para o crate Hello World deste repositório:

```
hello() -> String
set_message(message: String)
```

## Reduzindo o tamanho do binário

Se seu contrato for maior do que o esperado, tente estas técnicas em ordem:

| Técnica                           | Como                                 |
| --------------------------------- | ------------------------------------ |
| `opt-level = "z"`                 | Definir em `[profile.release]`       |
| `lto = true`                      | Definir em `[profile.release]`       |
| `codegen-units = 1`               | Definir em `[profile.release]`       |
| `strip = "symbols"`               | Definir em `[profile.release]`       |
| `panic = "abort"`                 | Remove formatação dos panics         |
| Remover dependências não usadas   | Auditar `Cargo.toml` com `cargo tree`|
| Minimizar `std` / usar `#![no_std]` | Reduz sobrecarga de runtime        |
| Executar `stellar contract build` | Otimiza WASM por padrão              |

## Erros comuns de build e correção

### `error[E0463]: can't find crate for 'std'`

**Causa:** Tentando compilar um crate `#![no_std]` com um alvo que não tem `std`. Geralmente significa que o alvo WASM não está instalado.

**Correção:**

```bash
rustup target add wasm32-unknown-unknown
```

---

### `error: failed to get 'soroban-sdk' as a dependency`

**Causa:** Problema de rede ou especificador de versão incorreto.

**Correção:**

```bash
# Atualizar o registro
cargo update

# Verificar o nome e versão do crate em crates.io
cargo search soroban-sdk
```

Certifique-se de que seu `Cargo.toml` especifica uma versão compatível do SDK, por exemplo:

```toml
[dependencies]
soroban-sdk = "27.0.3"
```

---

### `WASM binary too large` / implantação rejeita o arquivo

**Causa:** O binário excede os limites de tamanho on-chain (atualmente 64 KB para o artefato comprimido).

**Correção:** Aplique as configurações de otimização na tabela [reduzindo o tamanho do binário](#reduzindo-o-tamanho-do-binário) acima, depois execute novamente `stellar contract build`.

---

### `error: linker 'cc' not found`

**Causa:** Um linker C não está no PATH do sistema. Isso é comum em imagens CI mínimas.

**Correção (Debian/Ubuntu):**

```bash
sudo apt-get install -y build-essential
```

**Correção (macOS):**

```bash
xcode-select --install
```

---

### `overflow` ou `attempt to add with overflow` em tempo de execução

**Causa:** O contrato realiza aritmética sem verificação e `overflow-checks = false` foi definido.

**Correção:** Adicione `overflow-checks = true` em `[profile.release]` no `Cargo.toml` para converter overflows em panics em vez de wraparound silencioso.

---

### `error[E0277]: the trait bound 'T: IntoVal<Env, Val>' is not satisfied`

**Causa:** Um tipo usado como argumento de função de contrato ou valor de retorno não implementa os traits de serialização do SDK Soroban.

**Correção:** Derive os traits necessários:

```rust
use soroban_sdk::contracttype;

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct MyStruct {
    pub field: u32,
}
```

---

### Build trava ou demora muito

**Causa:** LTO completo (`lto = true`) com muitas dependências pode ser lento.

**Correção para desenvolvimento:** Crie um perfil `dev` separado que pule o LTO:

```toml
[profile.dev]
opt-level = 0
lto = false
codegen-units = 16
```

Então execute `cargo build` (sem `--release`) para iteração rápida.

---

### `cargo test` passa mas `stellar contract build` falha

**Causa:** Os testes compilam contra o alvo nativo (`x86_64` ou `aarch64`) enquanto `stellar contract build` compila para `wasm32-unknown-unknown`. Alguns crates não são compatíveis com WASM.

**Correção:** Identifique crates problemáticos com `cargo tree --target wasm32-unknown-unknown` e coloque-os atrás de `#[cfg(test)]` ou uma feature do Cargo.

## Exemplo completo de fluxo de build

```bash
# 1. Neste repositório, use o crate canônico Hello World
cd examples

# 2. Compilar o pacote hello-world
stellar contract build --package hello-world

# 3. Verificar o artefato (diretório target do workspace)
ls -lh target/wasm32-unknown-unknown/release/hello_world.wasm

# 4. Inspecionar o ABI
stellar contract info interface \
  --wasm target/wasm32-unknown-unknown/release/hello_world.wasm

# 5. Executar testes unitários (alvo nativo — loop de feedback rápido)
cargo test --package hello-world

# Opcional: criar um novo projeto vazio (não o crate do cookbook)
# stellar contract init my-counter
```

Implante apenas após os testes passarem. As etapas para testnet estão em [Implantar na Testnet](/docs/getting-started/deploy-testnet). Não coloque chaves privadas ou frases seed nesses comandos ou no repositório.

## Checklist de build

- [ ] Rust stable via rustup (`rustc --version`) — este repositório não tem `rust-toolchain.toml`
- [ ] Alvo `wasm32-unknown-unknown` instalado (`rustup target list --installed`)
- [ ] Stellar CLI instalado (`stellar --version`) — não o nome binário legado `soroban`
- [ ] `[profile.release]` configurado com configurações de tamanho e segurança
- [ ] `cargo test` passa no alvo nativo
- [ ] `stellar contract build` completa sem erros
- [ ] Tamanho do artefato está dentro dos limites on-chain após otimização
- [ ] ABI inspecionado com `stellar contract info interface` e corresponde ao crate
- [ ] Artefato validado na testnet antes de qualquer tentativa na mainnet

## Próximos passos

- [Configuração do Ambiente](/docs/getting-started/setup) — toolchains Linux, macOS e Windows, alvo WASM, rust-analyzer
- [Ferramentas de Desenvolvimento](./development-tools) — Stellar CLI, rust-analyzer, toolchain do repositório
- [Seu Primeiro Contrato](/docs/getting-started/first-contract) — passo a passo do crate Hello World
- [Testes e Simulação Local](/docs/getting-started/local-testing-and-simulation) — teste antes de implantar
- [Implantar na Testnet](/docs/getting-started/deploy-testnet) — coloque seu contrato compilado na rede
- [Interação com Contratos](/docs/getting-started/contract-interaction) — invoque funções em um contrato implantado
- [Gerenciamento de Gas e Recursos](/docs/concepts/gas-and-resources) — entenda e otimize custos on-chain
- [Playbook de Otimização](/docs/patterns/optimization-playbook) — padrões avançados de tamanho e desempenho

## Recursos adicionais

- [Referência do Soroban CLI](https://developers.stellar.org/docs/build/smart-contracts/getting-started/setup#install-the-stellar-cli)
- [Perfis do Cargo](https://doc.rust-lang.org/cargo/reference/profiles.html)
- [wasm-opt — Binaryen](https://github.com/WebAssembly/binaryen)
- [Soroban SDK no docs.rs](https://docs.rs/soroban-sdk/latest)
