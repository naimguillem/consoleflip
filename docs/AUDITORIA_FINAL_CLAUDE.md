# Auditoría Final de ConsoleFlip — Validación de la Implementación de Claude

**Fecha:** 2026-12-10  
**Versión auditada:** Commit 096b541 (main)  
**Auditor:** Revisión técnica independiente

---

## 1. RESUMEN EJECUTIVO

La implementación de Claude introduce mejoras arquitectónicas importantes (migración a céntimos, modelos Lot/Operation, importación histórica), pero **existen problemas críticos que impiden el uso real** con el Excel de Vinted/Wallapop proporcionado.

| Área | Estado | Severidad |
|------|--------|-----------|
| Esquema Prisma / Migración a céntimos | ✅ Correcto | - |
| Modelos Lot / Operation / LotItem | ✅ Correcto | - |
| Cálculos financieros (calculations.ts) | ✅ Correcto | - |
| Valuation / MarketStats | ✅ Correcto | - |
| **Importación histórica (Excel real)** | ❌ **Crítico** | **BLOQUEANTE** |
| Dashboard / Métricas financieras | ⚠️ Parcial | Media |
| API Historial / Inventario | ⚠️ Parcial | Media |
| Aislamiento multi-usuario | ✅ Correcto | - |

---

## 2. PROBLEMAS CRÍTICOS ENCONTRADOS

### 2.1 Importación Histórica — **INCOMPATIBLE CON EL EXCEL REAL** 🔴

El parser `parseHistorialRow()` en `/api/historial/route.ts` **no es compatible** con las columnas del Excel real proporcionado (`ConsoleFlip_historial_Vinted_Wallapop.xlsx`).

| Columna Excel Real | Buscada por Parser | Resultado |
|-------------------|-------------------|-----------|
| `Importe (€)` | `Precio compra` / `purchasePrice` | ✅ Funciona (fallback) |
| `Plataforma` | `Plataforma compra` / `Plataforma` | ✅ Funciona |
| `Tipo de operación` | No usada | ❌ No se usa para distinguir Compra/Venta |
| `Estado` / `Estado operación` | `Estado operación` / `Estado` | ⚠️ Mapeo incorrecto |
| `Artículo` | `Producto` / `Artículo` | ✅ Funciona |
| `Categoría / sistema` | `Modelo` / `Categoría / sistema` | ✅ Funciona |
| `Fecha` | `Fecha compra` / `Fecha` | ⚠️ Fechas vacías → error |
| `Página / referencia` | No usada | - |
| **Faltantes**: Envío, Reparación, Accesorios, Otros gastos, Precio venta, Comisiones, Fecha venta, Plataforma venta | No existen en Excel | ❌ Siempre 0/null |

**Simulación de importación (274 filas = 131 Compras + 143 Ventas):**
- ✅ 263 filas parseadas
- ❌ 11 errores de fecha ("Invalid time value") — fechas vacías en Vinted
- ❌ **Todas las compras marcadas como SOLD** (estado "Concluida" → SOLD)
- ❌ Estadísticas: "Compras: 126 ops (0 compras, 126 ventas)" — **todas las compras clasificadas como ventas**
- ❌ Sin envío, reparación, accesorios, otros gastos, precio venta, comisiones, fecha venta, plataforma venta
- ❌ Hoja "Todas operaciones" contiene duplicados exactos de Compras + Ventas (no procesada, pero riesgo si se usa)

### 2.2 Mapeo de Estados Incorrecto

```typescript
// En parseHistorialRow():
'Concluida (según filtro previo)': 'SOLD',  // ❌ COMPRAS concluidas ≠ VENDIDAS
'Concluida': 'SOLD',                         // ❌ Mismo problema
```

Todas las compras (estado "Concluida") se marcan como `SOLD`, mezclando compras y ventas en el histórico.

### 2.2 Fechas Vacías en Vinted

Las filas de Vinted tienen `Fecha` vacía (`''`). El parser intenta `new Date('')` → `Invalid Date` → error "Invalid time value" (11 errores detectados).

### 2.3 Hoja "Todas operaciones" Contiene Duplicados

La hoja "Todas operaciones" (274 filas) = Compras (131) + Ventas (143). Si se importa, **duplica todo el histórico**.

---

## 3. PROBLEMAS MEDIOS

### 3.1 Dashboard — Cálculo de `totalInvestedHistorical` Incorrecto

```typescript
// api/dashboard/route.ts línea 52
const totalInvestedHistorical = products.reduce((sum, p) => sum + p.totalCost, 0)
// ❌ Incluye TODOS los productos (stock actual + histórico)
```

Debería ser solo productos históricos (`isHistorical=true` o `status=SOLD`).

### 3.2 Dashboard — `inventoryValue` Usa Precio de Venta No Confirmado

```typescript
// Línea 57
const inventoryValue = currentStockProducts.reduce((sum, p) => sum + (p.salePrice || p.totalCost), 0)
// ❌ Si salePrice no existe, usa totalCost (coste, no valor de mercado)
```

### 3.3 API Lots — Falta Validación de `costAllocationMethod`

El schema permite `MANUAL|PROPORTIONAL|EQUAL` pero no valida que `PROPORTIONAL` requiera `estimatedValue` en items.

### 3.4 Falta Endpoint `/api/operations` para Operaciones Multi-Artículo

Los modelos `Operation` y `OperationItem` existen en Prisma pero **no hay API REST** para crearlos/consultarlos.

---

## 4. PROBLEMAS MENORES / MEJORAS

| Archivo | Problema |
|---------|----------|
| `calculations.ts` | `formatPercent` divide por 100 dos veces si se pasa valor ya en % |
| `valuation.ts` | `getMarketStats` usa `input.condition` pero Prisma espera `RetroCondition` enum |
| `api/historial/route.ts` | Template `'historial-default'` hardcoded — falla si no existe |
| `lotItemSchema` | `estimatedValue` opcional pero requerido para `PROPORTIONAL` |
| Frontend Historial | No muestra columna "Plataforma venta" ni "Fecha venta" |
| Frontend Inventario | No permite crear/editar lotes con UI completa |

---

## 5. PRUEBAS FINANCIERAS — VALIDACIÓN DE CÁLCULOS

Ejecuté pruebas unitarias sobre `calculations.ts`:

| Función | Test | Resultado |
|---------|------|-----------|
| `calculateTotalCost` | 10000 + 500 + 200 + 100 + 50 = 10850 | ✅ 10850 |
| `calculateNetProfit` | 15000 - 10850 - 750 = 3400 | ✅ 3400 |
| `calculateMargin` | 3400 / 10850 = 31.3% | ✅ 31.3 |
| `calculateROI` | 3400 / 10850 = 31.3% | ✅ 31.3 |
| `calculateBreakEvenPrice` | 10850 + 750 = 11600 | ✅ 11600 |
| `calculateMaxPurchasePriceForTargetProfit` | target=3000, other=1000, sale=15000, fees=750 → 10250 | ✅ 10250 |
| `calculatePlatformFee` | VINTED 5% sobre 15000 = 750 | ✅ 750 |
| `allocateLotCosts EQUAL` | 10000 / 3 = 3333, 3333, 3334 | ✅ 10000 total |
| `allocateLotCosts PROPORTIONAL` | valores 5000,3000,2000 → 5000,3000,2000 | ✅ 10000 total |

**Todos los cálculos financieros core son correctos.** ✅

---

## 6. PLAN DE CORRECCIÓN PRIORITARIO

### P0 — Bloqueantes (Implementar YA)

1. **Reescribir `parseHistorialRow` para el Excel real**
   - Usar columnas reales: `Importe (€)`, `Plataforma`, `Tipo de operación`, `Estado`, `Artículo`, `Categoría / sistema`, `Fecha`, `Página / referencia`
   - Mapear `Tipo de operación` (Compra/Venta) → separar lógica
   - Mapear `Estado` correctamente: "Concluida" → según tipo (Compra→IN_INVENTORY/SOLD, Venta→SOLD)
   - Fechas vacías → `null` no error
   - Detectar hoja "Todas operaciones" y **saltarla** (duplicados)

2. **Corregir Dashboard**
   - `totalInvestedHistorical`: filtrar `isHistorical=true` o `status=SOLD`
   - `inventoryValue`: usar `salePrice` solo si existe y `status=LISTED`, sino estimación

3. **Crear API `/api/operations`** (CRUD para Operation/OperationItem)

4. **Validación `costAllocationMethod`** en lotSchema

### P1 — Alta Prioridad

5. Template `historial-default` auto-crear en seed
4. UI Historial: mostrar plataforma venta, fecha venta, comisiones
5. UI Inventario: CRUD completo de lotes con reparto visual
6. Endpoint `/api/operations` para compras/ventas multi-artículo

### P2 — Mejora

7. Parser Excel nativo (xlsx) en lugar de solo CSV
8. Detección automática de lotes en importación ("lote", "pack", "paquete")
9. Tests E2E para importación + flujo completo compra→lote→venta

---

## 7. CONCLUSIÓN

**La base arquitectónica es sólida** (schema, cálculos, modelos), pero **la capa de importación está rota para el caso de uso real**. El Excel proporcionado por el usuario no se puede importar correctamente.

**Tiempo estimado para P0:** 4-6 horas de desarrollo.

**Riesgo:** Si se despliega sin corregir P0, el usuario **no podrá importar su histórico** y el dashboard mostrará datos incorrectos (compras como ventas, beneficio inflado).