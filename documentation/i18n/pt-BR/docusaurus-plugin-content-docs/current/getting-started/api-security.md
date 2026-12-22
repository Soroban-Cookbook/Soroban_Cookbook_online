---
time: 20
sidebar_position: 11
title: Segurança de API
description: Como um site se comunica com o RPC da Stellar sem vazar segredos, além de CORS e CSRF para APIs do Cookbook
---

# Segurança de API

Esta página cobre duas superfícies:

1. Um **dapp no navegador** chamando o RPC da Stellar e pedindo ao Freighter para assinar.
2. **APIs do site do Cookbook** (newsletter e similares) — CSRF, CORS e limites de taxa.

Se você está conectando `@stellar/stellar-sdk` no navegador, comece aqui e depois veja a página do [SDK JavaScript](./js-sdk.md).

## Nunca coloque segredos no frontend

O bundle do navegador é público. Qualquer pessoa pode abrir o DevTools e copiar o que você enviou.

**Não** coloque nenhum destes em código-fonte do frontend, `VITE_*`, `NEXT_PUBLIC_*` ou outras variáveis de ambiente expostas ao cliente:

- Chaves secretas da Stellar (`S…`)
- `Keypair.fromSecret(...)`
- Tokens de API de RPC / provedor dedicado
- Chaves do Horizon ou indexador destinadas ao uso no servidor

A assinatura em um site é exclusiva do Freighter. O dapp constrói a transação, o Freighter assina, o dapp envia o XDR assinado. O dapp nunca vê o segredo.

```javascript
import { Networks, TransactionBuilder } from '@stellar/stellar-sdk';
import { signTransaction } from '@stellar/freighter-api';

// A carteira guarda a chave. A página só recebe o XDR assinado.
const signed = await signTransaction(tx.toXDR(), {
  networkPassphrase: Networks.TESTNET,
});
const signedTx = TransactionBuilder.fromXDR(
  signed.signedTxXdr,
  Networks.TESTNET,
);
```

```javascript
// NUNCA — isso coloca a conta no navegador de cada visitante
// Keypair.fromSecret(secret)
```

Um backend que invoca o CLI ou SDK com uma chave do lado do servidor é um padrão diferente (custodial). Essa chave fica no servidor. Veja [interação com contratos](./contract-interaction.md).

## RPC público vs dedicado

A SDF publica RPC gratuito apenas para redes de desenvolvimento:

| Rede | RPC Público | Observações |
| --- | --- | --- |
| Testnet | `https://soroban-testnet.stellar.org` | Adequado para trabalho local com dapp |
| Futurenet | `https://rpc-futurenet.stellar.org` | Experimentos de protocolo |
| Mainnet | nenhum da SDF | Use um nó dedicado ou um provedor do ecossistema |

`stellar-rpc` não termina TLS e não implementa CORS. Quem expõe a URL (SDF, um provedor ou seu proxy reverso) é responsável por esses detalhes HTTP.

Para produção, escolha um provedor na [lista de provedores de RPC da Stellar](https://developers.stellar.org/docs/data/apis/rpc/providers), execute seu próprio nó ou coloque um proxy na frente do `stellar-rpc`. Nomes que você verá nessa lista incluem Blockdaemon, Validation Cloud, QuickNode, Gateway e outros. **Essa lista é um catálogo de exemplos, não endossos.** Vincule a página oficial em vez de codificar URLs de fornecedores (algumas URLs públicas incorporam tokens).

## Lista de permissões de RPC

Fixe o cliente em URLs HTTPS que você escolheu. Não aceite uma URL de RPC arbitrária de parâmetros de consulta, localStorage ou entrada de formulário — um nó malicioso pode mentir sobre saldos e interceptar envios.

```javascript
import { rpc } from '@stellar/stellar-sdk';

const ALLOWED_RPC = new Set([
  'https://soroban-testnet.stellar.org',
]);

export function createRpcServer(url) {
  if (typeof url !== 'string' || url.length > 2048) {
    throw new Error('RPC URL rejeitada');
  }
  if (!ALLOWED_RPC.has(url)) {
    throw new Error('RPC URL não está na lista de permissões');
  }
  return new rpc.Server(url);
}
```

Se o endpoint precisar de um cabeçalho secreto, mantenha essa URL e cabeçalho em um **backend de mesma origem**. O navegador fala com `/rpc`; o servidor fala com o provedor. Variáveis de ambiente expostas ao cliente não podem guardar esse segredo.

`rpc.Server` rejeita `http://` a menos que você passe `allowHttp: true`. Use esse flag apenas contra um nó local. Produção é HTTPS.

## CORS para RPC no navegador

JSON-RPC é `POST` com `Content-Type: application/json`. De um site, isso é uma chamada de origem cruzada.

- O RPC público do Testnet é destinado ao desenvolvimento a partir de navegadores. Se um POST simples funcionar, você não precisa de cabeçalhos extras.
- Uma URL dedicada que requer `Authorization` ou um cabeçalho de API de fornecedor aciona um **preflight** CORS. Se o provedor não permitir sua origem, o navegador bloqueia a resposta. Não "corrija" isso colando a chave de API no código do frontend — isso vaza a chave e ainda falha se `Access-Control-Allow-Origin` não for seu site.
- Então use proxy: navegador → seu backend (origens permitidas) → RPC.

Se você executar o RPC por conta própria, coloque nginx/Caddy/um balanceador de carga na frente e configure o CORS lá. `stellar-rpc` não fará isso.

As regras de CORS da própria API do site do Cookbook estão em [Configuração de CORS](#configuração-de-cors) abaixo. Nunca use `origin: *` em endpoints POST com credenciais.

## APIs do site do Cookbook

Ao implementar serviços de backend para o Soroban Cookbook (como o endpoint de newsletter), siga estas práticas recomendadas de segurança para prevenir vulnerabilidades comuns.

## Proteção CSRF

Ataques de Cross-Site Request Forgery (CSRF) enganam usuários para que realizem ações não intencionais em sites confiáveis. O endpoint de newsletter usa tokens CSRF para prevenir isso.

### Validação de Token

Todas as requisições que alteram estado (POST, PUT, DELETE) devem validar o token CSRF:

1. **Extrair Token**: Ler do cabeçalho de requisição `X-CSRF-Token`
2. **Verificar Correspondência**: Comparar com o token de sessão/armazenado
3. **Rejeitar Inválido**: Retornar `403 Forbidden` se o token estiver ausente ou inválido
4. **Rotação Opcional**: Gerar novo token para a próxima requisição

### Exemplo de Backend (Node.js/Express)

```javascript
const crypto = require('crypto');
const session = require('express-session');

// Middleware para validar token CSRF
function validateCSRFToken(req, res, next) {
  const clientToken = req.headers['x-csrf-token'];
  const serverToken = req.session.csrfToken;

  // 1. Verificar se o token existe
  if (!clientToken || !serverToken) {
    return res.status(403).json({ error: 'Token CSRF ausente' });
  }

  // 2. Verificar se os tokens correspondem
  if (!crypto.timingSafeEqual(clientToken, serverToken)) {
    return res.status(403).json({ error: 'Token CSRF inválido' });
  }

  // 3. Verificar cabeçalho Origin
  const origin = req.get('Origin') || req.get('Referer');
  if (origin && !origin.includes(req.get('Host'))) {
    return res.status(403).json({ error: 'Incompatibilidade de origem' });
  }

  // 4. Opcional: Rotacionar token para a próxima requisição
  req.session.csrfToken = crypto.randomBytes(32).toString('hex');

  next();
}

// Endpoint de newsletter
app.post('/api/newsletter', validateCSRFToken, async (req, res) => {
  try {
    const { email } = req.body;

    // Validar email
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ error: 'Email inválido' });
    }

    // Sanitizar email
    const sanitizedEmail = email.trim().toLowerCase();
    if (!isValidEmail(sanitizedEmail)) {
      return res.status(400).json({ error: 'Formato de email inválido' });
    }

    // Inscrever usuário (ex: adicionar à lista de e-mails)
    await subscribeToNewsletter(sanitizedEmail);

    res.status(200).json({ message: 'Inscrito com sucesso' });
  } catch (error) {
    console.error('Erro na inscrição da newsletter:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});
```

### Exemplo de Backend (Python/Flask)

```python
from flask import Flask, request, session, jsonify
from flask_session import Session
import secrets
import re
from functools import wraps

app = Flask(__name__)
app.config['SESSION_TYPE'] = 'filesystem'
Session(app)

def validate_csrf_token(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        client_token = request.headers.get('X-CSRF-Token')
        server_token = session.get('csrf_token')

        # 1. Verificar se o token existe
        if not client_token or not server_token:
            return jsonify({'error': 'Token CSRF ausente'}), 403

        # 2. Verificar se os tokens correspondem (comparação segura contra timing)
        if not secrets.compare_digest(client_token, server_token):
            return jsonify({'error': 'Token CSRF inválido'}), 403

        # 3. Verificar cabeçalho Origin
        origin = request.headers.get('Origin') or request.headers.get('Referer')
        if origin and request.host not in origin:
            return jsonify({'error': 'Incompatibilidade de origem'}), 403

        # 4. Opcional: Rotacionar token
        session['csrf_token'] = secrets.token_hex(32)

        return f(*args, **kwargs)

    return decorated_function

def is_valid_email(email):
    """Validar formato de email"""
    pattern = r'^[a-zA-Z0-9.!#$%&\'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$'
    return re.match(pattern, email) is not None

@app.route('/api/newsletter', methods=['POST'])
@validate_csrf_token
def newsletter_subscribe():
    try:
        data = request.get_json()

        # Validar se o email existe
        email = data.get('email', '').strip().lower()
        if not email:
            return jsonify({'error': 'Email obrigatório'}), 400

        # Validar formato do email
        if not is_valid_email(email):
            return jsonify({'error': 'Formato de email inválido'}), 400

        # Inscrever usuário
        subscribe_to_newsletter(email)

        return jsonify({'message': 'Inscrito com sucesso'}), 200

    except Exception as error:
        print(f'Erro na inscrição da newsletter: {error}')
        return jsonify({'error': 'Erro interno do servidor'}), 500
```

## Validação de Entrada

Sempre valide e sanitize a entrada do usuário para prevenir ataques de injeção.

### Validação de Email

```javascript
function isValidEmail(email) {
  const regex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
  return regex.test(email);
}

function sanitizeEmail(email) {
  return email.trim().toLowerCase();
}
```

### Boas Práticas

- ✅ Validar tipo (string, número, objeto)
- ✅ Validar comprimento (mín/máx)
- ✅ Validar formato (regex para emails, URLs)
- ✅ Remover espaços em branco
- ✅ Normalizar capitalização (minúsculas para emails)
- ✅ Rejeitar campos inesperados
- ❌ Nunca confiar na entrada do usuário
- ❌ Não depender apenas da validação do lado do cliente

## Configuração de CORS

Controle quais origens podem fazer requisições à sua API.

### Configurações Recomendadas

```javascript
const corsOptions = {
  origin: process.env.ALLOWED_ORIGINS?.split(',') || [
    'https://soroban-cookbook.dev',
    'https://www.soroban-cookbook.dev',
  ],
  credentials: true,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
  exposedHeaders: ['X-CSRF-Token'],
  maxAge: 3600,
};

app.use(cors(corsOptions));
```

### Pontos Principais

- **origin**: Liste domínios específicos, nunca use `*` para endpoints POST
- **credentials**: `true` permite cookies com requisições
- **methods**: Permita apenas os métodos HTTP necessários
- **allowedHeaders**: Inclua o cabeçalho CSRF personalizado
- **exposedHeaders**: Permita que o cliente leia o cabeçalho de resposta do token CSRF

## Limitação de Taxa

Previna abusos limitando as taxas de requisição.

### Implementação

```javascript
const rateLimit = require('express-rate-limit');

const newsletterLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 5, // 5 requisições por janela
  message: 'Muitas tentativas de inscrição, tente novamente mais tarde',
  standardHeaders: true, // Retornar informações de limite de taxa nos cabeçalhos RateLimit-*
  legacyHeaders: false, // Desabilitar cabeçalhos X-RateLimit-*
  skip: (req) => {
    // Pular limitação de taxa para certos IPs se necessário
    return false;
  },
});

app.post('/api/newsletter', newsletterLimiter, validateCSRFToken, newsletter_handler);
```

## Tratamento de Erros

Retorne respostas de erro apropriadas sem expor informações sensíveis.

### Boas Respostas de Erro

```javascript
// ✅ Bom - mensagem genérica
res.status(400).json({ error: 'Requisição inválida' });

// ✅ Bom - específico para o usuário
res.status(409).json({ error: 'Email já inscrito' });

// ❌ Ruim - revela detalhes de implementação
res.status(500).json({ error: 'Falha na conexão com o banco de dados' });

// ❌ Ruim - stack trace em produção
res.status(500).json({ error: error.stack });
```

### Log de Erros

Registre erros detalhados internamente, mas retorne mensagens genéricas aos clientes:

```javascript
try {
  // Processar requisição
} catch (error) {
  // Registrar internamente (inclui stack trace)
  logger.error('Falha na inscrição da newsletter', {
    email: email,
    error: error.message,
    stack: error.stack,
  });

  // Retornar mensagem genérica ao cliente
  res.status(500).json({ error: 'Erro interno do servidor' });
}
```

## Aplicação de HTTPS

Sempre use HTTPS em produção para criptografar dados em trânsito.

### Redirecionar HTTP para HTTPS

```javascript
app.use((req, res, next) => {
  if (req.header('x-forwarded-proto') !== 'https') {
    res.redirect(301, `https://${req.header('host')}${req.url}`);
  } else {
    next();
  }
});
```

### Cabeçalho HSTS

```javascript
app.use((req, res, next) => {
  res.setHeader(
    'Strict-Transport-Security',
    'max-age=31536000; includeSubDomains; preload'
  );
  next();
});
```

## Cabeçalhos de Segurança

Inclua cabeçalhos de segurança em todas as respostas:

```javascript
app.use((req, res, next) => {
  // Prevenir sniffing de MIME
  res.setHeader('X-Content-Type-Options', 'nosniff');

  // Prevenir clickjacking
  res.setHeader('X-Frame-Options', 'DENY');

  // Proteção XSS (legado)
  res.setHeader('X-XSS-Protection', '1; mode=block');

  // Controlar informações de referência
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  // Controlar acesso a recursos
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');

  next();
});
```

## Segurança de Dependências

Mantenha as dependências atualizadas e audite vulnerabilidades.

### Atualizações Regulares

```bash
# Verificar vulnerabilidades
npm audit

# Corrigir vulnerabilidades
npm audit fix

# Atualizar dependências
npm update

# Verificar pacotes desatualizados
npm outdated
```

### Gerenciamento de Lockfile

- ✅ Commitar lockfiles (package-lock.json, yarn.lock)
- ✅ Usar versões exatas em produção
- ❌ Usar intervalos semver (^, ~) para dependências de produção

## Checklist de Implantação

- [ ] Habilitar HTTPS (todas as conexões)
- [ ] Habilitar cabeçalho HSTS
- [ ] Configurar lista de permissões CORS
- [ ] Configurar limitação de taxa
- [ ] Validar tokens CSRF
- [ ] Validação de entrada em todos os endpoints
- [ ] Log de erros configurado
- [ ] Cabeçalhos de segurança definidos
- [ ] Dependências auditadas
- [ ] Credenciais do banco de dados em variáveis de ambiente
- [ ] Chaves de API em variáveis de ambiente
- [ ] Monitoramento/alertas configurados
- [ ] Estratégia de backup implementada

## Recursos

- [Provedores de RPC da Stellar](https://developers.stellar.org/docs/data/apis/rpc/providers) — endpoints públicos e dedicados (catálogo, não endossos)
- [Solicitar ao Freighter para assinar](https://developers.stellar.org/docs/build/guides/freighter/prompt-to-sign-tx)
- [OWASP API Security Top 10](https://owasp.org/www-project-api-security/)
- [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/)
- [Boas Práticas de Segurança Node.js](https://nodejs.org/en/docs/guides/security/)
- [Prevenção de CSRF](https://owasp.org/www-community/attacks/csrf)
