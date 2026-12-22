---
time: 25
sidebar_position: 13
title: Guía de integración de billetera
description: "Conecte la billetera Freighter para firmar transacciones Soroban desde un dapp, incluida la configuración de red, solicitudes de acceso, firma de transacciones y errores comunes."
image: /img/soroban-social-card.png
---

## Descripción general

Esta guía cubre la integración de [Freighter](https://www.freighter.app/), la billetera de extensión del navegador mantenida por la Fundación de Desarrollo Stellar, en un JavaScript o TypeScript dapp para que los usuarios puedan firmar transacciones Soroban sin exponer sus claves privadas a su aplicación. Cubre la instalación de la biblioteca, la adición de la red Testnet, la solicitud de acceso a la billetera, la firma de una transacción y el manejo de los errores que se encuentran con mayor frecuencia durante el desarrollo.

:::info Utilice únicamente billeteras oficiales
Solo indique a los usuarios que instalen Freighter desde [Chrome Web Store](https://chrome.google.com/webstore/detail/freighter/bcacfldlkkdogcmkkibnjlakofdplcbk) o [Complementos de Firefox](https://addons.mozilla.org/en-US/firefox/addon/freighter-stellar-wallet/). Nunca vincules a redistribuciones de software de billetera de terceros.
:::

## Requisitos previos

- Node.js 18 o posterior
- Una interfaz JavaScript o TypeScript (independiente del marco; se muestran ejemplos de React)
- Un contrato Soroban implementado en Testnet ([guía de implementación](/docs/getting-started/deploy-testnet))
- Extensión de navegador Freighter instalada y configurada con al menos una cuenta

## Instalar la biblioteca

`@stellar/freighter-api` es la biblioteca cliente oficial publicada por la Fundación de Desarrollo Stellar. Se comunica con la extensión Freighter a través de un canal de mensajes del navegador; no realiza ninguna solicitud de red por sí mismo.

```bash
npm install @stellar/freighter-api @stellar/stellar-sdk
```

> **Versiones fijadas:** Fije siempre las versiones exactas en producción. Al momento de escribir este artículo, `@stellar/freighter-api` es `^3.0.0` y `@stellar/stellar-sdk` es `^12.0.0`. Consulte [npm](https://www.npmjs.com/package/@stellar/freighter-api) para conocer las últimas versiones.

## Paso 1: agregue la red Testnet en Freighter

Antes de que su dapp pueda enviar transacciones Testnet, el usuario debe tener seleccionado Testnet dentro de Freighter.

1. Abra la extensión Freighter y haga clic en el nombre de la red en el menú desplegable superior izquierdo.
2. Seleccione **Test Net**.
3. Si la cuenta no tiene fondos Testnet, Freighter ofrecerá financiarla a través de Friendbot. Acéptelo o financíelo manualmente en [https://laboratory.stellar.org/#account-creator?network=test](https://laboratory.stellar.org/#account-creator?network=test).

Su dapp también debe verificar la red activa en tiempo de ejecución (consulte [Verificar red conectada](#check-connected-network) a continuación).

## Paso 2: compruebe si Freighter está instalado

```ts
import { isConnected } from '@stellar/freighter-api';

async function checkFreighter(): Promise<boolean> {
  const { isConnected: connected } = await isConnected();
  return connected;
}
```

`isConnected` resuelve `{ isConnected: boolean }`. Devuelve `false` cuando la extensión no está instalada o ha sido deshabilitada; no avisa al usuario.

## Paso 3: Solicitar acceso a la billetera

Al llamar a `requestAccess` aparece el cuadro de diálogo de permisos de Freighter. El usuario debe aprobar explícitamente su origen antes de que su dapp pueda leer su clave pública o solicitar firmas.

```ts
import { requestAccess } from '@stellar/freighter-api';

async function connectWallet(): Promise<string> {
  const { address, error } = await requestAccess();

  if (error) {
    throw new Error(`Wallet access denied: ${error}`);
  }

  // address is the user's Stellar public key (G...)
  return address;
}
```

Llame a esta función en respuesta a un gesto del usuario (clic en un botón). Los navegadores pueden tragarse silenciosamente el cuadro de diálogo de permiso si se activa fuera de un evento de usuario.

## Paso 4: lea la cuenta y la red activas

Una vez concedido el acceso, recupere la clave pública activa y verifique la red antes de realizar cualquier transacción.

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

### Verificar la red conectada

Asegúrese siempre de que el usuario no esté en la red equivocada antes de realizar una transacción. El envío de una transacción firmada por Testnet a Mainnet (o viceversa) fallará en el nivel RPC.

```ts
import { getNetwork } from '@stellar/freighter-api';
import { Networks } from '@stellar/stellar-sdk';

async function assertTestnet(): Promise<void> {
  const { networkPassphrase } = await getNetwork();
  if (networkPassphrase !== Networks.TESTNET) {
    throw new Error('Switch Freighter to Test Net before continuing.');
  }
}
```

## Paso 5: crear y firmar una transacción

La firma nunca envía la transacción. Su dapp construye el XDR, Freighter lo firma y luego su dapp lo envía al RPC.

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
const CONTRACT_ID = 'YOUR_CONTRACT_ID'; // deployed contract address

async function incrementCounter(userPublicKey: string): Promise<string> {
  const server = new SorobanRpc.Server(RPC_URL);
  const account = await server.getAccount(userPublicKey);

  // Build the contract invocation transaction
  const contract = new Contract(CONTRACT_ID);
  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(contract.call('increment'))
    .setTimeout(30)
    .build();

  // Simulate to get the resource footprint (required for Soroban)
  const simResult = await server.simulateTransaction(tx);
  if (SorobanRpc.Api.isSimulationError(simResult)) {
    throw new Error(`Simulation failed: ${simResult.error}`);
  }
  const preparedTx = SorobanRpc.assembleTransaction(tx, simResult).build();

  // Ask Freighter to sign — this opens the extension popup
  const { signedTxXdr, error } = await signTransaction(preparedTx.toXDR(), {
    networkPassphrase: Networks.TESTNET,
  });

  if (error) {
    throw new Error(`Signing failed: ${error}`);
  }

  // Submit the signed transaction
  const result = await server.sendTransaction(
    TransactionBuilder.fromXDR(signedTxXdr, Networks.TESTNET),
  );

  if (result.status === 'ERROR') {
    throw new Error(`Submission failed: ${result.errorResult?.toXDR()}`);
  }

  return result.hash;
}
```

### ¿Qué sucede durante la firma?

1. `signTransaction` serializa el XDR preparado y lo reenvía a la extensión Freighter.
2. Freighter muestra al usuario un desglose de la transacción legible por humanos.
3. Tras la aprobación, Freighter devuelve `{ signedTxXdr, signerAddress }`.
4. En caso de rechazo o tiempo de espera, devuelve `{ error }`.

## Paso 6: encuesta para confirmar la transacción

`sendTransaction` es disparar y olvidar. Encuesta `getTransaction` para confirmar el resultado del libro mayor.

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

    // Ledger closes roughly every 5 seconds on Testnet
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }

  throw new Error(`Transaction ${txHash} not confirmed after ${maxAttempts} attempts`);
}
```

## Juntándolo: ejemplo mínimo de React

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
const CONTRACT_ID = 'YOUR_CONTRACT_ID';

export function CounterButton() {
  const [status, setStatus] = useState<string>('');
  const [publicKey, setPublicKey] = useState<string>('');

  async function handleConnect() {
    const { isConnected: installed } = await isConnected();
    if (!installed) {
      setStatus('Freighter is not installed. Install it from freighter.app.');
      return;
    }

    const { address, error } = await requestAccess();
    if (error) {
      setStatus(`Connection rejected: ${error}`);
      return;
    }

    const { networkPassphrase } = await getNetwork();
    if (networkPassphrase !== Networks.TESTNET) {
      setStatus('Switch Freighter to Test Net and try again.');
      return;
    }

    setPublicKey(address);
    setStatus(`Connected: ${address.slice(0, 6)}…${address.slice(-4)}`);
  }

  async function handleIncrement() {
    if (!publicKey) {
      setStatus('Connect your wallet first.');
      return;
    }

    try {
      setStatus('Building transaction…');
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

      setStatus('Waiting for Freighter approval…');
      const { signedTxXdr, error } = await signTransaction(preparedTx.toXDR(), {
        networkPassphrase: Networks.TESTNET,
      });

      if (error) throw new Error(error);

      setStatus('Submitting…');
      const result = await server.sendTransaction(
        TransactionBuilder.fromXDR(signedTxXdr, Networks.TESTNET),
      );

      setStatus(`Submitted! Hash: ${result.hash.slice(0, 12)}…`);
    } catch (err: unknown) {
      setStatus(`Error: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return (
    <div>
      <button onClick={handleConnect} disabled={!!publicKey}>
        {publicKey ? 'Wallet connected' : 'Connect Freighter'}
      </button>
      <button onClick={handleIncrement} disabled={!publicKey}>
        Increment counter
      </button>
      {status && <p>{status}</p>}
    </div>
  );
}
```

## Firmar entradas de autorización

Para flujos de autorización de múltiples partes donde su contrato usa `require_auth` en una dirección distinta a la fuente de la transacción, firme la entrada de autorización por separado.

```ts
import { signAuthEntry } from '@stellar/freighter-api';
import { xdr, authorizeEntry } from '@stellar/stellar-sdk';

// preimageXdr is the XDR of a HashIdPreimageSorobanAuthorization
async function signAuthorizationEntry(preimageXdr: string): Promise<Buffer> {
  const { signedAuthEntry, error } = await signAuthEntry(preimageXdr, {
    networkPassphrase: Networks.TESTNET,
  });

  if (error) {
    throw new Error(`Authorization entry signing failed: ${error}`);
  }

  return Buffer.from(signedAuthEntry, 'base64');
}
```

Consulte [Conceptos de autorización](/docs/concepts/authorization) para conocer el flujo de trabajo multipartito completo.

## Errores y correcciones comunes

### `Freighter is not installed`

- Causa: La extensión no está presente o está deshabilitada.
- Solución: controle todas las llamadas de billetera detrás de `isConnected()`. Muestre un mensaje amigable que enlaza con la página de instalación oficial ([freighter.app](https://www.freighter.app/)).

### `User declined access`

- Causa: El usuario descartó el cuadro de diálogo de permiso Freighter.
- Solución: no volver a intentarlo automáticamente. Muestre un mensaje de interfaz de usuario y permita que el usuario se vuelva a conectar cuando esté listo.

### `User declined signing`

- Causa: El usuario rechazó la transacción en la ventana emergente Freighter.
- Solución: muestra claramente el rechazo en la interfaz de usuario. No vuelva a intentarlo sin la intención del usuario.

### `Wrong network`

- Causa: Freighter está configurado en una red diferente a la que sirve su terminal RPC.
- Solución: llame a `getNetwork()` antes de realizar cualquier transacción y compare `networkPassphrase` con `Networks.TESTNET` (o `Networks.PUBLIC`). Solicitar al usuario que cambie de red.

### `Simulation failed: ...`

- Causa: La función de contrato se revirtió durante la simulación; normalmente se trata de un error lógico, argumentos incorrectos o falta de autorización.
- Solución: verifique el mensaje de error de simulación. Ejecute la misma invocación a través de `soroban contract invoke` en CLI para ver el resultado del error sin formato.

### `Transaction not confirmed after N attempts`

- Causa: La transacción no se incluyó en un libro mayor dentro de la ventana de sondeo. Esto puede suceder durante la congestión de Testnet o si `sendTransaction` devolvió `DUPLICATE` o `TRY_AGAIN_LATER`.
- Solución: marque `result.status` desde `sendTransaction`. Para `TRY_AGAIN_LATER`, vuelva a intentar enviar. Para `DUPLICATE`, es posible que la transacción ya esté confirmada: sondee `getTransaction` con el hash original.

### `Account not found on RPC`

- Causa: La clave pública devuelta por Freighter nunca recibió una transacción de financiación de saldo mínimo en la red seleccionada.
- Solución: deposite fondos en la cuenta en Testnet a través de [Friendbot](https://friendbot.stellar.org/?addr=YOUR_PUBLIC_KEY) o en [Stellar Lab](https://laboratory.stellar.org/#account-creator?network=test).

## Soporte para múltiples billeteras (opcional)

Si desea admitir billeteras más allá de Freighter, [`@creit.tech/stellar-wallets-kit`](https://www.npmjs.com/package/@creit.tech/stellar-wallets-kit), mantenido por la comunidad, proporciona un API unificado en Freighter, xBull, Albedo y otros con una única interfaz de conexión.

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

No es necesario utilizar el kit. El enfoque `@stellar/freighter-api` que se muestra en esta guía es suficiente para dapps exclusivas de Freighter.

## Pasos de verificación Testnet

Utilice estos pasos para verificar su integración antes de apuntar a Mainnet.

1. Establezca Freighter en **Test Net**.
2. Deposite fondos en su cuenta Testnet a través de Friendbot si es necesario.
3. Llame a `isConnected()`; confirme que devuelve `true`.
4. Llame a `requestAccess()`, apruebe en Freighter, confirme que la dirección devuelta comienza con `G`.
5. Llame a `getNetwork()` — confirme `networkPassphrase === Networks.TESTNET`.
6. Cree y simule una transacción con su contrato Testnet implementado.
7. Llame a `signTransaction()`, apruebe en Freighter, confirme que `signedTxXdr` sea una cadena que no esté vacía.
8. Enviar a través de `server.sendTransaction()`: confirme que se devuelve el hash.
9. Encuesta `getTransaction()` - confirme `status === 'SUCCESS'`.

## Recursos relacionados

- [Tutorial de interacción de contrato](/docs/getting-started/contract-interaction) — CLI y patrones de invocación de backend
- [Implementar en testnet](/docs/getting-started/deploy-testnet)
- [Conceptos de autorización](/docs/concepts/authorization) — `require_auth` y firma multipartita
- [Documentos Stellar — Guías Freighter](https://developers.stellar.org/docs/build/guides/freighter) — documentación oficial en formato SDF
- [Fuente Freighter API](https://github.com/stellar/freighter) — Repositorio GitHub
