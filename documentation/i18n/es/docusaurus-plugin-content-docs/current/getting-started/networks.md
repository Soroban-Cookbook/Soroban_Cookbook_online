---
time: 10
sidebar_position: 6.5
title: Stellar Redes
description: "Una tabla de las cuatro redes Stellar (local/independiente, testnet, futurenet y mainnet) con las URL de RPC, friendbot, frases de contraseña de red y cuándo usar cada una."
image: /img/soroban-social-card.png
---

# Redes Stellar

Los contratos Soroban se ejecutan en las mismas cuatro redes Stellar en las que se implementa. cada uno
La red tiene una **frase de contraseña de red** única que se incluye en cada firma:
una transacción firmada para una red es **inválida en todas las demás redes**. Conseguir
la frase de contraseña (o RPC URL) incorrecta es el error de implementación más común, así que mantenga
esta mesa a mano.

| Red | Cuando usarlo | RPC URL | Frase de contraseña de red | Friendbot / grifo |
| ------- | -------------- | ------- | ------------------ | ------------------ |
| **Local** (`stellar container` / Docker) | Iteración rápida y fuera de línea; pruebas deterministas; sin tarifas | `http://localhost:8000/rpc` | `Standalone Network ; February 2017` | `http://localhost:8000/friendbot` |
| **Testnet** | Desarrollo y validación estables y compartidos. | `https://soroban-testnet.stellar.org` | `Test SDF Network ; September 2015` | `https://friendbot.stellar.org` |
| **Futurenet** | Funciones de protocolo de última generación antes de que lleguen a testnet | `https://rpc-futurenet.stellar.org` | `Test SDF Future Network ; October 2022` | `https://friendbot-futurenet.stellar.org` |
| **Mainnet** | Producción: XLM real, permanente, sin reinicios | Específico del proveedor (traiga su propio RPC) | `Public Global Stellar Network ; September 2015` | Ninguno |

---

## guía de elección rápida

- **¿Iterando en código o CI?** Utilice **local**. Es instantáneo, gratuito y completamente
  aislado: ideal para pruebas unitarias y ejecuciones reproducibles.
- **¿Crear prototipos en una red compartida?** Utilice **testnet**. Refleja mainnet
  comportamiento, se mantiene activo continuamente y financia cuentas de forma gratuita a través de Friendbot.
- **¿Está probando las funciones más recientes del protocolo/SDK?** Utilice **futurenet**. rastrea
  actualizaciones de red inéditas, se reinicia de manera impredecible y no deben tratarse
  como estable.
- **¿Valor real del envío?** Utilice **mainnet**. No existe Friendbot: adquieres
  XLM y traiga su propio terminal RPC de confianza. Ver
  [Implementar en Mainnet](/docs/getting-started/deploy-mainnet).

> **Errores de frase de contraseña.** Si una transacción falla con `bad auth` o `desconocido
> frase de contraseña de red`, usted se registró en la red incorrecta: verifique la frase de contraseña
> en su configuración SDK o `stellar network` con la tabla anterior.

---

## Local/independiente

Una red local (independiente) se ejecuta completamente en su máquina con todo
escuchando en el puerto `8000`. La forma más rápida de iniciar uno es el Stellar CLI:

```bash
stellar container start
```

O con Docker directamente:

```bash
docker run -i -p 8000:8000 stellar/quickstart --local
```

Luego configura la red en el Stellar CLI:

```bash
stellar network add --global local \
  --rpc-url http://localhost:8000/rpc \
  --network-passphrase "Standalone Network ; February 2017"
```

Deposite fondos en una cuenta con el Friendbot local:

```bash
curl "http://localhost:8000/friendbot?addr=$(stellar keys address alice)"
```

Una red independiente cierra un libro de contabilidad cada segundo, por lo que las implementaciones y
las invocaciones son efectivamente instantáneas. El estado se borra cuando detienes el contenedor.
— [Pruebas y simulación locales](/docs/getting-started/local-testing-and-simulation)
Cubre todo el flujo de trabajo fuera de línea.

---

## Testnet

La principal red pública de desarrollo. Se reinicia varias veces al año (anunciado
de antemano) para que todo lo que implemente pueda desaparecer más tarde; trátelo como
desechable.

```bash
stellar network add --global testnet \
  --rpc-url https://soroban-testnet.stellar.org \
  --network-passphrase "Test SDF Network ; September 2015"
```

Financiar una cuenta:

```bash
stellar keys fund alice --network testnet
# or
curl "https://friendbot.stellar.org?addr=$(stellar keys address alice)"
```

Pasos completos de implementación: [Implementar en Testnet](/docs/getting-started/deploy-testnet).

---

## Futurenet

Futurenet ejecuta funciones de protocolo que aún no se han enviado a testnet o
mainnet, lo que lo convierte en el lugar para probar las nuevas capacidades de red y SDK.
Se reinicia **según sea necesario, sin previo aviso**, por lo que no es adecuado para nada que
debe persistir.

```bash
stellar network add --global futurenet \
  --rpc-url https://rpc-futurenet.stellar.org \
  --network-passphrase "Test SDF Future Network ; October 2022"
```

Financiar una cuenta:

```bash
curl "https://friendbot-futurenet.stellar.org?addr=$(stellar keys address alice)"
```

---

## Mainnet

La red de producción. Los despliegues son permanentes, el Estado es valioso y hay
es **no Friendbot** — las cuentas se financian con XLM real que usted compra y envía
en. Stellar no publica un mainnet RPC público para uso en producción; configurar
su propio nodo o el punto final de un proveedor confiable:

```bash
stellar network add --global mainnet \
  --rpc-url <your-trusted-mainnet-rpc-url> \
  --network-passphrase "Public Global Stellar Network ; September 2015"
```

Consulte [Implementar en Mainnet](/docs/getting-started/deploy-mainnet) para obtener información completa.
flujo de trabajo consciente de los riesgos.

---

## Verificando la configuración de su red

Confirma lo que resuelve el CLI para un nombre:

```bash
stellar network ls
```

Si el RPC URL o la frase de contraseña alguna vez parecen incorrectas, elimine y vuelva a agregar la red o
editar la entrada directamente. En caso de duda, verifique el estado de la red:

```bash
curl -X POST "<rpc-url>" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"getHealth"}'
```

Un RPC saludable devuelve `{"status":"healthy"}`.

---

## Próximos pasos

- [Implementar en Testnet](/docs/getting-started/deploy-testnet): establecer un contrato en la red de prueba compartida
- [Implementar en Mainnet](/docs/getting-started/deploy-mainnet): implementación de producción consciente de los riesgos
- [Pruebas y simulación locales](/docs/getting-started/local-testing-and-simulation): iterar sin ninguna red
- [Documentación de red Stellar](https://developers.stellar.org/docs/networks): comparación oficial y frases de contraseña