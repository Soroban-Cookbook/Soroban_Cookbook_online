---
time: 20
sidebar_position: 1
title: Configuração no Linux
description: Configure seu ambiente de desenvolvimento Soroban no Linux — guia completo para Ubuntu, Debian e outras distribuições.
---

# Configuração do Ambiente no Linux

Configure seu ambiente de desenvolvimento Soroban no Linux para começar a construir contratos inteligentes. Este guia cobre distribuições baseadas em Ubuntu/Debian com notas para outras distros Linux. Após a configuração, siga [Build e Compilação](./building-and-compilation.md) e [Ferramentas de Desenvolvimento](./development-tools.md).

<PrerequisitesChecker />

## Pré-requisitos

Antes de começar, certifique-se de ter:

- **SO Linux** - Ubuntu 20.04+, Debian 11+ ou outras distribuições modernas
- **Rust** - Toolchain **stable** mais recente via rustup (este repositório não tem `rust-toolchain.toml`; o CI usa stable)
- **Stellar CLI** (`stellar`) - Interface de linha de comando para build e implantação de contratos
- **wasm32-unknown-unknown** - Alvo WASM necessário (veja o checklist abaixo)
- **Editor de código** - VS Code ou seu editor preferido, com [rust-analyzer](#6-rust-analyzer)
- **Git** - Controle de versão
- **Ferramentas de Build** - Pacotes essenciais de desenvolvimento

## Requisitos do Sistema

- **RAM**: Mínimo 2GB (4GB+ recomendado)
- **Espaço em Disco**: Pelo menos 2GB de espaço livre
- **Internet**: Necessária para baixar dependências

## Etapas de Instalação

### 1. Atualizar Pacotes do Sistema

Primeiro, atualize seu gerenciador de pacotes para garantir que você tem as listas de pacotes mais recentes:

**Ubuntu/Debian:**

```bash
sudo apt update
sudo apt upgrade -y
```

**Fedora/RHEL/CentOS:**

```bash
sudo dnf update -y
```

**Arch Linux:**

```bash
sudo pacman -Syu
```

### 2. Instalar Ferramentas de Build e Dependências

Você precisará de ferramentas de build essenciais e bibliotecas para compilar Rust e o Stellar CLI.

**Ubuntu/Debian:**

```bash
sudo apt install -y build-essential pkg-config libssl-dev curl git
```

**Fedora/RHEL/CentOS:**

```bash
sudo dnf install -y gcc gcc-c++ make pkg-config openssl-devel curl git
```

**Arch Linux:**

```bash
sudo pacman -S base-devel openssl curl git
```

**Alpine Linux:**

```bash
apk add --no-cache build-base openssl-dev curl git
```

### 3. Instalar o Rust

Baixe e instale o Rust usando rustup (o instalador oficial do Rust):

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

Quando solicitado, selecione a opção de instalação padrão pressionando Enter.

Após a instalação, carregue o Rust na sessão atual do shell:

```bash
source $HOME/.cargo/env
```

**Nota:** Para instalações não interativas (ex: em scripts), use:

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
```

Verifique a instalação do Rust:

```bash
rustc --version
cargo --version
```

Você deve ver números de versão para ambos os comandos.

### 4. Instalar o Stellar CLI

Instale o Stellar CLI usando Cargo (mesmo comando que [Build e Compilação](./building-and-compilation.md)):

```bash
cargo install --locked stellar-cli --features opt
```

Isso pode levar vários minutos pois compila a partir do código-fonte.

Verifique a instalação:

```bash
stellar --version
```

O nome binário mais antigo `soroban` foi substituído. **`soroban contract build` agora é `stellar contract build`.**

### 5. Configurar o alvo WebAssembly (obrigatório)

Os exemplos deste repositório, o CI (`.github/workflows/ci.yml`) e `scripts/test-examples.sh` compilam para **`wasm32-unknown-unknown`**. Adicione esse alvo:

```bash
rustup target add wasm32-unknown-unknown
```

Verifique com o mesmo comando usado no macOS e Windows:

```bash
rustup target list --installed
```

A saída **deve** incluir `wasm32-unknown-unknown`. Você também pode filtrar o catálogo completo:

```bash
rustup target list | grep wasm32-unknown-unknown
```

Você deve ver `wasm32-unknown-unknown (installed)`.

### 6. rust-analyzer

Instale a extensão [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer). O workspace Rust deste cookbook é `examples/Cargo.toml`. Se você abrir a raiz do repositório no VS Code, vincule esse workspace:

```json
{
  "rust-analyzer.linkedProjects": ["examples/Cargo.toml"]
}
```

Confirme que `soroban_sdk` resolve, depois execute `cargo test --package hello-world` a partir de `examples/`.

## Verificar sua Configuração Completa

Execute esta verificação abrangente para garantir que tudo está instalado corretamente:

```bash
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

echo "=== Verificação das Ferramentas de Build ==="
gcc --version
```

Todos os comandos devem retornar informações de versão sem erros.

## Checklist de Validação do Ambiente

Use este checklist para confirmar que seu ambiente está pronto:

- [ ] Rust instalado: `rustc --version` retorna um número de versão (toolchain stable; sem `rust-toolchain.toml` no repositório)
- [ ] Cargo instalado: `cargo --version` retorna um número de versão
- [ ] Stellar CLI instalado: `stellar --version` retorna um número de versão
- [ ] Alvo WebAssembly instalado: `rustup target list --installed` inclui `wasm32-unknown-unknown`
- [ ] rust-analyzer pode resolver o workspace `examples`
- [ ] Alvo WebAssembly disponível: `rustup target list | grep wasm32-unknown-unknown` mostra `(installed)`
- [ ] Git instalado: `git --version` retorna um número de versão
- [ ] Ferramentas de build disponíveis: `gcc --version` retorna um número de versão
- [ ] Conectividade com a internet: `curl https://www.google.com` bem-sucedido

## Solução de Problemas

### Problemas de Permissão

**Problema:** `Permission denied` ao executar comandos de instalação

**Solução:**

```bash
# Para instalação via curl/rustup, certifique-se de ter permissões de escrita no diretório home
ls -la ~/.cargo

# Se as permissões estiverem erradas, corrija-as:
chmod -R u+w ~/.cargo

# Para instalação de pacotes do sistema, use sudo:
sudo apt install package-name
```

### Problemas de PATH

**Problema:** `command not found: stellar` ou `command not found: rustc`

**Solução:**

```bash
# Garantir que o diretório bin do Cargo está no seu PATH
echo $PATH | grep ".cargo/bin"

# Se não estiver presente, adicione ao seu perfil de shell:
# Para bash, adicione ao ~/.bashrc:
export PATH="$HOME/.cargo/bin:$PATH"

# Para zsh, adicione ao ~/.zshrc:
export PATH="$HOME/.cargo/bin:$PATH"

# Depois recarregue seu shell:
source ~/.bashrc  # ou source ~/.zshrc
```

### Erros de Certificado SSL/TLS

**Problema:** `SSL: CERTIFICATE_VERIFY_FAILED` ao baixar o Rust

**Solução:**

```bash
# Atualizar certificados CA
sudo apt install -y ca-certificates  # Ubuntu/Debian
sudo dnf install -y ca-certificates  # Fedora/RHEL

# Tente a instalação novamente
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

### Instalação do Cargo Trava ou Expira

**Problema:** `cargo install stellar-cli` demora muito ou expira

**Solução:**

```bash
# Aumentar o timeout e usar saída verbosa
cargo install --locked stellar-cli --features opt -v

# Se ainda falhar, verifique sua conexão com a internet:
ping -c 3 github.com
```

### Build Falha com "linker not found"

**Problema:** Erro como `error: linker 'cc' not found`

**Solução:**

```bash
# Reinstalar ferramentas de build
sudo apt install -y build-essential  # Ubuntu/Debian
sudo dnf install -y gcc gcc-c++ make  # Fedora/RHEL
sudo pacman -S base-devel  # Arch Linux
```

### Problemas de Espaço em Disco

**Problema:** `No space left on device` durante a instalação

**Solução:**

```bash
# Verificar espaço em disco disponível
df -h

# Limpar cache do gerenciador de pacotes
sudo apt clean  # Ubuntu/Debian
sudo dnf clean all  # Fedora/RHEL
sudo pacman -Sc  # Arch Linux

# Remover toolchains Rust antigas se necessário
rustup toolchain list
rustup toolchain uninstall <toolchain-name>
```

## Notas para Múltiplas Distros

### Ubuntu/Debian (Recomendado para Iniciantes)

- Mais amplamente testado com desenvolvimento Soroban
- Excelente disponibilidade de pacotes
- Grande suporte da comunidade
- Use `apt` para gerenciamento de pacotes

### Fedora/RHEL/CentOS

- Usa `dnf` em vez de `apt`
- Pode requerer repositórios adicionais para alguns pacotes
- Forte suporte empresarial
- Pacotes ligeiramente mais novos que o Ubuntu

### Arch Linux

- Modelo de release contínuo (sempre os pacotes mais recentes)
- Sistema base mínimo (instale apenas o que precisar)
- Excelente documentação (Arch Wiki)
- Use `pacman` para gerenciamento de pacotes

### Alpine Linux

- Leve e mínimo
- Usa `apk` para gerenciamento de pacotes
- Bom para desenvolvimento containerizado
- Pode requerer pacotes de desenvolvimento adicionais

### openSUSE

- Usa `zypper` para gerenciamento de pacotes
- Boa estabilidade do sistema
- Instale ferramentas de build com: `sudo zypper install -t pattern devel_basis`

## Próximos Passos

Agora que seu ambiente Linux está pronto:

1. [Crie seu primeiro contrato](./first-contract.md)
2. [Build e Compilação](./building-and-compilation.md)
3. [Ferramentas de Desenvolvimento](./development-tools.md)
4. [Aprenda os conceitos principais](../concepts/overview)
5. [Implante na testnet](./deploy-testnet.md)

## Recursos Adicionais

- [Guia de Instalação do Rust](https://www.rust-lang.org/tools/install)
- [Documentação Oficial do Soroban](https://developers.stellar.org/docs/build/smart-contracts)
- [Comunidade Stellar Discord](https://discord.gg/stellardev)
- [Guia de Gerenciamento de Pacotes Linux](https://wiki.archlinux.org/title/Pacman/Rosetta)

## Precisa de Ajuda?

Se você encontrar problemas não cobertos neste guia:

1. Verifique a [Documentação do Soroban](https://developers.stellar.org/docs/build/smart-contracts)
2. Pergunte no [Stellar Discord](https://discord.gg/stellardev)
3. Pesquise [Issues existentes no GitHub](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/issues)
4. Crie uma nova issue com mensagens de erro detalhadas e informações da sua distribuição Linux

## Orientações sobre gerenciamento de chaves

Vários comandos nesta página assinam com uma chave secreta Stellar (`S…`). **Não** commite uma chave secreta ou frase seed em seu repositório, cole-a em um script shell ou exporte-a como uma variável de shell de longa duração. Prefira uma identidade nomeada via Stellar CLI (`stellar keys generate --global <alias>`) ou, para dapps no navegador, deixe uma extensão de carteira como o Freighter guardar a chave — o dapp deve ver apenas o XDR de transação assinado, nunca o segredo em si. Veja [Segurança de API](../getting-started/api-security.md) para a mesma regra aplicada ao bundle do navegador, e [Implantar na Mainnet](../getting-started/deploy-mainnet.md) antes de executar qualquer implantação na mainnet.
