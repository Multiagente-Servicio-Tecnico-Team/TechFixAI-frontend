# Pruebas del frontend

Guía de escenarios, herramientas y resultados. `npm test` ejecuta juntas las suites unitarias y de integración de Vitest.

## Escenarios cubiertos

| Tipo | Escenarios principales | Datos técnicos |
| --- | --- | --- |
| Unitarias (`tests/unit`) | Dominio de importes/ventas/clientes/proveedores, validación de formularios, clientes API, sesión, inventario, permisos y arquitectura por capas. | Vitest, jsdom cuando aplica, Testing Library para componentes; llamadas HTTP simuladas. |
| Integración (`tests/integration`) | Navegación y permisos por rol; login/registro, chat/audio, tickets, ventas/cotizaciones, clientes, proveedores, compras, inventario y contabilidad. | React Testing Library + `MemoryRouter`; API y estado de sesión simulados, sin backend real. |
| Build | Compilación y empaquetado de la aplicación Vite. | Vite; no sustituye pruebas de navegador ni una validación visual manual. |

## Comandos

Desde la raíz del repositorio en PowerShell:

```powershell
npm test
npm test -- tests/unit
npm test -- tests/integration
npm run build
```

Para depurar una prueba específica:

```powershell
npm test -- tests/integration/login.test.jsx
```

La cobertura de interacción está simulada dentro del DOM. No mide layout real ni responsive; completar manualmente en navegador los anchos acordados por el proyecto (360, 390, 768 y 1024 px) antes de publicar cambios de interfaz.

## Salidas verificadas

Última ejecución local: **2026-12-16** (develop `a84f3b4`, con la pantalla de comparación de arquitecturas del PR #22).

| Comando | Resultado |
| --- | --- |
| `tests/unit` | 160 aprobadas en 21 archivos. |
| `tests/integration` | 113 aprobadas y 40 fallidas (153 en total; 28 archivos, 11 con fallos). |
| `npm test` (suite completa) | 273 aprobadas y 40 fallidas (313 en total; 49 archivos, 11 con fallos). |
| `npm run build` | Compilación correcta; Vite avisa que un chunk supera 500 kB (corrida del 2026-12-10). |

Los fallos de integración siguen pendientes y no se presentan como una suite verde. Las causas más repetidas
en la corrida del 2026-12-16 son etiquetas y botones que cambiaron en las pantallas y que las pruebas siguen
buscando: «Correo electrónico» (8 fallos), «Nueva Contraseña» (3), «Nombre y Apellido» (2), «Correo Electrónico
Registrado» (2), el botón «Buscar» (3) y «Registrar cliente sin cuenta» (2). Además hay `clear()` sobre elementos
no editables (4) y pruebas de ventas montadas sin router (`useContext` nulo, 2). Las pruebas nuevas de la
comparación de arquitecturas (`tests/unit/comparison.test.js` y `tests/integration/compare-architectures.test.jsx`) pasan. Actualizar cada prueba junto con su comportamiento esperado; no debilitar las aserciones para ocultar posibles regresiones.

## Criterios para ampliar

- Mantén reglas puras en `tests/unit` y flujos con router/estado/API simulada en `tests/integration`.
- Cubre formatos válidos e inválidos, límites, errores del servidor, permisos, reintentos e idempotencia cuando correspondan.
- Evita depender de texto visual no estable si el contrato puede verificarse por rol accesible, estado o llamada API.
- Los tests deben limpiar mocks y estado entre escenarios; espera los cambios asíncronos de React con las utilidades de Testing Library.
