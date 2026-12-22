---
time: 30
title: Implementar en Mainnet
description: "Una guía consciente de los riesgos para implementar contratos inteligentes Soroban en Stellar mainnet: lista de verificación previa a la implementación, activación de versiones, controles de seguridad y monitoreo posterior a la implementación."
sidebar_position: 6
---

La implementación en Stellar mainnet es una puerta unidireccional: **no se puede deshacer**. Los errores conllevan consecuencias financieras reales, y el costo de remediar una vulnerabilidad después de su implementación es siempre mayor que el costo de prevenirla antes. Esta guía recorre cada etapa de una implementación de producción, desde la verificación previa a la implementación hasta el monitoreo posterior a la implementación, con controles de seguridad explícitos en cada paso.

> **Primero complete [Implementar en Testnet](./deploy-testnet).** Cada paso de esta guía supone que su contrato se ha implementado, invocado y validado completamente en testnet.

---

## Lecturas obligatorias/lista de verificación de seguridad

**La implementación de Mainnet no es un comando que se debe ejecutar a ciegas.** Los ejemplos de libros de cocina muestran la sintaxis de CLI; no reemplazan el diseño de actualización, la autorización, una parada de emergencia ni un runbook operativo. Analice los recursos a continuación antes de enviar una transacción mainnet.

### Lectura requerida

Lea estas páginas y ejemplos del repositorio. Los enlaces son a archivos que existen en este libro de cocina:

1. **[Ciclo de vida del contrato y seguridad de actualización](../patterns/lifecycle-upgrades)**: `upgrade` debe llamar a `admin.require_auth()` antes que `env.deployer().update_current_contract_wasm`. Primero complete la [Lista de verificación resumida](../patterns/lifecycle-upgrades#summary-checklist) en testnet.
2. **[Ejemplo actualizable](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/tree/main/examples/upgradeable)**: `upgrade(new_wasm_hash)` probado con el administrador almacenado en el constructor (`examples/upgradeable/src/lib.rs`).
3. **[Ejemplo de parada de emergencia](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/tree/main/examples/emergency-stop)**: `pause()`/`unpause()` y `fail_if_paused` controlados por el administrador en puntos de entrada operativos (`examples/emergency-stop/src/lib.rs`).
4. **[Autorización y control de acceso](../patterns/authorization)** — `require_auth`, roles, privilegio mínimo (`examples/authorization`, `examples/access-control`).
5. **[Ejemplo de billetera multifirma](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/tree/main/examples/multisig-wallet)**: firmantes M de N y ejecución de umbral (`examples/multisig-wallet/src/lib.rs`). Véase también [Conceptos de autorización](../concepts/authorization).
6. **[Timelock Vault](../patterns/timelock-vault)** — liberación retardada (`examples/timelock-vault`).
7. **[Seguridad de gobernanza](../security/fundamentals)**: bloqueo de tiempo entre la aprobación y la ejecución de acciones confidenciales (incluidas las actualizaciones).
8. **[Fundamentos de seguridad](../security/fundamentals)**: clases de vulnerabilidad para revisar antes de la producción.

### Salvaguardas de producción (terminología de este repositorio)

- **Autoridad de actualización:** solo un administrador `Address` que tenga `require_auth` puede llamar a `upgrade`. Una única clave de software no es suficiente para la producción; prefiera una billetera de hardware, una cuenta de firma múltiple y un **bloqueo de tiempo** para que los usuarios puedan salir antes de que llegue una actualización pendiente.
- **Parada de emergencia/disyuntor:** implemente `pause` / `unpause` (controlado por administrador) y llame a `fail_if_paused` en la parte superior de las funciones operativas. La siguiente sección de respuesta a incidentes utiliza esos nombres de métodos, no un `set_paused` API ficticio.
- **Testnet vs mainnet:** iterar en testnet (y simulación local). Mainnet es permanente, cuesta XLM real y no tiene Friendbot.

### Política de secretos

**Nunca coloque claves privadas, frases iniciales, secretos mainnet financiados ni credenciales de producción reales en este repositorio, en solicitudes de extracción, en issues o en ejemplos de documentación.**

- Utilice **identidades Stellar CLI con nombre** (por ejemplo, `mainnet-deployer`) almacenadas localmente o en el almacén seguro del sistema operativo (`stellar keys generate … --secure-store`).
- Los comandos siguientes utilizan marcadores de posición como `$CONTRACT_ID` e identidad **nombres**. No pegue una clave secreta `S…` o una frase de 24 palabras en un comando, una captura de pantalla o una confirmación.
- No pase `--as-secret` en ejemplos compartidos. No registre `.stellar`, archivos de claves o valores de `.env` que contengan secretos de producción.

Si uno de los siguientes comandos usa `--source mainnet-deployer`, es un **nombre de identidad**, no una clave.

---

## Etapa 1: lista de verificación previa al despliegue

Revise todos los elementos de esta lista de verificación antes de tocar mainnet. No omita elementos ni los implemente si alguno no está resuelto.

### Calidad del código

- [ ] Todas las pruebas unitarias pasan: `cargo test`
- [ ] Todas las pruebas de integración pasan en un entorno local o testnet
- [ ] No hay advertencias del compilador en el código base de producción (`RUSTFLAGS="-D warnings" cargo build`)
- [ ] El tamaño del contrato WASM está dentro de los límites de la cadena (≤ 64 KB comprimidos después de `stellar contract optimize`)
- [ ] Se pasó la auditoría de dependencia: `cargo audit` no arroja resultados de alta gravedad

### Revisión de seguridad

- [ ] Cada función pública que muta de estado está protegida por `require_auth` o equivalente
- [ ] Toda la aritmética utiliza métodos o tipos `checked_*` con protección de desbordamiento
- [ ] El estado se actualiza **antes** de cualquier llamada entre contratos (patrón Verificaciones-Efectos-Interacciones)
- [ ] Todas las entradas proporcionadas por el usuario están validadas (cantidades > 0, direcciones distintas de cero/propias, sin valores fuera de rango)
- [ ] Sin bucles ilimitados ni colecciones que crecen sin límite
- [ ] Al menos un par ha revisado la lógica del contrato y los supuestos de seguridad.
- [ ] La autoridad de actualización (si la hay) está bloqueada para un administrador controlado por billetera de hardware **o multifirma/bloqueado por tiempo**; consulte [Lectura obligatoria](#required-reading--safety-checklist)
- [ ] Se implementa la parada de emergencia (`pause` / `unpause` + `fail_if_paused`), o la inmutabilidad es un riesgo explícitamente aceptado
- [ ] La autoridad de actualización (si corresponde) está bloqueada en una dirección de administrador controlada por una billetera de hardware
- [ ] Para actualizaciones: complete la [Lista de verificación de verificación de actualización WASM](../security/upgrade-checklist)

### Validación Testnet

- [ ] El contrato se implementó en testnet y cada función se invocó al menos una vez.
- [ ] Rutas de error y casos extremos probados (saldo insuficiente, llamadas no autorizadas, valores límite)
- [ ] Interacciones entre contratos validadas de extremo a extremo en testnet
- [ ] Eventos emitidos como se esperaba y decodificados correctamente
- [ ] El consumo de gas por función está dentro del presupuesto esperado
- [ ] El crecimiento del almacenamiento por operación es entendido y limitado

### Preparación operativa

- [ ] La identificación del contrato se registrará y se realizará una copia de seguridad inmediatamente después de la implementación.
- [ ] El par de claves de administrador se almacena en una billetera de hardware o en una firma múltiple
- [ ] Se ha implementado una estrategia de monitoreo (ver [Etapa 4](#stage-4-post-deploy-monitoring))
- [ ] El plan de respuesta a incidentes está documentado: a quién se notifica, cómo se pausa o migra el contrato.
- [ ] El equipo ha revisado la [Lectura requerida/lista de verificación de seguridad](#required-reading--safety-checklist) y los [Fundamentos de seguridad](../security/fundamentals)

---

## Etapa 2: Configurar para mainnet

### Genere y asegure un par de claves mainnet

Nunca reutilice su par de claves testnet en mainnet. Genere una identidad mainnet dedicada:

```bash
stellar keys generate mainnet-deployer --secure-store
```

Ver la clave pública (esto imprime una dirección, no un secreto):

```bash
stellar keys public-key mainnet-deployer
```

**Almacene la frase inicial sin conexión.** La clave de implementación solo necesita existir el tiempo suficiente para implementar e inicializar el contrato. Después de la inicialización, transfiera los derechos de administrador a una dirección de billetera de hardware y elimine o archive la clave del implementador.

### Financiar la cuenta del implementador

Compre XLM y envíelo a su clave pública de implementación. Necesitas suficiente XLM para cubrir:

- La **reserva base** (actualmente 0,5 XLM por asiento contable)
- **Tarifas de transacción** para las llamadas de implementación e inicialización (normalmente unas pocas tropas cada una)
- Un amortiguador para tarifas de reintento inesperadas

Verifique la clave pública en un explorador confiable o en su proveedor RPC **antes** de implementar. No hay Friendbot en mainnet. No pegue secretos de cuenta en el CLI para "verificar un saldo".

### Añade la red mainnet

> Consulte la matriz [Redes Stellar](./networks) para RPC URL de cada red,
> frase de contraseña y amigo robot.

```bash
stellar network add \
  --rpc-url <your-trusted-mainnet-rpc-url> \
  --network-passphrase "Public Global Stellar Network ; September 2015" \
  mainnet
```

Utilice un RPC URL de un proveedor de confianza o ejecute su propio nodo Soroban RPC. No envíe las claves API ni el RPC URL completado a este repositorio.

Verifique que la red esté configurada:

```bash
stellar network ls
```

---

## Etapa 3: Implementación

### Construye el artefacto de producción.

Construya siempre de nuevo inmediatamente antes de implementar. No implemente un archivo WASM creado anteriormente en una máquina diferente.

```bash
cd my-contract
stellar contract build
```

Verifique el artefacto:

```bash
ls -lh target/wasm32-unknown-unknown/release/my_contract.wasm
```

Registre el hash SHA-256 del artefacto que está a punto de implementar. Este hash es su pista de auditoría:

```bash
sha256sum target/wasm32-unknown-unknown/release/my_contract.wasm
```

### Construya la transacción sin enviarla

`--sim-only` no es una bandera `stellar contract deploy` actual. Para construir la transacción de implementación **sin enviarla**, use `--build-only` (imprime la transacción XDR en la salida estándar):

```bash
stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/my_contract.wasm \
  --source mainnet-deployer \
  --network mainnet \
  --build-only
```

Para simular ese sobre con su RPC configurado, conéctelo a `stellar tx simulate` (requiere `--source-account` y `--network` según la ayuda actual de CLI). Si alguno de los pasos falla, deténgase. No implementar.

### Implementar en mainnet

```bash
CONTRACT_ID=$(stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/my_contract.wasm \
  --source mainnet-deployer \
  --network mainnet)

echo "Contract ID: $CONTRACT_ID"
```

> **Registre el ID del contrato inmediatamente.** Escríbalo en un archivo, su incidente runbook y su configuración de monitoreo. Una ID de contrato perdida no se puede recuperar; deberá volver a implementarla.

```bash
echo "$CONTRACT_ID" > mainnet-contract-id.txt
```

### Inicializar el contrato

La mayoría de los contratos de producción requieren una llamada de inicialización para establecer la dirección de administrador, el estado inicial o la configuración:

```bash
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source mainnet-deployer \
  --network mainnet \
  -- initialize \
  --admin <hardware-wallet-public-key> \
  --other-param <value>
```

> **Configure el administrador en una billetera de hardware o dirección multifirma**, no en el par de claves del implementador. El par de claves del implementador no debería tener más energía después de la inicialización.

### Verificar la implementación

Confirme que el contrato esté activo y que la inicialización sea correcta:

```bash
# Inspect the on-chain contract interface (inspect --id is not a current flag)
stellar contract info interface \
  --id "$CONTRACT_ID" \
  --network mainnet
```

Invoque una función **de solo lectura** que su contrato realmente exporte. Para el ejemplo actualizable del libro de cocina que es `version` o `get_value`; para parada de emergencia es `is_paused`. No asuma que existe un método `get_admin`.

```bash
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source mainnet-deployer \
  --network mainnet \
  -- version
```

Verificación cruzada en un explorador de bloques:

- [Stellar Experto (mainnet)](https://stellar.expert/explorer/public)
- Busque su ID de contrato o dirección de cuenta de implementador

---

## Etapa 4: Monitoreo posterior a la implementación

La implementación no es el final de sus responsabilidades: es el comienzo. Un contrato que nadie está mirando es un contrato que espera ser explotado.

### Que monitorear

| señal                            | Por qué es importante                                                 |
| --------------------------------- | -------------------------------------------------------------- |
| Volumen de transacciones por función   | Los picos repentinos pueden indicar un intento de explotación o actividad de bot  |
| Tasa de transacción fallida           | El aumento de los errores puede indicar entradas inesperadas o corrupción estatal |
| Saldo del contrato / tenencias de tokens | Las salidas inexplicables requieren una investigación inmediata           |
| Emisiones de eventos                   | Los eventos perdidos o inesperados revelan anomalías lógicas            |
| Acciones de administrador                     | Cualquier llamada de administrador no autorizada es un incidente crítico.             |
| Crecimiento del almacenamiento                    | El crecimiento ilimitado conduce a una eventual DoS a través de un aumento de tarifas      |

### Cómo monitorear

**Alertas de expertos Stellar**: configure observadores de direcciones en [stellar.expert](https://stellar.expert/explorer/public) para su dirección de contrato y dirección de administrador.

**Transmisión Horizon**: suscríbete al punto final de transacciones de tu contrato:

```bash
curl "https://horizon.stellar.org/accounts/<CONTRACT_ID>/transactions?cursor=now" \
  -H "Accept: text/event-stream"
```

**Scripts personalizados**: sondee el Soroban RPC para conocer los cambios en las entradas del libro mayor y el historial de eventos:

```bash
# Fetch recent events for your contract
stellar events \
  --id "$CONTRACT_ID" \
  --network mainnet \
  --count 100
```

**Servicios de terceros**: plataformas como Nansen, Dune o paneles de control personalizados de Grafana pueden apuntar a fuentes de datos Stellar para un monitoreo sostenido de la producción.

### Configurar alertas

Como mínimo, configure alertas para:

1. Cualquier llamada a funciones exclusivas de administrador (mint, update, set_admin)
2. El saldo del token cae por debajo de un umbral
3. Tasa de fracaso de transacciones superior al 5 % en un período de 10 minutos
4. El recuento de entradas de almacenamiento crece más rápido de lo esperado

---

## Etapa 5: respuesta al incidente

Incluso los contratos bien auditados se topan con situaciones inesperadas. Tenga un plan antes de que lo necesite.

### Mecanismos de pausa

Si su contrato implementa el patrón del libro de recetas [parada de emergencia](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/tree/main/examples/emergency-stop), mantenga la identidad del administrador disponible para uso de emergencia. El API probado es `pause` / `unpause` (cada uno llama `admin.require_auth()`), no `set_paused`:

```bash
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source admin-hardware-wallet \
  --network mainnet \
  -- pause
```

`admin-hardware-wallet` es un **nombre de identidad CLI**. Utilice una billetera de hardware o una identidad controlada por múltiples firmas; nunca incorpore una clave secreta en este comando.

Si su contrato no implementa la pausa, sus opciones se limitan a:

- Revocar asignaciones/aprobaciones a nivel de token
- Comunicar el problema públicamente para que los usuarios dejen de interactuar.
- Implementar una ruta de migración si el contrato es actualizable

### Migración/actualización

Si su contrato utiliza el [patrón de actualización](../patterns/lifecycle-upgrades) tal como se implementa en [`examples/upgradeable`](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/tree/main/examples/upgradeable):

```bash
# Build the patched contract
stellar contract build

# Upload the new WASM (gets a new hash)
stellar contract upload \
  --wasm target/wasm32-unknown-unknown/release/my_contract.wasm \
  --source admin-hardware-wallet \
  --network mainnet

# Invoke the upgrade entry point with the new hash
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source admin-hardware-wallet \
  --network mainnet \
  -- upgrade --new_wasm_hash <new-hash>
```

> **Pruebe primero cada actualización en testnet**, incluso bajo presión de tiempo. Una transacción de actualización rota en mainnet puede ser irrecuperable.

### comunicación

- Anuncia puntualmente las incidencias en los canales sociales de tu proyecto
- Proporcionar un cronograma y una evaluación de impacto dentro de las 24 horas.
- No minimice la gravedad: los usuarios necesitan información precisa para protegerse

---

## Mainnet vs testnet: diferencias clave

| Aspecto                  | Testnet                     | Mainnet                     |
| ----------------------- | --------------------------- | --------------------------- |
| Valor XLM               | Gratis (Friendbot)            | Valor monetario real         |
| Restablecer riesgo              | La red se reinicia periódicamente | Permanente: sin reinicios       |
| Persistencia de ID de contrato | Puede perderse después del reinicio     | Permanente                   |
| Urgencia de la tarifa             | Bajo                         | Puede aumentar durante la congestión |
| Explorador                | testnet.estelar.experto      | estelar.experto              |
| Punto final RPC            | soroban-testnet.stellar.org | Específico del proveedor           |
| Costo de error              | Bajo (sin valor real)         | Alto (puede ser irreversible)  |

---

## Resumen de controles de seguridad

| controlar                  | Requisito                            |
| ------------------------ | -------------------------------------- |
| Validación Testnet       | Obligatorio: todas las funciones probadas       |
| Revisión de seguridad          | Obligatorio: al menos un revisor par |
| `cargo audit`            | Obligatorio: no hay hallazgos de alta gravedad  |
| Almacenamiento de claves de administrador        | Cartera de hardware o multi-firma           |
| Ciclo de vida de la clave del implementador   | Crear → implementar → inicializar → retirar  |
| Hash de artefacto registrado   | Obligatorio: registrado antes de la implementación     |
| Verificación posterior a la implementación | Obligatorio: inspeccionar + llamada de solo lectura   |
| Monitoreo en el lugar      | Obligatorio: antes de publicarse          |
| Plan de respuesta a incidentes   | Documentado antes de publicarse           |

---

## Lista de verificación completa de implementación de mainnet

Copie esta lista de verificación en sus notas de la versión para cada implementación de mainnet.

### Pre-implementación

- [ ] `cargo test` pasa
- [ ] Pases `cargo audit`
- [ ] Revisión de seguridad completada y aprobación obtenida
- [ ] Validación Testnet completa (todas las funciones, rutas de error, casos extremos)
- [ ] Artefacto WASM creado recientemente y registrado con hash
- [ ] Cuenta Mainnet financiada con suficiente XLM
- [ ] La dirección de administrador es una billetera de hardware o una firma múltiple.

### Implementar

- [ ] `--build-only` implementa compilaciones de transacciones exitosamente (no las envíe hasta que se revise)
- [ ] Contrato implementado e ID de contrato registrado en al menos dos lugares
- [ ] La llamada de inicialización fue exitosa
- [ ] Administrador configurado para billetera de hardware/multifirma (no implementador)
- [ ] Clave de implementación retirada o archivada
- [ ] Verificación en cadena mediante inspector y explorador de bloques

### Después de la implementación

- [ ] Monitoreo activo (transacciones, saldos, eventos, acciones administrativas)
- [ ] Alertas configuradas para anomalías
- [ ] Plan de respuesta a incidentes comunicado al equipo.
- [ ] ID de contrato y dirección de administrador publicados en la documentación del proyecto

---

## Próximos pasos

- [Interacción de contrato](./contract-interaction): invoca funciones en su contrato implementado
- [Fundamentos de seguridad](../security/fundamentals): clases de vulnerabilidad y patrones de mitigación
- [Ciclo de vida del contrato y actualizaciones](../patterns/lifecycle-upgrades): planifique futuras actualizaciones de forma segura
- [Ejemplo de parada de emergencia](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/tree/main/examples/emergency-stop)
- [Bóveda de bloqueo de tiempo](../patterns/timelock-vault)
- [Seguridad de la gobernanza](../security/fundamentals)

## Recursos adicionales

- [Explorador de bloques experto Stellar](https://stellar.expert/explorer/public)
- [Página de estado Stellar](https://status.stellar.org)
- [Referencia Soroban CLI](https://developers.stellar.org/docs/build/smart-contracts/getting-started/setup#install-the-stellar-cli)
- [Stellar Discord — canal #soroban](https://discord.gg/stellardev)
