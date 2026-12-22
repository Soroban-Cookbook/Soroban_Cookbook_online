# JavaScript/TypeScript SDK Inicio rápido

Esta guía proporciona fragmentos de compilación, firma y envío para interactuar con Soroban.
contratos utilizando el `stellar-sdk` oficial (JavaScript/TypeScript).

## Requisitos previos

```bash
npm install stellar-sdk
# or: yarn add stellar-sdk
```

## Ejemplo completo: Hola mundo

```javascript
// index.js
const { Account, Keypair, Networks, Server, TransactionBuilder } = require('stellar-sdk');
const { Contract } = require('stellar-sdk'); // v12+ may not export Contract directly; use the lower-level API

// 1. Setup
const horizon = new Server('https://horizon.stellar.org');

// Funded keypair (use testnet friendbot or your own funded account)
const senderKeypair = Keypair.random(); // In production, load from secret seed
const senderAccount = await horizon.loadAccount(senderKeypair.publicKey());

// 2. Contract configuration
const contractId = 'GBY...your-upgradeable-contract-id';
const contract = new Contract(contractId, 'default');

// Or with explicit WASM hash (v2 upgrade)
// const contract = new Contract(contractId, "v2_wasm_hash");

// 3. Function invocation: set_value(42)
// The contract's `set_value` takes a single i32 argument
const setTx = new TransactionBuilder(senderAccount, {
  fee: '100',
  networkPassphrase: Networks.TESTNET,
})
  .setTimeout(30)
  .addOperation(Contract.createFunctionCallOp('set_value', [42]))
  .build();

// 4. Sign and submit
setTx.sign(senderKeypair);
const setTxHash = await horizon.submitTransaction(setTx);
console.log('set_value tx submitted:', setTxHash);

// 5. Read value back
const response = await horizon.transactions().forTransaction(setTxHash).call();
console.log('Transaction posted successfully!');
```

## Flujo de actualización (v1 → v2)

```javascript
// After uploading v2 WASM to Horizon and getting its hash:
// const newWasmHash = "new_hash_here";

// 1. Fund and load the admin account that can upgrade.
//    Resolve the signer from your environment or secret manager — never
//    hardcode secret keys in code that ships to users. See API Security
//    (./api-security) for the recommended key-handling patterns.
const adminKeypair = loadAdminKeypair(); // must return a stellar-sdk Keypair
const adminAccount = await horizon.loadAccount(adminKeypair.publicKey());

// 2. Build upgrade transaction
const upgradeTx = new TransactionBuilder(adminAccount, {
  fee: '100',
  networkPassphrase: Networks.TESTNET,
})
  .setTimeout(30)
  .addOperation(Contract.createFunctionCallOp('upgrade', [new Uint8Array(32).fill(0)])) // v2 wasm hash as BytesN<32>
  .build();

// 3. Sign and submit
upgradeTx.sign(adminKeypair);
await horizon.submitTransaction(upgradeTx);

// 4. Interact with upgraded contract
// The same contract ID now runs v2 code:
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

- `Contract.createFunctionCallOp(functionName, args)` construye el interior
  operación. `args` debe coincidir con los tipos de parámetros del contrato.
- El hash WASM es un valor de 32 bytes; pasar como `Uint8Array(32)` o una cadena hexadecimal de 64 caracteres
  dependiendo de la versión SDK.
- La función `upgrade` en el ejemplo de contrato tiene una protección de autenticación de administrador:
  Sólo el administrador registrado puede llamarlo.
- Los scripts de prueba de nodos se omiten en CI sin red; utilizar el arnés de prueba
  (`cargo test`) para verificación de lógica unitaria.

---

tiempo: 15
posición_barra lateral: 10
título: JavaScript SDK
descripción: Llame a Stellar RPC desde un sitio web con @stellar/stellar-sdk y firma Freighter
---

# JavaScript SDK

Utilice [`@stellar/stellar-sdk`](https://developers.stellar.org/docs/tools/sdks) en el navegador para hablar con RPC. La firma permanece en [Freighter](https://developers.stellar.org/docs/build/guides/freighter/prompt-to-sign-tx). Lea [Seguridad API](./api-security) antes de copiar un secreto o un token de proveedor en el código de interfaz.

## Instalar

```bash
npm install @stellar/stellar-sdk @stellar/freighter-api
```

## Conéctese a RPC

SDF público Testnet es suficiente para el trabajo local de dapp. Mainnet no tiene SDF público RPC; consulte [Seguridad API](./api-security) para conocer los puntos finales dedicados y la lista de permitidos.

```javascript
import { Networks, TransactionBuilder, rpc } from '@stellar/stellar-sdk';
import { signTransaction } from '@stellar/freighter-api';

const RPC_URL = 'https://soroban-testnet.stellar.org';
const server = new rpc.Server(RPC_URL);
```

Pase `{ allowHttp: true }` solo para `http://localhost`. No lo utilice en producción.

## Firme con Freighter, luego envíe

La página construye la transacción. Señales Freighter. La página se envía. El paquete nunca contiene una clave secreta.

```javascript
async function submitWithFreighter(tx) {
  const signed = await signTransaction(tx.toXDR(), {
    networkPassphrase: Networks.TESTNET,
  });

  return server.sendTransaction(TransactionBuilder.fromXDR(signed.signedTxXdr, Networks.TESTNET));
}
```

Simule con `server.simulateTransaction(tx)` antes de solicitar la billetera. Las simulaciones fallidas nunca deberían llegar a Freighter.

## Siguiente

- [Seguridad API](./api-security) — Listas permitidas de CORS, RPC, públicas versus dedicadas, secretos
- [Interacción de contrato](./contract-interaction) — CLI y flujos de backend-wrapper
- [Herramientas de desarrollo](./development-tools) — Freighter y exploradores
