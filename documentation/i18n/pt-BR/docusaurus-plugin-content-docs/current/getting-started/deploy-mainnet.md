---
time: 30
title: Implantar na Mainnet
description: Um guia consciente de riscos para implantar contratos inteligentes Soroban na mainnet da Stellar — checklist pré-implantação, controle de release, controles de segurança e monitoramento pós-implantação.
sidebar_position: 6
---

Implantar na mainnet da Stellar é uma via de mão única: **não há desfazer**. Bugs chegam com consequências financeiras reais, e o custo de remediar uma vulnerabilidade após a implantação é sempre maior do que o custo de preveni-la antes. Este guia percorre cada estágio de uma implantação em produção — desde a verificação pré-implantação até o monitoramento pós-implantação — com controles de segurança explícitos em cada etapa.

> **Complete [Implantar na Testnet](./deploy-testnet.md) primeiro.** Cada etapa neste guia assume que seu contrato foi implantado, invocado e totalmente validado na testnet.

---

## Leitura obrigatória / checklist de segurança

**A implantação na mainnet não é um comando para executar cegamente.** Os exemplos do Cookbook mostram sintaxe do CLI; eles não substituem o design de upgrade, autorização, uma parada de emergência ou um runbook operacional. Trabalhe nos recursos abaixo antes de enviar uma transação na mainnet.

### Leitura obrigatória

Leia estas páginas e exemplos do repositório. Os links são para arquivos que existem neste cookbook:

1. **[Ciclo de Vida do Contrato e Segurança de Upgrade](../patterns/lifecycle-upgrades.mdx)** — `upgrade` deve chamar `admin.require_auth()` antes de `env.deployer().update_current_contract_wasm`. Complete o [Checklist de Resumo](../patterns/lifecycle-upgrades.mdx#summary-checklist) na testnet primeiro.
2. **[Exemplo upgradeable](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/tree/main/examples/upgradeable)** — `upgrade(new_wasm_hash)` testado com admin armazenado no construtor (`examples/upgradeable/src/lib.rs`).
3. **[Exemplo emergency-stop](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/tree/main/examples/emergency-stop)** — `pause()` / `unpause()` controlados pelo admin e `fail_if_paused` nos pontos de entrada operacionais (`examples/emergency-stop/src/lib.rs`).
4. **[Autorização e Controle de Acesso](../patterns/authorization.mdx)** — `require_auth`, papéis, privilégio mínimo (`examples/authorization`, `examples/access-control`).
5. **[Exemplo de carteira multisig](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/tree/main/examples/multisig-wallet)** — M-de-N signatários e execução por threshold (`examples/multisig-wallet/src/lib.rs`). Veja também [Conceitos de Autorização](../concepts/authorization.md).
6. **[Timelock Vault](../patterns/timelock-vault.mdx)** — liberação com atraso de tempo (`examples/timelock-vault`).
7. **[Segurança de Governança](../security/fundamentals)** — timelock entre aprovação e execução de ações sensíveis (incluindo upgrades).
8. **[Fundamentos de Segurança](../security/fundamentals.md)** — classes de vulnerabilidade para revisar antes da produção.

### Salvaguardas de produção (terminologia deste repositório)

- **Autoridade de upgrade:** apenas um `Address` admin que tenha chamado `require_auth` pode chamar `upgrade`. Uma única chave de software não é suficiente para produção; prefira uma carteira de hardware, uma conta multi-assinatura e um **timelock** para que os usuários possam sair antes que um upgrade pendente seja aplicado.
- **Parada de emergência / circuit breaker:** implemente `pause` / `unpause` (controlado pelo admin) e chame `fail_if_paused` no topo das funções operacionais. A seção de resposta a incidentes abaixo usa esses nomes de método, não uma API fictícia `set_paused`.
- **Testnet vs mainnet:** itere na testnet (e simulação local). A mainnet é permanente, custa XLM real e não tem Friendbot.

### Política de segredos

**Nunca coloque chaves privadas, frases seed, segredos de mainnet financiados ou credenciais de produção reais neste repositório, em pull requests, em issues ou em exemplos de documentação.**

- Use **identidades nomeadas do Stellar CLI** (por exemplo `mainnet-deployer`) armazenadas localmente ou no armazenamento seguro do SO (`stellar keys generate … --secure-store`).
- Os comandos abaixo usam placeholders como `$CONTRACT_ID` e **nomes** de identidade. Não cole uma chave secreta `S…` ou uma frase de 24 palavras em um comando, captura de tela ou commit.
- Não passe `--as-secret` em exemplos compartilhados. Não commite `.stellar`, arquivos de chave ou valores `.env` que contenham segredos de produção.

Se um comando abaixo usar `--source mainnet-deployer`, isso é um **nome de identidade**, não uma chave.

---

## Estágio 1: Checklist pré-implantação

Trabalhe em cada item deste checklist antes de tocar na mainnet. Não pule itens e não implante se algum item estiver sem resolução.

### Qualidade do código

- [ ] Todos os testes unitários passam: `cargo test`
- [ ] Todos os testes de integração passam contra um ambiente local ou de testnet
- [ ] Sem avisos do compilador na base de código de produção (`RUSTFLAGS="-D warnings" cargo build`)
- [ ] O tamanho do WASM do contrato está dentro dos limites on-chain (≤ 64 KB comprimido após `stellar contract optimize`)
- [ ] Auditoria de dependências passou: `cargo audit` não retorna descobertas de alta severidade

### Revisão de segurança

- [ ] Toda função pública que muta estado é protegida por `require_auth` ou equivalente
- [ ] Toda aritmética usa métodos `checked_*` ou tipos com proteção contra overflow
- [ ] O estado é atualizado **antes** de qualquer chamada cross-contract (padrão Checks-Effects-Interactions)
- [ ] Todas as entradas fornecidas pelo usuário são validadas (valores > 0, endereços não zero/self, sem valores fora do intervalo)
- [ ] Sem loops ou coleções ilimitadas que crescem sem limite
- [ ] Pelo menos um par revisou a lógica do contrato e as suposições de segurança
- [ ] A autoridade de upgrade (se houver) está bloqueada para um admin controlado por carteira de hardware **ou multi-sig / com timelock** — veja [Leitura obrigatória](#leitura-obrigatória--checklist-de-segurança)
- [ ] Parada de emergência (`pause` / `unpause` + `fail_if_paused`) está implementada, ou a imutabilidade é um risco aceito explicitamente
- [ ] Para upgrades: complete o [Checklist de Verificação de Upgrade WASM](../security/upgrade-checklist.md)

### Validação na testnet

- [ ] O contrato foi implantado na testnet e cada função invocada pelo menos uma vez
- [ ] Caminhos de erro e casos extremos testados (saldo insuficiente, chamadas não autorizadas, valores de limite)
- [ ] Interações cross-contract validadas de ponta a ponta na testnet
- [ ] Eventos emitidos conforme esperado e decodificados corretamente
- [ ] Consumo de gas por função está dentro do orçamento esperado
- [ ] O crescimento de armazenamento por operação é compreendido e limitado

### Prontidão operacional

- [ ] O ID do contrato será registrado e copiado imediatamente após a implantação
- [ ] O par de chaves do admin está armazenado em uma carteira de hardware ou multi-sig
- [ ] A estratégia de monitoramento está em vigor (veja [Estágio 4](#estágio-4-monitoramento-pós-implantação))
- [ ] O plano de resposta a incidentes está documentado: quem é notificado, como o contrato é pausado ou migrado
- [ ] A equipe revisou a [Leitura obrigatória / checklist de segurança](#leitura-obrigatória--checklist-de-segurança) e os [Fundamentos de Segurança](../security/fundamentals.md)

---

## Estágio 2: Configurar para mainnet

### Gerar e proteger um par de chaves da mainnet

Nunca reutilize seu par de chaves da testnet na mainnet. Gere uma identidade dedicada para a mainnet:

```bash
stellar keys generate mainnet-deployer --secure-store
```

Visualize a chave pública (isso imprime um endereço, não um segredo):

```bash
stellar keys public-key mainnet-deployer
```

**Armazene a frase seed offline.** A chave do deployer só precisa existir tempo suficiente para implantar e inicializar o contrato. Após a inicialização, transfira os direitos de admin para um endereço de carteira de hardware e exclua ou arquive a chave do deployer.

### Financiar a conta do deployer

Compre XLM e envie para sua chave pública do deployer. Você precisa de XLM suficiente para cobrir:

- A **reserva base** (atualmente 0,5 XLM por entrada do ledger)
- **Taxas de transação** para as chamadas de implantação e inicialização (tipicamente alguns stroop cada)
- Um buffer para taxas de retry inesperadas

Verifique a chave pública em um explorador confiável ou seu provedor RPC **antes** de implantar. Não há Friendbot na mainnet. Não cole segredos de conta no CLI para "verificar um saldo".

### Adicionar a rede mainnet

> Veja a matriz de [Redes Stellar](./networks.md) para a URL RPC de cada rede,
> frase de rede e friendbot.

```bash
stellar network add \
  --rpc-url <sua-url-rpc-mainnet-confiavel> \
  --network-passphrase "Public Global Stellar Network ; September 2015" \
  mainnet
```

Use uma URL RPC de um provedor em que você confia, ou execute seu próprio nó Soroban RPC. Não commite chaves de API ou a URL RPC preenchida neste repositório.

Verifique se a rede está configurada:

```bash
stellar network ls
```

---

## Estágio 3: Implantar

### Compilar o artefato de produção

Sempre compile imediatamente antes de implantar. Não implante um arquivo WASM compilado anteriormente em uma máquina diferente.

```bash
cd my-contract
stellar contract build
```

Verifique o artefato:

```bash
ls -lh target/wasm32-unknown-unknown/release/my_contract.wasm
```

Registre o hash SHA-256 do artefato que você está prestes a implantar. Este hash é sua trilha de auditoria:

```bash
sha256sum target/wasm32-unknown-unknown/release/my_contract.wasm
```

### Construir a transação sem enviá-la

`--sim-only` não é um flag atual do `stellar contract deploy`. Para construir a transação de implantação **sem enviá-la**, use `--build-only` (imprime o XDR da transação no stdout):

```bash
stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/my_contract.wasm \
  --source mainnet-deployer \
  --network mainnet \
  --build-only
```

Para simular esse envelope contra seu RPC configurado, redirecione para `stellar tx simulate` (requer `--source-account` e `--network` conforme a ajuda atual do CLI). Se qualquer etapa falhar, pare. Não implante.

### Implantar na mainnet

```bash
CONTRACT_ID=$(stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/my_contract.wasm \
  --source mainnet-deployer \
  --network mainnet)

echo "Contract ID: $CONTRACT_ID"
```

> **Registre o Contract ID imediatamente.** Escreva-o em um arquivo, seu runbook de incidentes e sua configuração de monitoramento. Um Contract ID perdido não pode ser recuperado — você precisaria reimplantar.

```bash
echo "$CONTRACT_ID" > mainnet-contract-id.txt
```

### Inicializar o contrato

A maioria dos contratos de produção requer uma chamada de inicialização para definir o endereço do admin, estado inicial ou configuração:

```bash
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source mainnet-deployer \
  --network mainnet \
  -- initialize \
  --admin <chave-publica-carteira-hardware> \
  --other-param <valor>
```

> **Defina o admin para uma carteira de hardware ou endereço multi-sig**, não o par de chaves do deployer. O par de chaves do deployer não deve ter mais poder após a inicialização.

### Verificar a implantação

Confirme que o contrato está ativo e a inicialização está correta:

```bash
# Inspecionar a interface do contrato on-chain
stellar contract info interface \
  --id "$CONTRACT_ID" \
  --network mainnet
```

Invoque uma função **somente leitura** que seu contrato realmente exporta. Para o exemplo upgradeable do cookbook, isso é `version` ou `get_value`; para emergency-stop é `is_paused`. Não assuma que um método `get_admin` existe.

```bash
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source mainnet-deployer \
  --network mainnet \
  -- version
```

Verifique em um explorador de blocos:

- [Stellar Expert (mainnet)](https://stellar.expert/explorer/public)
- Pesquise pelo seu Contract ID ou endereço da conta do deployer

---

## Estágio 4: Monitoramento pós-implantação

A implantação não é o fim de suas responsabilidades — é o começo. Um contrato que ninguém está monitorando é um contrato esperando para ser explorado.

### O que monitorar

| Sinal                             | Por que importa                                                |
| --------------------------------- | -------------------------------------------------------------- |
| Volume de transações por função   | Picos repentinos podem indicar tentativa de exploit ou atividade de bot |
| Taxa de transações com falha      | Erros crescentes podem sinalizar entradas inesperadas ou corrupção de estado |
| Saldo do contrato / holdings de tokens | Saídas inexplicadas requerem investigação imediata      |
| Emissões de eventos               | Eventos ausentes ou inesperados revelam anomalias de lógica    |
| Ações do admin                    | Qualquer chamada de admin não autorizada é um incidente crítico |
| Crescimento de armazenamento      | Crescimento ilimitado leva a eventual DoS via escalada de taxas |

### Como monitorar

**Alertas do Stellar Expert** — configure observadores de endereço em [stellar.expert](https://stellar.expert/explorer/public) para o endereço do seu contrato e endereço do admin.

**Streaming do Horizon** — assine o endpoint de transações para seu contrato:

```bash
curl "https://horizon.stellar.org/accounts/<CONTRACT_ID>/transactions?cursor=now" \
  -H "Accept: text/event-stream"
```

**Scripts personalizados** — consulte o RPC Soroban para mudanças de entrada do ledger e histórico de eventos:

```bash
# Buscar eventos recentes para seu contrato
stellar events \
  --id "$CONTRACT_ID" \
  --network mainnet \
  --count 100
```

**Serviços de terceiros** — plataformas como Nansen, Dune ou dashboards Grafana personalizados podem ser apontados para feeds de dados da Stellar para monitoramento de produção sustentado.

### Configurando alertas

No mínimo, configure alertas para:

1. Qualquer chamada a funções somente de admin (mint, upgrade, set_admin)
2. Saldo de tokens caindo abaixo de um threshold
3. Taxa de falha de transações excedendo 5% em uma janela de 10 minutos
4. Contagem de entradas de armazenamento crescendo mais rápido do que o esperado

---

## Estágio 5: Resposta a incidentes

Mesmo contratos bem auditados encontram situações inesperadas. Tenha um plano antes de precisar.

### Mecanismos de pausa

Se seu contrato implementa o padrão [emergency-stop](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/tree/main/examples/emergency-stop) do cookbook, mantenha a identidade do admin disponível para uso de emergência. A API testada é `pause` / `unpause` (cada uma chama `admin.require_auth()`), não `set_paused`:

```bash
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source admin-hardware-wallet \
  --network mainnet \
  -- pause
```

`admin-hardware-wallet` é um **nome de identidade do CLI**. Use uma identidade controlada por carteira de hardware ou multisig; nunca incorpore uma chave secreta neste comando.

Se seu contrato não implementa pause, suas opções são limitadas a:

- Revogar permissões / aprovações no nível do token
- Comunicar o problema publicamente para que os usuários parem de interagir
- Implantar um caminho de migração se o contrato for atualizável

### Migração / upgrade

Se seu contrato usa o [padrão de upgrade](../patterns/lifecycle-upgrades.mdx) conforme implementado em [`examples/upgradeable`](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/tree/main/examples/upgradeable):

```bash
# Compilar o contrato corrigido
stellar contract build

# Fazer upload do novo WASM (obtém um novo hash)
stellar contract upload \
  --wasm target/wasm32-unknown-unknown/release/my_contract.wasm \
  --source admin-hardware-wallet \
  --network mainnet

# Invocar o ponto de entrada de upgrade com o novo hash
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source admin-hardware-wallet \
  --network mainnet \
  -- upgrade --new_wasm_hash <novo-hash>
```

> **Teste todo upgrade na testnet primeiro**, mesmo sob pressão de tempo. Uma transação de upgrade quebrada na mainnet pode ser irrecuperável.

### Comunicação

- Anuncie incidentes nos canais sociais do seu projeto prontamente
- Forneça uma linha do tempo e avaliação de impacto dentro de 24 horas
- Não minimize a gravidade — os usuários precisam de informações precisas para se proteger

---

## Mainnet vs testnet: diferenças principais

| Aspecto                 | Testnet                     | Mainnet                     |
| ----------------------- | --------------------------- | --------------------------- |
| Valor do XLM            | Gratuito (Friendbot)        | Valor monetário real        |
| Risco de reset          | Rede reseta periodicamente  | Permanente — sem resets     |
| Persistência do Contract ID | Pode ser perdido após reset | Permanente                |
| Urgência de taxas       | Baixa                       | Pode aumentar durante congestionamento |
| Explorador              | testnet.stellar.expert      | stellar.expert              |
| Endpoint RPC            | soroban-testnet.stellar.org | Específico do provedor      |
| Custo de erro           | Baixo (sem valor real)      | Alto (pode ser irreversível)|

---

## Resumo dos controles de segurança

| Controle                 | Requisito                              |
| ------------------------ | -------------------------------------- |
| Validação na testnet     | Obrigatório — todas as funções testadas|
| Revisão de segurança     | Obrigatório — pelo menos um revisor    |
| `cargo audit`            | Obrigatório — sem descobertas de alta severidade |
| Armazenamento da chave admin | Carteira de hardware ou multi-sig  |
| Ciclo de vida da chave do deployer | Criar → implantar → inicializar → aposentar |
| Hash do artefato registrado | Obrigatório — registrado antes da implantação |
| Verificação pós-implantação | Obrigatório — inspecionar + chamada somente leitura |
| Monitoramento em vigor   | Obrigatório — antes de entrar em produção |
| Plano de resposta a incidentes | Documentado antes de entrar em produção |

---

## Checklist completo de implantação na mainnet

Copie este checklist em suas notas de release para cada implantação na mainnet.

### Pré-implantação

- [ ] `cargo test` passa
- [ ] `cargo audit` passa
- [ ] Revisão de segurança concluída e aprovação obtida
- [ ] Validação na testnet completa (todas as funções, caminhos de erro, casos extremos)
- [ ] Artefato WASM compilado recentemente e hash registrado
- [ ] Conta da mainnet financiada com XLM suficiente
- [ ] Endereço do admin é uma carteira de hardware ou multi-sig

### Implantação

- [ ] Transação de implantação `--build-only` compila com sucesso (não envie até que seja revisada)
- [ ] Contrato implantado e Contract ID registrado em pelo menos dois lugares
- [ ] Chamada de inicialização bem-sucedida
- [ ] Admin definido para carteira de hardware / multi-sig (não o deployer)
- [ ] Chave do deployer descomissionada ou arquivada
- [ ] Verificação on-chain via inspetor e explorador de blocos

### Pós-implantação

- [ ] Monitoramento ativo (transações, saldos, eventos, ações do admin)
- [ ] Alertas configurados para anomalias
- [ ] Plano de resposta a incidentes comunicado à equipe
- [ ] Contract ID e endereço do admin publicados na documentação do projeto

---

## Próximos passos

- [Interação com Contratos](./contract-interaction.md) — invoque funções em seu contrato implantado
- [Fundamentos de Segurança](../security/fundamentals.md) — classes de vulnerabilidade e padrões de mitigação
- [Ciclo de Vida do Contrato e Upgrades](../patterns/lifecycle-upgrades.mdx) — planeje upgrades futuros com segurança
- [Exemplo emergency-stop](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/tree/main/examples/emergency-stop)
- [Timelock Vault](../patterns/timelock-vault.mdx)
- [Segurança de Governança](../security/fundamentals)

## Recursos adicionais

- [Explorador de blocos Stellar Expert](https://stellar.expert/explorer/public)
- [Página de status da Stellar](https://status.stellar.org)
- [Referência do Soroban CLI](https://developers.stellar.org/docs/build/smart-contracts/getting-started/setup#install-the-stellar-cli)
- [Stellar Discord — canal #soroban](https://discord.gg/stellardev)
