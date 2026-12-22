---
time: 10
sidebar_position: 6.5
title: Redes Stellar
description: Uma tabela das quatro redes Stellar — local/standalone, testnet, futurenet e mainnet — com URLs RPC, friendbot, frases de rede e quando usar cada uma.
image: /img/soroban-social-card.png
---

# Redes Stellar

Os contratos Soroban rodam nas mesmas quatro redes Stellar para as quais você implanta. Cada rede tem uma **frase de rede** única que é hasheada em cada assinatura: uma transação assinada para uma rede é **inválida em todas as outras redes**. Errar a frase (ou a URL RPC) é a falha de implantação mais comum, então mantenha esta tabela à mão.

| Rede | Quando usar | URL RPC | Frase de rede | Friendbot / faucet |
| ------- | -------------- | ------- | ------------------ | ------------------ |
| **Local** (`stellar container` / Docker) | Iteração rápida e offline; testes determinísticos; sem taxas | `http://localhost:8000/rpc` | `Standalone Network ; February 2017` | `http://localhost:8000/friendbot` |
| **Testnet** | Desenvolvimento e validação compartilhados e estáveis | `https://soroban-testnet.stellar.org` | `Test SDF Network ; September 2015` | `https://friendbot.stellar.org` |
| **Futurenet** | Recursos de protocolo de ponta antes de chegarem à testnet | `https://rpc-futurenet.stellar.org` | `Test SDF Future Network ; October 2022` | `https://friendbot-futurenet.stellar.org` |
| **Mainnet** | Produção — XLM real, permanente, sem resets | Específico do provedor (traga seu próprio RPC) | `Public Global Stellar Network ; September 2015` | Nenhum |

---

## Guia rápido de escolha

- **Iterando em código ou CI?** Use **local**. É instantâneo, gratuito e completamente isolado — ideal para testes unitários e execuções reproduzíveis.
- **Prototipando contra uma rede compartilhada?** Use **testnet**. Ela espelha o comportamento da mainnet, fica ativa continuamente e financia contas gratuitamente via Friendbot.
- **Testando os recursos mais recentes de protocolo/SDK?** Use **futurenet**. Ela rastreia upgrades de rede não lançados, reseta de forma imprevisível e não deve ser tratada como estável.
- **Enviando valor real?** Use **mainnet**. Não há Friendbot — você adquire XLM e traz seu próprio endpoint RPC confiável. Veja [Implantar na Mainnet](/docs/getting-started/deploy-mainnet).

> **Erros de frase.** Se uma transação falhar com `bad auth` ou `unknown network passphrase`, você assinou para a rede errada — verifique a frase em sua configuração do SDK ou `stellar network` contra a tabela acima.

---

## Local / standalone

Uma rede local (standalone) roda inteiramente em sua máquina com tudo ouvindo na porta `8000`. A maneira mais rápida de iniciar uma é o Stellar CLI:

```bash
stellar container start
```

Ou com Docker diretamente:

```bash
docker run -i -p 8000:8000 stellar/quickstart --local
```

Depois configure a rede no Stellar CLI:

```bash
stellar network add --global local \
  --rpc-url http://localhost:8000/rpc \
  --network-passphrase "Standalone Network ; February 2017"
```

Financie uma conta com o Friendbot local:

```bash
curl "http://localhost:8000/friendbot?addr=$(stellar keys address alice)"
```

Uma rede standalone fecha um ledger a cada segundo aproximadamente, então implantações e invocações são efetivamente instantâneas. O estado é apagado quando você para o container — [Testes e Simulação Local](/docs/getting-started/local-testing-and-simulation) cobre o fluxo de trabalho offline completo.

---

## Testnet

A principal rede de desenvolvimento público. Ela é resetada algumas vezes por ano (anunciado com antecedência), então qualquer coisa que você implantar pode desaparecer depois — trate-a como descartável.

```bash
stellar network add --global testnet \
  --rpc-url https://soroban-testnet.stellar.org \
  --network-passphrase "Test SDF Network ; September 2015"
```

Financie uma conta:

```bash
stellar keys fund alice --network testnet
# ou
curl "https://friendbot.stellar.org?addr=$(stellar keys address alice)"
```

Etapas completas de implantação: [Implantar na Testnet](/docs/getting-started/deploy-testnet).

---

## Futurenet

A Futurenet executa recursos de protocolo que ainda não chegaram à testnet ou mainnet, tornando-a o lugar para experimentar capacidades novas do SDK e da rede. Ela reseta **conforme necessário, sem aviso**, então é inadequada para qualquer coisa que deva persistir.

```bash
stellar network add --global futurenet \
  --rpc-url https://rpc-futurenet.stellar.org \
  --network-passphrase "Test SDF Future Network ; October 2022"
```

Financie uma conta:

```bash
curl "https://friendbot-futurenet.stellar.org?addr=$(stellar keys address alice)"
```

---

## Mainnet

A rede de produção. As implantações são permanentes, o estado é valioso e não há **Friendbot** — as contas são financiadas com XLM real que você compra e envia. A Stellar não publica um RPC de mainnet público para uso em produção; configure seu próprio nó ou o endpoint de um provedor confiável:

```bash
stellar network add --global mainnet \
  --rpc-url <sua-url-rpc-mainnet-confiavel> \
  --network-passphrase "Public Global Stellar Network ; September 2015"
```

Veja [Implantar na Mainnet](/docs/getting-started/deploy-mainnet) para o fluxo de trabalho completo consciente de riscos.

---

## Verificando sua configuração de rede

Confirme o que o CLI resolve para um nome:

```bash
stellar network ls
```

Se a URL RPC ou a frase parecer errada, remova e adicione novamente a rede ou edite a entrada diretamente. Em caso de dúvida, verifique a saúde da rede:

```bash
curl -X POST "<rpc-url>" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"getHealth"}'
```

Um RPC saudável retorna `{"status":"healthy"}`.

---

## Próximos passos

- [Implantar na Testnet](/docs/getting-started/deploy-testnet) — coloque um contrato na rede de teste compartilhada
- [Implantar na Mainnet](/docs/getting-started/deploy-mainnet) — implantação em produção consciente de riscos
- [Testes e Simulação Local](/docs/getting-started/local-testing-and-simulation) — itere sem nenhuma rede
- [Documentação de redes Stellar](https://developers.stellar.org/docs/networks) — comparação oficial e frases de rede
