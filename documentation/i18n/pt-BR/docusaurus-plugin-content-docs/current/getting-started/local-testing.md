---
time: 15
sidebar_position: 5.6
keywords:
  - soroban local testing
  - stellar contract invoke
  - stellar simulate
  - ledger snapshot
  - soroban debugging
title: Testes e Simulação Local
description: Esta página foi movida para o guia canônico de testes locais e redireciona para o fluxo de trabalho de simulação compartilhado.
image: /img/soroban-social-card.png
---

# Testes e Simulação Local

Este guia foca em loops de feedback local rápidos usando `stellar contract invoke`, `--simulate` e snapshots de ledger reutilizáveis.

Para fluxos de trabalho de solução de problemas mais amplos, continue com o [Guia de Depuração](./debugging.md) ou veja o [Guia de Migração do Stellar CLI](./stellar-cli-migration.md).

> **Qual rede?** Veja a matriz de [Redes Stellar](./networks.md) para a
> URL RPC, frase de rede e friendbot de cada rede.

Esta página foi movida para o guia canônico de testes e simulação local de contratos.

Use o guia atualizado aqui:

- [Testes e Simulação Local](./local-testing-and-simulation.md)

A simulação local ajuda você a validar o comportamento do contrato antes do envio para a rede:

- Sem latência da testnet
- Sem consumo de taxas
- Reprodução determinística para casos extremos

## Compilar seu artefato de contrato

Compile o contrato antes da invocação local:

```bash
stellar contract build
```

Localização esperada do artefato (exemplo):

```text
target/wasm32-unknown-unknown/release/<contract>.optimized.wasm
```

## Invocar localmente com `stellar contract invoke`

Use a invocação local para executar funções contra um ledger sandbox:

```bash
stellar contract invoke \
  --wasm target/wasm32-unknown-unknown/release/counter.optimized.wasm \
  -- \
  increment
```

Para contratos implantados, invoque pelo contract id:

```bash
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$SOURCE_ACCOUNT" \
  --network testnet \
  -- \
  get_count
```

## Execução de preflight com `--simulate`

Use `--simulate` para visualizar a execução, inspecionar diagnósticos e detectar falhas antes de enviar uma transação.

```bash
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$SOURCE_ACCOUNT" \
  --network testnet \
  --simulate \
  -- \
  increment
```

Use a simulação quando precisar:

- Validar caminhos de auth e codificação de argumentos
- Estimar o uso de recursos antes do envio
- Inspecionar o resultado esperado e razões de falha

## Trabalhando com snapshots de ledger

Os snapshots de ledger permitem que você reproduza o mesmo estado repetidamente, o que é ideal para depuração de regressão.

### Fluxo de trabalho de snapshot

1. Crie ou identifique um estado de ledger conhecido como bom.
2. Exporte ou armazene esse snapshot de estado em seu diretório de fixtures de teste.
3. Re-execute comandos de invocação/simulação local contra o mesmo snapshot.
4. Compare saídas antes e depois de mudanças de código.

### Estratégia prática de snapshot

- Mantenha um snapshot de linha de base por área de feature (auth, armazenamento, transferências).
- Nomeie snapshots com intenção de cenário, por exemplo `snapshot-transfer-underflow.json`.
- Combine cada snapshot com um pequeno script de comando que reproduz o problema.

## Loop de comando sugerido

```bash
# 1) Compilar
stellar contract build

# 2) Simular caminho de escrita
stellar contract invoke --id "$CONTRACT_ID" --source "$SOURCE_ACCOUNT" --network testnet --simulate -- increment

# 3) Invocar localmente para verificações rápidas de estado
stellar contract invoke --wasm target/wasm32-unknown-unknown/release/counter.optimized.wasm -- get
```

Quando uma falha aparecer, mude para o [Guia de Depuração](./debugging.md) para padrões de isolamento de causa raiz.
A página canônica cobre o fluxo de trabalho local completo, incluindo `cargo test`, invocação em sandbox local e loops de depuração rápidos antes da implantação na testnet.
