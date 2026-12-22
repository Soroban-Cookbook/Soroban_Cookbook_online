---
time: 20
sidebar_position: 6
title: Tutorial de interacción de contratos
description: "Cómo interactuar con contratos Soroban implementados desde CLI y contextos de aplicaciones."
image: /img/soroban-social-card.png
---

## Descripción general

Este tutorial muestra cómo interactuar con un contrato Soroban implementado tanto desde la línea de comandos como desde el contexto de la aplicación. Cubre llamadas de solo lectura y de cambio de estado, codificación de argumentos, patrones de integración de frontend y casos de errores comunes con correcciones.

En esencia, todas las invocaciones de contratos de cambio de estado utilizan un ciclo de vida de dos fases: CLI o SDK primero realiza una **simulación de verificación previa** fuera de la cadena para descubrir la **huella** de almacenamiento y el árbol de autorización de la transacción, y luego envía la transacción firmada para su ejecución en la cadena. Para comprender en profundidad cómo funcionan las huellas y los modos de autenticación, consulte la guía [Simulación y huellas](../concepts/simulation-and-footprints).

## Requisitos previos

- Stellar CLI instalado ([guía de configuración](/docs/getting-started/setup))
- Una cuenta testnet financiada configurada en Stellar CLI
- Un ID de contrato implementado disponible en su entorno
- Una interfaz de contrato como:

```text
get_count() -> i32         # read-only
increment() -> i32         # state-changing
set_count(value: i32)      # state-changing
```

## Interacción CLI

### Configurar variables de entorno

```bash
export CONTRACT_ID=YOUR_CONTRACT_ID
export SOURCE_ACCOUNT=my-testnet-account
export NETWORK=testnet
```

### Inspeccionar el contrato implementado

Utilice la inspección del contrato para confirmar las funciones disponibles y los nombres de los parámetros.

```bash
stellar contract inspect \
  --id "$CONTRACT_ID" \
  --network "$NETWORK"
```

La salida de metadatos esperada incluye las funciones del contrato y sus argumentos.

### Llamada de solo lectura

Las funciones de solo lectura se pueden invocar de forma segura desde CLI y verificar el estado actual del contrato.

```bash
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$SOURCE_ACCOUNT" \
  --network "$NETWORK" \
  -- get_count
```

Resultado esperado:

```text
0
```

### Llamada de cambio de estado

Las interacciones de escritura modifican el estado del contrato. Este ejemplo incrementa un contador.

```bash
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$SOURCE_ACCOUNT" \
  --network "$NETWORK" \
  -- increment
```

Resultado esperado:

```text
1
```

### Verificar que el estado persista

Llame nuevamente a la función de solo lectura para confirmar la actualización.

```bash
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$SOURCE_ACCOUNT" \
  --network "$NETWORK" \
  -- get_count
```

Resultado esperado:

```text
1
```

## Codificación de argumentos

El Stellar CLI utiliza metadatos de contrato para codificar argumentos automáticamente. Después del nombre de la función, pase cada parámetro utilizando su nombre de parámetro de contrato exacto.

Ejemplos:

```bash
# Pass an integer value by name
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$SOURCE_ACCOUNT" \
  --network "$NETWORK" \
  -- set_count --value 42

# Pass a string or symbol parameter by name
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$SOURCE_ACCOUNT" \
  --network "$NETWORK" \
  -- set_message --message "Hello Soroban"
```

Para los valores de dirección, utilice la cadena de clave pública de la cuenta de destino. Si el contrato espera un activo, proporcione el código del activo y el emisor en el formato CLI admitido.

## Patrones de integración de aplicaciones

### Patrón 1: contenedor de backend para invocación de contrato

Una aplicación segura debe mantener la firma y las credenciales de red en el servidor. El frontend llama a un punto final del backend y el backend invoca el Stellar CLI o un contrato API.

#### Ejemplo de backend de nodo

```js
import express from 'express';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);
const app = express();
app.use(express.json());

function buildArgs(contractId, source, network, fn, params) {
  const argPairs = Object.entries(params || {}).flatMap(([name, value]) => [
    `--${name}`,
    String(value),
  ]);
  return [
    'contract',
    'invoke',
    '--id',
    contractId,
    '--source',
    source,
    '--network',
    network,
    '--',
    fn,
    ...argPairs,
  ];
}

app.post('/api/contract/invoke', async (req, res) => {
  try {
    const { contractId, fn, params } = req.body;
    if (!contractId || !fn) {
      return res.status(400).json({ error: 'contractId and fn are required' });
    }

    const args = buildArgs(contractId, 'my-testnet-account', 'testnet', fn, params);
    const { stdout, stderr } = await execFileAsync('stellar', args);

    if (stderr) {
      return res.status(500).json({ error: stderr.trim() });
    }

    return res.json({ result: stdout.trim() });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

app.listen(3000, () => {
  console.log('Contract API listening on http://localhost:3000');
});
```

### Patrón 2: solicitud de frontend a un backend seguro

Mantenga las claves secretas fuera del navegador. La interfaz envía solicitudes simples y muestra el resultado del contrato. Las dapps del navegador que permiten al usuario iniciar sesión deben usar Freighter, no un secreto incluido; consulte [Seguridad API](./api-security).

```js
async function invokeContract(fn, params) {
  const response = await fetch('/api/contract/invoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contractId: 'YOUR_CONTRACT_ID',
      fn,
      params,
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Contract invocation failed');
  }

  return response.json();
}

// Example usage in a React component
const result = await invokeContract('get_count');
console.log('Current count:', result.result);
```

### Patrón de solo lectura compatible con el navegador

Para las pantallas de interfaz de usuario, realice consultas de contratos de solo lectura desde la interfaz, pero aún así envíelas a través de un servidor para que los secretos permanezcan protegidos.

```js
const response = await fetch('/api/contract/invoke', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    contractId: 'YOUR_CONTRACT_ID',
    fn: 'get_count',
  }),
});
```

## Casos de errores comunes y correcciones

### 1. `Account not found`

- Problema: La cuenta de origen no está configurada ni financiada.
- Solución: verifique que la cuenta exista con `stellar keys ls` y deposite fondos en testnet (`stellar keys fund <account> --network testnet`).

### 2. `Function not found`

- Problema: el nombre de la función o el nombre del argumento no coincide con los metadatos del contrato.
- Solución: ejecute `stellar contract inspect --id "$CONTRACT_ID" --network "$NETWORK"` y use los nombres exactos de funciones y parámetros.

### 3. `Argument decoding failed`

- Problema: CLI no pudo analizar el tipo de argumento proporcionado.
- Solución: utilice nombres de metadatos de contrato y proporcione valores en el formato esperado, por ejemplo, `--value 42` para números enteros o `--message "Hello"` para cadenas.

### 4. `Insufficient balance` o falla de gas

- Problema: No hay suficiente XLM disponible para la tarifa de invocación.
- Solución: vuelva a depositar fondos en la cuenta utilizando friendbot o transfiera testnet XLM adicionales.

### 5. Errores de invocación de backend

- Problema: `child_process` devuelve stderr o el backend no puede analizar la salida de CLI.
- Solución: capture `stdout` y `stderr`, devuelva JSON simple desde el backend y valide las cargas útiles de la solicitud antes de invocar CLI.

### 6. Error en la solicitud del navegador

- Problema: El frontend ve un error HTTP desde el backend.
- Solución: verifique los registros de red, asegúrese de que se pueda acceder al punto final de backend y confirme que `Content-Type: application/json` esté configurado en las solicitudes.

### 7. Discrepancia de huella/fallo de almacenamiento en cadena

- Problema: la invocación se realizó correctamente durante la simulación pero falló en la cadena con `HostError: Error(Storage, MissingValue)` o una infracción de huella. Esto ocurre cuando el estado cambia entre la simulación de verificación previa y la inclusión en la cadena, lo que hace que el contrato acceda a una clave de almacenamiento no declarada.
- Solución: vuelva a simular la transacción con el libro mayor más reciente para actualizar la huella y el árbol de autorización, minimizar la latencia desde la simulación hasta el envío y evitar búsquedas dinámicas de claves en cadena. Consulte [Simulación y huellas](../concepts/simulation-and-footprints) para obtener más detalles.

## Mejores prácticas

- Utilice la inspección CLI antes de llamar a una función para confirmar el contrato API.
- Siga firmando claves y credenciales de red en el servidor, no en el código del navegador.
- Prefiere llamadas de contrato de solo lectura para valores de estado de UI.
- Valide siempre los nombres de funciones y parámetros con los metadatos del contrato.
- Vuelva a simular las transacciones inmediatamente antes del envío para evitar discrepancias en las huellas.

## Recursos relacionados

- [Simulación y huellas](../concepts/simulation-and-footprints): comprenda la simulación de verificación previa, las huellas, los modos de autenticación y las fallas en cadena
- [Guía de integración de billetera](./wallets): conecte Freighter y firme transacciones desde un dapp
- [Biblioteca de patrones](/docs/patterns/overview) — patrones de contrato reutilizables
- [Anatomía de la transacción: invocación de un contrato](./invoke-host-function): estructura de XDR y tutorial de laboratorio de Stellar
- [JavaScript SDK](./js-sdk) — navegador cliente RPC y firma Freighter
- [Seguridad API](./api-security) — Listas permitidas y secretos de CORS, RPC
- [Implementar en testnet](/docs/getting-started/deploy-testnet)
- [Tutorial del primer contrato](/docs/getting-started/first-contract)
- [Patrones de manejo de errores](/docs/patterns/error-recovery)
