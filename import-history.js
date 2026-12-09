const XLSX = require('xlsx');
const { PrismaClient } = require('@prisma/client');
const Papa = require('papaparse');

const prisma = new PrismaClient();

// ===== PARSER (copia del route.ts actualizado) =====
function parseHistorialRow(row) {
  const platformStr = row['Plataforma'] || row['Plataforma compra'] || 'VINTED';
  const operationType = row['Tipo de operación'] || row['Tipo operación'] || '';
  const statusStr = row['Estado'] || row['Estado operación'] || row['status'] || '';
  const article = row['Artículo'] || row['Producto'] || row['name'] || '';
  const amount = parseFloat(row['Importe (€)'] || row['Importe'] || row['Precio compra'] || row['purchasePrice'] || '0') || 0;
  const category = row['Categoría / sistema'] || row['Modelo'] || row['model'] || '';
  const dateStr = row['Fecha'] || row['Fecha compra'] || row['purchaseDate'] || '';
  const pageRef = row['Página / referencia'] || row['pageRef'] || '';

  const purchasePrice = Math.round(amount * 100);
  const shippingCost = 0;
  const repairCost = 0;
  const accessoriesCost = 0;
  const otherCosts = 0;
  const salePrice = null;
  const saleFees = 0;
  const saleDate = null;
  const salePlatform = null;

  const isPurchase = operationType.toLowerCase().includes('compra');
  const isSale = operationType.toLowerCase().includes('venta');

  let status = 'HISTORICAL_PURCHASE';
  
  if (isPurchase) {
    const normalizedStatus = statusStr.toLowerCase();
    if (normalizedStatus.includes('devuelta') || normalizedStatus.includes('cancelad')) {
      status = 'LOST';
    } else {
      status = 'HISTORICAL_PURCHASE';
    }
  } else if (isSale) {
    const normalizedStatus = statusStr.toLowerCase();
    if (normalizedStatus.includes('completad')) {
      status = 'HISTORICAL_SALE';
    } else if (normalizedStatus.includes('enviad') || normalizedStatus.includes('tránsito') || normalizedStatus.includes('pendiente')) {
      status = 'HISTORICAL_SALE';
    } else {
      status = 'HISTORICAL_SALE';
    }
  } else {
    const statusMap = {
      'SOLD': 'HISTORICAL_SALE', 'LISTED': 'LISTED', 'IN_INVENTORY': 'IN_INVENTORY',
      'RETURNED': 'RETURNED', 'LOST': 'LOST', 'CANCELLED': 'LOST',
      'Vendido': 'HISTORICAL_SALE', 'En venta': 'LISTED', 'En inventario': 'IN_INVENTORY',
      'Devuelto': 'RETURNED', 'Perdido': 'LOST', 'Cancelado': 'LOST',
      'Completada': 'HISTORICAL_SALE', 'Concluida': 'HISTORICAL_PURCHASE',
      'Concluida (según filtro previo)': 'HISTORICAL_PURCHASE',
      'Enviado / en curso': 'LISTED', 'En tránsito / pendiente de entrega': 'LISTED',
    };
    status = statusMap[statusStr] || 'HISTORICAL_PURCHASE';
  }

  const platformMap = {
    'VINTED': 'VINTED', 'WALLAPOP': 'WALLAPOP', 'EBAY': 'EBAY',
    'FACEBOOK_MARKETPLACE': 'FACEBOOK_MARKETPLACE', 'CASH_CONVERTERS': 'CASH_CONVERTERS',
    'GAME': 'GAME', 'CEC': 'CEC', 'OTHER': 'OTHER',
    'Vinted': 'VINTED', 'Wallapop': 'WALLAPOP',
  };
  const purchasePlatform = platformMap[platformStr] || 'VINTED';

  const conditionStr = row['Estado'] || row['condition'] || 'GOOD';
  const conditionMap = {
    'NEW': 'NEW', 'Nuevo': 'NEW', 'Mint': 'NEW', 'MINT': 'NEW',
    'LIKE_NEW': 'LIKE_NEW', 'Como nuevo': 'LIKE_NEW', 'Excellent': 'LIKE_NEW', 'EXCELLENT': 'LIKE_NEW',
    'GOOD': 'GOOD', 'Bueno': 'GOOD', 'Good': 'GOOD',
    'FAIR': 'FAIR', 'Regular': 'FAIR', 'Fair': 'FAIR',
    'POOR': 'POOR', 'Malo': 'POOR', 'Poor': 'POOR',
    'FOR_PARTS': 'FOR_PARTS', 'Para piezas': 'FOR_PARTS', 'Para partes': 'FOR_PARTS',
  };
  const condition = conditionMap[conditionStr] || 'GOOD';

  let purchaseDate;
  if (dateStr && dateStr.trim()) {
    const parsed = new Date(dateStr);
    purchaseDate = isNaN(parsed.getTime()) ? new Date() : parsed;
  } else {
    purchaseDate = new Date();
  }

  const articleLower = article.toLowerCase();
  const isLot = articleLower.includes('lote') || articleLower.includes('pack') || 
                articleLower.includes('paquete') || articleLower.includes('pack de') ||
                articleLower.includes('conjunto') || articleLower.includes('+') ||
                articleLower.includes('y ');

  return {
    name: article,
    model: category,
    variant: null,
    capacity: null,
    edition: null,
    condition,
    purchasePrice,
    shippingCost,
    repairCost,
    accessoriesCost,
    otherCosts,
    purchaseDate,
    purchasePlatform,
    status,
    salePrice,
    salePlatform,
    saleDate,
    saleFees,
    notes: `Página/ref: ${pageRef}${isLot ? ` | LOTE DETECTADO` : ''}`,
    originalDescription: article,
    costKnown: true,
    costEstimated: false,
    operationType: isPurchase ? 'PURCHASE' : (isSale ? 'SALE' : 'UNKNOWN'),
    isLotDetected: isLot,
  }
}

// ===== HASH PARA IDEMPOTENCIA =====
function generateRowHash(parsed) {
  return `${parsed.name}|${parsed.model}|${parsed.purchasePrice}|${parsed.purchaseDate.toISOString().split('T')[0]}|${parsed.purchasePlatform}`;
}

async function importHistory() {
  console.log('=== IMPORTANDO HISTORIAL REAL ===\n');
  
  const wb = XLSX.readFile('C:\\Users\\naimg\\Downloads\\ConsoleFlip_historial_Vinted_Wallapop.xlsx');
  
  // Solo procesar hojas "Compras" y "Ventas"
  const sheetsToProcess = ['Compras', 'Ventas'];
  const allRows = [];
  
  for (const sheetName of sheetsToProcess) {
    const ws = wb.Sheets[sheetName];
    const range = XLSX.utils.decode_range(ws['!ref']);
    
    for (let R = 1; R <= range.e.r; ++R) {
      const row = {};
      for (let C = range.s.c; C <= range.e.c; ++C) {
        const cell = ws[XLSX.utils.encode_cell({r: R, c: C})];
        const headerCell = ws[XLSX.utils.encode_cell({r: 0, c: C})];
        const header = headerCell ? headerCell.v : `col${C}`;
        row[header] = cell ? String(cell.v) : '';
      }
      row._sourceSheet = sheetName;
      allRows.push(row);
    }
  }
  
  console.log(`Total filas a procesar: ${allRows.length}`);
  
  const user = await prisma.user.findUnique({ where: { email: 'demo@consoleflip.com' } });
  if (!user) throw new Error('Usuario demo no encontrado');
  
  // Crear template por defecto si no existe
  let template = await prisma.csvImportTemplate.findUnique({ where: { name: 'historial-default' } });
  if (!template) {
    template = await prisma.csvImportTemplate.create({
      data: {
        name: 'historial-default',
        description: 'Template por defecto para historial Vinted/Wallapop',
        targetType: 'CONSOLE',
        sourceType: 'MANUAL',
        columnMapping: {},
        requiredColumns: ['Plataforma', 'Tipo de operación', 'Estado', 'Artículo', 'Importe (€)', 'Categoría / sistema'],
        validationRules: {},
      },
    });
  }
  
  // Crear registro de importación
  const csvImport = await prisma.csvImport.create({
    data: {
      userId: user.id,
      templateId: template.id,
      fileName: 'ConsoleFlip_historial_Vinted_Wallapop.xlsx',
      fileSize: 0,
      status: 'PROCESSING',
    },
  });
  
  const parsedRows = [];
  const errors = [];
  const hashes = new Set();
  
  for (let i = 0; i < allRows.length; i++) {
    const row = allRows[i];
    try {
      const parsed = parseHistorialRow(row);
      if (!parsed.name || !parsed.model || !parsed.purchasePrice) {
        errors.push({ row: i + 1, sheet: row._sourceSheet, error: 'Faltan campos obligatorios', rawData: row });
        continue;
      }
      parsed._sourceSheet = row._sourceSheet;
      parsed._rowNumber = i + 1;
      parsed._hash = generateRowHash(parsed);
      parsedRows.push(parsed);
    } catch (err) {
      errors.push({ row: i + 1, sheet: row._sourceSheet, error: err instanceof Error ? err.message : 'Error desconocido', rawData: row });
    }
  }
  
  console.log(`\nFilas parseadas correctamente: ${parsedRows.length}`);
  console.log(`Errores de parsing: ${errors.length}`);
  
  // Verificar duplicados dentro del archivo
  const hashMap = new Map();
  const duplicates = [];
  
  for (const parsed of parsedRows) {
    if (hashes.has(parsed._hash)) {
      duplicates.push({ row: parsed._rowNumber, sheet: parsed._sourceSheet, hash: parsed._hash, originalRow: hashes.get(parsed._hash) });
    } else {
      hashes.add(parsed._hash);
    }
  }
  
  console.log(`\nDuplicados dentro del archivo: ${duplicates.length}`);
  
  // Verificar duplicados contra BD
  let dbDuplicates = 0;
  let dbNew = 0;
  
  for (const parsed of parsedRows) {
    const existing = await prisma.product.findFirst({
      where: {
        userId: user.id,
        name: parsed.name,
        model: parsed.model,
        purchasePrice: parsed.purchasePrice,
        purchaseDate: parsed.purchaseDate,
        purchasePlatform: parsed.purchasePlatform,
      },
    });
    
    if (existing) {
      dbDuplicates++;
    } else {
      dbNew++;
    }
  }
  
  console.log(`\nNuevas operaciones a importar: ${dbNew}`);
  console.log(`Duplicados en BD (idempotencia): ${dbDuplicates}`);
  
  // Importar solo las nuevas
  let createdRows = 0;
  let errorRows = 0;
  
  for (const parsed of parsedRows) {
    // Check duplicate again
    const existing = await prisma.product.findFirst({
      where: {
        userId: user.id,
        name: parsed.name,
        model: parsed.model,
        purchasePrice: parsed.purchasePrice,
        purchaseDate: parsed.purchaseDate,
        purchasePlatform: parsed.purchasePlatform,
      },
    });
    
    if (existing) {
      errorRows++;
      continue;
    }
    
    const totalCost = parsed.purchasePrice + parsed.shippingCost + parsed.repairCost + parsed.accessoriesCost + parsed.otherCosts;
    
    // Solo campos válidos del modelo Product
    const { operationType, isLotDetected, _sourceSheet, _rowNumber, _hash, ...productData } = parsed;
    
    try {
      await prisma.product.create({
        data: {
          ...productData,
          userId: user.id,
          totalCost,
          profit: null,
          daysToSell: null,
          photos: [],
          isHistorical: true,
          lotId: null,
          // Guardar metadata de lote en el campo lotDetection
          lotDetection: parsed.isLotDetected ? {
            confidence: 0.8,
            confidenceLevel: 'ALTA',
            matchedRules: ['detectado en importación'],
            suggested: true,
          } : null,
        },
      });
      createdRows++;
    } catch (err) {
      console.error('Error creating product:', err);
      errorRows++;
    }
  }
  
  console.log(`\n=== RESULTADO ===`);
  console.log(`Creados: ${createdRows}`);
  console.log(`Errores: ${errorRows}`);
  
  await prisma.$disconnect();
}

importHistory().catch(console.error);