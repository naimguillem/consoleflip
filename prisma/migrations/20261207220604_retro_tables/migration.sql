-- CreateTable
CREATE TABLE "ConsoleModel" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "family" TEXT NOT NULL,
    "commercialName" TEXT NOT NULL,
    "modelCode" TEXT,
    "manufacturer" TEXT NOT NULL DEFAULT 'Nintendo',
    "screenType" TEXT,
    "screenSize" TEXT,
    "hasBacklight" BOOLEAN,
    "hasFrontlight" BOOLEAN,
    "resolution" TEXT,
    "cpu" TEXT,
    "ram" TEXT,
    "storage" TEXT,
    "batteryLife" TEXT,
    "weight" TEXT,
    "dimensions" TEXT,
    "colors" JSONB NOT NULL,
    "distinguishingFeatures" JSONB NOT NULL,
    "releaseDate" DATETIME,
    "releaseRegion" JSONB NOT NULL,
    "discontinuedDate" DATETIME,
    "playsGamesOf" JSONB NOT NULL,
    "requiresAccessory" JSONB NOT NULL,
    "imageUrl" TEXT,
    "imageCredit" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ConsoleVariant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "consoleModelId" TEXT NOT NULL,
    "variantName" TEXT NOT NULL,
    "color" TEXT,
    "edition" TEXT,
    "includedItems" JSONB NOT NULL,
    "condition" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "subRegion" TEXT,
    "language" TEXT,
    "boxArtHash" TEXT,
    "serialPrefix" TEXT,
    "imageUrl" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ConsoleVariant_consoleModelId_fkey" FOREIGN KEY ("consoleModelId") REFERENCES "ConsoleModel" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Game" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "normalizedTitle" TEXT NOT NULL,
    "platformFamily" TEXT NOT NULL,
    "productCode" TEXT,
    "barcode" TEXT,
    "developer" TEXT,
    "publisher" TEXT,
    "genre" TEXT,
    "players" INTEGER,
    "releaseDate" DATETIME,
    "edition" TEXT,
    "variant" TEXT,
    "region" TEXT NOT NULL DEFAULT 'PAL_ES',
    "subRegion" TEXT,
    "languages" JSONB NOT NULL,
    "mediaType" TEXT NOT NULL DEFAULT 'CARTRIDGE',
    "description" TEXT,
    "imageUrl" TEXT,
    "imageBackUrl" TEXT,
    "imageCartUrl" TEXT,
    "imageCredit" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "GameVariant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "gameId" TEXT NOT NULL,
    "condition" TEXT NOT NULL,
    "completeness" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "includedItems" JSONB NOT NULL,
    "missingItems" JSONB,
    "region" TEXT NOT NULL,
    "subRegion" TEXT,
    "languages" JSONB NOT NULL,
    "boxVariant" TEXT,
    "sealType" TEXT,
    "cartLabel" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "GameVariant_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PriceEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "consoleVariantId" TEXT,
    "gameVariantId" TEXT,
    "accessoryType" TEXT,
    "accessoryPlatform" TEXT,
    "price" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "priceType" TEXT NOT NULL,
    "condition" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "sourceUrl" TEXT,
    "sourceReference" TEXT,
    "saleDate" DATETIME,
    "isSold" BOOLEAN NOT NULL DEFAULT false,
    "saleFormat" TEXT,
    "shippingCost" INTEGER,
    "fees" INTEGER,
    "lotSize" INTEGER NOT NULL DEFAULT 1,
    "lotDescription" TEXT,
    "confidence" TEXT NOT NULL DEFAULT 'MEDIUM',
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "importedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "importBatchId" TEXT,
    CONSTRAINT "PriceEntry_consoleVariantId_fkey" FOREIGN KEY ("consoleVariantId") REFERENCES "ConsoleVariant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PriceEntry_gameVariantId_fkey" FOREIGN KEY ("gameVariantId") REFERENCES "GameVariant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PriceEntry_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "PriceSource" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PriceSource" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "baseUrl" TEXT,
    "requiresAuth" BOOLEAN NOT NULL DEFAULT false,
    "license" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastSyncAt" DATETIME
);

-- CreateTable
CREATE TABLE "PriceSyncLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sourceId" TEXT NOT NULL,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'RUNNING',
    "itemsProcessed" INTEGER NOT NULL DEFAULT 0,
    "itemsCreated" INTEGER NOT NULL DEFAULT 0,
    "itemsUpdated" INTEGER NOT NULL DEFAULT 0,
    "itemsSkipped" INTEGER NOT NULL DEFAULT 0,
    "itemsErrors" INTEGER NOT NULL DEFAULT 0,
    "errorLog" TEXT,
    CONSTRAINT "PriceSyncLog_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "PriceSource" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PriceAggregate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "consoleVariantId" TEXT,
    "gameVariantId" TEXT,
    "accessoryKey" TEXT,
    "condition" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "subRegion" TEXT,
    "soldCount" INTEGER NOT NULL DEFAULT 0,
    "soldMin" INTEGER,
    "soldMax" INTEGER,
    "soldMedian" INTEGER,
    "soldMean" INTEGER,
    "soldP25" INTEGER,
    "soldP75" INTEGER,
    "soldStdDev" REAL,
    "listedCount" INTEGER NOT NULL DEFAULT 0,
    "listedMin" INTEGER,
    "listedMax" INTEGER,
    "listedMedian" INTEGER,
    "listedMean" INTEGER,
    "buybackCount" INTEGER NOT NULL DEFAULT 0,
    "buybackMin" INTEGER,
    "buybackMax" INTEGER,
    "buybackMedian" INTEGER,
    "confidence" TEXT NOT NULL DEFAULT 'LOW',
    "lastSaleDate" DATETIME,
    "lastListedDate" DATETIME,
    "lastUpdated" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dataQualityScore" REAL NOT NULL DEFAULT 0,
    "recommendedBuyPrice" INTEGER,
    "recommendedSellPrice" INTEGER,
    "targetMarginPct" REAL NOT NULL DEFAULT 30,
    CONSTRAINT "PriceAggregate_consoleVariantId_fkey" FOREIGN KEY ("consoleVariantId") REFERENCES "ConsoleVariant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PriceAggregate_gameVariantId_fkey" FOREIGN KEY ("gameVariantId") REFERENCES "GameVariant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CsvImportTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "targetType" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "columnMapping" JSONB NOT NULL,
    "requiredColumns" JSONB NOT NULL,
    "validationRules" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "CsvImport" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "templateId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "fileName" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "totalRows" INTEGER NOT NULL DEFAULT 0,
    "processedRows" INTEGER NOT NULL DEFAULT 0,
    "createdRows" INTEGER NOT NULL DEFAULT 0,
    "updatedRows" INTEGER NOT NULL DEFAULT 0,
    "skippedRows" INTEGER NOT NULL DEFAULT 0,
    "errorRows" INTEGER NOT NULL DEFAULT 0,
    "errors" JSONB,
    "previewData" JSONB,
    "startedAt" DATETIME,
    "finishedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CsvImport_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "CsvImportTemplate" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CsvImport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CsvImportRow" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "importId" TEXT NOT NULL,
    "rowNumber" INTEGER NOT NULL,
    "rawData" JSONB NOT NULL,
    "parsedData" JSONB,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "matchedConsoleId" TEXT,
    "matchedGameId" TEXT,
    "matchedVariantId" TEXT,
    "matchConfidence" REAL,
    "matchMethod" TEXT,
    "errorMessage" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CsvImportRow_importId_fkey" FOREIGN KEY ("importId") REFERENCES "CsvImport" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ValuationConfig" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "targetMarginPct" REAL NOT NULL DEFAULT 35,
    "targetRoiPct" REAL NOT NULL DEFAULT 60,
    "maxRiskPct" REAL NOT NULL DEFAULT 25,
    "defaultShippingCost" INTEGER NOT NULL DEFAULT 550,
    "defaultPlatformFee" REAL NOT NULL DEFAULT 5,
    "defaultCleaningCost" INTEGER NOT NULL DEFAULT 300,
    "defaultTestingCost" INTEGER NOT NULL DEFAULT 200,
    "defaultRepairBudget" INTEGER NOT NULL DEFAULT 1000,
    "useMedianOverMean" BOOLEAN NOT NULL DEFAULT true,
    "requireMinSales" INTEGER NOT NULL DEFAULT 3,
    "confidenceThreshold" TEXT NOT NULL DEFAULT 'MEDIUM',
    "excludeOutliers" BOOLEAN NOT NULL DEFAULT true,
    "outlierStdDev" REAL NOT NULL DEFAULT 2.0,
    "preferredSources" JSONB NOT NULL DEFAULT ["vinted-sold", "ebay-sold", "cex-buyback", "wallapop-sold"],
    "ignoredSources" JSONB NOT NULL DEFAULT [],
    "platformOverrides" JSONB,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ValuationConfig_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ValuationResult" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "consoleVariantId" TEXT,
    "gameVariantId" TEXT,
    "accessoryKey" TEXT,
    "condition" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "configSnapshot" JSONB NOT NULL,
    "marketValue" INTEGER NOT NULL,
    "marketValueLow" INTEGER NOT NULL,
    "marketValueHigh" INTEGER NOT NULL,
    "confidence" TEXT NOT NULL,
    "maxBuyPrice" INTEGER NOT NULL,
    "recommendedBuy" INTEGER NOT NULL,
    "estimatedCosts" INTEGER NOT NULL,
    "riskAdjustment" INTEGER NOT NULL,
    "estimatedSellPrice" INTEGER NOT NULL,
    "estimatedFees" INTEGER NOT NULL,
    "estimatedShipping" INTEGER NOT NULL,
    "netProceeds" INTEGER NOT NULL,
    "grossMargin" REAL NOT NULL,
    "netMargin" REAL NOT NULL,
    "roi" REAL NOT NULL,
    "daysToSellEstimate" INTEGER,
    "comparableCount" INTEGER NOT NULL,
    "sourcesUsed" JSONB NOT NULL,
    "warnings" JSONB NOT NULL,
    "calculatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "ConsoleModel_slug_key" ON "ConsoleModel"("slug");

-- CreateIndex
CREATE INDEX "ConsoleModel_family_idx" ON "ConsoleModel"("family");

-- CreateIndex
CREATE INDEX "ConsoleModel_modelCode_idx" ON "ConsoleModel"("modelCode");

-- CreateIndex
CREATE INDEX "ConsoleVariant_consoleModelId_idx" ON "ConsoleVariant"("consoleModelId");

-- CreateIndex
CREATE UNIQUE INDEX "ConsoleVariant_consoleModelId_variantName_color_edition_condition_region_key" ON "ConsoleVariant"("consoleModelId", "variantName", "color", "edition", "condition", "region");

-- CreateIndex
CREATE UNIQUE INDEX "Game_slug_key" ON "Game"("slug");

-- CreateIndex
CREATE INDEX "Game_platformFamily_idx" ON "Game"("platformFamily");

-- CreateIndex
CREATE INDEX "Game_normalizedTitle_idx" ON "Game"("normalizedTitle");

-- CreateIndex
CREATE INDEX "Game_productCode_idx" ON "Game"("productCode");

-- CreateIndex
CREATE INDEX "Game_barcode_idx" ON "Game"("barcode");

-- CreateIndex
CREATE INDEX "GameVariant_gameId_idx" ON "GameVariant"("gameId");

-- CreateIndex
CREATE UNIQUE INDEX "GameVariant_gameId_condition_region_subRegion_boxVariant_key" ON "GameVariant"("gameId", "condition", "region", "subRegion", "boxVariant");

-- CreateIndex
CREATE INDEX "PriceEntry_consoleVariantId_condition_region_isSold_idx" ON "PriceEntry"("consoleVariantId", "condition", "region", "isSold");

-- CreateIndex
CREATE INDEX "PriceEntry_gameVariantId_condition_region_isSold_idx" ON "PriceEntry"("gameVariantId", "condition", "region", "isSold");

-- CreateIndex
CREATE INDEX "PriceEntry_sourceId_importedAt_idx" ON "PriceEntry"("sourceId", "importedAt");

-- CreateIndex
CREATE INDEX "PriceEntry_saleDate_idx" ON "PriceEntry"("saleDate");

-- CreateIndex
CREATE UNIQUE INDEX "PriceSource_slug_key" ON "PriceSource"("slug");

-- CreateIndex
CREATE INDEX "PriceSource_slug_idx" ON "PriceSource"("slug");

-- CreateIndex
CREATE INDEX "PriceSyncLog_sourceId_startedAt_idx" ON "PriceSyncLog"("sourceId", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "PriceAggregate_consoleVariantId_key" ON "PriceAggregate"("consoleVariantId");

-- CreateIndex
CREATE UNIQUE INDEX "PriceAggregate_gameVariantId_key" ON "PriceAggregate"("gameVariantId");

-- CreateIndex
CREATE UNIQUE INDEX "PriceAggregate_accessoryKey_key" ON "PriceAggregate"("accessoryKey");

-- CreateIndex
CREATE INDEX "PriceAggregate_consoleVariantId_idx" ON "PriceAggregate"("consoleVariantId");

-- CreateIndex
CREATE INDEX "PriceAggregate_gameVariantId_idx" ON "PriceAggregate"("gameVariantId");

-- CreateIndex
CREATE INDEX "PriceAggregate_accessoryKey_idx" ON "PriceAggregate"("accessoryKey");

-- CreateIndex
CREATE INDEX "PriceAggregate_lastUpdated_idx" ON "PriceAggregate"("lastUpdated");

-- CreateIndex
CREATE UNIQUE INDEX "CsvImportTemplate_name_key" ON "CsvImportTemplate"("name");

-- CreateIndex
CREATE INDEX "CsvImport_userId_createdAt_idx" ON "CsvImport"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "CsvImportRow_importId_rowNumber_idx" ON "CsvImportRow"("importId", "rowNumber");

-- CreateIndex
CREATE UNIQUE INDEX "ValuationConfig_userId_key" ON "ValuationConfig"("userId");

-- CreateIndex
CREATE INDEX "ValuationResult_consoleVariantId_condition_region_idx" ON "ValuationResult"("consoleVariantId", "condition", "region");

-- CreateIndex
CREATE INDEX "ValuationResult_gameVariantId_condition_region_idx" ON "ValuationResult"("gameVariantId", "condition", "region");

-- CreateIndex
CREATE INDEX "ValuationResult_accessoryKey_condition_region_idx" ON "ValuationResult"("accessoryKey", "condition", "region");

-- CreateIndex
CREATE INDEX "ValuationResult_expiresAt_idx" ON "ValuationResult"("expiresAt");
