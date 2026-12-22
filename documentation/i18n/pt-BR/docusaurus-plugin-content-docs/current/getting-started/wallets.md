---
time: 25
sidebar_position: 13
title: Guia de Integração com Carteira
description: Conecte a carteira Freighter para assinar transações Soroban a partir de um dapp, incluindo configuração de rede, solicitações de acesso, assinatura de transações e erros comuns.
image: /img/soroban-social-card.png
---

## Visão Geral

Este guia cobre a integração do [Freighter](https://www.freighter.app/) — a extensão de carteira para navegador mantida pela Stellar Development Foundation — em um dapp JavaScript ou TypeScript para que os usuários possam assinar transações Soroban sem expor suas chaves privadas à sua aplicação. Cobre a instalação da biblioteca, adição da rede Testnet, solicitação de acesso à carteira, assinatura de uma transação e tratamento dos erros mais comuns encontrados durante o desenvolvimento.

:::info Use apenas carteiras oficiais
Direcione os usuários para instalar o Freighter apenas na [Chrome Web Store](https://chrome.google.com/webstore/detail/freighter/bcacfldlkkdogcmkkibnjlakofdplcbk) ou [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/freighter-stellar-wallet/). Nunca vincule a redistribuições de terceiros de software de carteira.
:::

## Pré-requisitos

- Node.js 18 ou posterior
- Um frontend JavaScript ou TypeScript (agnóstico de framework; exemplos React são mostrados)
- Um contrato Soroban implantado na Testnet ([guia de implantação](/docs/getting-started/deploy-testnet))
- Extensão de navegador Freighter instalada e configurada com pelo menos uma conta

## Instalar a biblioteca

`@stellar/freighter-api` é a biblioteca cliente oficial publicada pela Stellar Development Foundation. Ela se comunica com a extensão Freighter por um canal de mensagens do navegador — não faz nenhuma requisição de rede por si mesma.

```bash
npm install @stellar/freighter-api @stellar/stellar-sdk
```

> **Versões fixadas:** Sempre fixe versões exatas em produção. No momento da escrita, `@stellar/freighter-api` é `^3.0.0` e `@stellar/stellar-sdk` é `^12.0.0`. Verifique o [npm](https://www.npmjs.com/package/@stellar/freighter-api) para os lançamentos mais recentes.

## Passo 1 — Adicionar a rede Testnet no Freighter

Antes que seu dapp possa enviar transações da Testnet, o usuário deve ter a Testnet selecionada dentro do Freighter.

1. Abra a extensão Freighter e clique no nome da rede no dropdown superior esquerdo.
2. Selecione **Test Net**.
3. Se a conta não tiver fundos na Testnet, o Freighter oferecerá financiá-la via Friendbot. Aceite, ou financie manualmente em [https://laboratory.stellar.org/#account-creator?network=test](https://laboratory.stellar.org/#account-creator?network=test).

Seu dapp também deve verificar a rede ativa em tempo de execução (veja [Verificar rede conectada](#verificar-rede-conectada) abaixo).

## Passo 2 — Verificar se o Freighter está instalado

```ts
import { isConnected } from '@stellar/freighter-api';

async function checkFreighter(): Promise<boolean> {
  const { isConnected: connected } = await isConnected();
  return connected;
}
```

`isConnected` resolve para `{ isConnected: boolean }`. Retorna `false` quando a extensão não está instalada ou foi desabilitada — não solicita ao usuário.

## Passo 3 — Solicitar acesso à carteira

Chamar `requestAccess` abre o diálogo de permissão do Freighter. O usuário deve aprovar explicitamente sua origem antes que seu dapp possa ler sua chave pública ou solicitar assinaturas.

```ts
import { requestAccess } from '@stellar/freighter-api';

async function connectWallet(): Promise<string> {
  const { address, error } = await requestAccess();

  if (error) {
    throw new Error(`Acesso à carteira negado: ${error}`);
  }

  // address é a chave pública Stellar do usuário (G...)
  return address;
}
```

Chame esta função em resposta a um gesto do usuário (clique em botão). Os navegadores podem suprimir silenciosamente o diálogo de permissão se for acionado fora de um evento do usuário.

## Passo 4 — Ler a conta ativa e a rede

Após o acesso ser concedido, recupere a chave pública ativa e verifique a rede antes de construir qualquer transação.

```ts
import { getAddress, getNetwork } from '@stellar/freighter-api';
import { Networks } from '@stellar/stellar-sdk';

async function getWalletState(): Promise<{ publicKey: string; isTestnet: boolean }> {
  const { address, error: addrError } = await getAddress();
  if (addrError) throw new Error(addrError);

  const { network, networkPassphrase, error: netError } = await getNetwork();
  if (netError) throw new Error(netError);

  const isTestnet = networkPassphrase === Networks.TESTNET;

  return { publicKey: address, isTestnet };
}
```

### Verificar rede conectada

Sempre proteja contra o usuário estar na rede errada antes de construir uma transação.

```ts
import { getNetwork } from '@stellar/freighter-api';
import { Networks } from '@stellar/stellar-sdk';

async function assertTestnet(): Promise<void> {
  const { networkPassphrase } = await getNetwork();
  if (networkPassphrase !== Networks.TESTNET) {
    throw new Error('Mude o Freighter para Test Net antes de continuar.');
  }
}
```

## Passo 5 — Construir e assinar uma transação

Assinar nunca envia a transação. Seu dapp constrói o XDR, o Freighter assina, e então seu dapp o envia para o RPC.

```ts
import {
  Contract,
  Networks,
  SorobanRpc,
  TransactionBuilder,
  BASE_FEE,
  nativeToScVal,
  xdr,
} from '@stellar/stellar-sdk';
import { signTransaction } from '@stellar/freighter-api';

const RPC_URL = 'https://soroban-testnet.stellar.org';
const CONTRACT_ID = 'SEU_CONTRACT_ID'; // endereço do contrato implantado

async function incrementCounter(userPublicKey: string): Promise<string> {
  const server = new SorobanRpc.Server(RPC_URL);
  const account = await server.getAccount(userPublicKey);

  // Construir a transação de invocação do contrato
  const contract = new Contract(CONTRACT_ID);
  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(contract.call('increment'))
    .setTimeout(30)
    .build();

  // Simular para obter o footprint de recursos (necessário para Soroban)
  const simResult = await server.simulateTransaction(tx);
  if (SorobanRpc.Api.isSimulationError(simResult)) {
    throw new Error(`Simulação falhou: ${simResult.error}`);
  }
  const preparedTx = SorobanRpc.assembleTransaction(tx, simResult).build();

  // Pedir ao Freighter para assinar — isso abre o popup da extensão
  const { signedTxXdr, error } = await signTransaction(preparedTx.toXDR(), {
    networkPassphrase: Networks.TESTNET,
  });

  if (error) {
    throw new Error(`Assinatura falhou: ${error}`);
  }

  // Enviar a transação assinada
  const result = await server.sendTransaction(
    TransactionBuilder.fromXDR(signedTxXdr, Networks.TESTNET),
  );

  if (result.status === 'ERROR') {
    throw new Error(`Envio falhou: ${result.errorResult?.toXDR()}`);
  }

  return result.hash;
}
```

## Passo 6 — Consultar confirmação da transação

`sendTransaction` é fire-and-forget. Consulte `getTransaction` para confirmar o resultado do ledger.

```ts
import { SorobanRpc } from '@stellar/stellar-sdk';

async function waitForConfirmation(
  server: SorobanRpc.Server,
  txHash: string,
  maxAttempts = 10,
): Promise<SorobanRpc.Api.GetTransactionResponse> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const response = await server.getTransaction(txHash);

    if (response.status !== SorobanRpc.Api.GetTransactionStatus.NOT_FOUND) {
      return response;
    }

    // O ledger fecha aproximadamente a cada 5 segundos na Testnet
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }

  throw new Error(`Transação ${txHash} não confirmada após ${maxAttempts} tentativas`);
}
```

## Juntando tudo — exemplo mínimo em React

```tsx
import React, { useState } from 'react';
import { isConnected, requestAccess, getNetwork, signTransaction } from '@stellar/freighter-api';
import {
  Contract,
  Networks,
  SorobanRpc,
  TransactionBuilder,
  BASE_FEE,
} from '@stellar/stellar-sdk';

const RPC_URL = 'https://soroban-testnet.stellar.org';
const CONTRACT_ID = 'SEU_CONTRACT_ID';

export function CounterButton() {
  const [status, setStatus] = useState<string>('');
  const [publicKey, setPublicKey] = useState<string>('');

  async function handleConnect() {
    const { isConnected: installed } = await isConnected();
    if (!installed) {
      setStatus('Freighter não está instalado. Instale em freighter.app.');
      return;
    }

    const { address, error } = await requestAccess();
    if (error) {
      setStatus(`Conexão rejeitada: ${error}`);
      return;
    }

    const { networkPassphrase } = await getNetwork();
    if (networkPassphrase !== Networks.TESTNET) {
      setStatus('Mude o Freighter para Test Net e tente novamente.');
      return;
    }

    setPublicKey(address);
    setStatus(`Conectado: ${address.slice(0, 6)}…${address.slice(-4)}`);
  }

  async function handleIncrement() {
    if (!publicKey) {
      setStatus('Conecte sua carteira primeiro.');
      return;
    }

    try {
      setStatus('Construindo transação…');
      const server = new SorobanRpc.Server(RPC_URL);
      const account = await server.getAccount(publicKey);

      const contract = new Contract(CONTRACT_ID);
      const tx = new TransactionBuilder(account, {
        fee: BASE_FEE,
        networkPassphrase: Networks.TESTNET,
      })
        .addOperation(contract.call('increment'))
        .setTimeout(30)
        .build();

      const simResult = await server.simulateTransaction(tx);
      if (SorobanRpc.Api.isSimulationError(simResult)) {
        throw new Error(simResult.error);
      }
      const preparedTx = SorobanRpc.assembleTransaction(tx, simResult).build();

      setStatus('Aguardando aprovação do Freighter…');
      const { signedTxXdr, error } = await signTransaction(preparedTx.toXDR(), {
        networkPassphrase: Networks.TESTNET,
      });

      if (error) throw new Error(error);

      setStatus('Enviando…');
      const result = await server.sendTransaction(
        TransactionBuilder.fromXDR(signedTxXdr, Networks.TESTNET),
      );

      setStatus(`Enviado! Hash: ${result.hash.slice(0, 12)}…`);
    } catch (err: unknown) {
      setStatus(`Erro: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return (
    <div>
      <button onClick={handleConnect} disabled={!!publicKey}>
        {publicKey ? 'Carteira conectada' : 'Conectar Freighter'}
      </button>
      <button onClick={handleIncrement} disabled={!publicKey}>
        Incrementar contador
      </button>
      {status && <p>{status}</p>}
    </div>
  );
}
```

## Erros comuns e correções

### `Freighter is not installed`

- Causa: A extensão não está presente ou está desabilitada.
- Correção: Proteja todas as chamadas de carteira atrás de `isConnected()`. Mostre um prompt amigável que vincula à página de instalação oficial ([freighter.app](https://www.freighter.app/)).

### `User declined access`

- Causa: O usuário dispensou o diálogo de permissão do Freighter.
- Correção: Não tente novamente automaticamente. Mostre uma mensagem na UI e deixe o usuário reconectar quando estiver pronto.

### `User declined signing`

- Causa: O usuário rejeitou a transação no popup do Freighter.
- Correção: Mostre a rejeição claramente na UI. Não tente novamente sem intenção do usuário.

### `Wrong network`

- Causa: O Freighter está configurado para uma rede diferente da que seu endpoint RPC serve.
- Correção: Chame `getNetwork()` antes de construir qualquer transação e compare `networkPassphrase` com `Networks.TESTNET` (ou `Networks.PUBLIC`). Solicite ao usuário que mude de rede.

### `Simulation failed: ...`

- Causa: A função do contrato reverteu durante a simulação — comumente um erro de lógica, argumentos errados ou autorização ausente.
- Correção: Verifique a mensagem de erro da simulação. Execute a mesma invocação via `soroban contract invoke` no CLI para ver a saída de erro bruta.

### `Transaction not confirmed after N attempts`

- Causa: A transação não foi incluída em um ledger dentro da janela de consulta.
- Correção: Verifique `result.status` de `sendTransaction`. Para `TRY_AGAIN_LATER`, tente novamente o envio. Para `DUPLICATE`, a transação pode já estar confirmada — consulte `getTransaction` com o hash original.

### `Account not found on RPC`

- Causa: A chave pública retornada pelo Freighter nunca recebeu uma transação de financiamento de saldo mínimo na rede selecionada.
- Correção: Financie a conta na Testnet via [Friendbot](https://friendbot.stellar.org/?addr=SUA_CHAVE_PUBLICA) ou no [Stellar Lab](https://laboratory.stellar.org/#account-creator?network=test).

## Suporte a múltiplas carteiras (opcional)

Se você quiser suportar carteiras além do Freighter, o [`@creit.tech/stellar-wallets-kit`](https://www.npmjs.com/package/@creit.tech/stellar-wallets-kit) mantido pela comunidade fornece uma API unificada para Freighter, xBull, Albedo e outros com uma única interface de conexão.

```bash
npm install @creit.tech/stellar-wallets-kit
```

```ts
import { StellarWalletsKit, WalletNetwork, FREIGHTER_ID } from '@creit.tech/stellar-wallets-kit';

const kit = new StellarWalletsKit({
  network: WalletNetwork.TESTNET,
  selectedWalletId: FREIGHTER_ID,
});

await kit.openModal({ onWalletSelected: (option) => kit.setWallet(option.id) });
const { address } = await kit.getAddress();
```

Usar o kit não é obrigatório. A abordagem `@stellar/freighter-api` mostrada neste guia é suficiente para dapps apenas com Freighter.

## Etapas de verificação na Testnet

Use estas etapas para verificar sua integração antes de direcionar para a Mainnet.

1. Defina o Freighter para **Test Net**.
2. Financie sua conta Testnet via Friendbot se necessário.
3. Chame `isConnected()` — confirme que retorna `true`.
4. Chame `requestAccess()` — aprove no Freighter — confirme que o endereço retornado começa com `G`.
5. Chame `getNetwork()` — confirme que `networkPassphrase === Networks.TESTNET`.
6. Construa e simule uma transação contra seu contrato Testnet implantado.
7. Chame `signTransaction()` — aprove no Freighter — confirme que `signedTxXdr` é uma string não vazia.
8. Envie via `server.sendTransaction()` — confirme que o hash é retornado.
9. Consulte `getTransaction()` — confirme que `status === 'SUCCESS'`.

## Recursos relacionados

- [Tutorial de interação com contratos](/docs/getting-started/contract-interaction) — padrões de invocação via CLI e backend
- [Implantar na testnet](/docs/getting-started/deploy-testnet)
- [Conceitos de autorização](/docs/concepts/authorization) — `require_auth` e assinatura multi-parte
- [Stellar Docs — guias do Freighter](https://developers.stellar.org/docs/build/guides/freighter) — documentação oficial da SDF
- [Código-fonte da API do Freighter](https://github.com/stellar/freighter) — repositório GitHub
