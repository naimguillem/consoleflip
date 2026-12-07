/**
 * Script to generate PWA icons from SVG
 * Run with: node scripts/generate-icons.js
 * Requires: npm install sharp
 */

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

// SVG icon for ConsoleFlip
const iconSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#1a1a2e"/>
      <stop offset="100%" style="stop-color:#16213e"/>
    </linearGradient>
    <linearGradient id="accent" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" style="stop-color:#4ade80"/>
      <stop offset="100%" style="stop-color:#22c55e"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="100" fill="url(#bg)"/>
  <!-- Game controller silhouette -->
  <g transform="translate(256, 280)">
    <ellipse cx="0" cy="0" rx="140" ry="100" fill="none" stroke="url(#accent)" stroke-width="8"/>
    <ellipse cx="-60" cy="-30" rx="25" ry="25" fill="url(#accent)"/>
    <ellipse cx="60" cy="-30" rx="25" ry="25" fill="url(#accent)"/>
    <rect x="-20" y="20" width="40" height="12" rx="6" fill="url(#accent)"/>
    <circle cx="-50" cy="40" r="12" fill="none" stroke="url(#accent)" stroke-width="4"/>
    <circle cx="50" cy="40" r="12" fill="none" stroke="url(#accent)" stroke-width="4"/>
    <path d="M-50,40 a12,12 0 1,1 24,0 a12,12 0 1,1 -24,0" fill="url(#accent)"/>
    <path d="M50,40 a12,12 0 1,1 24,0 a12,12 0 1,1 -24,0" fill="url(#accent)"/>
    <polygon points="-10,10 10,10 0,25" fill="url(#accent)"/>
  </g>
  <!-- "CF" text -->
  <text x="256" y="180" text-anchor="middle" font-family="system-ui, sans-serif" font-size="96" font-weight="800" fill="url(#accent)">CF</text>
</svg>
`;

const sizes = [72, 96, 128, 144, 152, 192, 384, 512];
const outputDir = path.join(__dirname, '../public/icons');

async function generateIcons() {
  // Create output directory
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // Write SVG source
  fs.writeFileSync(path.join(outputDir, 'icon.svg'), iconSvg);

  // Generate PNG for each size
  for (const size of sizes) {
    const outputPath = path.join(outputDir, `icon-${size}x${size}.png`);
    await sharp(Buffer.from(iconSvg))
      .resize(size, size)
      .png()
      .toFile(outputPath);
    console.log(`Generated ${outputPath}`);
  }

  // Generate shortcut icons
  const shortcutSvg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192" width="192" height="192">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:#1a1a2e"/>
          <stop offset="100%" style="stop-color:#16213e"/>
        </linearGradient>
        <linearGradient id="accent" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" style="stop-color:#4ade80"/>
          <stop offset="100%" style="stop-color:#22c55e"/>
        </linearGradient>
      </defs>
      <rect width="192" height="192" rx="36" fill="url(#bg)"/>
      <text x="96" y="130" text-anchor="middle" font-family="system-ui, sans-serif" font-size="72" font-weight="800" fill="url(#accent)">CF</text>
    </svg>
  `;

  await sharp(Buffer.from(shortcutSvg))
    .resize(192, 192)
    .png()
    .toFile(path.join(outputDir, 'shortcut-opportunity.png'));
  
  await sharp(Buffer.from(shortcutSvg))
    .resize(192, 192)
    .png()
    .toFile(path.join(outputDir, 'shortcut-calculator.png'));
  
  await sharp(Buffer.from(shortcutSvg))
    .resize(192, 192)
    .png()
    .toFile(path.join(outputDir, 'shortcut-purchase.png'));

  // Generate screenshots placeholders
  const screenshotsDir = path.join(__dirname, '../public/screenshots');
  if (!fs.existsSync(screenshotsDir)) {
    fs.mkdirSync(screenshotsDir, { recursive: true });
  }

  const wideScreenshotSvg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
      <rect width="1280" height="720" fill="#1a1a2e"/>
      <text x="640" y="360" text-anchor="middle" font-family="system-ui, sans-serif" font-size="48" fill="#4ade80">ConsoleFlip Dashboard</text>
      <text x="640" y="420" text-anchor="middle" font-family="system-ui, sans-serif" font-size="24" fill="#9ca3af">Métricas, gráficos y oportunidades</text>
    </svg>
  `;

  const narrowScreenshotSvg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 750 1334" width="750" height="1334">
      <rect width="750" height="1334" fill="#1a1a2e"/>
      <text x="375" y="667" text-anchor="middle" font-family="system-ui, sans-serif" font-size="48" fill="#4ade80">ConsoleFlip</text>
      <text x="375" y="740" text-anchor="middle" font-family="system-ui, sans-serif" font-size="24" fill="#9ca3af">Dashboard móvil</text>
    </svg>
  `;

  await sharp(Buffer.from(wideScreenshotSvg))
    .resize(1280, 720)
    .png()
    .toFile(path.join(screenshotsDir, 'dashboard-wide.png'));

  await sharp(Buffer.from(narrowScreenshotSvg))
    .resize(750, 1334)
    .png()
    .toFile(path.join(screenshotsDir, 'dashboard-narrow.png'));

  await sharp(Buffer.from(narrowScreenshotSvg))
    .resize(750, 1334)
    .png()
    .toFile(path.join(screenshotsDir, 'calculator-narrow.png'));

  console.log('\nAll icons generated successfully!');
  console.log(`Icons saved to: ${outputDir}`);
  console.log(`Screenshots saved to: ${screenshotsDir}`);
}

generateIcons().catch(console.error);