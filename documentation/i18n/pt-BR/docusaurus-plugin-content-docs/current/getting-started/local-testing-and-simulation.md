---
time: 25
sidebar_position: 5.5
title: Testes e Simulação Local
description: Teste e simule seus contratos Soroban localmente antes de implantar na testnet. Cobre invocação em sandbox, testes unitários, inspeção de estado e fluxos de trabalho de desenvolvimento iterativo.
image: /img/soroban-social-card.png
---

Teste seus contratos Soroban em um ambiente sandbox local antes de implantar na testnet. Este guia cobre o fluxo de trabalho completo de desenvolvimento local — desde testes unitários e invocação em sandbox do CLI até inspeção de estado e loops de depuração.

> **Qual rede?** Veja a matriz de [Redes Stellar](./networks.md) para a
> URL RPC, frase de rede e friendbot de cada rede antes de alternar entre
> local, testnet, futurenet e mainnet.

## Pré-requisitos

- [Soroban CLI instalado](./setup) (`stellar --version`)
- [Projeto de contrato inicializado](./first-contract.md) ou use o exemplo de contador deste repositório
- Toolchain Rust com alvo `wasm32-unknown-unknown`

## Fluxo de Trabalho de Desenvolvimento Local

O loop de testes local segue este fluxo:

```
Escrever/Editar Código → Compilar → Executar Testes → Inspecionar Estado → Corrigir → Repetir
                                          ↓
                                  Implantar na Testnet
```

Cada iteração acontece inteiramente em sua máquina — sem conexão de rede, sem fundos de testnet, sem esperar por ledgers.

## Testes Unitários com `cargo test`

Os contratos Soroban compilam para código nativo durante `cargo test`, fornecendo feedback rápido sem compilação WASM.

### Configuração Básica de Teste

Todo teste começa com um `Env` sandbox:

```rust
#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::Env;

    #[test]
    fn test_initial_value() {
        let env = Env::default();                // sandbox limpo
        let contract_id = env.register(Counter, ());  // implantar no sandbox
        let client = CounterClient::new(&env, &contract_id);

        assert_eq!(client.get(), 0);
    }
}
```

`Env::default()` cria um sandbox com um ledger simulado. Contratos registrados aqui existem apenas em memória — sem rede envolvida.

### Executando Testes

```bash
# Executar todos os testes
cargo test

# Executar um teste específico
cargo test test_initial_value

# Executar testes com saída stdout visível
cargo test -- --nocapture

# Executar testes em thread única (útil ao depurar)
cargo test -- --test-threads=1 --nocapture
```

### Testando Mudanças de Estado

Teste sequências de operações e verifique o estado após cada etapa:

```rust
#[test]
fn test_increment_sequence() {
    let env = Env::default();
    let contract_id = env.register(Counter, ());
    let client = CounterClient::new(&env, &contract_id);

    assert_eq!(client.increment(), 1);
    assert_eq!(client.increment(), 2);
    assert_eq!(client.increment(), 3);
    assert_eq!(client.get(), 3);      // verificação somente leitura

    client.reset();
    assert_eq!(client.get(), 0);      // verificar reset
}
```

Cada teste obtém seu próprio `Env` isolado — o estado de um teste nunca vaza para outro.

## Gerenciamento de Chaves e Segurança de Rede

`cargo test` e o sandbox `--local` nunca tocam uma chave ou uma rede, então tudo acima é seguro para executar livremente. No momento em que você remove `--local` e passa `--source`, `--network` ou uma URL RPC, você está assinando transações reais. Leia isso antes de executar as seções do CLI que seguem:

- **Nunca commite ou cole uma chave secreta ou frase seed.** Isso inclui chaves `S…` e mnemônicos em arquivos de código-fonte, arquivos `.env`, histórico do shell, logs de CI, saída de terminal colada, capturas de tela, comentários de issues e chat. Adicione padrões de arquivos de chave e mnemônico ao `.gitignore` e mantenha uma varredura no CI. Se um segredo chegar a qualquer um desses lugares, trate a conta como comprometida e rotacione a chave — excluir o commit não é suficiente.
- **Prefira uma identidade nomeada ou uma extensão de carteira em vez de uma chave inline.** O CLI resolve `--source <alias>` para uma chave que armazena fora do repositório, então os comandos permanecem compartilháveis e revisáveis:

  ```bash
  # Prompt interativo — nunca digita o segredo na linha de comando
  stellar keys generate --global <alias>

  # Resolver o alias apenas para um endereço público
  stellar keys public-key <alias>
  ```

  Para um dapp no navegador, a extensão de carteira (por exemplo Freighter) guarda a chave: o dapp constrói a transação, a carteira assina, e o app só vê o XDR assinado. Veja [Segurança de API](./api-security.md).

- **Mantenha uma identidade de teste e uma identidade da mainnet separadas.** Gere uma identidade descartável para trabalho na testnet, financie-a com o friendbot e nunca a reutilize para uma implantação na mainnet. Uma chave que tocou uma rede pública não é mais uma chave de rascunho.
- **Confirme a rede antes de assinar.** Verifique a frase de rede e a URL RPC em sua configuração `~/.config/stellar/`, e prefira um `--network testnet` explícito em vez de depender de qualquer padrão definido. Uma implantação na mainnet cobra taxas reais e é efetivamente irreversível.
- **Um endpoint RPC público não é um canal privado.** Endpoints públicos podem ter limite de taxa, ser registrados ou substituídos. Não envie segredos, tokens de API ou código-fonte de contrato não lançado através de um endpoint que você não controla, e não trate uma transação bem-sucedida na testnet como prova de que o mesmo comando é seguro na mainnet.

[Segurança de API](./api-security.md) cobre como manter segredos fora do bundle do navegador e escolher entre RPC público e dedicado, e [Implantar na Mainnet](./deploy-mainnet.md) cobre o checklist final pré-implantação. As regras acima se sustentam por si mesmas; use essas páginas para os detalhes completos.

## Sandbox do Soroban CLI

Além dos testes unitários, o Soroban CLI fornece um modo sandbox que invoca seu WASM compilado localmente, dando a você o mesmo caminho de execução que roda na testnet.

### Compilando para o Sandbox

Primeiro, compile o artefato WASM otimizado:

```bash
stellar contract build
```

### Invocando no Sandbox

Use `--local` para executar contra o sandbox local em vez de uma rede:

```bash
stellar contract invoke \
  --wasm target/wasm32-unknown-unknown/release/counter.optimized.wasm \
  --local \
  -- increment
```

Saída esperada:

```
1
```

Cada invocação `--local` começa com um sandbox limpo. O estado não é persistido entre chamadas.

### Sandbox vs Invocação na Testnet

| Aspecto           | Sandbox `--local`     | `--network testnet`     |
| ---------------- | --------------------- | ----------------------- |
| Rede necessária  | Não                   | Sim                     |
| Taxas cobradas   | Não                   | Sim (XLM de testnet)    |
| Estado persiste  | Por invocação         | Indefinidamente         |
| Velocidade       | Instantâneo           | ~3-5 segundos por ledger|
| Ideal para       | Desenvolvimento iterativo | Validação final      |

### Simulação Local Multi-etapas

Encadeie operações para simular uma sessão real:

```bash
# Incrementar múltiplas vezes
stellar contract invoke \
  --wasm target/wasm32-unknown-unknown/release/counter.optimized.wasm \
  --local \
  -- increment

stellar contract invoke \
  --wasm target/wasm32-unknown-unknown/release/counter.optimized.wasm \
  --local \
  -- increment

# Ler o valor atual
stellar contract invoke \
  --wasm target/wasm32-unknown-unknown/release/counter.optimized.wasm \
  --local \
  -- get
```

### Inspecionando o ABI do Contrato Localmente

Verifique a interface do contrato antes de implantar:

```bash
stellar contract inspect \
  --wasm target/wasm32-unknown-unknown/release/counter.optimized.wasm
```

Saída esperada:

```
Functions:
  increment() -> u32
  get() -> u32
  reset() -> ()
```

## Técnicas de Depuração

### Saída de Print nos Testes

Use `println!` nos testes e execute com `--nocapture`:

```rust
#[test]
fn test_with_debug_output() {
    let env = Env::default();
    let contract_id = env.register(Counter, ());
    let client = CounterClient::new(&env, &contract_id);

    let result = client.increment();
    println!("Após incremento: {}", result);

    let state = client.get();
    println!("Estado atual: {}", state);

    assert_eq!(state, 1);
}
```

```bash
cargo test test_with_debug_output -- --nocapture
```

### Inspecionando Eventos

Emita eventos em seu contrato para rastrear a execução:

```rust
use soroban_sdk::{symbol_short, Symbol};

pub fn increment(env: Env) -> u32 {
    let count = env.storage().instance()
        .get(&symbol_short!("count"))
        .unwrap_or(0);
    let new_count = count + 1;
    env.storage().instance().set(&symbol_short!("count"), &new_count);

    // Emitir evento para observabilidade
    env.events().publish(
        (symbol_short!("increment"),),
        new_count,
    );

    new_count
}
```

Nos testes, inspecione os eventos emitidos:

```rust
#[test]
fn test_events_emitted() {
    let env = Env::default();
    let contract_id = env.register(Counter, ());
    let client = CounterClient::new(&env, &contract_id);

    client.increment();

    let events = env.events().all();
    assert_eq!(events.len(), 1);

    let (contract, topics, data) = &events[0];
    assert_eq!(*contract, contract_id);
    assert_eq!(topics, &(symbol_short!("increment"),).into_val(&env));
    assert_eq!(data, 1_u32.into_val(&env));
}
```

### Usando `RUST_BACKTRACE`

Quando um teste causa panic, obtenha o backtrace completo:

```bash
RUST_BACKTRACE=1 cargo test
```

Para builds de debug do próprio contrato, use `RUST_BACKTRACE=full`:

```bash
RUST_BACKTRACE=full cargo test -- --nocapture
```

### Iteração Rápida com `cargo watch`

Re-execute testes automaticamente quando o código muda:

```bash
# Instalar cargo-watch
cargo install cargo-watch

# Auto-testar a cada salvamento
cargo watch -x test

# Auto-testar com saída
cargo watch -x "test -- --nocapture"
```

## Inspeção de Estado

### Acesso Direto ao Armazenamento nos Testes

Leia e verifique o armazenamento do contrato diretamente do código de teste:

```rust
#[test]
fn test_storage_inspection() {
    let env = Env::default();
    let contract_id = env.register(Counter, ());
    let client = CounterClient::new(&env, &contract_id);

    client.increment();

    // Ler o armazenamento diretamente
    let count: u32 = env.storage().instance()
        .get(&symbol_short!("count"))
        .unwrap_or(0);
    assert_eq!(count, 1);
}
```

### Snapshots de teste do SDK

Com a feature `testutils` do Soroban SDK habilitada, o SDK bloqueado do repositório escreve estado significativo do ambiente de teste em `test_snapshots/` automaticamente quando a referência final do `Env` de teste é descartada. O SDK atual não usa `SOROBAN_SNAPSHOT_DIR` ou `UPDATE_EXPECT` como um gate de aprovação. Execute o teste Cargo relevante normalmente, depois inspecione as mudanças de arquivo geradas no Git antes de commitá-las.

Veja [Revisando Snapshots de Teste Soroban](../contributing/soroban-test-snapshots) para o fluxo de trabalho exato de transferência de token e o checklist de revisão de autorização, ledger e eventos.

## Simulando Condições da Testnet

### Configuração do Ledger

Controle o estado do ledger para simular diferentes condições:

```rust
#[test]
fn test_ledger_configuration() {
    let env = Env::default();

    // Definir timestamp específico do ledger
    env.ledger().with_mut(|li| {
        li.timestamp = 1700000000;
        li.sequence_number = 100000;
        li.max_entry_ttl = 31104000;  // ~1 ano
    });

    let contract_id = env.register(Counter, ());
    let client = CounterClient::new(&env, &contract_id);

    // O contrato vê o estado do ledger configurado
    // ...
}
```

### Mockando Autorização

O Soroban requer autorização para certas operações. Nos testes, use `mock_all_auths()` para ignorar a verificação de assinatura:

```rust
#[test]
fn test_authorized_operation() {
    let env = Env::default();
    let contract_id = env.register(Counter, ());
    let client = CounterClient::new(&env, &contract_id);

    env.mock_all_auths();  // Pular verificações reais de assinatura

    // Todas as verificações de autorização passam
    client.increment();
}
```

Para controle mais granular, mock auths específicos:

```rust
#[test]
fn test_specific_auth() {
    let env = Env::default();
    let contract_id = env.register(Counter, ());
    let admin = Address::generate(&env);

    env.mock_auths(&[MockAuth {
        address: &admin,
        invoke: &MockAuthInvoke {
            contract: &contract_id,
            fn_name: "admin_operation",
            args: (admin.clone(),).into_val(&env),
            sub_invokes: &[],
        },
    }]);

    let client = CounterClient::new(&env, &contract_id);
    // admin_operation(&admin) terá sucesso para este chamador específico
}
```

## Exemplo de Desenvolvimento Iterativo

Este passo a passo de ponta a ponta demonstra o ciclo completo de desenvolvimento local.

### 1. Inicializar o Contrato

```bash
stellar contract init my-counter && cd my-counter
```

### 2. Revisar o Código Padrão

`src/lib.rs` contém um contrato básico de incremento. Substitua-o por:

```rust
#![no_std]
use soroban_sdk::{contract, contractimpl, symbol_short, Env, Symbol};

const COUNTER: Symbol = symbol_short!("count");

#[contract]
pub struct Counter;

#[contractimpl]
impl Counter {
    pub fn increment(env: Env) -> u32 {
        let count: u32 = env.storage().instance()
            .get(&COUNTER)
            .unwrap_or(0);
        let new_count = count + 1;
        env.storage().instance().set(&COUNTER, &new_count);

        env.events().publish((symbol_short!("inc"),), new_count);
        new_count
    }

    pub fn get(env: Env) -> u32 {
        env.storage().instance()
            .get(&COUNTER)
            .unwrap_or(0)
    }

    pub fn reset(env: Env) {
        env.storage().instance().set(&COUNTER, &0_u32);
    }
}
```

### 3. Escrever Testes

Adicione testes ao `src/lib.rs`:

```rust
#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::testutils::Events;
    use soroban_sdk::Env;

    #[test]
    fn test_initial_state() {
        let env = Env::default();
        let contract_id = env.register(Counter, ());
        let client = CounterClient::new(&env, &contract_id);

        assert_eq!(client.get(), 0);
    }

    #[test]
    fn test_increment() {
        let env = Env::default();
        let contract_id = env.register(Counter, ());
        let client = CounterClient::new(&env, &contract_id);

        assert_eq!(client.increment(), 1);
        assert_eq!(client.increment(), 2);
        assert_eq!(client.increment(), 3);
    }

    #[test]
    fn test_reset() {
        let env = Env::default();
        let contract_id = env.register(Counter, ());
        let client = CounterClient::new(&env, &contract_id);

        client.increment();
        client.increment();
        client.reset();

        assert_eq!(client.get(), 0);
    }
}
```

### 4. Executar Testes

```bash
cargo test
```

Saída esperada:

```
running 4 tests
test tests::test_events ... ok
test tests::test_initial_state ... ok
test tests::test_increment ... ok
test tests::test_reset ... ok

test result: ok. 4 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out
```

### 5. Compilar para o Sandbox

```bash
stellar contract build
```

### 6. Testar com o Sandbox do CLI

```bash
stellar contract invoke \
  --wasm target/wasm32-unknown-unknown/release/my_counter.optimized.wasm \
  --local \
  -- increment
```

### 7. Introduzir um Bug e Detectá-lo

Modifique `increment` para acidentalmente retornar o valor antigo:

```rust
pub fn increment(env: Env) -> u32 {
    let count: u32 = env.storage().instance()
        .get(&COUNTER)
        .unwrap_or(0);
    let new_count = count + 1;
    env.storage().instance().set(&COUNTER, &new_count);
    count  // BUG: retornando valor antigo em vez do novo
}
```

Execute os testes:

```bash
cargo test
```

O teste `test_increment` falha:

```
test tests::test_increment ... FAILED

failures:
---- tests::test_increment stdout ----
thread 'tests::test_increment' panicked at src/lib.rs:54:9:
assertion `left == right` failed
  left: 0
 right: 1
```

O teste detectou a regressão instantaneamente — sem necessidade de implantação na testnet.

### 8. Corrigir e Verificar

Corrija o bug, re-execute os testes, depois verifique com o sandbox:

```bash
cargo test                                    # feedback rápido
cargo test -- --nocapture                     # ver saída de debug
stellar contract build                        # recompilar WASM
stellar contract invoke --wasm ... --local -- increment  # verificação no sandbox
```

## Fazendo a Transição para a Testnet

Uma vez que os testes locais passem consistentemente, a transição para a testnet é direta. É também o primeiro ponto nesta página onde um comando precisa de uma conta financiada, então releia [Gerenciamento de Chaves e Segurança de Rede](#gerenciamento-de-chaves-e-segurança-de-rede) antes de adicionar `--source`: referencie a conta por alias, confirme que você está na testnet e nunca cole a chave secreta no comando. As principais diferenças são:

| Local                    | Testnet                                |
| ------------------------ | -------------------------------------- |
| Sandbox `Env::default()` | Testnet Stellar ao vivo                |
| Flag `--local`           | `--network testnet --source <account>` |
| Sem taxas                | XLM de testnet necessário              |
| Sem conta necessária     | Conta financiada necessária            |
| Execução instantânea     | Fechamentos de ledger de ~3-5 segundos |
| Isolado por execução     | Estado persistente                     |

### Checklist de Progressão

- [ ] `cargo test` passa todos os testes
- [ ] `stellar contract build` produz um WASM otimizado
- [ ] `stellar contract inspect --wasm ...` mostra o ABI esperado
- [ ] Invocações no sandbox do CLI produzem resultados corretos
- [ ] Emissões de eventos são verificadas nos testes
- [ ] A lógica de autorização é testada (se aplicável)
- [ ] Casos extremos e caminhos de erro são cobertos
- [ ] O uso de orçamento/recursos está dentro dos limites

Quando estiver pronto, prossiga para:

- [Implantar na Testnet](./deploy-testnet.md) — coloque seu contrato na testnet ao vivo
- [Interação com Contratos](./contract-interaction.md) — invoque funções em contratos implantados

## Recursos Adicionais

- [Soroban SDK Testutils](https://docs.rs/soroban-sdk/latest/soroban_sdk/testutils/index.html)
- [Referência do Soroban CLI](https://developers.stellar.org/docs/build/smart-contracts/getting-started/setup#install-the-stellar-cli)
- [Documentação de Testes Rust](https://doc.rust-lang.org/book/ch11-00-testing.html)
- [Guia de Depuração](./debugging.md)
- [Testando Cenários de Erro](./testing-errors.md)
- [Segurança de API](./api-security.md) — mantendo segredos fora do navegador e do RPC público
- [Implantar na Mainnet](./deploy-mainnet.md) — checklist pré-implantação na mainnet
