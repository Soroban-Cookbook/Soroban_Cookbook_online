---
time: 15
sidebar_position: 1.5
title: Ferramentas de Desenvolvimento
description: Visão geral das ferramentas essenciais, extensões de IDE, frameworks de teste e utilitários de monitoramento para desenvolvimento de contratos inteligentes Soroban.
---

# Ferramentas de Desenvolvimento

Este guia cobre as ferramentas que este cookbook realmente usa: o Stellar CLI, rust-analyzer, a toolchain Rust do repositório e o alvo WASM necessário para compilar os exemplos.

Etapas de instalação por SO: [Linux](./setup-linux.md), [macOS](./setup-macos.md), [Windows](./setup-windows.md). Compile com [Build e Compilação](./building-and-compilation.md).

## Toolchain do repositório

Este repositório **não inclui atualmente** um arquivo `rust-toolchain` ou `rust-toolchain.toml`. O GitHub Actions instala **Rust stable** com o alvo `wasm32-unknown-unknown` (`dtolnay/rust-toolchain@stable` em `.github/workflows/ci.yml`). Os crates de exemplo usam **edition 2021** e **soroban-sdk 27.0.3**.

Use a toolchain stable mais recente do rustup. Não adicione um pin de toolchain a menos que os mantenedores adicionem um ao repositório.

## Alvo WASM (`wasm32-unknown-unknown`)

Os exemplos do Cookbook, CI e `scripts/test-examples.sh` compilam para **`wasm32-unknown-unknown`**. Instale e verifique da mesma forma em todos os SOs:

## Stellar CLI

O [Stellar CLI](https://developers.stellar.org/docs/tools/developer-tools/cli/stellar-cli) (`stellar`) é a ferramenta oficial de linha de comando unificada para compilar, testar, implantar e interagir com contratos inteligentes Soroban e a rede Stellar.

### Principais Recursos
- **Inicialização de Projetos**: Crie novos projetos facilmente (`stellar contract init`).
- **Compilação e Otimização**: Compile código Rust em WebAssembly otimizado (`stellar contract build`).
- **Implantação**: Implante contratos em sandbox local, testnet ou mainnet (`stellar contract deploy`).
- **Invocação**: Interaja com contratos implantados diretamente do terminal (`stellar contract invoke`).
- **Gerenciamento de Chaves**: Crie e gerencie pares de chaves e identidades com segurança (`stellar keys generate`, `stellar keys fund`).

```bash
rustup target add wasm32-unknown-unknown
rustup target list --installed
```

`rustup target list --installed` deve incluir `wasm32-unknown-unknown`. O catálogo completo (`rustup target list`) deve mostrar `wasm32-unknown-unknown (installed)`.

```bash
# Compilar o contrato
stellar contract build

# Implantar na Testnet
stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/contract.wasm \
  --source admin \
  --network testnet
```

> [!TIP]
> Para uma tradução completa de comandos lado a lado das ferramentas legadas `soroban-cli`, veja o [Guia de Migração do Stellar CLI](./stellar-cli-migration.md).

## Extensões e Plugins de IDE

## Stellar CLI

O binário atual do CLI é **`stellar`**. O nome mais antigo `soroban` é a mesma linha de produto: **`soroban contract build` agora é `stellar contract build`**.

Instale (corresponde a [Build e Compilação](./building-and-compilation.md)):

### Configurando o rust-analyzer para o alvo WASM

Por padrão, o rust-analyzer analisa seu contrato contra o **alvo nativo do host** (ex: `x86_64-pc-windows-msvc`). Contratos Soroban compilam para `wasm32-unknown-unknown` e tipicamente compilam com restrições no estilo `#![no_std]`, então código perfeitamente válido para um build WASM pode mostrar sublinhados vermelhos falsos, completações ausentes do `soroban_sdk` ou erros espúrios de "importação não resolvida" no editor.

Aponte o rust-analyzer para o alvo WASM para fazer o editor concordar com o compilador.

#### Configurações do workspace VS Code

Adicione isso ao `.vscode/settings.json` **na pasta do projeto do contrato** (não nas suas configurações de usuário — o alvo é por projeto):

```json
{
  "rust-analyzer.cargo.target": "wasm32-unknown-unknown",
  "rust-analyzer.cfg.setTest": false
}
```

O que cada configuração faz:

| Configuração | Efeito |
|---------|--------|
| `rust-analyzer.cargo.target` | Faz o rust-analyzer executar `cargo metadata`/`cargo check` contra `wasm32-unknown-unknown`, para que o modelo de código corresponda ao build real. |
| `rust-analyzer.cfg.setTest` | Padrão `true`, que habilita `cfg(test)` para crates locais. Os testes Soroban rodam no alvo **nativo** (via `cargo test`), então deixar isso ativo enquanto aponta para WASM pode produzir análise contraditória. Defina como `false` a menos que você dependa do destaque `#[cfg(test)]` no editor. |

Após salvar, execute **Developer: Reload Window** (ou use a ação "Reload" na barra de status do rust-analyzer) para que o servidor pegue o novo alvo.

#### Mantendo `cargo test` no alvo nativo

`rust-analyzer.cargo.target` afeta apenas o editor. Seus próprios comandos permanecem inalterados:

```bash
# Editor e builds concordam com WASM
cargo build --target wasm32-unknown-unknown --release

# Testes ainda compilam e rodam nativamente (loop de feedback rápido)
cargo test
```

Para tornar o alvo o padrão para toda invocação do cargo no projeto (incluindo `cargo build` sem flags), fixe-o em `.cargo/config.toml` na raiz do projeto:

```toml
[build]
target = "wasm32-unknown-unknown"
```

Com isso, `rust-analyzer.cargo.target` se torna redundante para o cargo em si, mas manter a configuração do editor ainda é recomendado para que rust-analyzer e cargo nunca discordem.

A variável de ambiente equivalente, útil em CI ou shells:

```bash
export CARGO_BUILD_TARGET=wasm32-unknown-unknown   # Linux/macOS
setx CARGO_BUILD_TARGET wasm32-unknown-unknown     # Windows (depois reabra o shell)
```

#### Notas por plataforma

O triple de alvo e as configurações são idênticos em todas as plataformas; apenas a invocação do rustup e os pré-requisitos da toolchain diferem:

| Plataforma | Instalar o alvo | Notas |
|----------|--------------------|-------|
| Linux | `rustup target add wasm32-unknown-unknown` | Nenhum linker extra necessário para `cargo check`/rust-analyzer; o linking WASM é feito pelo rust-lld. |
| macOS (Intel e Apple Silicon) | `rustup target add wasm32-unknown-unknown` | Igual ao Linux. No Apple Silicon o triple do *host* é `aarch64-apple-darwin` — isso não afeta o alvo WASM. |
| Windows | `rustup target add wasm32-unknown-unknown` | Funciona com as toolchains host `x86_64-pc-windows-msvc` e `gnu`. Nenhuma instalação de linker específica para WASM é necessária. |

Verifique se o alvo está instalado:

```bash
rustup target list --installed | grep wasm32-unknown-unknown
# ou no Windows PowerShell:
rustup target list --installed | Select-String wasm32-unknown-unknown
```

#### Verificando a correção

1. Abra um arquivo de contrato que anteriormente mostrava erros falsos (ex: um usando derives `soroban_sdk::contracttype`).
2. Verifique o painel de saída do rust-analyzer (**View → Output → rust-analyzer**): a invocação `cargo metadata` deve incluir `--target wasm32-unknown-unknown`.
3. Sublinhados em código `soroban_sdk` válido devem desaparecer; completações para tipos do SDK devem resolver.

Se os erros persistirem, confirme que o alvo está instalado (tabela acima) e que `.vscode/settings.json` está na **raiz do workspace** que o VS Code abriu — o rust-analyzer lê configurações da pasta aberta, não de uma subpasta.

## Ferramentas de Depuração

```bash
cargo install --locked stellar-cli --features opt
stellar --version
```

### Comandos principais usados neste cookbook
- **Cargo Toolchain**: Use `cargo check` e `cargo clippy` para detectar erros de sintaxe e lógica cedo.
- **Stellar CLI Inspect**: Use `stellar contract inspect` para visualizar metadados do contrato, funções e especificações de armazenamento.
- **Logs Detalhados**: Adicione o flag `--verbose` durante invocações do CLI para obter logs estendidos e stack traces.

- **Inicialização de projeto**: `stellar contract init`
- **Compilação**: `stellar contract build` (otimiza WASM por padrão; `--package` e `--out-dir` são suportados)
- **Interface**: `stellar contract info interface` (`stellar contract inspect` está obsoleto)
- **Implantação / invocação**: `stellar contract deploy`, `stellar contract invoke`

**Exemplo de uso** (crate Hello World do cookbook):

```bash
cd examples
stellar contract build --package hello-world
stellar contract info interface \
  --wasm target/wasm32-unknown-unknown/release/hello_world.wasm
```

Não coloque chaves privadas ou frases seed em exemplos do CLI ou neste repositório.

Referência oficial de instalação: [Instalar o Stellar CLI](https://developers.stellar.org/docs/build/smart-contracts/getting-started/setup#install-the-stellar-cli).

## rust-analyzer

[rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer) é o servidor de linguagem para Rust. É **essencial** para editar os exemplos do cookbook.

O **workspace** Cargo deste repositório é `examples/Cargo.toml`, não a raiz do git. Se você abrir o cookbook inteiro no VS Code, vincule esse workspace:

```json
{
  "rust-analyzer.linkedProjects": ["examples/Cargo.toml"]
}
```

Confirme que `soroban_sdk` resolve (sem erros `can't find crate`), depois execute:

```bash
cd examples
cargo test --package hello-world
```

| Extensão | Propósito | Recomendação |
|-----------|---------|----------------|
| [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer) | Completação, linting, ir para definição | **Essencial** |
| [CodeLLDB](https://marketplace.visualstudio.com/items?itemName=vadimcn.vscode-lldb) | Depuração nativa para Rust | Altamente recomendado |
| [Even Better TOML](https://marketplace.visualstudio.com/items?itemName=tamasfe.even-better-toml) | Destaque de sintaxe para `Cargo.toml` | Recomendado |
| [Error Lens](https://marketplace.visualstudio.com/items?itemName=usernamehw.errorlens) | Erros e avisos inline | Recomendado |

Se o rust-analyzer não iniciar: verifique `which rustc` / `which cargo` no terminal do editor, depois `"terminal.integrated.inheritEnv": true` no VS Code.

- **Stellar CLI**: Como mencionado acima, a ferramenta principal para implantar em qualquer rede.
- **Stellar Laboratory**: O [Stellar Laboratory](https://laboratory.stellar.org/) é uma ferramenta web para criar, assinar e enviar transações na rede Stellar. É excelente para testes manuais e interação com a rede.
- **Freighter Wallet**: Para dApps baseados em navegador, o [Freighter](https://www.freighter.app/) é uma extensão de carteira não custodial que permite aos usuários assinar transações de implantação ou invocação com segurança.

## Ferramentas de depuração

- **Cargo**: `cargo check`, `cargo clippy`, `cargo test`
- **Interface do contrato**: `stellar contract info interface --wasm <path>`
- **CLI verboso**: `--verbose` nos comandos do Stellar CLI ao diagnosticar falhas de rede ou build

Veja o [Guia de Depuração](./debugging.md).

## Frameworks de teste

O Soroban usa testes Rust padrão. Os crates do Cookbook colocam testes em `src/lib.rs` (ou `src/test.rs`) sob `#[cfg(test)]`. Os testes do Hello World são `test_default_greeting` e `test_custom_greeting` em [`examples/hello-world/src/lib.rs`](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/blob/main/examples/hello-world/src/lib.rs).

| Tarefa | Ferramenta Recomendada | Alternativa |
|------|------------------|-------------|
| **Edição de Código** | VS Code + rust-analyzer | IntelliJ Rust |
| **Compilação** | Cargo / Stellar CLI | - |
| **Testes Locais** | Cargo Test | Rede Sandbox Local |
| **Implantação** | Stellar CLI | Stellar Laboratory |
| **Monitoramento** | Stellar Expert | Scripts RPC Personalizados |

```bash
cd examples
cargo test --package hello-world
```

Veja o [Guia de Testes de Contratos](./contract-testing.md).

## Implantação e monitoramento

- **Stellar CLI** — implante e invoque após validação na [testnet](./deploy-testnet.md). A mainnet requer o [checklist de segurança](./deploy-mainnet.md#leitura-obrigatória--checklist-de-segurança).
- **Stellar Laboratory** — [laboratory.stellar.org](https://laboratory.stellar.org/)
- **Freighter** — [freighter.app](https://www.freighter.app/)
- **Stellar Expert** — [stellar.expert](https://stellar.expert/)
- **Stellar RPC** — [Documentação RPC](https://developers.stellar.org/docs/data/rpc/api-reference)

## Recomendações rápidas

| Tarefa | Ferramenta recomendada |
|------|------------------|
| **Edição de código** | VS Code + rust-analyzer (`examples/Cargo.toml`) |
| **Compilação** | `stellar contract build` ou `cargo build --target wasm32-unknown-unknown --release` |
| **Testes locais** | `cargo test` |
| **Implantação** | Stellar CLI (testnet primeiro) |
| **Monitoramento** | Stellar Expert |

### Próximos passos

- [Configuração do Ambiente](./setup)
- [Seu Primeiro Contrato](./first-contract.md)
- [Build e Compilação](./building-and-compilation.md)
