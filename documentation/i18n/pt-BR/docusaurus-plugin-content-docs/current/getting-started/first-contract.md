---
time: 15
sidebar_position: 3
title: Seu Primeiro Contrato
description: Crie, compile e teste seu primeiro contrato inteligente Soroban do zero — uma introdução amigável para iniciantes ao desenvolvimento de contratos.
---

Este tutorial percorre o contrato Hello World canônico do cookbook: `examples/hello-world`. A implementação armazena uma saudação no **armazenamento de instância** sob a chave `"msg"`, expõe `hello` e `set_message`, e inclui dois testes unitários no mesmo crate.

Se você ainda não concluiu a configuração do ambiente, comece com o guia de [Configuração do Ambiente](./setup) e depois volte aqui. Os detalhes de compilação estão em [Build e Compilação](./building-and-compilation.md).

## O crate canônico

A fonte da verdade é:

- [`examples/hello-world/src/lib.rs`](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/blob/main/examples/hello-world/src/lib.rs)
- [`examples/hello-world/Cargo.toml`](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/blob/main/examples/hello-world/Cargo.toml)

A partir de um clone deste repositório:

```bash
cd examples/hello-world
stellar contract init my-first-contract
cd my-first-contract
```

Esse crate usa `soroban-sdk` `27.0.3` (veja seu `Cargo.toml`) e é membro do workspace Cargo `examples`.

Para criar um novo projeto vazio em vez de usar o crate do cookbook, o comando atual do Stellar CLI é `stellar contract init my-first-contract`. Após o init, substitua o exemplo gerado pela API Hello World abaixo para que o tutorial e o crate permaneçam alinhados.

## Gerenciamento de chaves e segurança de rede

Este tutorial compila e testa um contrato local, então nenhuma chave secreta é necessária ainda. Antes de passar para implantar ou invocar contratos em qualquer rede, mantenha estas regras em mente:

- **Nunca commite ou cole chaves secretas ou frases seed.** Isso inclui commitá-las no git, colá-las na linha de comando ou compartilhá-las em chat, issues ou capturas de tela. Uma chave commitada é comprometida no momento em que é enviada.
- **Prefira identidades nomeadas ou uma extensão de carteira.** Use `stellar keys generate --name <identity>` e referencie a identidade pelo nome nos comandos em vez de inserir uma chave secreta bruta. Quando um fluxo de trabalho no navegador estiver disponível, use uma extensão de carteira para que a chave nunca saia da carteira.
- **Trate redes públicas como públicas.** Testnet é para experimentos; mainnet é para valor real. Verifique a rede e a conta antes de qualquer implantação ou invocação, e nunca reutilize uma chave da mainnet para testes.
- **Mantenha endpoints RPC e chaves separados.** Configure a rede e o endpoint RPC explicitamente (por exemplo, via `stellar network` ou `--network`) em vez de depender de um padrão que pode apontar para a mainnet.

Para o checklist completo, veja os guias canônicos de segurança para iniciantes em [Implantar na testnet](./deploy-testnet.md) e o [guia de segurança de API](../security/fundamentals). As regras acima se aplicam mesmo que você não siga esses links.

## API do Contrato

`HelloWorld` expõe dois métodos:

| Método        | Argumentos        | Retorna  | Comportamento                                                              |
| ------------- | ----------------- | -------- | -------------------------------------------------------------------------- |
| `hello`       | _(nenhum)_        | `String` | Lê a chave `"msg"` do armazenamento de instância. Se não definida, retorna `"Hello, Soroban!"`. |
| `set_message` | `message: String` | `()`     | Escreve `message` no armazenamento de instância sob `"msg"`.               |

**Não existe** ponto de entrada `hello(to: String)` ou `hello(to: Symbol)`. Essas assinaturas são de tutoriais mais antigos e não correspondem a este crate.

## Entendendo o código

Abra `examples/hello-world/src/lib.rs`:

```rust
#![no_std]
use soroban_sdk:{contract, contractimpl, Env, String};

#[contract]
pub struct HelloWorld;

#[contractimpl]
impl HelloWorld {
    /// Retorna uma saudação armazenada no armazenamento de instância, ou uma saudação padrão.
    pub fn hello(env: Env) -> String {
        env.storage()
            .instance()
            .get(&"msg")
            .unwrap_or(String::from_str(&env, "Hello, Soroban!"))
    }

    /// Armazena uma mensagem de saudação personalizada.
    pub fn set_message(env: Env, message: String) {
        env.storage().instance().set(&"msg", &message);
    }
}
```

Notas que correspondem a este arquivo:

- A chave de armazenamento é o símbolo curto `"msg"`, não uma chave `String`.
- O armazenamento é **de instância** (`env.storage().instance()`), compartilhado pela instância do contrato.
- `hello` recebe apenas `env` — não recebe um argumento `to`.
- Os testes ficam no mesmo arquivo sob `#[cfg(test)]`. Não há `src/test.rs` neste crate.

O mesmo padrão é documentado com snippets em abas em [Hello World Storage](../patterns/hello-world.mdx).

## Testando o contrato

```bash
stellar contract build
```

O crate define dois testes:

- `test_default_greeting` — `hello()` retorna `"Hello, Soroban!"` antes de qualquer escrita
- `test_custom_greeting` — `set_message` depois `hello()` retorna a string armazenada

Eles registram o contrato com `env.register(HelloWorld, ())` (não o estilo mais antigo `register_contract`):

```rust
#[cfg(test)]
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

Execute-os a partir do diretório do crate (ou do workspace com `--package hello-world`):

```bash
cd examples/hello-world
cargo test
```

```bash
cd examples
cargo test --package hello-world
```

Você deve ver tanto `test_default_greeting` quanto `test_custom_greeting` passando.

## Compilando o contrato

A partir de `examples/hello-world` (ou do workspace `examples`), use o Stellar CLI atual:

```bash
stellar contract build
```

No workspace você também pode direcionar apenas este crate:

```bash
cd examples
stellar contract build --package hello-world
```

O comando antigo `soroban contract build` é o mesmo fluxo de trabalho que `stellar contract build`. Use `stellar` daqui em diante.

Como `examples` é um workspace Cargo, o artefato WASM é escrito no diretório `target` do workspace:

```
examples/target/wasm32-unknown-unknown/release/hello_world.wasm
```

`stellar contract build` otimiza o WASM por padrão. O `cargo build --target wasm32-unknown-unknown --release` direto também funciona e é o que [scripts/test-examples.sh](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/blob/main/scripts/test-examples.sh) usa para este repositório.

Veja [Build e Compilação](./building-and-compilation.md) para flags, perfis e erros comuns.

## Próximos passos

- [Padrão Hello World Storage](../patterns/hello-world.mdx) — contrato e testes em abas para este crate
- [Build e Compilação](./building-and-compilation.md) — compile seu contrato para WASM
- [Guia de Testes de Contratos](./contract-testing.md) — como escrever e executar testes
- [Implantar na testnet](./deploy-testnet.md)
- [Aprenda sobre armazenamento](../concepts/storage.md)
- [Explore padrões](../patterns/overview.md)

## Verificação de Conhecimento

Teste o que você aprendeu sobre como criar seu primeiro contrato Soroban.

<Quiz title="Verificação de Conhecimento do Primeiro Contrato" questions={[
{
id: "fc-q1",
question: "Qual comando inicializa um novo projeto de contrato inteligente Soroban?",
options: [
"stellar init my-first-contract",
"stellar contract init my-first-contract",
"cargo new my-first-contract",
"stellar new my-first-contract",
],
correctIndex: 1,
explanation: "O comando correto é `stellar contract init my-first-contract`. Isso inicializa um novo projeto Soroban com a estrutura adequada de Cargo.toml, src/lib.rs e Cargo.lock.",
},
{
id: "fc-q2",
question: "Em qual formato de arquivo o Soroban compila os contratos?",
options: [
"Binário nativo (.exe)",
"WebAssembly (.wasm)",
"JavaScript (.js)",
"LLVM IR (.ll)",
],
correctIndex: 1,
explanation: "Os contratos Soroban são compilados para WebAssembly (.wasm), permitindo execução eficiente e segura na rede Stellar.",
},
{
id: "fc-q3",
question: "Como você executa testes para seu contrato Soroban?",
options: [
"stellar test",
"cargo test",
"rustc --test src/lib.rs",
"npm test",
],
correctIndex: 1,
explanation: "O Soroban usa testes Rust padrão. Você executa `cargo test`, e os testes são definidos em um bloco `#[cfg(test)] mod test` dentro do arquivo de código-fonte do contrato.",
},
]} />

## Recursos

- [Documentação do Soroban SDK](https://docs.rs/soroban-sdk)
- [Exemplo hello-world do Cookbook](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/tree/main/examples/hello-world)
