---
title: Spike de Compilação no Navegador e no Servidor
description: Avaliação de viabilidade, design de arquitetura e análise de restrições para compilação de contratos inteligentes Soroban no navegador e no lado do servidor.
sidebar_position: 15
---

# Compilação Soroban no Navegador e no Servidor

Este documento fornece uma avaliação técnica e um spike de arquitetura para compilar contratos inteligentes Soroban fora de um ambiente de desenvolvimento CLI tradicional — avaliando especificamente a **compilação no navegador** versus **APIs de compilação remota no lado do servidor**.

> ⚠️ **Aviso de segurança e rede:** Os fluxos de trabalho abaixo envolvem execução de comandos de build, comunicação com endpoints RPC e preparação de artefatos implantáveis. Nunca commite, cole em um chat ou incorpore chaves secretas ou frases seed em código-fonte, configurações de build ou requisições de cliente. Prefira identidades nomeadas (`stellar keys`), uma carteira de hardware ou uma extensão de carteira de navegador para assinar. Trate qualquer rede pública (mainnet) como produção: transações movem fundos reais e são irreversíveis. Testnets são apenas para experimentação, e endpoints RPC públicos são infraestrutura de conveniência — não um substituto para gerenciamento cuidadoso de chaves, monitoramento e revisão operacional. Veja [Segurança de API](./api-security.md) e [Implantar na Mainnet](./deploy-mainnet.md) para as orientações canônicas.

---

## 1. Resumo Executivo

| Abordagem | Viabilidade | Restrições Principais | Recomendação |
| :--- | :--- | :--- | :--- |
| **Puro no Navegador (WASM `rustc`)** | ⚠️ Baixa / Experimental | Payload WASM do compilador de 100MB+, requisito de ~1GB+ de RAM no navegador, sem acesso ao sistema de arquivos / registro do cargo. | **Não recomendado** para IDEs Web em produção devido à sobrecarga de recursos. |
| **API de Build Remota no Servidor** | ✅ Alta / Pronto para Produção | Necessita de isolamento em sandbox containerizado, limitação de taxa e cache de compilação. | **Abordagem recomendada**. Fornece compilação WASM rápida e confiável via workers isolados. |
| **Híbrido (AST no Web Worker Local + Build no Servidor)** | ✅ Alta | Verificação de sintaxe no Web Worker do navegador, compilação completa no servidor de build remoto. | **UX Ideal**. Fornece feedback imediato no editor com saídas de build confiáveis do servidor. |

---

## 2. Avaliação de Compilação no Navegador

Compilar contratos Soroban diretamente dentro de um navegador web requer executar o compilador Rust (`rustc`) e o backend de destino LLVM como WebAssembly (`wasm32-unknown-unknown`).

```
┌────────────────────────────────────────────────────────────────────────┐
│                        Navegador / Web Worker                          │
│                                                                        │
│  Fonte (.rs) ──► [ rustc.wasm ] ──► [ Backend LLVM ] ──► WASM Bruto   │
│                         │                                              │
│               Necessita de ativo WASM de 100MB+                        │
│               Necessita de 1GB+ de RAM no navegador                    │
└────────────────────────────────────────────────────────────────────────┘
```

### Principais Desafios e Restrições Técnicas

1. **Tamanho do Binário do Compilador**:
   - Compilar `rustc` para WebAssembly resulta em um footprint de download inicial superior a **100 MB** (descomprimido).
   - Buscar e analisar esse bundle introduz latências de carregamento inicial inaceitáveis para usuários web.

2. **Sobrecarga de Memória e Desempenho**:
   - A compilação Rust depende fortemente de otimizações LLVM e expansões de macros (ex: macros `#[contract]` e `#[contractimpl]` do `soroban-sdk`).
   - Instâncias WebAssembly no navegador são limitadas por limites de memória (tipicamente 2GB ou 4GB máx por aba), levando a falhas por falta de memória em dispositivos móveis ou restritos durante passes completos de geração de código LLVM.

3. **Resolução de Dependências do Cargo**:
   - Contratos Soroban dependem do `soroban-sdk` e crates padrão (`core`, `alloc`).
   - A compilação no navegador não tem acesso a caminhos do sistema de arquivos local e crates do registro do cargo (`crates.io`) sem virtualizar camadas completas de rede/sistema de arquivos (ex: OPFS ou MEMFS).

4. **Otimização WASM (`wasm-opt`)**:
   - Binários Soroban requerem o passo `wasm-opt` para remover símbolos não utilizados e reduzir o footprint binário abaixo dos limites do ledger da rede.
   - Executar binaryen/`wasm-opt` em JS/WASM adiciona atraso de processamento adicional na thread principal do navegador ou no worker.

---

## 3. Arquitetura de Build Remota no Servidor

Uma API de build no servidor fornece um microsserviço isolado que recebe código-fonte Rust (ou templates de contrato padrão como `examples/hello-world`), compila usando `stellar contract build`, otimiza o WASM resultante e retorna o bytecode compilado e metadados ABI.

```
┌──────────────┐          POST /api/compile           ┌────────────────────────┐
│              │ ───────────────────────────────────► │  Gateway da API de Build│
│   App Web /  │                                      └───────────┬────────────┘
│   Cookbook   │                                                  │
│              │ ◄─────────────────────────────────── ┌───────────▼────────────┐
│              │      { wasm: "...", abi: [...] }     │ Worker Containerizado  │
└──────────────┘                                      │ (Docker / gVisor)      │
                                                      │  - cargo build --target wasm32-unknown-unknown --release
                                                      │  - stellar contract build (otimiza por padrão)
                                                      └────────────────────────┘
```

### Arquitetura do Sistema e Fluxo de Trabalho

> 🔐 **Antes de executar qualquer comando de build ou deploy abaixo:** confirme que você não está codificando chaves secretas, frases seed ou identidades financiadas no payload da requisição, variáveis de ambiente ou imagens de container. Use identidades nomeadas ou uma extensão de carteira para assinar, e mantenha as chaves de assinatura completamente fora do servidor de build. O serviço de compilação deve receber apenas código-fonte e metadados públicos — nunca segredos.

1. **Gateway de API / Ingestão**:
   - Aceita payload contendo `src/lib.rs` e `Cargo.toml` opcional.
   - Computa um hash SHA-256 determinístico do payload de entrada para verificar contra um **Cache de Artefatos**.

2. **Verificação de Cache**:
   - Se o SHA-256 corresponder a um build existente, retornar WASM em cache e metadados ABI imediatamente (resposta < 50ms).

3. **Sandbox de Compilação Isolado**:
   - Cria um container isolado (ex: Docker, AWS Firecracker ou sandbox gVisor).
   - Executa o mesmo caminho de compilação que este repositório usa em CI e `scripts/test-examples.sh`:
     ```bash
     cargo build --target wasm32-unknown-unknown --release
     ```
     Artefatos com formato de produção devem usar o CLI atual (otimiza por padrão):
     ```bash
     stellar contract build
     ```
     `stellar contract optimize` está obsoleto na ajuda atual do Stellar CLI; prefira `stellar contract build`.

4. **Payload de Resposta**:
   - Retorna binário WASM otimizado codificado em base64.
   - Retorna especificação JSON contendo funções do contrato, tipos e definições de erro.

---

## 4. Segurança e Limites de Recursos

> 🌐 **Risco de rede:** A própria API de build deve ser tratada como infraestrutura não confiável para qualquer coisa sensível. Não a aponte para um endpoint RPC da mainnet com uma chave financiada, e não assuma que um endpoint RPC público ou compartilhado fornece o isolamento, disponibilidade ou garantias de auditoria de um nó dedicado. Testnet vs. mainnet importa: um erro na mainnet gasta fundos reais e não pode ser revertido. Endpoints RPC/públicos não são substitutos para operações cuidadosas.

Para executar com segurança um serviço de compilação remoto aberto à web, as seguintes restrições devem ser aplicadas:

- **Timeout de Compilação**: Limite rígido de **30 segundos** por tarefa de compilação.
- **Alocação de Memória**: Máximo de **2 GB de RAM** por instância de container worker.
- **Isolamento de Rede**: Desabilitar acesso de rede de saída dentro dos containers de compilação para prevenir SSRF e requisições de rede não autorizadas.
- **Limitação de Taxa**: Limitar requisições a **10 builds/minuto por endereço IP**.
- **Efemeridade do Container**: Destruir containers worker após cada passo de build para prevenir contaminação de estado entre usuários.

---

## 5. Implementação de Referência (Interface da API do Cliente)

O serviço cliente abaixo ilustra como frontends interagem com um serviço de backend de compilação remota:

```typescript
export interface CompilationRequest {
  contractName: string;
  sourceCode: string;
  sorobanSdkVersion?: string;
}

export interface CompilationResponse {
  success: boolean;
  wasmBase64?: string;
  hash?: string;
  abi?: Record<string, unknown>;
  buildLogs?: string;
  error?: string;
}

export async function compileContractRemote(
  req: CompilationRequest,
  apiEndpoint = 'https://api.sorobancookbook.org/v1/compile'
): Promise<CompilationResponse> {
  const response = await fetch(apiEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  });

  if (!response.ok) {
    const errorText = await response.text();
    return { success: false, error: `Erro no serviço de compilação: ${errorText}` };
  }

  return response.json();
}
```

---

## Links Relacionados

- [Segurança de API](./api-security.md) — orientações canônicas de gerenciamento de chaves e proteção de API
- [Implantar na Mainnet](./deploy-mainnet.md) — implantação em produção e checklist de risco de rede
- [Guia de Build e Compilação](./building-and-compilation.md) — instruções do pipeline de build via CLI
- [Testes e Simulação Local](./local-testing-and-simulation.md) — fluxos de trabalho de teste local de contratos
- [Exemplo Hello World](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/tree/main/examples/hello-world) — template de contrato alvo
