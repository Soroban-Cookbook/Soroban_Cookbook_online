# SDK Python

Esta página mostra como desenvolvedores backend podem instalar o SDK Python da Stellar (`stellar-sdk`) e invocar um contrato inteligente Soroban na testnet a partir do Python.

> **Versão do SDK testada:** `stellar-sdk >= 11.0`  
> **Versão do Python:** 3.9+

---

## Instalar

```bash
pip install stellar-sdk
```

Para ambientes isolados (recomendado):

```bash
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install stellar-sdk
```

---

## Invocar o contrato Hello World

O contrato abaixo é o `hello_world` padrão do Soroban implantado na testnet. Substitua `CONTRACT_ID` pelo endereço do seu próprio contrato.

```python
import asyncio
from stellar_sdk import Keypair, Network, SorobanServer
from stellar_sdk.soroban_rpc import GetTransactionStatus
from stellar_sdk import TransactionBuilder
from stellar_sdk.xdr import SCVal, SCValType

# ── Configuração ──────────────────────────────────────────────────────────────
TESTNET_RPC   = "https://soroban-testnet.stellar.org"
TESTNET_PASSPHRASE = Network.TESTNET_NETWORK_PASSPHRASE
CONTRACT_ID   = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM"
SECRET_KEY    = "SCZANGBA5RLUF5RSKW7OJ7MFL5BKVH5NRFJJ4CVUZMKUUQZSRPFRVQR"  # substituir

async def invoke_hello() -> None:
    server = SorobanServer(TESTNET_RPC)
    keypair = Keypair.from_secret(SECRET_KEY)

    # Carregar o número de sequência atual da conta.
    account = await server.load_account(keypair.public_key)

    # Construir a chamada: `hello(to: Symbol)` → Vec<Symbol>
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

    # Simular para obter o footprint de recursos, depois assinar e enviar.
    simulation = await server.simulate_transaction(tx)
    tx = simulation.restore_transaction(tx)
    tx.sign(keypair)

    response = await server.send_transaction(tx)
    print(f"Enviado: {response.hash}")

    # Consultar até finalizar (testnet confirma em ~5 s).
    while True:
        result = await server.get_transaction(response.hash)
        if result.status != GetTransactionStatus.NOT_FOUND:
            break
        await asyncio.sleep(1)

    if result.status == GetTransactionStatus.SUCCESS:
        # result.result_value é o Vec<Symbol> retornado
        words = [e.sym.decode() for e in result.result_value.vec.sc_vec]
        print("Contrato retornou:", words)   # ['Hello', 'World']
    else:
        print("Transação falhou:", result)

    await server.close()

if __name__ == "__main__":
    asyncio.run(invoke_hello())
```

### O que o script faz

| Etapa | Descrição |
|---|---|
| Carregar conta | Busca o número de sequência mais recente para a conta de origem |
| Construir transação | Chama `hello(Symbol("World"))` no contrato |
| Simular | Obtém o footprint de recursos Soroban necessário para as taxas |
| Assinar e enviar | Assina com o par de chaves e envia para o RPC |
| Consultar | Aguarda o fechamento do ledger (~5 s na testnet) |
| Decodificar resultado | Extrai o `Vec<Symbol>` retornado |

---

## Financiar uma conta de teste

```python
import httpx, asyncio

async def fund(address: str) -> None:
    async with httpx.AsyncClient() as client:
        r = await client.get(
            f"https://friendbot.stellar.org?addr={address}"
        )
        r.raise_for_status()
        print("Financiado:", address)

asyncio.run(fund(Keypair.random().public_key))
```

---

## Etapas de verificação

1. `pip install stellar-sdk` — instala sem erro  
2. Execute o script contra a testnet — imprime `['Hello', 'World']`  
3. Substitua pelo endereço e função do seu contrato — o script se adapta sem outras mudanças  

---

## Relacionados

- [Implantar na testnet](./deploy-testnet.md)
- [Primeiro contrato](./first-contract.md)
- [Stellar Python SDK no PyPI](https://pypi.org/project/stellar-sdk/)
