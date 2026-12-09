const XLSX = require('xlsx');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// ===== NUEVO PARSER (copia del route.ts actualizado) =====
function parseHistorialRow(row) {
  const platformStr = row['Plataforma'] || row['Plataforma compra'] || 'VINTED'
  const operationType = row['Tipo de operación'] || row['Tipo operación'] || ''
  const statusStr = row['Estado'] || row['Estado operación'] || row['status'] || ''
  const article = row['Artículo'] || row['Producto'] || row['name'] || ''
  const amount = parseFloat(row['Importe (€)'] || row['Importe'] || row['Precio compra'] || row['purchasePrice'] || '0') || 0
  const category = row['Categoría / sistema'] || row['Modelo'] || row['model'] || ''
  const dateStr = row['Fecha'] || row['Fecha compra'] || row['purchaseDate'] || ''
  const pageRef = row['Página / referencia'] || row['pageRef'] || ''

  const purchasePrice = Math.round(amount * 100)
  const shippingCost = 0
  const repairCost = 0
  const accessoriesCost = 0
  const otherCosts = 0
  const salePrice = null
  const saleFees = 0
  const saleDate = null
  const salePlatform = null

  const isPurchase = operationType.toLowerCase().includes('compra')
  const isSale = operationType.toLowerCase().includes('venta')

  let status = 'IN_INVENTORY'
  
  if (isPurchase) {
    const normalizedStatus = statusStr.toLowerCase()
    if (normalizedStatus.includes('devuelta') || normalizedStatus.includes('cancelad')) {
      status = 'LOST'
    } else {
      status = 'IN_INVENTORY'
    }
  } else if (isSale) {
    const normalizedStatus = statusStr.toLowerCase()
    if (normalizedStatus.includes('completad')) {
      status = 'SOLD'
    } else if (normalizedStatus.includes('enviad') || normalizedStatus.includes('tránsito') || normalizedStatus.includes('pendiente')) {
      status = 'LISTED'
    } else {
      status = 'SOLD'
    }
  } else {
    const statusMap = {
      'SOLD': 'SOLD', 'LISTED': 'LISTED', 'IN_INVENTORY': 'IN_INVENTORY',
      'RETURNED': 'RETURNED', 'LOST': 'LOST', 'CANCELLED': 'LOST',
      'Vendido': 'SOLD', 'En venta': 'LISTED', 'En inventario': 'IN_INVENTORY',
      'Devuelto': 'RETURNED', 'Perdido': 'LOST', 'Cancelado': 'LOST',
      'Completada': 'SOLD', 'Concluida': 'IN_INVENTORY',
      'Concluida (según filtro previo)': 'IN_INVENTORY',
      'Enviado / en curso': 'LISTED', 'En tránsito / pendiente de entrega': 'LISTED',
    }
    status = statusMap[statusStr] || 'IN_INVENTORY'
  }

  const platformMap = {
    'VINTED': 'VINTED', 'WALLAPOP': 'WALLAPOP', 'EBAY': 'EBAY',
    'FACEBOOK_MARKETPLACE': 'FACEBOOK_MARKETPLACE', 'CASH_CONVERTERS': 'CASH_CONVERTERS',
    'GAME': 'GAME', 'CEC': 'CEC', 'OTHER': 'OTHER',
    'Vinted': 'VINTED', 'Wallapop': 'WALLAPOP',
  }
  const purchasePlatform = platformMap[platformStr] || 'VINTED'

  const conditionStr = row['Estado'] || row['condition'] || 'GOOD'
  const conditionMap = {
    'NEW': 'NEW', 'Nuevo': 'NEW', 'Mint': 'NEW', 'MINT': 'NEW',
    'LIKE_NEW': 'LIKE_NEW', 'Como nuevo': 'LIKE_NEW', 'Excellent': 'LIKE_NEW', 'EXCELLENT': 'LIKE_NEW',
    'GOOD': 'GOOD', 'Bueno': 'GOOD', 'Good': 'GOOD',
    'FAIR': 'FAIR', 'Regular': 'FAIR', 'Fair': 'FAIR',
    'POOR': 'POOR', 'Malo': 'POOR', 'Poor': 'POOR',
    'FOR_PARTS': 'FOR_PARTS', 'Para piezas': 'FOR_PARTS', 'Para partes': 'FOR_PARTS',
  }
  const condition = conditionMap[conditionStr] || 'GOOD'

  let purchaseDate
  if (dateStr && dateStr.trim()) {
    const parsed = new Date(dateStr)
    purchaseDate = isNaN(parsed.getTime()) ? new Date() : parsed
  } else {
    purchaseDate = new Date()
  }

  const articleLower = article.toLowerCase()
  const isLot = articleLower.includes('lote') || articleLower.includes('pack') || 
                articleLower.includes('paquete') || articleLower.includes('pack de') ||
                articleLower.includes('conjunto') || articleLower.includes('+') ||
                articleLower.includes('y ')

  return {
    name: article,
    model: category,
    variant: null,
    capacity: null,
    edition: null,
    condition: condition,
    purchasePrice: Math.round(amount * 100),
    shippingCost: 0,
    repairCost: 0,
    accessoriesCost: 0,
    otherCosts: 0,
    purchaseDate: purchaseDate,
    purchasePlatform: purchasePlatform,
    status: status,
    salePrice: null,
    salePlatform: null,
    saleDate: null,
    saleFees: 0,
    notes: `Página/ref: ${pageRef}${isLot ? ' | LOTE DETECTADO' : ''}`,
    originalDescription: article,
    costKnown: true,
    costEstimated: false,
    isLotDetected: isLot,
    operationType: isPurchase ? 'PURCHASE' : (isSale ? 'SALE' : 'UNKNOWN'),
  }
}

function generateRowHash(parsed) {
  return `${parsed.name}|${parsed.model}|${parsed.purchasePrice}|${parsed.purchaseDate.toISOString().split('T')[0]}|${parsed.purchasePlatform}`;
}

async function simulateImport() {
  console.log('=== SIMULACIÓN DE IMPORTACIÓN EXCEL (NUEVO PARSER) ===\n')
  
  const wb = XLSX.readFile('C:\\Users\\naimg\\Downloads\\ConsoleFlip_historial_Vinted_Wallapop.xlsx')
  console.log('Hojas disponibles:', wb.SheetNames)

  const sheetsToProcess = ['Compras', 'Ventas']
  const allRows = []
  
  for (const sheetName of sheetsToProcess) {
    const ws = wb.Sheets[sheetName]
    const range = XLSX.utils.decode_range(ws['!ref'])
    console.log(`\n--- ${sheetName} (${range.e.r} filas) ---`)
    
    for (let R = 1; R <= range.e.r; ++R) {
      const row = {}
      for (let C = range.s.c; C <= range.e.c; ++C) {
        const cell = ws[XLSX.utils.encode_cell({r: R, c: C})]
        const headerCell = ws[XLSX.utils.encode_cell({r: 0, c: C})]
        const header = headerCell ? headerCell.v : `col${C}`
        row[header] = cell ? String(cell.v) : ''
      }
      row._sourceSheet = sheetName
      allRows.push(row)
    }
  }
  
  console.log(`\nTotal filas a procesar: ${allRows.length}`)
  
  const parsedRows = []
  const errors = []
  
  for (let i = 0; i < allRows.length; i++) {
    const row = allRows[i]
    try {
      const parsed = parseHistorialRow(row)
      if (!parsed.name || !parsed.model || !parsed.purchasePrice) {
        errors.push({ row: i + 1, sheet: row._sourceSheet, error: 'Faltan campos obligatorios', rawData: row })
        continue
      }
      parsed._sourceSheet = row._sourceSheet
      parsed._rowNumber = i + 1
      parsed._hash = generateRowHash(parsed)
      parsedRows.push(parsed)
    } catch (err) {
      errors.push({ row: i + 1, sheet: row._sourceSheet, error: err instanceof Error ? err.message : 'Error desconocido', rawData: row })
    }
  }
  
  console.log(`\nFilas parseadas correctamente: ${parsedRows.length}`)
  console.log(`Errores de parsing: ${errors.length}`)
  
  if (errors.length > 0) {
    console.log('\nPrimeros 5 errores:')
    errors.slice(0, 5).forEach(e => console.log(`  Row ${e.row} (${e.sheet}): ${e.error}`))
  }
  
  const hashMap = new Map()
  const duplicates = []
  
  for (const parsed of parsedRows) {
    if (hashMap.has(parsed._hash)) {
      duplicates.push({ row: parsed._rowNumber, sheet: parsed._sourceSheet, hash: parsed._hash, originalRow: hashMap.get(parsed._hash) })
    } else {
      hashMap.set(parsed._hash, parsed._rowNumber)
    }
  }
  
  console.log(`\nDuplicados dentro del archivo: ${duplicates.length}`)
  
  // Estadísticas por hoja
  console.log('\n--- Estadísticas por hoja ---')
  const bySheet = {}
  for (const parsed of parsedRows) {
    if (!bySheet[parsed._sourceSheet]) bySheet[parsed._sourceSheet] = { count: 0, totalImporte: 0, compras: 0, ventas: 0 }
    bySheet[parsed._sourceSheet].count++
    bySheet[parsed._sourceSheet].totalImporte += parsed.purchasePrice
    if (parsed.operationType === 'PURCHASE') bySheet[parsed._sourceSheet].compras++
    else if (parsed.operationType === 'SALE') bySheet[parsed._sourceSheet].ventas++
  }
  
  for (const [sheet, stats] of Object.entries(bySheet)) {
    console.log(`  ${sheet}: ${stats.count} ops (${stats.compras} compras, ${stats.ventas} ventas) - Total: ${(stats.totalImporte/100).toFixed(2)}€`)
  }
  
  // Mapeo de estados resultado
  console.log('\n--- Mapeo de estados resultado ---')
  const statusCounts = {}
  for (const parsed of parsedRows) {
    statusCounts[parsed.status] = (statusCounts[parsed.status] || 0) + 1
  }
  for (const [status, count] of Object.entries(statusCounts)) {
    console.log(`  ${status}: ${count}`)
  }
  
  // Operación type
  console.log('\n--- Tipo de operación ---')
  const opTypeCounts = {}
  for (const parsed of parsedRows) {
    opTypeCounts[parsed.operationType] = (opTypeCounts[parsed.operationType] || 0) + 1
  }
  for (const [type, count] of Object.entries(opTypeCounts)) {
    console.log(`  ${type}: ${count}`)
  }
  
  // Detección lotes
  const lotCount = parsedRows.filter(p => p.isLotDetected).length
  console.log(`\nLotes detectados: ${lotCount}`)
  
  // Muestra
  console.log('\n--- Muestra de datos parseados (primeras 5) ---')
  parsedRows.slice(0, 5).forEach((p, i) => {
    console.log(`  ${i+1}. ${p.name} | ${p.model} | ${p.purchasePlatform} | ${(p.purchasePrice/100).toFixed(2)}€ | ${p.status} | ${p.condition} | ${p.operationType} | ${p._sourceSheet}`)
  })
  
  await prisma.$disconnect()
}

simulateImport().catch(console.error)