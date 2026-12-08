import { ImageRecognizer, RecognitionResult } from './types';
import { prisma } from '@/lib/prisma';
import { PlatformFamily, Region } from '@prisma/client';
import Tesseract from 'tesseract.js';

/**
 * Normaliza códigos de modelo conocidos (consolas)
 */
function normalizeModelCode(text: string): string | null {
  const patterns = [
    // Nintendo DS/3DS
    /\b(NTR-001|USG-001|TWL-001|CTR-001|SPR-001|FTR-001|OXY-001)\b/i,
    // Game Boy
    /\b(DMG-01|MGB-001|CGB-001|AGB-001|AGS-001|AGS-101|OXY-001)\b/i,
    // PlayStation Portable
    /\b(PSP-1000|PSP-2000|PSP-3000|PSP-N1000|PCH-1000|PCH-2000)\b/i,
    // Nintendo Doméstica
    /\b(NES-001|SNES-001|NUS-001|DOL-001|DOL-101|HVC-001|SHVC-001)\b/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return match[1].toUpperCase();
  }
  return null;
}

/**
 * Normaliza códigos de producto (juegos)
 * Formatos: AGB-APRE-ESP, NTR-AC2P-EUR, ULES-0001, SLUS-00001, etc.
 */
function normalizeProductCode(text: string): string | null {
  const patterns = [
    // Nintendo: XXX-XXXX-XXX
    /\b([A-Z]{2,4}-[A-Z0-9]{3,6}-[A-Z]{2,3})\b/,
    // Sony: XXXX-XXXXX
    /\b([A-Z]{4}-\d{5})\b/,
    // Generic barcode-like
    /\b(\d{12,13})\b/,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return match[1].toUpperCase();
  }
  return null;
}

/**
 * Busca consola por modelCode en la BD
 */
async function fuzzyMatchConsole(modelCode: string): Promise<{ id: string; confidence: number } | null> {
  const model = await prisma.consoleModel.findFirst({
    where: { modelCode: { equals: modelCode, mode: 'insensitive' } as any },
    select: { id: true },
  });
  return model ? { id: model.id, confidence: 0.95 } : null;
}

/**
 * Busca juego por productCode o barcode en la BD
 */
async function fuzzyMatchGame(productCode: string): Promise<{ id: string; confidence: number } | null> {
  const game = await prisma.game.findFirst({
    where: {
      OR: [
        { productCode: { equals: productCode, mode: 'insensitive' } as any },
        { barcode: { equals: productCode, mode: 'insensitive' } as any },
      ],
    },
    select: { id: true },
  });
  return game ? { id: game.id, confidence: 0.9 } : null;
}

/**
 * Implementación OCR usando Tesseract.js
 */
export class TesseractOCR implements ImageRecognizer {
  async recognize(file: File): Promise<RecognitionResult[]> {
    const results: RecognitionResult[] = [];

    try {
      // 1. Extraer texto con Tesseract
      const { data: { text } } = await Tesseract.recognize(file, 'spa+eng', {
        logger: m => console.log('[OCR]', m),
      });

      const textUpper = text.toUpperCase();
      const evidence: RecognitionResult['evidence'] = {
        textMatches: [],
        visualFeatures: [],
      };

      // 2. Buscar códigos de modelo conocidos (consolas)
      const modelCode = normalizeModelCode(textUpper);
      if (modelCode) {
        evidence.textMatches.push(`Modelo: ${modelCode}`);
        const consoleMatch = await fuzzyMatchConsole(modelCode);
        if (consoleMatch) {
          results.push({
            type: 'CONSOLE',
            confidence: consoleMatch.confidence,
            matchedId: consoleMatch.id,
            evidence: { ...evidence, modelCode },
            warnings: [],
          });
        }
      }

      // 3. Buscar códigos de producto (juegos)
      const productCode = normalizeProductCode(textUpper);
      if (productCode) {
        evidence.textMatches.push(`Código producto: ${productCode}`);
        const gameMatch = await fuzzyMatchGame(productCode);
        if (gameMatch) {
          results.push({
            type: 'GAME',
            confidence: gameMatch.confidence,
            matchedId: gameMatch.id,
            evidence: { ...evidence, productCode },
            warnings: [],
          });
        }
      }

      // 4. Palabras clave visuales para identificar características
      const visualKeywords = [
        { keyword: 'IPS', feature: 'Pantalla IPS' },
        { keyword: 'OLED', feature: 'Pantalla OLED' },
        { keyword: 'FRONTLIT', feature: 'Luz frontal' },
        { keyword: 'BACKLIT', feature: 'Luz trasera' },
        { keyword: 'UMD', feature: 'Lector UMD' },
        { keyword: 'CARTRIDGE', feature: 'Cartucho' },
        { keyword: 'CARD', feature: 'Tarjeta de juego' },
        { keyword: 'DISC', feature: 'Disco óptico' },
        { keyword: 'CARTUCHO', feature: 'Cartucho' },
        { keyword: 'CÁRTUCHO', feature: 'Cartucho' },
        { keyword: 'PANTALLA', feature: 'Pantalla visible' },
        { keyword: 'SCREEN', feature: 'Pantalla visible' },
        { keyword: 'BOTÓN', feature: 'Botones visibles' },
        { keyword: 'BUTTON', feature: 'Botones visibles' },
        { keyword: 'STICK', feature: 'Stick analógico' },
        { keyword: 'ANALÓGICO', feature: 'Stick analógico' },
        { keyword: 'CARGADOR', feature: 'Cargador visible' },
        { keyword: 'CHARGER', feature: 'Cargador visible' },
        { keyword: 'BATERÍA', feature: 'Batería visible' },
        { keyword: 'BATTERY', feature: 'Batería visible' },
      ];

      for (const { keyword, feature } of visualKeywords) {
        if (textUpper.includes(keyword)) {
          evidence.visualFeatures.push(feature);
        }
      }

      // 5. Detección de colores básicos
      const colors = [
        'ROJO', 'ROJA', 'AZUL', 'VERDE', 'NEGRO', 'NEGRA', 'BLANCO', 'BLANCA',
        'ROSA', 'MORADO', 'NARANJA', 'AMARILLO', 'GRIS', 'PLATEADO', 'DORADO',
        'TURQUESA', 'CELESTE', 'VIOLETA', 'FUCSIA', 'CARMESÍ', 'BORDÓ',
        'RED', 'BLUE', 'GREEN', 'BLACK', 'WHITE', 'PINK', 'PURPLE', 'ORANGE',
        'YELLOW', 'GRAY', 'GREY', 'SILVER', 'GOLD',
      ];

      for (const color of colors) {
        if (textUpper.includes(color)) {
          evidence.visualFeatures.push(`Color: ${color.charAt(0) + color.slice(1).toLowerCase()}`);
        }
      }

      // 6. Detección de palabras clave de estado/condición
      const conditionKeywords = [
        { keyword: 'SELLADO', label: 'Sellado' },
        { keyword: 'SEALED', label: 'Sellado' },
        { keyword: 'NUEVO', label: 'Nuevo' },
        { keyword: 'NEW', label: 'Nuevo' },
        { keyword: 'MINT', label: 'Mint' },
        { keyword: 'EXCELENTE', label: 'Excelente' },
        { keyword: 'EXCELLENT', label: 'Excelente' },
        { keyword: 'BUENO', label: 'Bueno' },
        { keyword: 'GOOD', label: 'Bueno' },
        { keyword: 'REGULAR', label: 'Regular' },
        { keyword: 'FAIR', label: 'Regular' },
        { keyword: 'MALO', label: 'Malo' },
        { keyword: 'POOR', label: 'Malo' },
        { keyword: 'DETERIORADO', label: 'Deteriorado' },
        { keyword: 'PARA PIEZAS', label: 'Para piezas' },
        { keyword: 'FOR PARTS', label: 'Para piezas' },
        { keyword: 'CIB', label: 'Complete In Box' },
        { keyword: 'COMPLETO', label: 'Completo' },
        { keyword: 'COMPLETE', label: 'Completo' },
      ];

      for (const { keyword, label } of conditionKeywords) {
        if (textUpper.includes(keyword)) {
          evidence.visualFeatures.push(`Estado detectado: ${label}`);
        }
      }

      // 7. Si no hay matches fuertes, devolver UNKNOWN con evidencia
      if (results.length === 0 && (evidence.textMatches.length > 0 || evidence.visualFeatures.length > 0)) {
        results.push({
          type: 'UNKNOWN',
          confidence: 0.1,
          matchedId: '',
          evidence,
          warnings: ['No se pudo identificar el producto automáticamente', 'Revise la foto y seleccione manualmente'],
        });
      }

    } catch (error) {
      console.error('[OCR] Error:', error);
      results.push({
        type: 'UNKNOWN',
        confidence: 0,
        matchedId: '',
        evidence: { textMatches: [], visualFeatures: [] },
        warnings: ['Error procesando imagen', 'Intente con mejor iluminación'],
      });
    }

    return results;
  }
}

/**
 * Factory para obtener el reconocedor configurado
 * En producción, podríamos usar Google Vision, AWS Rekognition, etc.
 */
export function getImageRecognizer(): ImageRecognizer {
  return new TesseractOCR();
}