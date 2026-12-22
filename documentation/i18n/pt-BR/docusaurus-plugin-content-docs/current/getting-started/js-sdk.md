# Início Rápido com o SDK JavaScript/TypeScript

Este guia fornece snippets de build/sign/submit para interagir com contratos Soroban usando o `stellar-sdk` oficial (JavaScript/TypeScript).

## Pré-requisitos

```bash
npm install stellar-sdk
# ou: yarn add stellar-sdk
```

## Exemplo Completo: Hello World

```javascript
// index.js
const { Account, Keypair, Networks, Server, TransactionBuilder } = require('stellar-sdk');
const { Contract } = require('stellar-sdk'); // v12+ pode não exportar Contract diretamente; use a API de nível mais baixo

// 1. Configuração
const horizon = new Server('https://horizon.stellar.org');

// Par de chaves financiado (use o friendbot da testnet ou sua própria conta financiada)
const senderKeypair = Keypair.random(); // Em produção, carregue a partir da semente secreta
const senderAccount = await horizon.loadAccount(senderKeypair.publicKey());

// 2. Configuração do contrato
const contractId = 'GBY...seu-contract-id-upgradeable';
const contract = new Contract(contractId, 'default');

// 3. Invocação de função: set_value(42)
// O `set_value` do contrato recebe um único argumento i32
const setTx = new TransactionBuilder(senderAccount, {
  fee: '100',
  networkPassphrase: Networks.TESTNET,
})
  .setTimeout(30)
  .addOperation(Contract.createFunctionCallOp('set_value', [42]))
  .build();

// 4. Assinar e enviar
setTx.sign(senderKeypair);
const setTxHash = await horizon.submitTransaction(setTx);
console.log('Transação set_value enviada:', setTxHash);

// 5. Ler o valor de volta
const response = await horizon.transactions().forTransaction(setTxHash).call();
console.log('Transação publicada com sucesso!');
```

## Fluxo de Upgrade (v1 → v2)

```javascript
// Após fazer upload do WASM v2 para o Horizon e obter seu hash:
// const newWasmHash = "novo_hash_aqui";

// 1. Financiar e carregar a conta admin que pode fazer upgrade.
//    Resolva o signatário do seu ambiente ou gerenciador de segredos — nunca
//    codifique chaves secretas em código que é enviado aos usuários. Veja Segurança de API
//    (./api-security.md) para os padrões recomendados de gerenciamento de chaves.
const adminKeypair = loadAdminKeypair(); // deve retornar um Keypair do stellar-sdk
const adminAccount = await horizon.loadAccount(adminKeypair.publicKey());

// 2. Construir a transação de upgrade
const upgradeTx = new TransactionBuilder(adminAccount, {
  fee: '100',
  networkPassphrase: Networks.TESTNET,
})
  .setTimeout(30)
  .addOperation(Contract.createFunctionCallOp('upgrade', [new Uint8Array(32).fill(0)])) // hash do wasm v2 como BytesN<32>
  .build();

// 3. Assinar e enviar
upgradeTx.sign(adminKeypair);
await horizon.submitTransaction(upgradeTx);

// 4. Interagir com o contrato atualizado
// O mesmo contract ID agora executa o código v2:
const upgradedTx = new TransactionBuilder(adminAccount, {
  fee: '100',
  networkPassphrase: Networks.TESTNET,
})
  .setTimeout(30)
  .addOperation(Contract.createFunctionCallOp('set_value', [999]))
  .build();

upgradedTx.sign(adminKeypair);
await horizon.submitTransaction(upgradedTx);
```

## Notas

- `Contract.createFunctionCallOp(functionName, args)` constrói a operação interna. `args` deve corresponder aos tipos de parâmetro do contrato.
- O hash WASM é um valor de 32 bytes; passe como `Uint8Array(32)` ou uma string hex de 64 caracteres dependendo da versão do SDK.
- A função `upgrade` no exemplo do contrato tem uma proteção de auth do admin — apenas o admin registrado pode chamá-la.
- Scripts de teste Node são ignorados no CI sem rede; use o harness de teste (`cargo test`) para verificação de lógica unitária.

---

time: 15
sidebar_position: 10
title: SDK JavaScript
description: Chame o RPC da Stellar a partir de um site com @stellar/stellar-sdk e assinatura com Freighter
---

# SDK JavaScript

Use [`@stellar/stellar-sdk`](https://developers.stellar.org/docs/tools/sdks) no navegador para falar com o RPC. A assinatura fica no [Freighter](https://developers.stellar.org/docs/build/guides/freighter/prompt-to-sign-tx). Leia [Segurança de API](./api-security.md) antes de copiar um segredo ou token de provedor para o código do frontend.

## Instalar

```bash
npm install @stellar/stellar-sdk @stellar/freighter-api
```

## Conectar ao RPC

O Testnet público da SDF é suficiente para trabalho local com dapp. A Mainnet não tem RPC público da SDF — veja [Segurança de API](./api-security.md) para endpoints dedicados e a lista de permissões.

```javascript
import { Networks, TransactionBuilder, rpc } from '@stellar/stellar-sdk';
import { signTransaction } from '@stellar/freighter-api';

const RPC_URL = 'https://soroban-testnet.stellar.org';
const server = new rpc.Server(RPC_URL);
```

Passe `{ allowHttp: true }` apenas para `http://localhost`. Não use em produção.

## Assinar com Freighter, depois enviar

A página constrói a transação. O Freighter assina. A página envia. O bundle nunca contém uma chave secreta.

```javascript
async function submitWithFreighter(tx) {
  const signed = await signTransaction(tx.toXDR(), {
    networkPassphrase: Networks.TESTNET,
  });

  return server.sendTransaction(TransactionBuilder.fromXDR(signed.signedTxXdr, Networks.TESTNET));
}
```

Simule com `server.simulateTransaction(tx)` antes de solicitar à carteira. Simulações com falha nunca devem chegar ao Freighter.

## Próximos passos

- [Segurança de API](./api-security.md) — CORS, listas de permissões de RPC, público vs dedicado, segredos
- [Interação com contratos](./contract-interaction.md) — fluxos do CLI e wrapper de backend
- [Ferramentas de desenvolvimento](./development-tools.md) — Freighter e exploradores
