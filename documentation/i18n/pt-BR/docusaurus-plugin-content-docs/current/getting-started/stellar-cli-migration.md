---
time: 15
sidebar_position: 1.8
title: Guia de Migração do Stellar CLI vs Soroban CLI Legado
description: Mapeamento completo de comandos e guia de migração do soroban-cli legado (soroban) para o stellar-cli unificado (stellar).
keywords:
  - stellar cli
  - soroban cli
  - cli migration
  - stellar contract
  - soroban command mapping
  - stellar-cli vs soroban-cli
image: /img/soroban-social-card.png
---

# Stellar CLI vs Soroban CLI Legado

Este guia fornece uma visão geral abrangente de migração e tabela de mapeamento de comandos entre o histórico **`soroban-cli`** (invocado como `soroban`) e o atual e oficial **`stellar-cli`** (invocado como `stellar`).

---

## Contexto e Unificação

Durante os primeiros lançamentos da testnet do Soroban, as ferramentas de contratos inteligentes eram distribuídas em um crate standalone chamado `soroban-cli` fornecendo o binário `soroban`.

Para unificar as operações de contratos inteligentes e de rede clássica sob uma única toolchain coesa para desenvolvedores, a Stellar Development Foundation renomeou e expandiu o pacote para **`stellar-cli`**, acessado via o binário **`stellar`**.

```bash
# Instalação atual e recomendada
cargo install --locked stellar-cli --features opt
```

> [!NOTE]
> Todos os guias e exemplos do Soroban Cookbook padronizam no binário `stellar`. Se você encontrar documentação ou scripts mais antigos referenciando `soroban`, use a tabela de mapeamento abaixo para encontrar o equivalente moderno exato.

---

## Tabela de Mapeamento de Comandos

| Categoria | Comando `soroban` Legado | Comando `stellar` Moderno | Descrição / Notas |
| :--- | :--- | :--- | :--- |
| **Instalação** | `cargo install --locked soroban-cli` | `cargo install --locked stellar-cli --features opt` | Instala o CLI com suporte a otimização Wasm |
| **Versão** | `soroban --version` | `stellar --version` | Exibe a versão do CLI instalado e hash do commit |
| **Ajuda e Docs** | `soroban contract --help` | `stellar contract --help` | Exibe uso do comando e subcomandos disponíveis |
| **Init do Projeto** | `soroban contract init <name>` | `stellar contract init <name>` | Cria um novo workspace de contrato inteligente |
| **Build do Contrato** | `soroban contract build` | `stellar contract build` | Compila código Rust em binário `.wasm` otimizado |
| **Otimizar Contrato** | `soroban contract optimize ...` | `stellar contract optimize ...` | Executa passes `wasm-opt` para reduzir tamanho do bytecode |
| **Gerar Par de Chaves** | `soroban keys generate --global <name>` | `stellar keys generate --global <name>` | Gera e protege um novo par de chaves pública/secreta |
| **Listar Pares de Chaves** | `soroban keys list` / `soroban keys ls` | `stellar keys ls` | Lista todas as identidades armazenadas localmente |
| **Mostrar Chave Pública** | `soroban keys show <name>` | `stellar keys address <name>` | Exibe o endereço Stellar `G...` para uma identidade |
| **Financiar Conta** | `soroban config identity fund <name> ...` | `stellar keys fund <name> --network testnet` | Usa o Friendbot para financiar conta testnet/futurenet |
| **Adicionar Rede** | `soroban network add --name testnet ...` | `stellar network add --global testnet ...` | Configura endpoint RPC e frase de rede |
| **Listar Redes** | `soroban network ls` | `stellar network ls` | Exibe todos os endpoints de rede configurados |
| **Implantar Contrato** | `soroban contract deploy --wasm <file> ...` | `stellar contract deploy --wasm <file> ...` | Implanta bytecode Wasm e retorna Contract ID (`C...`) |
| **Instalar Bytecode** | `soroban contract install --wasm <file> ...` | `stellar contract install --wasm <file> ...` | Faz upload do bytecode Wasm sem inicializar instância |
| **Invocar Função** | `soroban contract invoke --id <id> -- <fn>` | `stellar contract invoke --id <id> -- <fn>` | Invoca um método público do contrato |
| **Simular Execução** | `soroban contract invoke ... --simulate` | `stellar contract invoke ... --simulate` | Realiza simulação dry-run sem enviar tx |
| **Sandbox Local** | `soroban contract invoke --wasm <file> ...` | `stellar contract invoke --wasm <file> ...` | Executa contrato em sandbox local sem rede |
| **Inspecionar Contrato** | `soroban contract inspect --id <id>` | `stellar contract inspect --id <id>` | Inspeciona funções, tipos e metadados do contrato |
| **Ler Info do Contrato** | `soroban contract info --id <id>` | `stellar contract info --id <id>` | Busca hash do bytecode on-chain e metadados |
| **Buscar Eventos** | `soroban events --id <id> ...` | `stellar events --id <id> ...` | Transmite ou consulta logs de eventos do contrato |
| **Gerenciar Snapshots** | `soroban snapshot ...` | `stellar snapshot ...` | Exporta/importa snapshots de ledger local |

---

## Comparações Detalhadas de Comandos

### 1. Inicialização e Compilação do Projeto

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

O arquivo Wasm de saída é gerado em `target/wasm32-unknown-unknown/release/my_token.wasm`.

---

### 2. Gerenciamento de Identidade e Financiamento na Testnet

#### Legado:
```bash
soroban keys generate --global alice
soroban config identity fund alice --network testnet
soroban account balance --account alice --network testnet
```

#### Moderno (`stellar`):
```bash
# Gerar par de chaves
stellar keys generate --global alice

# Financiar com o Friendbot da testnet
stellar keys fund alice --network testnet

# Inspecionar endereço público
stellar keys address alice
```

---

### 3. Implantando e Interagindo com Contratos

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

## Etapas de Migração para Desenvolvedores

Se você está atualizando uma máquina de desenvolvimento existente do `soroban-cli` legado para o `stellar-cli`:

1. **Desinstalar o `soroban-cli` legado** (opcional, para evitar confusão):
   ```bash
   cargo uninstall soroban-cli
   ```

2. **Instalar o `stellar-cli` atual**:
   ```bash
   cargo install --locked stellar-cli --features opt
   ```

3. **Verificar a instalação**:
   ```bash
   stellar --version
   ```

4. **Adicionar um Alias de Shell (Opcional)**:
   Se você tem scripts legados ou memória muscular usando `soroban`, pode criar um alias de `soroban` para `stellar` no seu perfil de shell (`~/.zshrc`, `~/.bashrc` ou PowerShell `$PROFILE`):
   ```bash
   alias soroban='stellar'
   ```

---

## Perguntas Frequentes

### O `soroban-cli` ainda é mantido?
Não. O `soroban-cli` está obsoleto em favor do `stellar-cli`. Todos os novos recursos, atualizações de segurança, correções de protocolo e melhorias de desempenho são lançados exclusivamente no `stellar-cli`.

### Minhas identidades e configurações de rede existentes são transferidas?
Sim. Ambos os CLIs armazenam identidades e configurações de rede em locais de configuração padrão da plataforma (`~/.config/soroban` ou `~/.config/stellar`). O `stellar-cli` lê automaticamente identidades existentes geradas com ferramentas anteriores.

### O que `--features opt` faz durante a instalação?
O flag `--features opt` incorpora o `wasm-opt` (via binaryen) diretamente no `stellar-cli`, permitindo que `stellar contract build` e `stellar contract optimize` reduzam automaticamente o bytecode do seu contrato ao tamanho mínimo de gas sem exigir instalações manuais de toolchain C++.

---

## Documentação Relacionada

- [Configuração do Ambiente](./setup) — guia completo de configuração para todas as plataformas
- [Build e Compilação](./building-and-compilation.md) — otimização avançada de Wasm
- [Implantar na Testnet](./deploy-testnet.md) — passo a passo completo de implantação
- [Interação com Contratos](./contract-interaction.md) — padrões de invocação via CLI e SDK
