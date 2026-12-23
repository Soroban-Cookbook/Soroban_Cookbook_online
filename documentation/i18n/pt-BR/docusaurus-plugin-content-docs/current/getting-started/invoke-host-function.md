---
time: 25
sidebar_position: 8
title: Anatomia de Transação — Invocando um Contrato
description: Entenda como uma conta Stellar clássica invoca um contrato Soroban via a operação InvokeHostFunction — incluindo estrutura XDR, passo a passo do CLI e inspeção no Stellar Lab.
image: /img/soroban-social-card.png
---

# Anatomia de Transação: Invocando um Contrato

Quando você executa `stellar contract invoke`, o CLI silenciosamente constrói e envia uma **transação** Stellar em seu nome. Esta página abre essa caixa preta: você verá a estrutura XDR exata da operação `InvokeHostFunction`, seguirá um passo a passo do CLI que captura e decodifica XDR em cada estágio, e aprenderá como inspecionar qualquer transação de invocação no Stellar Lab.

## Por que isso importa

Desenvolvedores nativos da Stellar já pensam em termos de operações e transações. O Soroban não é uma rede separada — cada chamada de contrato é uma transação Stellar ordinária que contém uma operação `InvokeHostFunction`. Entender isso permite que você:

- Construa transações multi-operação que misturam operações Stellar clássicas com chamadas de contrato.
- Integre signatários personalizados, carteiras de hardware ou fluxos de trabalho multi-sig.
- Depure erros de taxa e autorização lendo o XDR bruto.
- Verifique exatamente o que a rede executará antes de assinar.

## Anatomia da transação

Toda transação Stellar que chama um contrato segue a mesma hierarquia de envelope:

```mermaid
graph TD
    A["TransactionEnvelope"]
    A --> B["TransactionV1"]
    B --> C["sourceAccount"]
    B --> D["fee (uint32)"]
    B --> E["seqNum"]
    B --> F["timeBounds / ledgerBounds"]
    B --> G["sorobanData (SorobanTransactionData)"]
    B --> H["operations [ ]"]
    H --> I["Operation"]
    I --> J["body: InvokeHostFunction"]
    J --> K["hostFunction: InvokeContract"]
    K --> L["contractAddress"]
    K --> M["functionName (Symbol)"]
    K --> N["args (ScVal[])"]
    J --> O["auth (SorobanAuthorizationEntry[])"]
    B --> P["signatures (DecoratedSignature[])"]
```

### Referência de campos XDR

| Campo | Tipo XDR | Descrição |
|---|---|---|
| `sourceAccount` | `MuxedAccount` | A conta clássica ou muxed pagando a taxa e o número de sequência |
| `fee` | `uint32` | Taxa base em stroops; o Soroban adiciona uma taxa de recurso por cima |
| `seqNum` | `SequenceNumber` | Deve ser exatamente `sourceAccount.seqNum + 1` |
| `sorobanData` | `SorobanTransactionData` | Limites de recursos (CPU, memória, I/O do ledger) e footprint |
| `sorobanData.resourceFee` | `int64` | Taxa máxima de recurso que o remetente está disposto a pagar |
| `sorobanData.resources.footprint.readOnly` | `LedgerKey[]` | Entradas do ledger que o contrato lê mas não escreve |
| `sorobanData.resources.footprint.readWrite` | `LedgerKey[]` | Entradas do ledger que o contrato pode escrever |
| `InvokeHostFunction.hostFunction` | `HostFunction` | União discriminada — variante `INVOKE_CONTRACT` usada aqui |
| `InvokeContractArgs.contractAddress` | `ScAddress` | O ID do contrato implantado como um `ScAddress` |
| `InvokeContractArgs.functionName` | `ScSymbol` | Nome da função do contrato a ser chamada |
| `InvokeContractArgs.args` | `ScVal[]` | Argumentos posicionais codificados como valores Soroban |
| `auth` | `SorobanAuthorizationEntry[]` | Assinaturas de autorização para verificações de auth no nível do contrato |

> [!NOTE]
> Uma única transação pode conter **no máximo uma** operação `InvokeHostFunction`. Você não pode agrupar múltiplas chamadas de contrato em uma transação, mas pode combinar uma chamada de contrato com operações clássicas como `Payment` ou `ChangeTrust` na mesma transação.

## Pré-requisitos

- Stellar CLI instalado (`cargo install --locked stellar-cli` ou `brew install stellar-cli`)
- Uma conta testnet financiada configurada no Stellar CLI
- Um contrato hello-world implantado na testnet — siga [Implantar na Testnet](./deploy-testnet) primeiro

```bash
# Confirmar sua configuração
stellar --version
stellar keys list
stellar network ls
```

## Passo a passo do CLI

Vamos invocar a função `hello` do contrato hello-world e inspecionar o XDR em cada etapa. Defina suas variáveis de ambiente primeiro:

```bash
export NETWORK=testnet
export SOURCE=my-testnet-account
export CONTRACT_ID=<seu-contract-id>
```

### Passo 1 — Simular a transação

A simulação chama o endpoint `simulateTransaction` do nó RPC sem transmitir nada. O nó executa o contrato em um sandbox e retorna o footprint de recursos e a taxa recomendada.

```bash
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$SOURCE" \
  --network "$NETWORK" \
  --build-only \
  -- hello --to World
```

O flag `--build-only` para após a simulação e imprime o XDR da transação montada (mas não assinada) no stdout. Salve-o:

```bash
UNSIGNED_XDR=$(stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$SOURCE" \
  --network "$NETWORK" \
  --build-only \
  -- hello --to World)

echo "$UNSIGNED_XDR"
```

Saída esperada — uma longa string XDR codificada em base64 começando com `AAAA...`.

### Passo 2 — Decodificar e inspecionar o XDR da transação

Decodifique o XDR para JSON legível por humanos para ver a estrutura completa:

```bash
stellar xdr decode \
  --type TransactionEnvelope \
  --output json-formatted \
  <<< "$UNSIGNED_XDR"
```

Você deve ver uma saída similar a:

```json
{
  "v1": {
    "tx": {
      "source_account": "GA...",
      "fee": 100,
      "seq_num": 1234567890,
      "operations": [
        {
          "body": {
            "invoke_host_function": {
              "host_function": {
                "invoke_contract": {
                  "contract_address": {
                    "contract_id": "C..."
                  },
                  "function_name": "hello",
                  "args": [
                    {
                      "symbol": "World"
                    }
                  ]
                }
              },
              "auth": []
            }
          }
        }
      ],
      "ext": {
        "soroban_data": {
          "resources": {
            "footprint": {
              "read_only": [ "..." ],
              "read_write": []
            },
            "instructions": 600000,
            "read_bytes": 0,
            "write_bytes": 0
          },
          "resource_fee": 420
        }
      }
    },
    "signatures": []
  }
}
```

Pontos principais a observar:
- `fee` é a **taxa base** em stroops (100 stroops = 0,00001 XLM).
- `sorobanData.resource_fee` é a **taxa de recurso** cobrada além da taxa base.
- `signatures` está vazio — isso é antes da assinatura.
- `args[0]` é `{ "symbol": "World" }` — o argumento codificado como um `ScVal`.

### Passo 3 — Assinar a transação

Assine a transação montada com a chave de sua conta:

```bash
SIGNED_XDR=$(stellar tx sign \
  --source "$SOURCE" \
  --network "$NETWORK" \
  <<< "$UNSIGNED_XDR")

echo "$SIGNED_XDR"
```

Decodifique novamente para confirmar que a assinatura foi adicionada:

```bash
stellar xdr decode \
  --type TransactionEnvelope \
  --output json-formatted \
  <<< "$SIGNED_XDR" | grep -A5 '"signatures"'
```

Você deve ver agora uma entrada `DecoratedSignature` com um `hint` (primeiros 4 bytes da chave pública) e uma `signature` de 64 bytes.

### Passo 4 — Enviar a transação assinada

Envie o XDR assinado para a rede e capture o resultado:

```bash
stellar tx submit \
  --network "$NETWORK" \
  <<< "$SIGNED_XDR"
```

Saída esperada:

```
Transaction submitted successfully.
Transaction hash: abc123...
Ledger: 12345678
Result: ["Hello", "World"]
```

### Passo 5 — Inspecionar o XDR do resultado

O XDR do resultado codifica o valor de retorno do contrato. Decodifique-o para verificar:

```bash
# Obter o XDR do resultado da resposta do horizon
RESULT_XDR="<result_meta_xdr_from_response>"

stellar xdr decode \
  --type TransactionResult \
  --output json-formatted \
  <<< "$RESULT_XDR"
```

## Passo a passo no Stellar Lab

O [Stellar Lab](https://lab.stellar.org) fornece uma interface visual para construir, assinar e enviar transações. Você pode colar qualquer XDR de transação para inspecioná-lo ou reassiná-lo.

### Inspecionar uma transação não assinada

1. Abra [https://lab.stellar.org/transaction/build](https://lab.stellar.org/transaction/build) e selecione **Testnet**.
2. Clique em **"Import XDR"** e cole seu valor `$UNSIGNED_XDR`.
3. O Lab analisará e exibirá cada campo: conta de origem, taxa, número de sequência, operações e dados Soroban.
4. Expanda a operação **`InvokeHostFunction`** para ver o endereço do contrato, nome da função, argumentos e entradas de auth.
5. Expanda **Soroban Transaction Data** para revisar os limites de recursos e o footprint.

### Assinar e enviar via Lab

1. Na aba **Sign**, insira sua chave secreta (use apenas chaves de testnet — nunca cole chaves da mainnet em nenhuma interface web).
2. Clique em **Sign Transaction** — o Lab adiciona a assinatura ao XDR.
3. Mude para a aba **Submit** e clique em **Submit Transaction**.
4. O Lab exibe a sequência do ledger, hash da transação e XDR do resultado em caso de sucesso.

> [!IMPORTANT]
> Nunca cole uma chave secreta da mainnet em nenhuma interface web, incluindo o Stellar Lab. Para a mainnet, use o **Keypair Signer** do Stellar Lab ou uma integração com carteira de hardware.

## Entradas de autorização

Para contratos que requerem autorização de conta (ex: transferências de token), o campo `auth` de `InvokeHostFunction` deve conter objetos `SorobanAuthorizationEntry` assinados.

Cada entrada registra:
- **credentials** — `SourceAccount` (a origem da transação) ou `Address` (uma conta explícita, com assinatura).
- **rootInvocation** — a chamada de contrato sendo autorizada, incluindo a função e os argumentos.

O Stellar CLI lida com a construção de entradas de auth automaticamente quando você usa `stellar contract invoke`. Para signatários personalizados, você deve:

1. Executar a simulação para obter as entradas `auth` que precisam ser assinadas.
2. Assinar cada `SorobanAuthorizationEntry` com a chave da conta autorizadora.
3. Inserir as entradas assinadas de volta na transação antes de enviar.

Exemplo — inspecionando requisitos de auth da saída de simulação:

```bash
# Decodificar a transação simulada para encontrar entradas de auth
stellar xdr decode \
  --type TransactionEnvelope \
  --output json-formatted \
  <<< "$UNSIGNED_XDR" \
  | python3 -c "
import json, sys
env = json.load(sys.stdin)
auth = env['v1']['tx']['operations'][0]['body']['invoke_host_function']['auth']
print(json.dumps(auth, indent=2))
"
```

Se `auth` estiver vazio, o contrato não requer autorização explícita (como com a função hello-world). Se houver entradas, cada uma deve ser assinada antes que a transação seja válida.

## Solução de Problemas

### `tx_insufficient_fee`

A taxa base ou de recurso é muito baixa.

```bash
# Re-simular para obter estimativas de recursos atualizadas, depois aumentar o limite de taxa
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$SOURCE" \
  --network "$NETWORK" \
  --fee 1000000 \
  -- hello --to World
```

### `txBAD_SEQ`

O número de sequência na transação não corresponde ao número de sequência atual da conta.

```bash
# Verificar o número de sequência atual
stellar account info --account "$SOURCE" --network "$NETWORK"
```

Reconstrua a transação — não reutilize XDR desatualizado.

### `tx_failed` / `invoke_host_function_trapped`

A execução do contrato em si falhou (um `panic!` Rust ou retorno `Err`).

```bash
# Decodificar o XDR do resultado para o código de erro
stellar xdr decode \
  --type TransactionResultMeta \
  --output json-formatted \
  <<< "$RESULT_META_XDR"
```

O campo `soroban_diagnostic_events` (disponível quando `--diagnostic-events` é passado para a simulação) fornece a pilha de erros completa.

### `tx_bad_auth` / entrada de auth ausente

Uma entrada de autorização exigida pelo contrato está ausente ou tem uma assinatura inválida.

Re-execute a simulação, capture as entradas de auth necessárias, assine cada uma e reconstrua.

### Falha na decodificação XDR

Se `stellar xdr decode` retornar erro com `unknown type`, certifique-se de que o flag `--type` corresponde ao tipo real do envelope XDR. Tipos comuns:

| Flag do CLI | Quando usar |
|---|---|
| `TransactionEnvelope` | Transação completa assinada ou não assinada |
| `TransactionResult` | Resultado de uma transação enviada |
| `TransactionResultMeta` | Resultado completo incluindo mudanças do ledger e eventos |
| `SorobanAuthorizationEntry` | Uma única entrada de auth |

## Resumo

| Etapa | Comando | O que você obtém |
|---|---|---|
| Simular | `stellar contract invoke --build-only` | XDR não assinado montado + estimativas de recursos |
| Decodificar | `stellar xdr decode --type TransactionEnvelope` | JSON legível por humanos de cada campo |
| Assinar | `stellar tx sign` | XDR assinado com `DecoratedSignature` |
| Enviar | `stellar tx submit` | Hash da transação + resultado |
| Inspecionar | Stellar Lab → Import XDR | Visualização campo a campo |

## Próximos passos

- **[Tutorial de Interação com Contratos](./contract-interaction)** — Padrões de CLI e SDK de nível mais alto
- **[Implantar na Testnet](./deploy-testnet)** — Fluxo de trabalho completo de implantação do WASM ao contrato ativo
- **[Conceitos de Autorização](../concepts/authorization)** — Mergulho profundo no modelo de auth do Soroban
- **[Invocação Cross-Contract](../concepts/cross-contract-invocation)** — Como contratos chamam outros contratos

## Recursos adicionais

- [Referência XDR da Stellar](https://developers.stellar.org/docs/data/xdr) — Definições completas de tipos XDR
- [Stellar Lab](https://lab.stellar.org) — Construtor e inspetor visual de transações
- [Soroban RPC `simulateTransaction`](https://developers.stellar.org/docs/data/rpc/api-reference/methods/simulateTransaction) — Referência do endpoint de simulação
- [Referência do Stellar CLI](https://developers.stellar.org/docs/tools/cli) — Todos os comandos e flags do CLI
