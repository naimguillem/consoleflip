const sharp = require('sharp');
const fs = require('fs');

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
  <text x="256" y="180" text-anchor="middle" font-family="system-ui, sans-serif" font-size="96" font-weight="800" fill="url(#accent)">CF</text>
</svg>
`;

sharp(Buffer.from(iconSvg)).resize(16, 16).png().toFile('public/icons/icon-16x16.png');
sharp(Buffer.from(iconSvg)).resize(32, 32).png().toFile('public/icons/icon-32x32.png');
console.log('Small icons generated');