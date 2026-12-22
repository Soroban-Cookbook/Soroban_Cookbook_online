---
time: 20
title: Testando Cenários de Erro
description: Guia para testar o tratamento de erros em contratos Soroban
sidebar_position: 6
---

## Visão Geral

Testes de erro abrangentes garantem que seu contrato lida com falhas graciosamente e mantém a segurança. Este guia cobre estratégias de teste para condições de erro em contratos inteligentes Soroban.

> **Avisos de segurança e rede**
>
> Os exemplos abaixo rodam contra o ambiente de teste local do Soroban e não tocam uma rede. Antes de executar qualquer comando que fale com RPC, implante um contrato ou assine com uma chave, mantenha o seguinte em mente:
>
> - **Nunca commite ou cole chaves secretas ou frases seed.** Não as cole em terminais, rastreadores de issues, chat ou arquivos de configuração rastreados pelo git. Prefira uma identidade nomeada ou uma extensão de carteira que mantém o segredo fora do seu shell e repositório.
> - **Trate testnet e mainnet de forma diferente.** Testnet é para experimentação; mainnet lida com fundos reais. Um contrato que falha na testnet pode perder valor real na mainnet, e um teste bem-sucedido na testnet não é garantia de segurança na mainnet.
> - **Endpoints RPC e públicos não são uma muleta.** Endpoints RPC públicos podem ser lentos, inconsistentes ou indisponíveis, e não substituem operações cuidadosas. Verifique a rede e a conta antes de assinar, e use uma identidade dedicada para implantações.
>
> Veja [Fundamentos de Segurança](/docs/security/fundamentals) e [Implantar na Mainnet](/docs/getting-started/deploy-mainnet) para o checklist completo de segurança.

## Testes Básicos de Erro

### Testando Erros Esperados

Use métodos `try_*` para testar condições de erro:

```rust
#[test]
fn test_insufficient_balance() {
    let env = Env::default();
    let contract_id = env.register_contract(None, TokenContract);
    let client = TokenContractClient::new(&env, &contract_id);

    let user = Address::generate(&env);

    // Configuração: usuário tem 50 tokens
    env.storage().persistent().set(&user, &50_i128);

    env.mock_all_auths();

    // Tentar transferir 100 tokens (deve falhar)
    let result = client.try_transfer(&user, &recipient, &100);

    // Fazer asserção do erro específico
    assert_eq!(result, Err(Ok(Error::InsufficientBalance)));
}
```

### Testando Múltiplas Condições de Erro

```rust
#[test]
fn test_validation_errors() {
    let env = Env::default();
    let contract_id = env.register_contract(None, TokenContract);
    let client = TokenContractClient::new(&env, &contract_id);

    let user = Address::generate(&env);
    let recipient = Address::generate(&env);

    env.mock_all_auths();

    // Testar valor negativo
    let result = client.try_transfer(&user, &recipient, &-100);
    assert_eq!(result, Err(Ok(Error::InvalidAmount)));

    // Testar valor zero
    let result = client.try_transfer(&user, &recipient, &0);
    assert_eq!(result, Err(Ok(Error::InvalidAmount)));

    // Testar transferência para si mesmo
    let result = client.try_transfer(&user, &user, &100);
    assert_eq!(result, Err(Ok(Error::InvalidRecipient)));
}
```

## Testando Comportamento de Rollback

### Verificar Estado Inalterado Após Erro

```rust
#[test]
fn test_rollback_on_error() {
    let env = Env::default();
    let contract_id = env.register_contract(None, TokenContract);
    let client = TokenContractClient::new(&env, &contract_id);

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);

    // Configurar estado inicial
    env.storage().persistent().set(&alice, &100_i128);
    env.storage().persistent().set(&bob, &50_i128);

    env.mock_all_auths();

    // Tentar operação que deve falhar
    let result = client.try_transfer(&alice, &bob, &200);

    // Verificar que o erro ocorreu
    assert!(result.is_err());

    // Verificar que o estado não mudou (rollback funcionou)
    let alice_balance: i128 = env.storage().persistent().get(&alice).unwrap();
    let bob_balance: i128 = env.storage().persistent().get(&bob).unwrap();

    assert_eq!(alice_balance, 100);
    assert_eq!(bob_balance, 50);
}
```

## Testando Erros de Autorização

### Testando Acesso Não Autorizado

```rust
#[test]
fn test_unauthorized_transfer() {
    let env = Env::default();
    let contract_id = env.register_contract(None, TokenContract);
    let client = TokenContractClient::new(&env, &contract_id);

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    let attacker = Address::generate(&env);

    env.storage().persistent().set(&alice, &100_i128);

    // Mock de auth apenas para o atacante (não para alice)
    env.mock_auths(&[]);

    // Deve falhar - o atacante não pode transferir os tokens de alice
    let result = client.try_transfer(&alice, &bob, &50);

    assert!(result.is_err());
}
```

## Testando Casos Extremos

### Teste de Valores de Limite

```rust
#[test]
fn test_boundary_values() {
    let env = Env::default();
    let contract_id = env.register_contract(None, TokenContract);
    let client = TokenContractClient::new(&env, &contract_id);

    let user = Address::generate(&env);
    let recipient = Address::generate(&env);

    env.storage().persistent().set(&user, &i128::MAX);
    env.mock_all_auths();

    // Testar valor máximo
    let result = client.try_transfer(&user, &recipient, &i128::MAX);
    assert!(result.is_ok());

    // Testar valor mínimo válido
    let result = client.try_transfer(&user, &recipient, &1);
    assert!(result.is_ok());

    // Testar abaixo do mínimo (deve falhar)
    let result = client.try_transfer(&user, &recipient, &0);
    assert!(result.is_err());
}
```

### Teste de Overflow

```rust
#[test]
fn test_overflow_protection() {
    let env = Env::default();
    let contract_id = env.register_contract(None, TokenContract);
    let client = TokenContractClient::new(&env, &contract_id);

    let user = Address::generate(&env);

    // Definir saldo próximo ao máximo
    env.storage().persistent().set(&user, &(i128::MAX - 100));

    env.mock_all_auths();

    // Tentar adicionar mais (deve falhar ou tratar graciosamente)
    let result = client.try_mint(&user, &1000);

    // Verificar que o overflow é prevenido
    assert!(result.is_err() || client.get_balance(&user) == i128::MAX);
}
```

## Testando Erros Baseados em Tempo

### Testando Condições de Expiração

```rust
#[test]
fn test_expired_order() {
    let env = Env::default();
    env.ledger().with_mut(|li| {
        li.timestamp = 1000;
    });

    let contract_id = env.register_contract(None, OrderContract);
    let client = OrderContractClient::new(&env, &contract_id);

    let user = Address::generate(&env);

    env.mock_all_auths();

    // Criar ordem que expira em 2000
    let order_id = client.create_order(&user, &100, &1000, &2000);

    // Avançar o tempo além da expiração
    env.ledger().with_mut(|li| {
        li.timestamp = 2001;
    });

    // Tentar executar a ordem expirada
    let result = client.try_execute_order(&order_id);

    assert_eq!(result, Err(Ok(Error::OrderExpired)));
}
```

## Organização dos Testes

### Agrupando Testes de Erro

```rust
#[cfg(test)]
mod validation_tests {
    use super::*;

    #[test]
    fn test_invalid_amount() { /* ... */ }

    #[test]
    fn test_invalid_address() { /* ... */ }

    #[test]
    fn test_invalid_expiry() { /* ... */ }
}

#[cfg(test)]
mod authorization_tests {
    use super::*;

    #[test]
    fn test_unauthorized_transfer() { /* ... */ }

    #[test]
    fn test_unauthorized_mint() { /* ... */ }
}

#[cfg(test)]
mod rollback_tests {
    use super::*;

    #[test]
    fn test_rollback_on_validation_error() { /* ... */ }

    #[test]
    fn test_rollback_on_execution_error() { /* ... */ }
}
```

## Checklist de Testes de Erro

Antes de implantar, certifique-se de ter testes para:

- [ ] Todos os tipos de erro personalizados
- [ ] Falhas de validação de entrada
- [ ] Falhas de autorização
- [ ] Saldo/recursos insuficientes
- [ ] Rollback de estado em erros
- [ ] Valores de limite (mín, máx, zero)
- [ ] Condições de overflow/underflow
- [ ] Expiração baseada em tempo
- [ ] Caminhos de lógica de fallback
- [ ] Degradação graciosa
- [ ] Conflitos de operações concorrentes
- [ ] Falhas de dependências externas

## Boas Práticas

### ✅ Faça

- Teste cada caminho de erro
- Verifique o rollback de estado
- Use nomes de teste descritivos
- Teste condições de limite
- Agrupe testes de erro relacionados
- Documente o comportamento esperado
- Teste mensagens/eventos de erro

### ❌ Não Faça

- Pular testes de caminho de erro
- Testar apenas caminhos felizes
- Ignorar casos extremos
- Assumir que o rollback funciona
- Usar asserções genéricas
- Testar múltiplas coisas em um único teste

## Executando Testes de Erro

```bash
# Executar todos os testes
cargo test

# Executar módulo de teste de erro específico
cargo test validation_tests

# Executar com saída
cargo test -- --nocapture

# Executar teste específico
cargo test test_insufficient_balance
```

## Depurando Testes com Falha

Quando os testes de erro falham:

1. Verificar o erro exato retornado
2. Verificar a configuração do teste (estado inicial)
3. Confirmar a configuração do mock de auth
4. Revisar o estado do armazenamento antes/depois
5. Verificar emissões de eventos
6. Verificar o estado do ledger (tempo, sequência)

## Tópicos Relacionados

- [Padrão de Recuperação de Erros](/docs/patterns/error-recovery)
- [Conceitos de Tratamento de Erros](/docs/concepts/error-handling)
- [Tutorial do Primeiro Contrato](/docs/getting-started/first-contract)
- [Fundamentos de Segurança](/docs/security/fundamentals)
- [Implantar na Mainnet](/docs/getting-started/deploy-mainnet)

## Recursos Adicionais

- [Guia de Testes Soroban](https://developers.stellar.org/docs/build/smart-contracts/example-contracts)
- [Documentação de Testes Rust](https://doc.rust-lang.org/book/ch11-00-testing.html)
- [Soroban SDK Test Utils](https://docs.rs/soroban-sdk/latest/soroban_sdk/testutils/)
