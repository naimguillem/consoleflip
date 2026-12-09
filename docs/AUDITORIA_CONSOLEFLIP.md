# Auditoría ConsoleFlip - Estado Actual y Plan de Mejoras

**Fecha:** 2026-12-09  
**Versión analizada:** Commit 6f50d07 (main)

---

## 1. Resumen Ejecutivo

ConsoleFlip es una aplicación Next.js 15 (App Router) + Prisma + PostgreSQL (Neon) para gestionar compraventa de consolas/juegos retro. Actualmente desplegada en Vercel.

**Estado general:** Funcional pero con **brechas críticas** para el caso de uso real (importación histórica, lotes, stock actual vs histórico, ventas combinadas, fiabilidad financiera).

---

## 2. Esquema Prisma - Análisis

### Modelos Principales
| Modelo | Estado | Observaciones |
|--------|--------|---------------|
| `Product` | ✅ Completo | Tiene `isHistorical`, `lotId`, `status`, costes desglosados |
| `Lot` | ⚠️ Parcial | Solo cabecera, sin reparto de costes ni items |
| `Opportunity` | ✅ Completo | Para tracking de anuncios, no operaciones reales |
| `MarketPrice` / `PriceEntry` / `PriceAggregate` | ✅ Completo | Motor de precios avanzado |
| `ConsoleModel` / `Game` / Variants | ✅ Completo | Catálogo retro muy detallado |
| `CsvImport` / `CsvImportRow` | ⚠️ Parcial | Infraestructura existe pero no usada en UI |

### Gaps Críticos en Esquema
1. **Lot** no tiene: `totalItems`, `costAllocationMethod`, `items` (relación detalle)
2. **Product** no distingue: coste conocido vs estimado, compra asociada (para histórico sin stock)
3. Falta modelo **Operation** para compras/ventas multi-artículo (lotes, bundles)
4. Falta trazabilidad: `originalDescription` (para importación), `costKnown: boolean`, `costEstimated: boolean`

---

## 3. Servicios y Lógica de Negocio

| Archivo | Estado | Problemas |
|---------|--------|-----------|
| `calculations.ts` | ✅ Sólido | Pure functions, bien testeable. Usa `number` (no céntimos enteros) |
| `valuation.ts` | ✅ Avanzado | Percentiles, outliers IQR/StdDev, confidence scoring |
| `stats.ts` | ⚠️ Básico | Solo stats simples, no distingue histórico vs actual |
| `csv.ts` | ⚠️ Cliente only | Solo `importCSV`/`exportCSV` en cliente, sin validación servidor |
| `opportunity.ts` | ✅ Nuevo | Radar de oportunidades, scanner automático |
| `research.ts` | ✅ Nuevo | Multi-source price research |

### Gap Financiero Crítico
- **Los importes se guardan como `Float` (euros con decimales)**, no céntimos enteros → errores de redondeo
- No hay tests de consistencia: dashboard vs historial vs inventario
- `saleFees` no se aplica en todos los cálculos (dashboard lo ignora)

---

## 4. API Routes - Estado

| Endpoint | Estado | Observaciones |
|----------|--------|---------------|
| `GET/POST /api/products` | ✅ Funciona | CRUD básico, usa `getDemoUserId()` hardcoded |
| `GET/PUT/DELETE /api/products/[id]` | ✅ Funciona | Recalcula profit/daysToSell en update |
| `GET/POST /api/lots` | ⚠️ Mínimo | Solo cabecera, sin items ni reparto costes |
| `GET/POST /api/historial` | ⚠️ Parcial | Importación CSV básica, **sin preview/validación/dedupe** |
| `GET /api/dashboard` | ⚠️ Parcial | Métricas básicas, no distingue histórico/stock, no usa `saleFees` |
| `GET/POST /api/retro/opportunities` | ✅ Nuevo | Radar completo |
| `GET/POST /api/retro/research/search` | ✅ Nuevo | Multi-source search |

---

## 5. Frontend - Páginas Principales

| Página | Estado | Problemas |
|--------|--------|-----------|
| `/dashboard` | ⚠️ Parcial | Métricas ficticias (change=0), ActivityFeed vacío, no distingue beneficio confirmado/estimado/desconocido |
| `/historial` | ⚠️ **Solo localStorage** | **No usa API**, datos en localStorage, importación CSV sin validación |
| `/inventory` | ⚠️ **Solo demo data** | Datos hardcoded, tabs lotes vacíos |
| `/calculator` | ✅ Funcional | Calculadora de rentabilidad completa |
| `/opportunities` | ✅ Funcional | Radar de oportunidades |
| `/market` | ⚠️ Parcial | Solo market prices manuales |

### Gap Crítico UI
- **Historial e Inventario NO usan backend** → datos no persisten, no multi-usuario
- No hay flujo "Reconstrucción de stock" (FASE 3)
- No hay indicadores visuales: beneficio confirmado / estimado / desconocido

---

## 6. Importación Histórica - Análisis Excel

**Archivo:** `ConsoleFlip_historial_Vinted_Wallapop.xlsx`  
**Hojas:** Resumen, Compras (131 filas), Ventas (143 filas), Todas operaciones (274 filas)

**Columnas:** Plataforma, Tipo operación, Estado, Artículo, Importe (€), Categoría/sistema, Fecha, Página/referencia

**Retos detectados:**
- Lotes mezclados: "Paquete de 2 artículos", "Consola/lote", "Lote juegos"
- Estados no estándar: "Concluida (según filtro previo)", "Enviado / en curso", "En tránsito"
- Fechas vacías en Vinted, fechas en Wallapop
- Descripciones truncadas: "Nintendo 3DS edición Story... (lote)"
- Posibles duplicados: "Nintendo DSi azul con caja..." aparece 2x
- Categorías inconsistentes: "Consola/lote", "Consola/accesorios (devuelta)", "Lote relacionado (verificar)"

---

## 7. Seguridad y Multi-usuario

- ✅ Autenticación con `getDemoUserId()` (busca por email)
- ⚠️ **Hardcoded a `demo@consoleflip.com`** → no multi-usuario real
- ✅ Row-level security vía `userId` en todas las queries
- ❌ No hay tests de aislamiento

---

## 8. Tests y Calidad

| Comando | Estado |
|---------|--------|
| `npm run typecheck` | ✅ Pasa (tras fix build) |
| `npm test` | ❌ **No hay tests configurados** |
| E2E | ❌ **No hay tests E2E** |

---

## 9. Plan de Mejoras por Fases

### FASE 1: Auditoría ✅ COMPLETADA (este documento)

### FASE 2: Importación Histórica Completa
- [ ] Nueva API `/api/import/history` con preview, validación, dedupe
- [ ] Parser Excel (xlsx) que lea múltiples hojas
- [ ] Detección de lotes desde descripciones ("lote", "pack", "paquete")
- [ ] Mapeo estados Vinted/Wallapop → `ProductStatus` / `OperationStatus`
- [ ] Idempotencia: hash por fila (plataforma+tipo+artículo+importe+fecha+página)
- [ ] UI: Wizard importación (preview → validar → confirmar → resultado)

### FASE 3: Histórico vs Stock Actual
- [ ] Migración Prisma: añadir `costKnown: Boolean`, `costEstimated: Boolean`, `originalDescription: String`, `purchaseOperationId: String?` a Product
- [ ] Nuevo modelo `Operation` (compra/venta multi-artículo)
- [ ] UI "Reconstrucción Stock": crear artículos manuales, coste desconocido/estimado, asociar compra histórica opcional
- [ ] Separar vistas: Histórico (todas) vs Inventario Actual (stock físico)

### FASE 4: Lotes y Ventas Combinadas
- [ ] Extender `Lot`: `items` (relación), `costAllocationMethod` (manual/proporcional/equitativo), `totalCostAllocated`
- [ ] Nuevo modelo `OperationItem` para ventas multi-artículo
- [ ] Reparto de costes en compra lote: UI interactiva (sliders/inputs)
- [ ] Venta combinada: seleccionar múltiples productos de compras distintas
- [ ] Cálculo beneficio global lote/operación (no individual si coste desconocido)

### FASE 5: Fiabilidad Financiera
- [ ] **Migración: todos los importes a `Int` (céntimos)** - `purchasePrice`, `salePrice`, `shippingCost`, `repairCost`, `accessoriesCost`, `otherCosts`, `totalCost`, `saleFees`, `profit`, `fees`
- [ ] Añadir `saleFees` a todos los cálculos (dashboard, historial, inventory)
- [ ] Tests unitarios: `calculations.ts`, `valuation.ts`, `stats.ts`
- [ ] Tests integración: consistencia dashboard/historial/inventario
- [ ] Validación: operaciones canceladas no afectan métricas, devoluciones revierten, pendientes no son ingresos

### FASE 6: UI/UX Mejoras
- [ ] Dashboard: métricas reales, indicadores beneficio confirmado/estimado/desconocido
- [ ] Historial: usar API real, tabs funcionales, filtros persistentes
- [ ] Inventario: datos reales, gestión lotes funcional
- [ ] Registro rápido compra/venta (modal optimizado móvil)
- [ ] Operaciones pendientes de revisar (bandera)
- [ ] Importación histórica integrada en UI

### FASE 7: Calidad Técnica
- [ ] Configurar Jest + React Testing Library
- [ ] Tests E2E con Playwright (login, importación, lote, venta)
- [ ] CI/CD: typecheck + test en PR
- [ ] Documentación API (OpenAPI/Swagger)

### FASE 8: Validación Final
- [ ] Importar Excel real → verificar 0 duplicados en 2da importación
- [ ] Crear lote compra → repartir costes → vender items por separado
- [ ] Vender items de compras distintas en una operación
- [ ] Producto sin coste conocido → beneficio = "desconocido"
- [ ] Stock actual ≠ reconstruido desde histórico
- [ ] Mobile: iPhone Safari, botones táctiles, navegación

---

## 10. Próximos Pasos Inmediatos

1. **Crear migración Prisma** para campos financieros en céntimos + nuevos campos histórico/stock
2. **Implementar API importación histórica** con preview/validación
3. **Migrar Historial e Inventario a usar API real** (eliminar localStorage/demo data)
4. **Añadir tests unitarios** para calculations/valuation

---

*Documento generado tras auditoría completa de código, esquema, APIs, UI y datos Excel.*