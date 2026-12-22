---
time: 25
title: Configuração no macOS
description: Configure seu ambiente de desenvolvimento Soroban no macOS — Intel e Apple Silicon.
---

# Configuração do Ambiente no macOS

Configure seu ambiente de desenvolvimento Soroban no macOS. Este guia cobre Macs Intel e Apple Silicon (M1/M2/M3) rodando macOS 11 (Big Sur) ou posterior. Após a configuração, siga [Build e Compilação](./building-and-compilation.md) e [Ferramentas de Desenvolvimento](./development-tools.md).

<PrerequisitesChecker />

## Pré-requisitos

Antes de começar, certifique-se de ter:

- **macOS 11 (Big Sur) ou posterior** - Tanto Intel quanto Apple Silicon suportados
- **Xcode Command Line Tools** - Necessário para compilação
- **Homebrew** - Gerenciador de pacotes para macOS
- **Rust** - Toolchain **stable** mais recente via rustup (este repositório não tem `rust-toolchain.toml`; o CI usa stable)
- **Stellar CLI** (`stellar`) - Interface de linha de comando para build e implantação de contratos
- **wasm32-unknown-unknown** - Alvo WASM necessário (veja o checklist abaixo)
- **Editor de código** - VS Code ou seu editor preferido, com [rust-analyzer](#7-rust-analyzer)
- **Git** - Controle de versão (incluído com Xcode)

## Requisitos do Sistema

- **RAM**: Mínimo 2GB (4GB+ recomendado)
- **Espaço em Disco**: Pelo menos 3GB de espaço livre
- **Internet**: Necessária para baixar dependências
- **Nota Apple Silicon**: A maioria das ferramentas agora tem suporte nativo M1/M2/M3, mas algumas podem precisar do Rosetta 2

## Etapas de Instalação

### 1. Instalar Xcode Command Line Tools

O Xcode Command Line Tools fornece ferramentas de build essenciais e Git. Eles são necessários antes de instalar o Rust e outras dependências.

Verifique se já está instalado:

```bash
xcode-select --version
```

Se não estiver instalado, instale usando:

```bash
xcode-select --install
```

Uma caixa de diálogo aparecerá. Clique em "Install" e aguarde a conclusão (isso pode levar 10-15 minutos).

Verifique a instalação:

```bash
gcc --version
make --version
git --version
```

Todos os comandos devem retornar informações de versão.

### 2. Instalar o Homebrew

O Homebrew é o gerenciador de pacotes do macOS, facilitando a instalação de ferramentas de desenvolvimento.

Instale o Homebrew executando:

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

**Usuários Apple Silicon**: Após a instalação, adicione o Homebrew ao seu PATH adicionando a seguinte linha ao seu perfil de shell (`~/.zprofile` ou `~/.bashrc`):

```bash
export PATH="/opt/homebrew/bin:$PATH"
```

Recarregue seu shell:

```bash
source ~/.zprofile  # ou source ~/.bashrc
```

**Usuários Mac Intel**: O Homebrew instala em `/usr/local/bin` que já está no seu PATH.

Verifique a instalação:

```bash
brew --version
```

### 3. Instalar OpenSSL (Opcional mas Recomendado)

Alguns pacotes Rust se beneficiam do OpenSSL fornecido pelo sistema:

```bash
brew install openssl
```

### 4. Instalar o Rust

Use o Homebrew para instalar o Rust (método mais simples para macOS):

```bash
brew install rust
```

Alternativamente, use rustup (instalador oficial do Rust) para mais controle:

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

Quando solicitado, selecione a opção de instalação padrão pressionando Enter.

Carregue o Rust na sessão atual:

```bash
source $HOME/.cargo/env
```

Verifique a instalação:

```bash
rustc --version
cargo --version
```

Ambos os comandos devem retornar números de versão.

### 5. Instalar o Stellar CLI

Instale o Stellar CLI usando Cargo (mesmo comando que [Build e Compilação](./building-and-compilation.md)):

```bash
cargo install --locked stellar-cli --features opt
```

Isso pode levar vários minutos pois compila a partir do código-fonte. Para Apple Silicon, isso compilará binários nativos.

Verifique a instalação:

```bash
stellar --version
```

O nome binário mais antigo `soroban` foi substituído. **`soroban contract build` agora é `stellar contract build`.**

### 6. Configurar o alvo WebAssembly (obrigatório)

Os exemplos deste repositório, o CI (`.github/workflows/ci.yml`) e `scripts/test-examples.sh` compilam para **`wasm32-unknown-unknown`**. Adicione esse alvo:

```bash
rustup target add wasm32-unknown-unknown
```

Verifique com o mesmo comando usado no Linux e Windows:

```bash
rustup target list --installed
```

A saída **deve** incluir `wasm32-unknown-unknown`. Você também pode filtrar o catálogo completo:

```bash
rustup target list | grep wasm32-unknown-unknown
```

Você deve ver `wasm32-unknown-unknown (installed)`.

### 7. rust-analyzer

Instale a extensão [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer). O workspace Rust deste cookbook é `examples/Cargo.toml`. Se você abrir a raiz do repositório no VS Code, vincule esse workspace:

```json
{
  "rust-analyzer.linkedProjects": ["examples/Cargo.toml"]
}
```

Confirme que `soroban_sdk` resolve, depois execute `cargo test --package hello-world` a partir de `examples/`.

### 8. Configurar seu Workspace de Desenvolvimento

Crie um diretório de workspace para seus projetos Soroban:

```bash
mkdir -p ~/soroban-projects
cd ~/soroban-projects
```

## Gerenciamento de Chaves e Segurança de Rede

Antes de compilar, implantar ou falar com qualquer endpoint RPC, leia esta seção. Os fluxos de trabalho do Stellar CLI abaixo (`cargo install --locked stellar-cli`, `stellar contract build`, `stellar contract deploy`) eventualmente pedirão uma identidade e uma rede para assinar e enviar transações. Trate essas credenciais como segredos de produção desde o início.

- Prefira uma extensão de carteira (por exemplo Freighter, LOBE ou carteiras de hardware) ou uma identidade nomeada gerenciada pelo Stellar CLI (`stellar keys generate <identity>`, `stellar keys add <identity>`) em vez de lidar com chaves secretas brutas em comandos shell.
- Nunca commite ou cole chaves secretas, frases seed ou arquivos `.env` contendo-as em chat, issues, pull requests ou no repositório. Adicione-os ao `.gitignore` e mantenha-os em um gerenciador de segredos ou extensão de carteira.
- Use identidades separadas para testnet e mainnet. Nunca reutilize uma chave da mainnet na testnet ou em exemplos.
- Trate redes públicas (mainnet da Stellar e o RPC da mainnet do Soroban) como produção. Não experimente com fundos reais ou implante contratos descartáveis lá. Use Futurenet ou Testnet para desenvolvimento.
- Ao configurar um endpoint RPC, prefira as URLs RPC oficiais da Stellar para a rede que você pretende usar, e verifique a frase de rede antes de assinar qualquer coisa. Uma transação assinada para a rede errada pode vazar fundos ou falhar inesperadamente.

Para as orientações canônicas, veja a página de [Segurança de API](./api-security.md) e o checklist de [Implantar na Mainnet](./deploy-mainnet.md). Essas páginas cobrem a política completa; as regras acima são o mínimo que você deve aplicar ao concluir esta configuração do macOS.

## Verificar sua Configuração Completa

Execute esta verificação abrangente para garantir que tudo está instalado corretamente:

```bash
echo "=== Verificação do Xcode Command Line Tools ==="
xcode-select --version
gcc --version

echo "=== Verificação do Homebrew ==="
brew --version

echo "=== Verificação do Rust ==="
rustc --version
cargo --version

echo "=== Verificação do Stellar CLI ==="
stellar --version

echo "=== Verificação do Alvo WebAssembly ==="
rustup target list --installed
rustup target list | grep wasm32-unknown-unknown

echo "=== Verificação do Git ==="
git --version
```

Todos os comandos devem retornar informações de versão sem erros.

## Checklist de Validação do Ambiente

Use este checklist para confirmar que seu ambiente está pronto:

- [ ] Xcode Command Line Tools: `xcode-select --version` retorna um número de versão
- [ ] Homebrew instalado: `brew --version` retorna um número de versão
- [ ] Rust instalado: `rustc --version` retorna um número de versão (toolchain stable; sem `rust-toolchain.toml` no repositório)
- [ ] Cargo instalado: `cargo --version` retorna um número de versão
- [ ] Stellar CLI instalado: `stellar --version` retorna um número de versão
- [ ] Alvo WebAssembly instalado: `rustup target list --installed` inclui `wasm32-unknown-unknown`
- [ ] rust-analyzer pode resolver o workspace `examples`
- [ ] Alvo WebAssembly disponível: `rustup target list | grep wasm32-unknown-unknown` mostra `(installed)`
- [ ] Git instalado: `git --version` retorna um número de versão
- [ ] Conectividade com a internet: `curl https://www.google.com` bem-sucedido
- [ ] Gerenciamento de chaves: nenhuma chave secreta, frase seed ou arquivo `.env` foi commitado ou colado no repositório
- [ ] Segurança de rede: identidades de testnet estão separadas da mainnet, e a frase de rede RPC foi verificada

## Notas Específicas para Apple Silicon (M1/M2/M3)

### Nativo vs Rosetta 2

A maioria das ferramentas de desenvolvimento agora tem suporte nativo para Apple Silicon. O Homebrew instala automaticamente binários nativos quando disponíveis.

**Verifique sua arquitetura:**

```bash
uname -m
```

- Retorna `arm64` = Apple Silicon (nativo)
- Retorna `x86_64` = Intel ou Rosetta 2

### Instalando Binários Nativos

O Homebrew geralmente lida com isso automaticamente. Se você precisar forçar a instalação nativa:

```bash
# Remover e reinstalar com binários nativos
brew uninstall rust
brew install rust
```

### Configuração de Path para Apple Silicon

Se o Homebrew instalou em `/opt/homebrew/bin` e as ferramentas não são encontradas, adicione ao seu perfil de shell:

```bash
# Adicione ao ~/.zprofile ou ~/.bashrc
export PATH="/opt/homebrew/bin:$PATH"
```

Depois recarregue:

```bash
source ~/.zprofile
```

## Solução de Problemas

### Problemas de Instalação do Xcode Command Line Tools

**Problema**: `xcode-select --install` não abre diálogo ou trava

**Solução**:

```bash
# Tentar remover e reinstalar
sudo rm -rf /Library/Developer/CommandLineTools
xcode-select --install

# Ou baixar diretamente da Apple
# Visite: https://developer.apple.com/download/
```

### Problemas com Homebrew

**Problema**: Instalação do Homebrew falha ou trava

**Solução**:

```bash
# Verificar conexão com a internet
ping -c 3 apple.com

# Tentar método de instalação alternativo
ruby -e "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/master/install)"
```

### Problemas com o Stellar CLI

**Problema**: `stellar: command not found`

**Solução**:

```bash
# Verificar se o bin do Cargo está no PATH
echo $PATH | grep cargo

# Se não estiver, adicione
echo 'export PATH="$HOME/.cargo/bin:$PATH"' >> ~/.zprofile
source ~/.zprofile

# Verificar
stellar --version
```

## Próximos Passos

Agora que seu ambiente macOS está pronto:

1. [Crie seu primeiro contrato](./first-contract.md)
2. [Build e Compilação](./building-and-compilation.md)
3. [Ferramentas de Desenvolvimento](./development-tools.md)
4. [Aprenda os conceitos principais](../concepts/overview)
5. [Implante na testnet](./deploy-testnet.md)

## Recursos Adicionais

- [Documentação do Homebrew](https://docs.brew.sh/)
- [Guia de Instalação do Rust](https://www.rust-lang.org/tools/install)
- [Documentação Oficial do Soroban](https://developers.stellar.org/docs/smart-contracts)
- [Comunidade Stellar Discord](https://discord.gg/stellardev)

## Orientações sobre gerenciamento de chaves

Vários comandos nesta página assinam com uma chave secreta Stellar (`S...`). **Não** commite uma chave secreta ou frase seed em seu repositório, cole-a em um script shell ou exporte-a como uma variável de shell de longa duração. Prefira uma identidade nomeada via Stellar CLI (`stellar keys generate --global <alias>`) ou, para dapps no navegador, deixe uma extensão de carteira como o Freighter guardar a chave — o dapp deve ver apenas o XDR de transação assinado, nunca o segredo em si. Veja [Segurança de API](./api-security.md) para a mesma regra aplicada ao bundle do navegador, e [Implantar na Mainnet](./deploy-mainnet.md) antes de executar qualquer implantação na mainnet.
