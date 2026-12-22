---
time: 20
sidebar_position: 11
title: API Seguridad
description: "Cómo un sitio web se comunica con Stellar RPC sin revelar secretos, además de CORS y CSRF para las API de libros de cocina"
---

# API Seguridad

Esta página cubre dos superficies:

1. Un **navegador dapp** llamando a Stellar RPC y pidiendo a Freighter que firme.
2. **API de sitios de libros de cocina** (boletines informativos y similares): CSRF, CORS y límites de tarifas.

Si está cableando `@stellar/stellar-sdk` en el navegador, comience aquí y luego consulte la página [JavaScript SDK](./js-sdk).

## Nunca pongas secretos en el frontend

El paquete de navegador es público. Cualquiera puede abrir DevTools y copiar lo que envió.

**No** coloque ninguno de estos en la fuente del frontend, `VITE_*`, `NEXT_PUBLIC_*` u otras variables de entorno expuestas al cliente:

- Claves secretas Stellar (`S…`)
- `Keypair.fromSecret(...)`
- Tokens RPC dedicados / proveedor API
- Horizon o claves indexadoras destinadas al uso del servidor

Iniciar sesión en un sitio web es exclusivo para Freighter. El dapp construye la transacción, el Freighter la firma, el dapp envía el XDR firmado. El dapp nunca ve el secreto.

```javascript
import { Networks, TransactionBuilder } from '@stellar/stellar-sdk';
import { signTransaction } from '@stellar/freighter-api';

// The wallet holds the key. The page only receives signed XDR.
const signed = await signTransaction(tx.toXDR(), {
  networkPassphrase: Networks.TESTNET,
});
const signedTx = TransactionBuilder.fromXDR(
  signed.signedTxXdr,
  Networks.TESTNET,
);
```

```javascript
// NEVER — this puts the account in every visitor's browser
// Keypair.fromSecret(secret)
```

Un backend que invoca CLI o SDK con una clave del lado del servidor es un patrón diferente (de custodia). Esa clave permanece en el servidor. Consulte [interacción del contrato](./contract-interaction).

## Público vs dedicado RPC

SDF publica RPC gratuito solo para redes de desarrollo:

| Red | Público RPC | Notas |
| --- | --- | --- |
| Testnet | `https://soroban-testnet.stellar.org` | Bien para el trabajo local dapp |
| Futurenet | `https://rpc-futurenet.stellar.org` | Experimentos de protocolo |
| Mainnet | ninguno de SDF | Utilice un nodo dedicado o un proveedor de ecosistema |

`stellar-rpc` no finaliza TLS y no implementa CORS. Quienquiera que exponga el URL (SDF, un proveedor o su proxy inverso) posee esos detalles del HTTP.

Para producción, elija un proveedor de la [lista de proveedores Stellar RPC](https://developers.stellar.org/docs/data/apis/rpc/providers), ejecute su propio nodo o coloque un proxy delante de `stellar-rpc`. Los nombres que verá en esa lista incluyen Blockdaemon, Validation Cloud, QuickNode, Gateway y otros. **Esa lista es un catálogo de ejemplos, no respaldos.** Enlace la página oficial en lugar de codificar las URL de los proveedores (algunas URL públicas incorporan tokens).

## Lista de permitidos RPC

Fije el cliente a las URL de HTTPS que eligió. No tome un RPC URL arbitrario de los parámetros de consulta, el almacenamiento local o la entrada del formulario: un nodo malicioso puede mentir sobre saldos e interceptar envíos.

```javascript
import { rpc } from '@stellar/stellar-sdk';

const ALLOWED_RPC = new Set([
  'https://soroban-testnet.stellar.org',
]);

export function createRpcServer(url) {
  if (typeof url !== 'string' || url.length > 2048) {
    throw new Error('RPC URL rejected');
  }
  if (!ALLOWED_RPC.has(url)) {
    throw new Error('RPC URL is not on the allowlist');
  }
  return new rpc.Server(url);
}
```

Si el punto final necesita un encabezado secreto, mantenga ese URL y el encabezado en un **backend del mismo origen**. El navegador habla con `/rpc`; el servidor habla con el proveedor. Las variables de entorno expuestas por el cliente no pueden contener ese secreto.

`rpc.Server` rechaza `http://` a menos que pase `allowHttp: true`. Utilice esa bandera sólo contra un nodo local. La producción es HTTPS.

## CORS para navegador RPC

JSON-RPC es `POST` con `Content-Type: application/json`. Desde un sitio web que es una llamada de origen cruzado.

- Público Testnet RPC está diseñado para el desarrollo desde navegadores. Si un POST simple funciona, no necesita encabezados adicionales.
- Un URL dedicado que requiere `Authorization` o un encabezado de proveedor API activa una **verificación previa** de CORS. Si el proveedor no permite su origen, el navegador bloquea la respuesta. No "arregle" eso pegando la clave API en el código de interfaz; eso filtra la clave y aún falla si `Access-Control-Allow-Origin` no es su sitio.
- Luego proxy: navegador → su backend (orígenes incluidos en la lista de permitidos) → RPC.

Si ejecuta RPC usted mismo, coloque nginx/Caddy/a load balancer al frente y configure CORS allí. `stellar-rpc` no lo hará.

Las reglas API CORS propias del sitio Cookbook se encuentran en [Configuración CORS](#cors-configuration) a continuación. Nunca utilice `origin: *` en puntos finales POST acreditados.

## API del sitio de libros de cocina

Al implementar servicios backend para el libro de recetas Soroban (como el punto final del boletín), siga estas mejores prácticas de seguridad para evitar vulnerabilidades comunes.

## CSRF Protección

Los ataques de falsificación de solicitudes entre sitios (CSRF) engañan a los usuarios para que realicen acciones no deseadas en sitios confiables. El punto final del boletín utiliza tokens CSRF para evitar esto.

### Validación de tokens

Todas las solicitudes de cambio de estado (POST, PUT, DELETE) deben validar el token CSRF:

1. **Extraer token**: leer del encabezado de solicitud `X-CSRF-Token`
2. **Verificar coincidencia**: comparar con la sesión/token almacenado
3. **Rechazar no válido**: Devuelve `403 Forbidden` si falta el token o si no es válido
4. **Rotación opcional**: genera un nuevo token para la próxima solicitud

### Ejemplo de backend (Node.js/Express)

```javascript
const crypto = require('crypto');
const session = require('express-session');

// Middleware to validate CSRF token
function validateCSRFToken(req, res, next) {
  const clientToken = req.headers['x-csrf-token'];
  const serverToken = req.session.csrfToken;

  // 1. Verify token exists
  if (!clientToken || !serverToken) {
    return res.status(403).json({ error: 'CSRF token missing' });
  }

  // 2. Verify tokens match
  if (!crypto.timingSafeEqual(clientToken, serverToken)) {
    return res.status(403).json({ error: 'CSRF token invalid' });
  }

  // 3. Verify Origin header
  const origin = req.get('Origin') || req.get('Referer');
  if (origin && !origin.includes(req.get('Host'))) {
    return res.status(403).json({ error: 'Origin mismatch' });
  }

  // 4. Optional: Rotate token for next request
  req.session.csrfToken = crypto.randomBytes(32).toString('hex');

  next();
}

// Newsletter endpoint
app.post('/api/newsletter', validateCSRFToken, async (req, res) => {
  try {
    const { email } = req.body;

    // Validate email
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ error: 'Invalid email' });
    }

    // Sanitize email
    const sanitizedEmail = email.trim().toLowerCase();
    if (!isValidEmail(sanitizedEmail)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    // Subscribe user (e.g., add to mailing list)
    await subscribeToNewsletter(sanitizedEmail);

    res.status(200).json({ message: 'Successfully subscribed' });
  } catch (error) {
    console.error('Newsletter subscription error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});
```

### Ejemplo de backend (Python/Flask)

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

        # 1. Verify token exists
        if not client_token or not server_token:
            return jsonify({'error': 'CSRF token missing'}), 403

        # 2. Verify tokens match (timing-safe comparison)
        if not secrets.compare_digest(client_token, server_token):
            return jsonify({'error': 'CSRF token invalid'}), 403

        # 3. Verify Origin header
        origin = request.headers.get('Origin') or request.headers.get('Referer')
        if origin and request.host not in origin:
            return jsonify({'error': 'Origin mismatch'}), 403

        # 4. Optional: Rotate token
        session['csrf_token'] = secrets.token_hex(32)

        return f(*args, **kwargs)

    return decorated_function

def is_valid_email(email):
    """Validate email format"""
    pattern = r'^[a-zA-Z0-9.!#$%&\'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$'
    return re.match(pattern, email) is not None

@app.route('/api/newsletter', methods=['POST'])
@validate_csrf_token
def newsletter_subscribe():
    try:
        data = request.get_json()

        # Validate email exists
        email = data.get('email', '').strip().lower()
        if not email:
            return jsonify({'error': 'Email required'}), 400

        # Validate email format
        if not is_valid_email(email):
            return jsonify({'error': 'Invalid email format'}), 400

        # Subscribe user
        subscribe_to_newsletter(email)

        return jsonify({'message': 'Successfully subscribed'}), 200

    except Exception as error:
        print(f'Newsletter subscription error: {error}')
        return jsonify({'error': 'Internal server error'}), 500
```

## Validación de entrada

Valide y desinfecte siempre las entradas del usuario para evitar ataques de inyección.

### Validación de correo electrónico

```javascript
function isValidEmail(email) {
  const regex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
  return regex.test(email);
}

function sanitizeEmail(email) {
  return email.trim().toLowerCase();
}
```

### Mejores prácticas

- ✅ Validar tipo (cadena, número, objeto)
- ✅ Validar longitud (min/max)
- ✅ Validar formato (regex para correos electrónicos, URL)
- ✅ Recortar espacios en blanco
- ✅ Normalizar mayúsculas (minúsculas para correos electrónicos)
- ✅ Rechazar campos inesperados
- ❌ Nunca confíes en las aportaciones del usuario
- ❌ No confíe únicamente en la validación del lado del cliente

## Configuración de CORS

Controla qué orígenes pueden realizar solicitudes a tu API.

### Configuraciones recomendadas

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

### Puntos clave

- **origen**: Dominios específicos en la lista blanca, nunca use `*` para puntos finales POST
- **credenciales**: `true` permite cookies con solicitudes
- **métodos**: Permitir solo los métodos HTTP necesarios
- **allowedHeaders**: incluye encabezado CSRF personalizado
- **exposedHeaders**: permite al cliente leer el encabezado de respuesta del token CSRF

## Limitación de tasa

Evite el abuso limitando las tasas de solicitudes.

### Implementación

```javascript
const rateLimit = require('express-rate-limit');

const newsletterLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 requests per window
  message: 'Too many subscription attempts, please try again later',
  standardHeaders: true, // Return rate limit info in RateLimit-* headers
  legacyHeaders: false, // Disable X-RateLimit-* headers
  skip: (req) => {
    // Skip rate limiting for certain IPs if needed
    return false;
  },
});

app.post('/api/newsletter', newsletterLimiter, validateCSRFToken, newsletter_handler);
```

## Manejo de errores

Devuelva respuestas de error apropiadas sin exponer información confidencial.

### Buenas respuestas de error

```javascript
// ✅ Good - generic message
res.status(400).json({ error: 'Invalid request' });

// ✅ Good - specific to user
res.status(409).json({ error: 'Email already subscribed' });

// ❌ Bad - reveals implementation details
res.status(500).json({ error: 'Database connection failed' });

// ❌ Bad - stack trace in production
res.status(500).json({ error: error.stack });
```

### Registro de errores

Registre errores detallados internamente pero devuelva mensajes genéricos a los clientes:

```javascript
try {
  // Process request
} catch (error) {
  // Log internally (includes stack trace)
  logger.error('Newsletter subscription failed', {
    email: email,
    error: error.message,
    stack: error.stack,
  });

  // Return generic message to client
  res.status(500).json({ error: 'Internal server error' });
}
```

## Aplicación de HTTPS

Utilice siempre HTTPS en producción para cifrar datos en tránsito.

### Redirigir HTTP a HTTPS

```javascript
app.use((req, res, next) => {
  if (req.header('x-forwarded-proto') !== 'https') {
    res.redirect(301, `https://${req.header('host')}${req.url}`);
  } else {
    next();
  }
});
```

### Encabezado HSTS

```javascript
app.use((req, res, next) => {
  res.setHeader(
    'Strict-Transport-Security',
    'max-age=31536000; includeSubDomains; preload'
  );
  next();
});
```

## Encabezados de seguridad

Incluya encabezados de seguridad en todas las respuestas:

```javascript
app.use((req, res, next) => {
  // Prevent MIME sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');

  // Prevent clickjacking
  res.setHeader('X-Frame-Options', 'DENY');

  // XSS protection (legacy)
  res.setHeader('X-XSS-Protection', '1; mode=block');

  // Control referrer information
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  // Control feature access
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');

  next();
});
```

## Seguridad de dependencia

Mantenga las dependencias actualizadas y realice auditorías para detectar vulnerabilidades.

### Actualizaciones periódicas

```bash
# Check for vulnerabilities
npm audit

# Fix vulnerabilities
npm audit fix

# Update dependencies
npm update

# Check for outdated packages
npm outdated
```

### Gestión de archivos de bloqueo

- ✅ Confirmar archivos de bloqueo (package-lock.json, Yarn.lock)
- ✅ Utilice versiones exactas en producción
- ❌ Utilice rangos semver (^, ~) para dependencias de producción

## Lista de verificación de implementación

- [ ] Habilitar HTTPS (todas las conexiones)
- [ ] Habilitar encabezado HSTS
- [ ] Configurar la lista blanca de CORS
- [ ] Configurar limitación de velocidad
- [ ] Validar tokens CSRF
- [ ] Validación de entrada en todos los puntos finales
- [ ] Registro de errores configurado
- [ ] Conjunto de encabezados de seguridad
- [ ] Dependencias auditadas
- [ ] Credenciales de base de datos en variables de entorno
- [ ] Claves API en variables de entorno
- [ ] Monitoreo/alertas configurado
- [ ] Estrategia de respaldo implementada

## Recursos

- [Proveedores de Stellar RPC](https://developers.stellar.org/docs/data/apis/rpc/providers): puntos finales públicos y dedicados (catálogo, no patrocinios)
- [Solicitar a Freighter que firme](https://developers.stellar.org/docs/build/guides/freighter/prompt-to-sign-tx)
- [OWASP API Seguridad Top 10](https://owasp.org/www-project-api-security/)
- [Serie de hojas de referencia de OWASP](https://cheatsheetseries.owasp.org/)
- [Mejores prácticas de seguridad Node.js](https://nodejs.org/en/docs/guides/security/)
- [Prevención CSRF](https://owasp.org/www-community/attacks/csrf)
