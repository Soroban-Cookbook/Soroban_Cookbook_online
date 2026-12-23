---
title: Pico de compilación del lado del navegador y del servidor
description: "Evaluación de viabilidad, diseño arquitectónico y análisis de restricciones para la compilación del lado del servidor y del navegador de contratos inteligentes Soroban."
sidebar_position: 15
---

# Compilación Soroban del lado del navegador y del servidor

Este documento proporciona una evaluación técnica y un pico de arquitectura para compilar contratos inteligentes Soroban fuera de un entorno de desarrollo tradicional CLI, evaluando específicamente la **compilación en el navegador** frente a las **API de compilación remota del lado del servidor**.

> ⚠️ **Aviso de seguridad y red:** Los flujos de trabajo siguientes implican ejecutar comandos de compilación, hablar con puntos finales RPC y preparar artefactos implementables. Nunca confirme, pegue en un chat ni incruste claves secretas o frases iniciales en el código fuente, configuraciones de compilación o solicitudes de clientes. Prefiera identidades con nombre (`stellar keys`), una billetera de hardware o una extensión de billetera del navegador para firmar. Trate cualquier red pública (mainnet) como producción: las transacciones mueven fondos reales y son irreversibles. Las redes de prueba son solo para experimentación y los puntos finales públicos RPC son una infraestructura conveniente, no un sustituto de una cuidadosa administración de claves, monitoreo y revisión operativa. Consulte [Seguridad API](./api-security) e [Implementar en Mainnet](./deploy-mainnet) para obtener orientación canónica.

---

## 1. Resumen ejecutivo

| Enfoque | Viabilidad | Restricciones primarias | Recomendación |
| :--- | :--- | :--- | :--- |
| **Puro en el navegador (WASM `rustc`)** | ⚠️ Bajo / Experimental | Más de 100 MB de carga útil del compilador WASM, requisito de ~1 GB o más de RAM del navegador, sin acceso al sistema de archivos/registro cargo. | **No recomendado** para IDE web de producción debido a la sobrecarga de recursos. |
| **Compilación remota del lado del servidor API** | ✅ Alto / Listo para producción | Necesita aislamiento de espacio aislado en contenedores, limitación de velocidad y almacenamiento en caché de compilación. | **Enfoque recomendado**. Proporciona una compilación WASM rápida y confiable a través de trabajadores aislados. |
| **Híbrido (Trabajador web local AST + compilación del servidor)** | ✅ Alto | Comprobación de sintaxis en el navegador Web Worker, compilación completa en un servidor de compilación remoto. | **Experiencia de usuario óptima**. Brinda retroalimentación instantánea al editor con resultados confiables de compilación del servidor. |

---

## 2. Evaluación de compilación en el navegador

La compilación de contratos Soroban directamente dentro de un navegador web requiere ejecutar el compilador Rust (`rustc`) y el backend de destino LLVM como WebAssembly (`wasm32-unknown-unknown`).

```
┌────────────────────────────────────────────────────────────────────────┐
│                        Browser / Web Worker                            │
│                                                                        │
│  Source (.rs) ──► [ rustc.wasm ] ──► [ LLVM Backend ] ──► Raw WASM     │
│                         │                                              │
│               Needs 100MB+ WASM asset                                  │
│               Needs 1GB+ browser RAM                                   │
└────────────────────────────────────────────────────────────────────────┘
```

### Desafíos y limitaciones técnicos clave

1. **Tamaño binario del compilador**:
   - La compilación de `rustc` en WebAssembly genera un espacio de descarga inicial superior a **100 MB** (sin comprimir).
   - Obtener y analizar este paquete introduce latencias de carga iniciales inaceptables para los usuarios web.

2. **Gastos generales de memoria y rendimiento**:
   - La compilación de Rust depende en gran medida de optimizaciones de LLVM y expansiones de macros (por ejemplo, macros `#[contract]` y `#[contractimpl]` de `soroban-sdk`).
   - Las instancias de WebAssembly del navegador están restringidas por límites de memoria (normalmente 2 GB o 4 GB como máximo por pestaña), lo que provoca fallas por falta de memoria en dispositivos móviles o restringidos durante pases completos de codegen de LLVM.

3. **Resolución de dependencia Cargo**:
   - Los contratos Soroban dependen de `soroban-sdk` y del estándar crates (`core`, `alloc`).
   - La compilación en el navegador carece de acceso a las rutas del sistema de archivos local y al registro cargo crates (`crates.io`) sin virtualizar las capas completas de red/sistema de archivos (por ejemplo, OPFS o MEMFS).

4. **Optimización WASM (`wasm-opt`)**:
   - Los binarios Soroban requieren el paso `wasm-opt` para eliminar los símbolos no utilizados y reducir la huella binaria por debajo de los límites del libro mayor de la red.
   - La ejecución de binarioen/`wasm-opt` en JS/WASM agrega un retraso de procesamiento adicional en el hilo principal o trabajador del navegador.

---

## 3. Arquitectura de construcción remota del lado del servidor

Una compilación del lado del servidor API proporciona un microservicio aislado que recibe el código fuente Rust (o plantillas de contrato estándar como `examples/hello-world`), lo compila usando `stellar contract build`, optimiza el WASM resultante y devuelve el código de bytes compilado y los metadatos ABI.

```
┌──────────────┐          POST /api/compile           ┌────────────────────────┐
│              │ ───────────────────────────────────► │  Build API Gateway     │
│   Web App /  │                                      └───────────┬────────────┘
│   Cookbook   │                                                  │
│              │ ◄─────────────────────────────────── ┌───────────▼────────────┐
│              │      { wasm: "...", abi: [...] }     │ Containerized Worker   │
└──────────────┘                                      │ (Docker / gVisor)      │
                                                      │  - cargo build --target wasm32-unknown-unknown --release
                                                      │  - stellar contract build (optimize on by default)
                                                      └────────────────────────┘
```

### Arquitectura del sistema y flujo de trabajo

> 🔐 **Antes de ejecutar cualquier comando de compilación o implementación a continuación:** confirme que no está codificando claves secretas, frases iniciales o identidades financiadas en la carga útil de la solicitud, variables de entorno o imágenes de contenedor. Utilice identidades con nombre o una extensión de billetera para firmar y siga firmando claves fuera del servidor de compilación por completo. El servicio de compilación sólo debería recibir código fuente y metadatos públicos, nunca secretos.

1. **Puerta de enlace/ingesta API**:
   - Acepta carga útil que contiene `src/lib.rs` y `Cargo.toml` opcional.
   - Calcula un hash SHA-256 determinista de la carga útil de entrada para compararlo con un **Artifact Cache**.

2. **Búsqueda de caché**:
   - Si SHA-256 coincide con una compilación existente, devuelva los metadatos WASM y ABI almacenados en caché inmediatamente (respuesta < 50 ms).

3. **Sandbox de compilación aislado**:
   - Genera un contenedor aislado (por ejemplo, Docker, AWS Firecracker o gVisor sandbox).
   - Ejecuta la misma ruta de compilación que usa este repositorio en CI y `scripts/test-examples.sh`:
     ```bash
     cargo build --target wasm32-unknown-unknown --release
     ```
     Los artefactos en forma de producción deben usar el CLI actual (optimizado de forma predeterminada):
     ```bash
     stellar contract build
     ```
     `stellar contract optimize` está obsoleto en la ayuda actual de Stellar CLI; prefiera `stellar contract build`.

4. **Carga útil de respuesta**:
   - Devuelve el binario WASM optimizado codificado en base64.
   - Devuelve la especificación JSON que contiene funciones de contrato, tipos y definiciones de error.

---

## 4. Límites de seguridad y recursos

> 🌐 **Riesgo de red:** La compilación API en sí debe tratarse como una infraestructura que no es de confianza para cualquier cosa sensible. No lo apunte a un punto final mainnet RPC con una clave financiada y no asuma que un punto final RPC público o compartido proporciona el aislamiento, la disponibilidad o las garantías de auditoría de un nodo dedicado. Testnet vs. mainnet importa: un error en mainnet gasta fondos reales y no se puede revertir. RPC/los puntos finales públicos no sustituyen las operaciones cuidadosas.

Para ejecutar de forma segura un servicio de compilación remota abierto a la web, se deben aplicar las siguientes restricciones:

- **Tiempo de espera de compilación**: límite estricto de **30 segundos** por tarea de compilación.
- **Asignación de memoria**: Máximo **2 GB de RAM** por instancia de contenedor de trabajo.
- **Aislamiento de red**: deshabilite el acceso a la red saliente dentro de los contenedores de compilación para evitar SSRF y solicitudes de red no autorizadas.
- **Limitación de velocidad**: limite las solicitudes a **10 compilaciones/minuto por dirección IP**.
- **Efimeridad del contenedor**: Destruya los contenedores de los trabajadores después de cada paso de compilación para evitar la contaminación del estado entre los usuarios.

---

## 5. Implementación de referencia (interfaz cliente API)

El siguiente servicio de cliente ilustra cómo interactúan los frontends con un servicio de backend de compilación remota:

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
    return { success: false, error: `Compilation service error: ${errorText}` };
  }

  return response.json();
}
```

---

## Enlaces relacionados

- [Seguridad API](./api-security): manejo de claves canónico y guía de refuerzo API
- [Implementar en Mainnet](./deploy-mainnet): implementación de producción y lista de verificación de riesgos de red
- [Guía de creación y compilación](./building-and-compilation) — Instrucciones de creación de canalización de CLI
- [Pruebas y simulación locales](./local-testing-and-simulation): flujos de trabajo de pruebas de contratos locales
- [Ejemplo de Hola mundo](https://github.com/Soroban-Cookbook/Soroban_Cookbook_online/tree/main/examples/hello-world) — Plantilla de contrato de destino
