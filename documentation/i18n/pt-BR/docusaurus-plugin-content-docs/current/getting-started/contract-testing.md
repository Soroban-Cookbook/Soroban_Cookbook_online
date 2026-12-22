---
time: 25
sidebar_position: 5
title: Guia de Testes de Contratos
description: Escreva testes de contratos Soroban com Env::default(), env.register, clientes gerados, mocks de auth e helpers de snapshot que correspondem aos exemplos neste repositório.
image: /img/soroban-social-card.png
---

# Guia de Testes de Contratos

Este guia mostra os padrões de teste usados neste repositório hoje:

- `Env::default()` para um sandbox Soroban limpo
- `env.register(...)` para implantar um contrato nesse sandbox
- clientes gerados como `HelloWorldClient`
- `env.mock_all_auths()` para testes com muita autenticação
- testes de snapshot que definem o ledger e verificam leituras históricas

Se você quiser executar todos os crates de exemplo da mesma forma que o CI faz, use `./scripts/test-examples.sh`.

## A estrutura básica de um teste

Todo teste de contrato começa com um `Env` limpo, registra o contrato e cria um cliente.

O menor exemplo neste repositório é `examples/hello-world`.

```rust
#[test]
mod tests {
    use super::*;
    use soroban_sdk::Env;

    #[test]
    fn test_default_greeting() {
        let env = Env::default();
        let contract_id = env.register(HelloWorld, ());
        let client = HelloWorldClient::new(&env, &contract_id);

        assert_eq!(
            client.hello(),
            String::from_str(&env, "Hello, Soroban!")
        );
    }

    #[test]
    fn test_custom_greeting() {
        let env = Env::default();
        let contract_id = env.register(HelloWorld, ());
        let client = HelloWorldClient::new(&env, &contract_id);

        client.set_message(&String::from_str(&env, "Greetings from Soroban!"));

        assert_eq!(
            client.hello(),
            String::from_str(&env, "Greetings from Soroban!")
        );
    }
}
```

A parte importante é o fluxo:

1. Criar `Env::default()`
2. Registrar o contrato com `env.register(ContractName, ())`
3. Construir o cliente gerado com `ContractNameClient::new(&env, &contract_id)`
4. Chamar métodos através do cliente e fazer asserções nos resultados

Esse padrão substitui o estilo mais antigo `register_contract` de exemplos anteriores do SDK.

## Testando contratos com muita autenticação

Quando um contrato usa `require_auth`, o repositório geralmente habilita o mock de auth em testes que não estão verificando especificamente falhas de permissão.

`examples/token-transfer` é um bom exemplo.

```rust
#[config(test)]
mod tests {
    use super::*;
    use soroban_sdk:{testutils::Address as _, Env};

    fn setup() -> (Env, TokenTransferClient<'static>) {
        let env = Env::default();
        env.mock_all_auths();
        let contract_id = env.register(TokenTransfer, ());
        let client = TokenTransferClient::new(&env, &contract_id);
        (env, client)
    }

    #[test]
    fn test_transfer_moves_tokens() {
        let (env, client) = setup();
        let alice = Address::generate(&env);
        let bob = Address::generate(&env);

        client.mint(&alice, &1000);
        client.transfer(&alice, &bob, &400);

        assert_eq!(client.balance(&alice), 600);
        assert_eq!(client.balance(&bob), 400);
    }

    #[test]
    fn test_transfer_from_fails_on_insufficient_allowance() {
        let (env, client) = setup();
        let alice = Address::generate(&env);
        let bob = Address::generate(&env);
        let carol = Address::generate(&env);

        client.mint(&alice, &1000);
        client.approve(&alice, &bob, &200);

        let result = client.try_transfer_from(&bob, &alice, &carol, &300);

        assert_eq!(result, Err(Ok(Error::InsufficientAllowance)));
        assert_eq!(client.balance(&alice), 1000);
        assert_eq!(client.allowance(&alice, &bob), 200);
    }
}
```

Use `env.mock_all_auths()` quando o teste deve focar no comportamento do contrato em vez da verificação de assinaturas.

Se você quiser testar as próprias falhas de auth, pule o mock e faça asserções no resultado `try_*`.

## Testando snapshots

Alguns contratos neste repositório armazenam estado em um ponto no tempo e expõem leituras de snapshot. Os exemplos de snapshot mostram duas ideias importantes:

- definir o ledger antes de tirar um snapshot
- verificar que a leitura histórica está congelada após mudanças de estado posteriores

De `examples/balance-snapshot`:

```rust
#[test]
mod tests {
    use super::*;
    use soroban_sdk {
        testutils:{Address as _, Ledger, LedgerInfo},
        vec, Env,
    };

    fn setup() -> (Env, BalanceSnapshotClient<'static>) {
        let env = Env::default();
        env.mock_all_auths();
        let contract_id = env.register(BalanceSnapshot, ());
        let client = BalanceSnapshotClient::new(&env, &contract_id);
        (env, client)
    }

    fn set_ledger(env: &Env, seq: u32, timestamp: u64) {
        env.ledger().set(LedgerInfo {
            timestamp,
            protocol_version: 22,
            sequence_number: seq,
            network_id: Default::default(),
            base_reserve: 10,
            min_temp_entry_ttl: 1,
            min_persistent_entry_ttl: 1,
            max_entry_ttl: 6_312_000,
        });
    }

    #[test]
    fn test_snapshot_preserves_historical_state() {
        let (env, client) = setup();
        let alice = Address::generate(&env);
        let bob = Address::generate(&env);

        client.mint(&alice, &1000);

        let snapshot_id = client.take_snapshot(&vec[&env, alice.clone(), bob.clone()]);

        client.transfer(&alice, &bob, &400);

        assert_eq!(client.snapshot_balance(&snapshot_id, &alice), Some(1000));
        assert_eq!(client.snapshot_balance(&snapshot_id, &bob), Some(0));
        assert_eq!(client.balance(&alice), 600);
        assert_eq!(client.balance(&bob), 400);
    }
}
```

O mesmo padrão funciona para `examples/token-snapshot`:

- criar um helper que registra o contrato
- definir o ledger antes do snapshot se você precisar de metadados estáveis
- fazer asserções em contagens, saldos e metadados do snapshot

## Gerenciamento de chaves e segurança de rede

Antes de passar do `Env` em memória para qualquer comando que toque uma carteira, endpoint RPC ou uma rede implantada, mantenha estas regras em mente:

- **Nunca commite ou cole chaves secretas ou frases seed.** Isso inclui fixtures de teste, histórico do shell, logs de CI, threads de chat e comentários de issues. Trate qualquer chave exposta como comprometida e rotacione-a imediatamente.
- **Prefira identidades nomeadas ou uma extensão de carteira.** Use o suporte a identidades nomeadas do CLI ou uma extensão de carteira de navegador em vez de chaves secretas inline em comandos. Mantenha identidades de teste separadas de qualquer identidade usada na mainnet.
- **Use testnet para experimentos.** Faucets de testnet e tokens de teste existem para que você nunca precise experimentar com fundos reais. Implantações na mainnet custam taxas reais e são irreversíveis.
- **Endpoints RPC e públicos não são substitutos para operações cuidadosas.** Um endpoint RPC público pode ser lento, com limite de taxa ou observado. Não envie segredos para ele, e não trate uma transação bem-sucedida na testnet como prova de que o mesmo comando é seguro na mainnet.
- **Verifique a rede antes de assinar.** Confirme a frase de rede e a URL RPC em sua configuração antes de qualquer comando que assine ou envie uma transação.

Essas diretrizes se aplicam aos comandos na próxima seção e a qualquer fluxo de implantação que você construa sobre os padrões de teste acima.

## Executando testes

Para executar um crate de exemplo diretamente:

```bash
cargo test --manifest-path examples/hello-world/Cargo.toml
```

Para executar todos os crates de exemplo da forma que o CI faz:

```bash
./scripts/test-examples.sh
```

Para executar um único exemplo através do script compartilhado:

```bash
./scripts/test-examples.sh hello-world
```

O script também lida com exemplos que precisam de etapas de build extras primeiro, como `contract-factory` e `upgradeable`.

## Bons hábitos

- Mantenha o helper `setup()` pequeno e reutilizável.
- Use um comportamento por teste quando possível.
- Prefira métodos `try_*` quando quiser fazer asserções em falhas.
- Faça asserções de que o estado não mudou após operações rejeitadas.
- Use helpers específicos de snapshot para leituras históricas em vez de reutilizar asserções de saldo atual.
- [Testes e Simulação Local](./local-testing-and-simulation.md) - Fluxo de trabalho local canônico
- [Testando Cenários de Erro](./testing-errors.md) - Padrões de teste de erros
- [Build e Compilação](./building-and-compilation.md) - Detalhes do sistema de build

## Documentação relacionada

- [Testes e Simulação Local](./local-testing-and-simulation.md)
- [Testando Cenários de Erro](./testing-errors.md)
- [Adicionando um Exemplo de Código Testado](/docs/contributing/add-tested-example)
- [Segurança de API](https://developers.stellar.org/docs/learn-and-build/guides-and-tutorials/api-security)
- [Implantar na Mainnet](https://developers.stellar.org/docs/learn-and-build/guides-and-tutorials/deploy-to-mainnet)
