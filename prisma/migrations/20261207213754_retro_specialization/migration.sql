-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "passwordHash" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "variant" TEXT,
    "capacity" TEXT,
    "edition" TEXT,
    "condition" TEXT NOT NULL,
    "purchasePrice" REAL NOT NULL,
    "shippingCost" REAL NOT NULL DEFAULT 0,
    "repairCost" REAL NOT NULL DEFAULT 0,
    "accessoriesCost" REAL NOT NULL DEFAULT 0,
    "otherCosts" REAL NOT NULL DEFAULT 0,
    "totalCost" REAL NOT NULL,
    "purchaseDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "purchasePlatform" TEXT NOT NULL,
    "purchaseUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'IN_INVENTORY',
    "salePrice" REAL,
    "salePlatform" TEXT,
    "saleDate" DATETIME,
    "saleFees" REAL NOT NULL DEFAULT 0,
    "profit" REAL,
    "daysToSell" INTEGER,
    "notes" TEXT,
    "photos" JSONB NOT NULL DEFAULT [],
    "isHistorical" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "userId" TEXT NOT NULL,
    "lotId" TEXT,
    CONSTRAINT "Product_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Product_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "Lot" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Lot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "purchasePrice" REAL NOT NULL,
    "purchaseDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "purchasePlatform" TEXT NOT NULL,
    "purchaseUrl" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "userId" TEXT NOT NULL,
    CONSTRAINT "Lot_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Opportunity" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "variant" TEXT,
    "capacity" TEXT,
    "edition" TEXT,
    "platform" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "listedPrice" REAL NOT NULL,
    "condition" TEXT NOT NULL,
    "estimatedMarketPrice" REAL,
    "maxRecommendedPrice" REAL,
    "potentialProfit" REAL,
    "potentialMargin" REAL,
    "detectionDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "rating" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "userId" TEXT NOT NULL,
    CONSTRAINT "Opportunity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MarketPrice" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "model" TEXT NOT NULL,
    "variant" TEXT,
    "capacity" TEXT,
    "edition" TEXT,
    "condition" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "listedPrice" REAL NOT NULL,
    "soldPrice" REAL,
    "sourceUrl" TEXT,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,
    "isSold" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "userId" TEXT NOT NULL,
    CONSTRAINT "MarketPrice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "Product_userId_idx" ON "Product"("userId");

-- CreateIndex
CREATE INDEX "Product_status_idx" ON "Product"("status");

-- CreateIndex
CREATE INDEX "Product_model_variant_idx" ON "Product"("model", "variant");

-- CreateIndex
CREATE INDEX "Product_isHistorical_idx" ON "Product"("isHistorical");

-- CreateIndex
CREATE INDEX "Lot_userId_idx" ON "Lot"("userId");

-- CreateIndex
CREATE INDEX "Opportunity_userId_idx" ON "Opportunity"("userId");

-- CreateIndex
CREATE INDEX "Opportunity_status_idx" ON "Opportunity"("status");

-- CreateIndex
CREATE INDEX "Opportunity_rating_idx" ON "Opportunity"("rating");

-- CreateIndex
CREATE INDEX "Opportunity_model_variant_idx" ON "Opportunity"("model", "variant");

-- CreateIndex
CREATE INDEX "MarketPrice_userId_idx" ON "MarketPrice"("userId");

-- CreateIndex
CREATE INDEX "MarketPrice_model_variant_condition_idx" ON "MarketPrice"("model", "variant", "condition");

-- CreateIndex
CREATE INDEX "MarketPrice_platform_idx" ON "MarketPrice"("platform");
