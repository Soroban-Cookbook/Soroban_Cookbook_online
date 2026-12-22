---
time: 20
sidebar_position: 6
title: Tutorial de Interação com Contratos
description: Como interagir com contratos Soroban implantados a partir do CLI e de contextos de aplicação.
image: /img/soroban-social-card.png
---

## Visão Geral

Este tutorial mostra como interagir com um contrato Soroban implantado tanto pela linha de comando quanto em contextos de aplicação. Abrange chamadas somente leitura e que alteram estado, codificação de argumentos, padrões de integração com frontend e casos de erro comuns com correções.

Por baixo dos panos, todas as invocações de contrato que alteram estado usam um ciclo de vida de duas fases: o CLI ou SDK primeiro realiza uma **simulação de preflight** off-chain para descobrir o **footprint** de armazenamento da transação e a árvore de autorização, e então envia a transação assinada para execução on-chain. Para entender como footprints e modos de auth funcionam em profundidade, veja o guia [Simulação e Footprints](../concepts/simulation-and-footprints).

## Pré-requisitos

- Stellar CLI instalado ([guia de configuração](/docs/getting-started/setup))
- Uma conta testnet financiada configurada no Stellar CLI
- Um ID de contrato implantado disponível em seu ambiente
- Uma interface de contrato como:

```text
get_count() -> i32         # somente leitura
increment() -> i32         # altera estado
set_count(value: i32)      # altera estado
```

## Interação via CLI

### Configurar variáveis de ambiente

```bash
export CONTRACT_ID=SEU_CONTRACT_ID
export SOURCE_ACCOUNT=my-testnet-account
export NETWORK=testnet
```

### Inspecionar o contrato implantado

Use a inspeção de contrato para confirmar as funções disponíveis e os nomes dos parâmetros.

```bash
stellar contract inspect \
  --id "$CONTRACT_ID" \
  --network "$NETWORK"
```

A saída de metadados esperada inclui as funções do contrato e seus argumentos.

### Chamada somente leitura

Funções somente leitura são seguras para invocar via CLI e verificam o estado atual do contrato.

```bash
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$SOURCE_ACCOUNT" \
  --network "$NETWORK" \
  -- get_count
```

Saída esperada:

```text
0
```

### Chamada que altera estado

Interações de escrita modificam o estado do contrato. Este exemplo incrementa um contador.

```bash
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$SOURCE_ACCOUNT" \
  --network "$NETWORK" \
  -- increment
```

Saída esperada:

```text
1
```

### Verificar persistência do estado

Chame a função somente leitura novamente para confirmar a atualização.

```bash
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$SOURCE_ACCOUNT" \
  --network "$NETWORK" \
  -- get_count
```

Saída esperada:

```text
1
```

## Codificação de argumentos

O Stellar CLI usa metadados do contrato para codificar argumentos automaticamente. Após o nome da função, passe cada parâmetro usando seu nome exato no contrato.

Exemplos:

```bash
# Passar um valor inteiro por nome
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$SOURCE_ACCOUNT" \
  --network "$NETWORK" \
  -- set_count --value 42

# Passar um parâmetro string ou symbol por nome
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$SOURCE_ACCOUNT" \
  --network "$NETWORK" \
  -- set_message --message "Hello Soroban"
```

Para valores de endereço, use a string de chave pública da conta alvo. Se o contrato espera um ativo, forneça o código do ativo e o emissor no formato suportado pelo CLI.

## Padrões de integração com aplicações

### Padrão 1: Wrapper de backend para invocação de contrato

Uma aplicação segura deve manter credenciais de assinatura e rede no servidor. O frontend chama um endpoint de backend, e o backend invoca o Stellar CLI ou uma API de contrato.

#### Exemplo de backend Node

```js
import express from 'express';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);
const app = express();
app.use(express.json());

function buildArgs(contractId, source, network, fn, params) {
  const argPairs = Object.entries(params || {}).flatMap(([name, value]) => [
    `--${name}`,
    String(value),
  ]);
  return [
    'contract',
    'invoke',
    '--id',
    contractId,
    '--source',
    source,
    '--network',
    network,
    '--',
    fn,
    ...argPairs,
  ];
}

app.post('/api/contract/invoke', async (req, res) => {
  try {
    const { contractId, fn, params } = req.body;
    if (!contractId || !fn) {
      return res.status(400).json({ error: 'contractId e fn são obrigatórios' });
    }

    const args = buildArgs(contractId, 'my-testnet-account', 'testnet', fn, params);
    const { stdout, stderr } = await execFileAsync('stellar', args);

    if (stderr) {
      return res.status(500).json({ error: stderr.trim() });
    }

    return res.json({ result: stdout.trim() });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

app.listen(3000, () => {
  console.log('API de contrato ouvindo em http://localhost:3000');
});
```

### Padrão 2: Requisição do frontend para um backend seguro

Mantenha chaves secretas fora do navegador. O frontend envia requisições simples e exibe o resultado do contrato. Dapps no navegador que permitem ao usuário assinar devem usar o Freighter, não um segredo embutido — veja [Segurança de API](./api-security.md).

```js
async function invokeContract(fn, params) {
  const response = await fetch('/api/contract/invoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contractId: 'SEU_CONTRACT_ID',
      fn,
      params,
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Falha na invocação do contrato');
  }

  return response.json();
}

// Exemplo de uso em um componente React
const result = await invokeContract('get_count');
console.log('Contagem atual:', result.result);
```

### Padrão somente leitura compatível com navegador

Para telas de UI, faça consultas somente leitura ao contrato a partir do frontend, mas ainda as proxeie através de um servidor para que os segredos permaneçam protegidos.

```js
const response = await fetch('/api/contract/invoke', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    contractId: 'SEU_CONTRACT_ID',
    fn: 'get_count',
  }),
});
```

## Casos de erro comuns e correções

### 1. `Account not found`

- Problema: A conta de origem não está configurada ou financiada.
- Correção: Verifique se a conta existe com `stellar keys ls` e financie-a na testnet (`stellar keys fund <account> --network testnet`).

### 2. `Function not found`

- Problema: O nome da função ou do argumento não corresponde aos metadados do contrato.
- Correção: Execute `stellar contract inspect --id "$CONTRACT_ID" --network "$NETWORK"` e use os nomes exatos de função e parâmetro.

### 3. `Argument decoding failed`

- Problema: O CLI não conseguiu analisar o tipo de argumento fornecido.
- Correção: Use nomes de metadados do contrato e forneça valores no formato esperado, por exemplo `--value 42` para inteiros ou `--message "Hello"` para strings.

### 4. `Insufficient balance` ou falha de gas

- Problema: Não há XLM suficiente disponível para a taxa de invocação.
- Correção: Financie a conta novamente usando o friendbot ou transfira XLM adicional da testnet.

### 5. Erros de invocação no backend

- Problema: `child_process` retorna stderr ou o backend não consegue analisar a saída do CLI.
- Correção: Capture tanto `stdout` quanto `stderr`, retorne JSON simples do backend e valide os payloads de requisição antes de invocar o CLI.

### 6. Falha de requisição no navegador

- Problema: O frontend vê um erro HTTP do backend.
- Correção: Verifique os logs de rede, certifique-se de que o endpoint do backend está acessível e confirme que `Content-Type: application/json` está definido nas requisições.

### 7. Incompatibilidade de footprint / falha de armazenamento on-chain

- Problema: A invocação foi bem-sucedida durante a simulação mas falhou on-chain com `HostError: Error(Storage, MissingValue)` ou uma violação de footprint. Isso ocorre quando o estado muda entre a simulação de preflight e a inclusão on-chain, fazendo com que o contrato acesse uma chave de armazenamento não declarada.
- Correção: Re-simule a transação contra o ledger mais recente para atualizar o footprint e a árvore de autorização, minimize a latência entre simulação e envio, e evite buscas dinâmicas de chaves on-chain. Veja [Simulação e Footprints](../concepts/simulation-and-footprints) para detalhes.

## Boas práticas

- Use a inspeção do CLI antes de chamar uma função para confirmar a API do contrato.
- Mantenha chaves de assinatura e credenciais de rede no servidor, não no código do navegador.
- Prefira chamadas somente leitura ao contrato para valores de estado da UI.
- Sempre valide nomes de funções e parâmetros contra os metadados do contrato.
- Re-simule transações imediatamente antes do envio para evitar incompatibilidades de footprint.

## Recursos relacionados

- [Simulação e Footprints](../concepts/simulation-and-footprints) — entenda simulação de preflight, footprints, modos de auth e falhas on-chain
- [Guia de integração com carteira](./wallets) — conecte o Freighter e assine transações a partir de um dapp
- [Biblioteca de Padrões](/docs/patterns/overview) — padrões reutilizáveis de contratos
- [Anatomia de Transação: Invocando um Contrato](./invoke-host-function) — estrutura XDR e passo a passo no Stellar Lab
- [SDK JavaScript](./js-sdk.md) — cliente RPC no navegador e assinatura com Freighter
- [Segurança de API](./api-security.md) — CORS, listas de permissões de RPC e segredos
- [Implantar na testnet](/docs/getting-started/deploy-testnet)
- [Tutorial do primeiro contrato](/docs/getting-started/first-contract)
- [Padrões de tratamento de erros](/docs/patterns/error-recovery)
