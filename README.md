# TechFix.AI — Frontend

Interfaz web de TechFix.AI (la API está en [TechFixAI-backend](https://github.com/Multiagente-Servicio-Tecnico-Team/TechFixAI-backend)): landing, registro de cuenta, inicio de sesión y recuperación de contraseña,
más el portal del cliente y el panel del taller. Las pantallas siguen los prototipos de Figma del proyecto.

Producción: https://techfixai.vercel.app

## Frameworks y librerías

| Uso | Herramienta | Versión |
| --- | --- | --- |
| Interfaz | React | 18.3 |
| Empaquetado y servidor de desarrollo | Vite + `@vitejs/plugin-react` | 5.4 |
| Rutas | React Router | 6 |
| Iconos | lucide-react | 0.460 |
| Pruebas | Vitest + Testing Library + jsdom | 2.1 / 16 / 25 |
| Estilos | CSS propio con variables (sin framework), sistema «Banco» con tema claro y oscuro; tipografías Bricolage Grotesque, Atkinson Hyperlegible y Martian Mono | — |

## Estructura de carpetas

```text
TechFixAI-frontend/
├── index.html               # Documento base y fuentes
├── public/favicon.svg
├── src/
│   ├── main.jsx             # Punto de entrada: carga estilos, router y estado
│   ├── app/                 # Composición: rutas (App.jsx), layouts y ScrollManager
│   ├── domain/              # JS puro, sin React: dinero, validaciones, estados de ticket, cuenta, inventario
│   ├── state/               # Estado de React (store.jsx), datos de demostración y sesión del navegador
│   ├── features/            # Una carpeta por funcionalidad
│   │   ├── auth/            # Acceso, registro, recuperar, restablecer, LoginForm, RequireRole, authApi.js
│   │   ├── chat/            # Asistente del cliente, asistente administrativo (texto, voz y PDF) y comparación de arquitecturas
│   │   ├── tickets/         # Mis Tickets
│   │   ├── workshop/        # Panel del taller: Banco, detalle, ticket presencial, inventario y movimientos
│   │   ├── accounting/      # Asientos, planes, cuentas, periodos, informes, perfil de empresa y PLE
│   │   ├── purchases/       # Compras, órdenes de compra y proveedores
│   │   ├── customers/       # Clientes comerciales (con consulta de DNI/RUC)
│   │   ├── commerce/        # Cotizaciones y ventas (taller y portal)
│   │   ├── landing/         # Landing, sus secciones (sections/) y landing.css
│   │   └── help/            # Ayuda y página 404
│   └── shared/              # Reutilizable y sin estado
│       ├── ui/              # ui.jsx, FormAlert, RichText, Logo, Eyebrow
│       ├── api/             # baseUrl.js (mismo origen en producción), sessionExpiry.js, identityLookup.js
│       └── styles/          # index, tokens, base, components, shell, auth, portal, workshop, customer-commerce y compare
├── tests/                   # Guía de escenarios y resultados en tests/README.md
│   ├── unit/                # Dominio, clientes de API y regla de dependencias entre capas
│   └── integration/         # Pantallas con Testing Library
├── vercel.json              # Proxy /backend/* hacia la API de Render y fallback de rutas
└── vite.config.js           # Configuración de Vite y de Vitest
```

### Capas

`domain` ← `shared` ← `state` ← `features` ← `app`: cada capa solo importa de las de su izquierda;
`tests/unit/architecture.test.js` lo comprueba. Las reglas de negocio (importes, validaciones, estados) van en
`domain` y se prueban sin React; las pantallas de una funcionalidad viven en su carpeta de `features`.

## Estilos

- Una pieza que usan varias pantallas (botón, etiqueta, campo de formulario, aviso…) va en
  `src/shared/styles/components.css`; lo propio de la landing va en `src/features/landing/landing.css`, la
  estructura común en `shell.css` y cada área en `auth.css`, `portal.css` y `workshop.css`.
- Los colores, radios y sombras se toman de `src/shared/styles/tokens.css` con `var(--…)`; si un valor se repite,
  se agrega un token en lugar de escribirlo a mano.
- El orden de carga (`main.jsx`) es `shared/styles/index.css`, `landing.css` y luego las áreas: los estilos de pantalla
  pueden ajustar a los generales sin subir la especificidad.
- Sin preferencia guardada el tema sigue al sistema; el botón de tema guarda solo `techfix-theme` en `localStorage`.
  Las decisiones del sistema están en `design/DESIGN.md`.

## Funcionalidad

| Ruta | Pantalla | Qué hace |
| --- | --- | --- |
| `/` | Landing | Presentación del producto; enlaces al portal, al asistente y al panel |
| `/portal/registro` | Registro | Nombre, correo, teléfono (E.164), contraseña con requisitos en vivo, confirmación y términos |
| `/portal/acceso` | Inicio de sesión | Valida, muestra carga y errores; vuelve a la página protegida solicitada |
| `/portal/recuperar` | Recuperar contraseña | Pide el correo; la respuesta no revela si existe |
| `/portal/restablecer?token=…` | Restablecer contraseña | Nueva contraseña con la misma política; enlace inválido o vencido |
| `/portal/tickets`, `/portal/asistente` | Portal del cliente | Tickets, aprobación de presupuestos y consulta nueva con el asistente |
| `/portal/cotizaciones`, `/portal/compras` | Portal del cliente | Cotizaciones recibidas, compras confirmadas e historial de pagos |
| `/taller/acceso`, `/taller` | Panel del taller | Banco de hoy (tickets por estado), detalle y ticket presencial (`/taller/tickets/...`) |
| `/taller/inventario` | Inventario de repuestos | Listar (búsqueda, categoría, stock crítico, orden), crear, editar, ajustar stock y ver movimientos |
| `/taller/asistente` | Asistente administrativo | Consultas y operaciones en lenguaje natural, por texto, voz o PDF adjunto; los cambios se confirman |
| `/taller/asistente/comparar` | Comparar arquitecturas | Envía un mensaje a los tres patrones a la vez y muestra en vivo sus pasos, tiempos, tokens y la tabla resumen (solo ADMIN) |
| `/taller/contabilidad/...` | Contabilidad | Asientos, planes, cuentas PCGE, periodos, libro diario, mayor, balance y exportación PLE |
| `/taller/empresa` | Perfil de empresa | Razón social y RUC (los exige la exportación PLE) |
| `/taller/compras/...` | Compras | Compras y su recepción, órdenes de compra y proveedores |
| `/taller/clientes` | Clientes | Clientes comerciales, con consulta de DNI (RENIEC) y RUC (SUNAT) |
| `/taller/ventas` | Ventas | Cotizaciones de venta, confirmación de pago y ventas |
| `/ayuda` | Ayuda | Soporte, FAQ, estado del sistema y legales |

El técnico (`TECHNICIAN`) solo ve Repuestos; las demás pantallas del taller son para `ADMIN` y, si un técnico
escribe su dirección, vuelve a Repuestos con un aviso.

Reglas de sesión: las rutas `/portal/*` y `/taller/*` exigen sesión del rol correspondiente; con sesión abierta,
acceso y registro redirigen al área del usuario. La sesión del navegador guarda solo rol, nombre y correo
(`sessionStorage`); nunca contraseñas ni tokens.

## Conexión con el backend

El único origen configurable es `VITE_API_URL` (por ejemplo, `http://localhost:8000`). Cada cliente añade su prefijo: autenticación usa `/auth`, chat e interfaces administrativas usan sus rutas `/api/...`. `src/features/auth/authApi.js` decide el modo según esa variable:

- **Sin definir (por defecto):** modo demostración con simulador local. Cualquier correo válido inicia sesión;
  `registrado@techfix.ai` simula un correo ya registrado (409) y `token=expirado` un enlace vencido.
- **Definido:** llama a la API de cuentas ([`app/accounts`](https://github.com/Multiagente-Servicio-Tecnico-Team/TechFixAI-backend/blob/develop/app/accounts/README.md)) con `POST`, JSON y
  `credentials: "include"` (cookie de sesión HttpOnly).
- **Producción:** si no está definido o contiene una URL absoluta, se usa `/backend` para mantener la
  cookie same-origin con el portal.

| Endpoint | Cuerpo | Respuesta esperada |
| --- | --- | --- |
| `/auth/registro` | `{ nombre, apellido, email, telefono, password }` | `201 { usuario }` · `409` correo duplicado · `422` datos inválidos |
| `/auth/login` | `{ email, password }` | `200 { usuario }` + cookie · `401` credenciales · `429` intentos |
| `/auth/logout` | — | `204` y borra la cookie |
| `/auth/recuperar` | `{ email }` | `200` siempre; si la cuenta existe envía el enlace `/portal/restablecer?token=…` por correo |
| `/auth/restablecer` | `{ token, password }` | `200` · `400/410` enlace inválido, vencido o usado · `422` contraseña débil |

`usuario` incluye `rol`: `CUSTOMER` entra al portal del cliente y `TECHNICIAN` o `ADMIN` al panel del taller;
una cuenta de cliente no puede entrar al panel. El campo "Nombre y Apellido" se envía separado en `nombre` y
`apellido`.

Mensajes al usuario: 409 se muestra en el campo correo; 401 como "Correo o contraseña incorrectos"; errores de
red o 5xx con un mensaje genérico, nunca con el texto del servidor.

El asistente usa `src/features/chat/chatApi.js` y `VITE_API_URL`. El portal envía `POST /api/chat`
con `credentials: "include"` y el patrón seleccionado (`hierarchical`, `orchestrator`
o `decentralized`); el patrón no cambia hasta iniciar una conversación nueva.
`GET /api/chat/patterns` también requiere sesión. En producción, si la URL está vacía
o apunta a un origen absoluto, se usa `/backend`, el mismo host que las rutas de
autenticación. En desarrollo sin URL se conserva el modo demostración.

### Inventario de repuestos

El cliente de inventario usa VITE_API_URL, la misma raiz que los demas servicios. Sin URL en desarrollo conserva el modo demo; en produccion usa /backend y muestra errores sin activar datos demo.

| Método y ruta | Cuerpo | Respuesta esperada |
| --- | --- | --- |
| `GET /api/inventory/parts` | — | `200 { parts: [repuesto] }` |
| `POST /api/inventory/parts` | `repuesto` | `201 { part }` · `409` SKU duplicado · `422` datos inválidos |
| `PUT /api/inventory/parts/{code}` | `repuesto` | `200 { part }` · `404` no existe · `422` |
| `DELETE /api/inventory/parts/{code}` | — | `204` · `404` · `409` el repuesto figura en presupuestos |

`repuesto` = `{ code, name, category, description, unit_price, current_stock, minimum_threshold }`, con los nombres
de la tabla `spare_parts`; `unit_price` va como texto con dos decimales (`"114.75"`) y `description` guarda los
equipos compatibles. `401` y `403` muestran que hay que iniciar sesión como personal; los demás errores, un mensaje
genérico. La pantalla solo cambia cuando el servidor confirma la operación.

## Ejecución local

Requisitos: Node.js 18 o superior (probado con Node 24) y npm.

```bash
npm install
npm run dev
```

Abrir http://localhost:5173. Para usar un backend local, crear un archivo `.env` (no se sube al repositorio) con:

```bash
VITE_API_URL=http://localhost:8000
```

La URL raíz compartida activa autenticación, chat, inventario, tickets, contabilidad y compras; cada cliente añade su propio prefijo de ruta.

### Asientos contables del taller

`src/features/accounting/accountingApi.js` usa `VITE_API_URL` como raíz del backend y envía la cookie de sesión.
Solo una cuenta `ADMIN` puede usar la pantalla. Si la variable está vacía en desarrollo, la función informa que no está
configurada; no crea datos contables de demostración. En producción la URL absoluta se reemplaza por el proxy same-origin
`/backend`.

El Banco, el alta y el detalle de tickets usan `src/features/workshop/ticketsApi.js` y `VITE_API_URL`.
En desarrollo, una URL vacía conserva el tablero de demostración; con `http://localhost:8000` consulta
la API administrativa del backend. En producción, si queda vacía, usa `/backend` same-origin. La API exige
sesión ADMIN; el portal de clientes conserva su ruta `/api/customer/tickets`.

## Pruebas

```bash
npm test
```

Escenarios, herramientas y resultados en [`tests/README.md`](tests/README.md). Última corrida local
(2026-12-16): 313 pruebas en 49 archivos; las 160 unitarias pasan y de las 153 de integración fallan 40
en 11 archivos, porque las pantallas cambiaron (etiquetas y botones nuevos) y esas pruebas todavía buscan
los textos anteriores.

## Compilación y despliegue

```bash
npm run build
```

Genera `dist/` (HTML, CSS y JS estáticos). Se publica en **Vercel** (https://techfixai.vercel.app):

1. Proyecto Vite: instalación `npm install`, construcción `npm run build`, salida `dist`, Node 18 o superior.
2. `VITE_API_URL` puede quedar vacía: en producción todos los clientes usan el proxy same-origin `/backend`
   (una URL absoluta se ignora a propósito). No configurar la URL de Render en el cliente.
3. [`vercel.json`](vercel.json) reenvía `/backend/:path*` a `https://techfixai-backend-5fb7.onrender.com/:path*`
   y devuelve `index.html` para las demás rutas. Si cambia la URL del backend, se edita ese archivo con un PR.
4. El backend debe usar HTTPS y cookie `HttpOnly; Secure; SameSite=Lax; Path=/`. Con el proxy same-origin no se
   requiere CORS para login ni chat. No depender de cookies cross-site ni de `SameSite=None`.
5. Publicar siempre después del backend, porque una versión nueva del frontend puede usar rutas nuevas de la API.
6. Tras desplegar, cerrar sesión y volver a iniciar sesión para emitir una cookie por el nuevo origen.

## Limitaciones actuales

- En modo demostración (sin `VITE_API_URL`) no se verifican contraseñas ni se persisten datos al recargar.
- El proxy same-origin de producción está en `vercel.json`; otros hostings necesitan una regla equivalente para `/backend/*`.
- En desarrollo sin `VITE_API_URL`, tickets, inventario y asistente pueden usar datos de demostración en memoria; en producción todos usan `/backend`.
- Sin `VITE_API_URL` el asistente responde con textos de demostración. Con `VITE_API_URL` usa el patrón
  LangGraph configurado (contrato en [`app/chat/README.md`](https://github.com/Multiagente-Servicio-Tecnico-Team/TechFixAI-backend/blob/develop/app/chat/README.md)); la conversación vive en la pestaña y recargar
  empieza una nueva.

## Chat con los agentes

`/portal/asistente` envía `POST /api/chat` a `VITE_API_URL` con la cookie del inicio de sesión: el cliente no
escribe su correo y el servidor lo identifica por la sesión. Muestra la respuesta del agente, la tarjeta de
presupuesto (aceptar o rechazar) y el ticket creado. Si la sesión terminó lleva al acceso y vuelve al chat; ante
errores temporales ofrece reintentar. Para probarlo con el patrón de referencia:

```bash
VITE_API_URL=http://localhost:8000
```
