---
time: 20
sidebar_position: 7
title: Implantar na Testnet
description: Implante contratos inteligentes Soroban na testnet da Stellar para validação, testes e verificação em ambiente real antes da implantação na mainnet.
---

# Implantar na Testnet

Implante seu contrato Soroban na testnet da Stellar para validação em um ambiente de rede real. Este guia cobre o fluxo de trabalho completo desde a compilação do artefato do contrato até a verificação.

## Pré-requisitos

Antes de implantar, certifique-se de ter:

- **Stellar CLI** - Instalado (`stellar --version`)
- **Artefato WASM compilado** - De `stellar contract build`
- **Conta testnet** - Com XLM de testnet para taxas de transação
- **Acesso à rede** - À testnet RPC da Stellar

---

## Passo 1: Preparar seu Contrato

### Compilar seu Contrato

Primeiro, compile seu contrato em um artefato WebAssembly otimizado:

```bash
cd my-first-contract
stellar contract build
```

Saída esperada:

```
Compiling my-first-contract v0.1.0
Finished release [optimized] target(s) in 2.34s
```

O arquivo WASM compilado está localizado em:

```
target/wasm32-unknown-unknown/release/my_first_contract.wasm
```

### Verificar o Build

Verifique se o arquivo WASM foi criado:

```bash
ls -lh target/wasm32-unknown-unknown/release/*.wasm
```

---

## Passo 2: Configurar sua Conta Testnet

### Criar uma Conta Testnet

Se você não tem uma conta testnet, crie uma usando o Stellar CLI:

```bash
stellar keys generate --global my-testnet-account
```

Para visualizar o endereço público:

```bash
stellar keys address my-testnet-account
```

### Financiar sua Conta

```bash
stellar keys fund my-testnet-account --network testnet
```

Alternativamente, use o Stellar Friendbot via `curl`:

```bash
curl "https://friendbot.stellar.org?addr=$(stellar keys address my-testnet-account)"
```

---

## Passo 3: Configurar a Rede para Testnet

> Veja a matriz de [Redes Stellar](./networks.md) para a URL RPC de cada rede,
> frase de rede e friendbot.

```bash
stellar network add --global testnet \
  --rpc-url https://soroban-testnet.stellar.org \
  --network-passphrase "Test SDF Network ; September 2015"
```

---

## Passo 4: Implantar seu Contrato

```bash
stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/my_first_contract.wasm \
  --source my-testnet-account \
  --network testnet
```

Saída esperada:

```
Contract deployed successfully.
Contract ID: CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4
```

**Salve seu Contract ID** — você precisará dele para todas as interações com este contrato.

Este ID não é aleatório — é derivado deterministicamente de sua conta de origem e um salt de implantação interno. Veja [IDs de Contrato e Salt de Implantação](../concepts/contract-ids) se você precisar prever o endereço de um contrato antes de implantá-lo.

```bash
export CONTRACT_ID="CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4"
```

---

## Passo 5: Verificar a Implantação

```bash
stellar contract info --id $CONTRACT_ID --network testnet
stellar contract inspect --id $CONTRACT_ID --network testnet
```

Exemplo de saída para o crate [`hello-world`](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/tree/main/examples/hello-world) do cookbook:

```
Functions:
  hello() -> String
  set_message(message: String) -> ()
```

`hello` não recebe argumento `to`. A assinatura mais antiga `hello(to: Symbol)` não corresponde a este repositório.

---

## Passo 6: Interagir com seu Contrato

### Invocar uma Função Somente Leitura

```bash
stellar contract invoke \
  --id $CONTRACT_ID \
  --source my-testnet-account \
  --network testnet \
  -- hello
```

Saída esperada para `examples/hello-world`:

```
"Hello, Soroban!"
```

### Invocar uma Função que Modifica Estado

```bash
stellar contract invoke \
  --id $CONTRACT_ID \
  --source my-testnet-account \
  --network testnet \
  -- increment
```

---

## Exemplo Completo de Fluxo de Implantação

```bash
# 1. Compilar o contrato
cd my-first-contract
stellar contract build

# 2. Criar e financiar a conta
stellar keys generate --global my-testnet-account
stellar keys fund my-testnet-account --network testnet

# 3. Configurar a rede (se ainda não estiver presente)
stellar network add --global testnet \
  --rpc-url https://soroban-testnet.stellar.org \
  --network-passphrase "Test SDF Network ; September 2015"

# 4. Implantar o contrato
CONTRACT_ID=$(stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/my_first_contract.wasm \
  --source my-testnet-account \
  --network testnet)

echo "Contrato implantado: $CONTRACT_ID"

# 5. Verificar a implantação
stellar contract info --id $CONTRACT_ID --network testnet

# 6. Invocar o contrato
stellar contract invoke \
  --id $CONTRACT_ID \
  --source my-testnet-account \
  --network testnet \
  -- hello
```

---

## Checklist de Verificação

- [ ] Contrato compilado com sucesso: `stellar contract build` concluiu sem erros
- [ ] Arquivo WASM existe: `ls target/wasm32-unknown-unknown/release/*.wasm` mostra o arquivo
- [ ] Conta testnet criada: `stellar keys ls` mostra sua conta
- [ ] Conta financiada: `stellar keys fund my-testnet-account --network testnet` bem-sucedido
- [ ] Rede configurada: `stellar network ls` mostra testnet
- [ ] Contrato implantado: `stellar contract deploy` retornou um Contract ID
- [ ] Implantação verificada: `stellar contract info --id $CONTRACT_ID --network testnet` bem-sucedido
- [ ] Contrato invocável: `stellar contract invoke` retorna saída esperada
- [ ] Estado persiste: Múltiplas invocações mostram mudanças de estado consistentes

---

## Solução de Problemas

### Erros de Build

**Problema:** `error: could not compile 'my-first-contract'`

```bash
cargo update
rustc --version
rustup target add wasm32-unknown-unknown
cargo clean
stellar contract build
```

### Conta Não Financiada

**Problema:** `Error: Account not found` ou `Error: Insufficient balance`

```bash
stellar keys fund my-testnet-account --network testnet
```

### Problemas de Configuração de Rede

**Problema:** `Error: Network 'testnet' not found`

```bash
stellar network add --global testnet \
  --rpc-url https://soroban-testnet.stellar.org \
  --network-passphrase "Test SDF Network ; September 2015"
stellar network ls
```

### Implantação Falha com "Invalid WASM"

```bash
ls -lh target/wasm32-unknown-unknown/release/*.wasm
cargo clean
stellar contract build
```

---

## Usando o Exemplo de Faucet

Se você precisar de tokens de teste para seu dApp durante o desenvolvimento, implante o contrato de exemplo **faucet**. Ele distribui tokens na testnet com limitação de taxa integrada.

```bash
# Compilar o faucet
cargo build --manifest-path examples/faucet/Cargo.toml --target wasm32-unknown-unknown --release

# Implantar
FAUCET_ID=$(soroban contract deploy \
  --wasm examples/target/wasm32-unknown-unknown/release/faucet.wasm \
  --source my-testnet-account \
  --network testnet)

# Inicializar: 100 tokens por claim, cooldown de 100 ledgers, cap de 1M de tokens
soroban contract invoke \
  --id $FAUCET_ID \
  --source my-testnet-account \
  --network testnet \
  -- init \
  --admin my-testnet-account \
  --drip_amount 100 \
  --cooldown_ledgers 100 \
  --max_total_claims 1000000
```

> **Nota:** O faucet é apenas para testnet. Ele distribui tokens informativos para ajudar desenvolvedores a experimentar — não transfere valor real.

Veja o [exemplo completo do faucet](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/tree/main/examples/faucet) para código-fonte e detalhes adicionais de uso.

## Próximos Passos

1. **Teste completamente** — Invoque todas as funções do contrato e verifique o comportamento
2. **Entenda a transação** — [Anatomia de Transação: Invocando um Contrato](./invoke-host-function)
3. **Monitore eventos** — `stellar events --id $CONTRACT_ID --network testnet`
4. **Prepare-se para a mainnet** — [Implantar na Mainnet](/docs/getting-started/deploy-mainnet) quando a validação estiver completa
5. **Aprenda mais** — Explore [Conceitos Principais](/docs/concepts/overview) e [Padrões](/docs/patterns/overview)

## Recursos Adicionais

- [Documentação do Stellar CLI](https://developers.stellar.org/docs/tools/developer-tools/cli/stellar-cli)
- [Guia de Migração do Stellar CLI](./stellar-cli-migration)
- [Referência do Soroban SDK](https://docs.rs/soroban-sdk)
- [Explorador Testnet do Stellar Expert](https://stellar.expert/explorer/testnet)
- [Comunidade Stellar Discord](https://discord.gg/stellardev)

## Orientações sobre gerenciamento de chaves

Vários comandos nesta página assinam com uma chave secreta Stellar (`S...`). **Não** commite uma chave secreta ou frase seed em seu repositório, cole-a em um script shell ou exporte-a como uma variável de shell de longa duração. Prefira uma identidade nomeada via Stellar CLI (`stellar keys generate --global <alias>`) ou, para dapps no navegador, deixe uma extensão de carteira como o Freighter guardar a chave — o dapp deve ver apenas o XDR de transação assinado, nunca o segredo em si. Veja [Segurança de API](./api-security.md) para a mesma regra aplicada ao bundle do navegador, e [Implantar na Mainnet](./deploy-mainnet.md) antes de executar qualquer implantação na mainnet.
