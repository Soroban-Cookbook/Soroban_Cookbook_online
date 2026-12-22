# Pitón SDK

Esta página muestra a los desarrolladores backend cómo instalar Stellar Python SDK
(`stellar-sdk`) e invocar un contrato inteligente Soroban en testnet desde Python.

> **Versión SDK probada:** `stellar-sdk >= 11.0`  
> **Versión de Python:** 3.9 +

---

## Instalar

```bash
pip install stellar-sdk
```

Para ambientes aislados (recomendado):

```bash
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install stellar-sdk
```

---

## Invocar el contrato Hello World

El siguiente contrato es el estándar Soroban `hello_world` implementado en testnet.
Reemplace `CONTRACT_ID` con su propia dirección de contrato.

```python
import asyncio
from stellar_sdk import Keypair, Network, SorobanServer
from stellar_sdk.soroban_rpc import GetTransactionStatus
from stellar_sdk import TransactionBuilder
from stellar_sdk.xdr import SCVal, SCValType

# ── Config ────────────────────────────────────────────────────────────────────
TESTNET_RPC   = "https://soroban-testnet.stellar.org"
TESTNET_PASSPHRASE = Network.TESTNET_NETWORK_PASSPHRASE
CONTRACT_ID   = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM"
SECRET_KEY    = "SCZANGBA5RLUF5RSKW7OJ7MFL5BKVH5NRFJJ4CVUZMKUUQZSRPFRVQR"  # replace

async def invoke_hello() -> None:
    server = SorobanServer(TESTNET_RPC)
    keypair = Keypair.from_secret(SECRET_KEY)

    # Load the current account sequence number.
    account = await server.load_account(keypair.public_key)

    # Build the call: `hello(to: Symbol)` → Vec<Symbol>
    tx = (
        TransactionBuilder(
            source_account=account,
            network_passphrase=TESTNET_PASSPHRASE,
            base_fee=100,
        )
        .append_invoke_contract_function_op(
            contract_id=CONTRACT_ID,
            function_name="hello",
            parameters=[SCVal(SCValType.SCV_SYMBOL, sym=b"World")],
        )
        .set_timeout(30)
        .build()
    )

    # Simulate to get the resource footprint, then sign and send.
    simulation = await server.simulate_transaction(tx)
    tx = simulation.restore_transaction(tx)
    tx.sign(keypair)

    response = await server.send_transaction(tx)
    print(f"Submitted: {response.hash}")

    # Poll until finalized (testnet confirms in ~5 s).
    while True:
        result = await server.get_transaction(response.hash)
        if result.status != GetTransactionStatus.NOT_FOUND:
            break
        await asyncio.sleep(1)

    if result.status == GetTransactionStatus.SUCCESS:
        # result.result_value is the return Vec<Symbol>
        words = [e.sym.decode() for e in result.result_value.vec.sc_vec]
        print("Contract returned:", words)   # ['Hello', 'World']
    else:
        print("Transaction failed:", result)

    await server.close()

if __name__ == "__main__":
    asyncio.run(invoke_hello())
```

### Qué hace el guión

| paso | Descripción |
|---|---|
| Cargar cuenta | Obtiene el último número de secuencia de la cuenta de origen |
| Construir transacción | Llama a `hello(Symbol("World"))` en el contrato. |
| simular | Obtiene la huella de recursos Soroban necesaria para las tarifas |
| Firmar y enviar | Firma con el par de claves y envía al RPC |
| Encuesta | Espera el cierre del libro mayor (~5 s en testnet) |
| Resultado de decodificación | Extrae el `Vec<Symbol>` devuelto. |

---

## Financiar una cuenta de prueba

```python
import httpx, asyncio

async def fund(address: str) -> None:
    async with httpx.AsyncClient() as client:
        r = await client.get(
            f"https://friendbot.stellar.org?addr={address}"
        )
        r.raise_for_status()
        print("Funded:", address)

asyncio.run(fund(Keypair.random().public_key))
```

---

## Pasos de verificación

1. `pip install stellar-sdk`: se instala sin errores  
2. Ejecute el script contra testnet: imprime `['Hello', 'World']`  
3. Cambie la dirección y función de su contrato: el script se adapta sin otros cambios  

---

## Relacionado

- [Implementar en testnet](./deploy-testnet)
- [Primer contrato](./first-contract)
- [Stellar Python SDK en PyPI](https://pypi.org/project/stellar-sdk/)
