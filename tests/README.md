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

Última ejecución local: **2026-12-10**.

| Comando | Resultado |
| --- | --- |
| `npm test -- tests/unit` | 154 aprobadas en 20 archivos. |
| `vitest run tests/integration` | 109 aprobadas y 41 fallidas (150 en total; 13 archivos con fallos). |
| `npm test` (suite completa) | 258 aprobadas y 46 fallidas (304 en total; 13 archivos con fallos). |
| `npm run build` | Compilación correcta; Vite avisa que un chunk supera 500 kB. |

Los fallos de integración siguen pendientes y no se presentan como una suite verde. El reporte aislado (`.integration-results.json`, temporal y no versionado) muestra principalmente selectores/expectativas anteriores de formularios de acceso/registro, clientes DNI/RUC, tickets e inventario, proveedor, acceso a contabilidad y detalles de tickets; también hay tests de contabilidad con timeout/alertas ambiguas y tests admin de ventas montados sin router. La corrida completa tuvo además fallos intermitentes/timeout en chat. Actualizar cada prueba junto con su comportamiento esperado; no debilitar las aserciones para ocultar posibles regresiones.

## Criterios para ampliar

- Mantén reglas puras en `tests/unit` y flujos con router/estado/API simulada en `tests/integration`.
- Cubre formatos válidos e inválidos, límites, errores del servidor, permisos, reintentos e idempotencia cuando correspondan.
- Evita depender de texto visual no estable si el contrato puede verificarse por rol accesible, estado o llamada API.
- Los tests deben limpiar mocks y estado entre escenarios; espera los cambios asíncronos de React con las utilidades de Testing Library.
