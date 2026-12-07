export interface RecognitionResult {
  type: 'CONSOLE' | 'GAME' | 'ACCESSORY' | 'UNKNOWN';
  confidence: number; // 0-1
  matchedId: string;  // ConsoleModel.id | Game.id
  matchedVariantId?: string;
  evidence: {
    textMatches: string[];      // "AGS-101", "PCH-2000", "NTR-001"
    visualFeatures: string[];   // "Pantalla IPS", "Puerto UMD", "Color Coral Pink"
    modelCode?: string;
    productCode?: string;
    barcode?: string;
  };
  warnings: string[]; // "No se distingue AGS-001 de AGS-101 en foto"
}

export interface ImageRecognizer {
  recognize(file: File): Promise<RecognitionResult[]>;
}