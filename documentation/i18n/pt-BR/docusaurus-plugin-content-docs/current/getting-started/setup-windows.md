---
time: 30
sidebar_position: 2
title: Configuração no Windows
description: Configure seu ambiente de desenvolvimento Soroban no Windows — guias para WSL 2 e instalação nativa no Windows.
---

# Configuração do Ambiente no Windows

Configure seu ambiente de desenvolvimento Soroban no Windows. Este guia cobre tanto o WSL (Windows Subsystem for Linux) — a abordagem recomendada — quanto a instalação nativa no Windows. Após a configuração, siga [Build e Compilação](./building-and-compilation.md) e [Ferramentas de Desenvolvimento](./development-tools.md).

<PrerequisitesChecker />

## Decisão Rápida: WSL vs Nativo

| Aspecto           | WSL 2 (Recomendado) | Windows Nativo |
| ---------------- | ------------------- | -------------- |
| Complexidade de Configuração | Moderada | Alta |
| Desempenho      | Excelente           | Bom            |
| Compatibilidade | Melhor (baseado em Linux) | Limitada |
| Solução de Problemas | Mais fácil | Mais problemas |
| Recomendado Para | A maioria dos desenvolvedores | Usuários avançados |

**Recomendação**: Use o WSL 2 para a experiência mais tranquila.

## Parte 1: Configuração do WSL 2 (Recomendado)

### Passo 1: Habilitar o WSL 2

Abra o PowerShell como Administrador e execute:

```powershell
wsl --install
```

### Passo 2: Concluir a Configuração do Ubuntu

Após a instalação, o Ubuntu será iniciado. Crie um nome de usuário e senha quando solicitado.

### Passo 3: Atualizar o Ubuntu do WSL

```bash
sudo apt update
sudo apt upgrade -y
```

### Passo 4: Instalar Ferramentas de Build

```bash
sudo apt install -y build-essential pkg-config libssl-dev curl git
```

### Passo 5: Instalar o Rust

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source $HOME/.cargo/env
rustc --version
cargo --version
```

### Passo 6: Instalar o Stellar CLI

```bash
cargo install --locked stellar-cli --features opt
stellar --version
```

O nome binário mais antigo `soroban` foi substituído. **`soroban contract build` agora é `stellar contract build`.**

### Passo 7: Configurar o alvo WebAssembly (obrigatório)

```bash
rustup target add wasm32-unknown-unknown
rustup target list --installed
```

A lista **deve** incluir `wasm32-unknown-unknown`.

### Passo 8: rust-analyzer

Instale a extensão [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer) (use VS Code Remote - WSL). O workspace Rust deste cookbook é `examples/Cargo.toml`:

```json
{
  "rust-analyzer.linkedProjects": ["examples/Cargo.toml"]
}
```

---

## Parte 2: Configuração Nativa do Windows (Alternativa)

**Nota**: Esta abordagem é mais complexa. O WSL 2 é fortemente recomendado.

### Passo 1: Instalar o Rust para Windows

Baixe e execute `rustup-init.exe` em [rust-lang.org](https://www.rust-lang.org/tools/install).

```powershell
rustc --version
cargo --version
```

### Passo 2: Instalar Ferramentas de Build

Baixe "Build Tools for Visual Studio" em [visualstudio.microsoft.com](https://visualstudio.microsoft.com/downloads/) e selecione "Desktop development with C++".

### Passo 3: Instalar o Stellar CLI

```powershell
cargo install --locked stellar-cli --features opt
stellar --version
```

### Passo 4: Configurar o alvo WebAssembly (obrigatório)

```powershell
rustup target add wasm32-unknown-unknown
rustup target list --installed
rustup target list | Select-String "wasm32-unknown-unknown"
```

### Passo 5: Configurar Terminações de Linha do Git

```powershell
git config --global core.autocrlf true
```

---

## Checklist de Verificação

### Configuração WSL

- [ ] WSL 2 instalado: `wsl --list --verbose` mostra Ubuntu com versão 2
- [ ] Rust instalado: `rustc --version` retorna um número de versão
- [ ] Stellar CLI instalado: `stellar --version` retorna um número de versão
- [ ] Alvo WebAssembly instalado: `rustup target list --installed` inclui `wasm32-unknown-unknown`
- [ ] rust-analyzer pode resolver `examples/Cargo.toml`

### Configuração Nativa do Windows

- [ ] Rust instalado: `rustc --version` retorna um número de versão
- [ ] Build Tools instaladas: Visual Studio Build Tools presente
- [ ] Stellar CLI instalado: `stellar --version` retorna um número de versão
- [ ] Alvo WebAssembly instalado: `rustup target list --installed` inclui `wasm32-unknown-unknown`
- [ ] Terminações de linha do Git configuradas: `git config --global core.autocrlf` retorna `true`

---

## Próximos Passos

1. [Crie seu primeiro contrato](./first-contract.md)
2. [Build e Compilação](./building-and-compilation.md)
3. [Ferramentas de Desenvolvimento](./development-tools.md)
4. [Implante na testnet](./deploy-testnet.md)

## Recursos Adicionais

- [Documentação do WSL](https://learn.microsoft.com/en-us/windows/wsl/)
- [Guia de Instalação do Rust](https://www.rust-lang.org/tools/install)
- [VS Code Remote WSL](https://code.visualstudio.com/docs/remote/wsl)
- [Comunidade Stellar Discord](https://discord.gg/stellardev)

## Orientações sobre gerenciamento de chaves

**Não** commite uma chave secreta ou frase seed em seu repositório. Prefira uma identidade nomeada via Stellar CLI (`stellar keys generate --global <alias>`) ou uma extensão de carteira como o Freighter. Veja [Segurança de API](./api-security.md) e [Implantar na Mainnet](./deploy-mainnet.md).
