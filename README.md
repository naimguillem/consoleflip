# ConsoleFlip - Radar de oportunidades para compraventa de consolas

Una aplicación web privada (PWA) para gestionar compras y ventas de consolas, videojuegos y accesorios en Vinted, Wallapop y otras plataformas.

**¡Instalable en iPhone, Android y escritorio!** 📱

## Características Principales

- **Dashboard**: Métricas clave (beneficio total, capital invertido, valor inventario, productos en venta/vendidos, beneficio medio, rentabilidad) + gráficos de evolución mensual
- **Calculadora de rentabilidad**: Análisis completo antes de comprar (beneficio neto, margen, ROI, precio equilibrio, escenarios optimista/realista/conservador)
- **Radar de oportunidades**: Guarda y analiza anuncios interesantes con rating automático (Buena/Dudosa/No rentable)
- **Historial de operaciones**: Registro completo de compras/ventas pasadas con importación/exportación CSV, fechas pasadas, lotes
- **Comparador de precios de mercado**: Estadísticas de precios reales (min, max, media, mediana, rango, precio recomendado)
- **Inventario y operaciones**: Registro de productos comprados/vendidos, soporte para lotes, exportación CSV
- **PWA instalable**: Funciona como app nativa con soporte offline, sincronización en segundo plano

## Tecnologías

- **Next.js 15** (App Router, React 19, Turbopack)
- **TypeScript** (strict mode)
- **Tailwind CSS v4** (OKLCH color space, CSS variables)
- **shadcn/ui** (componentes Radix UI)
- **Prisma ORM** con SQLite (desarrollo) / PostgreSQL (producción)
- **Recharts** para gráficos
- **Zod** para validación
- **next-themes** para modo oscuro/claro
- **next-pwa** para Progressive Web App
- **PapaParse** para CSV import/export
- **date-fns** para manipulación de fechas

## Instalación Rápida

```bash
# Clonar/entrar al proyecto
cd consoleflip

# Instalar dependencias
npm install

# Configurar base de datos (SQLite local)
npm run db:push

# Poblar con usuario demo
npm run db:seed

# Iniciar servidor de desarrollo
npm run dev
```

La aplicación estará disponible en `http://localhost:3000` (redirige a `/dashboard`).

## Scripts Disponibles

```bash
npm run dev          # Servidor de desarrollo con Turbopack
npm run build        # Build de producción
npm run start        # Servidor de producción
npm run lint         # Linting con ESLint
npm run db:push      # Sincronizar esquema Prisma con BD
npm run db:seed      # Poblar BD con usuario demo
npm run db:studio    # Abrir Prisma Studio
npm run icons        # Generar iconos PWA (node scripts/generate-icons.js)
```

## Estructura del Proyecto

```
consoleflip/
├── prisma/
│   ├── schema.prisma      # Esquema de base de datos
│   ├── seed.ts            # Datos de demostración (solo usuario demo)
│   └── dev.db             # Base de datos SQLite local
├── public/
│   ├── icons/             # Iconos PWA (múltiples tamaños)
│   ├── screenshots/       # Capturas para store PWA
│   ├── manifest.json      # Manifiesto PWA
│   ├── service-worker.js  # Service Worker personalizado
│   └── offline.html       # Página offline
├── scripts/
│   └── generate-icons.js  # Generador de iconos desde SVG
├── src/
│   ├── app/
│   │   ├── api/           # Rutas API REST
│   │   │   ├── dashboard/     # Métricas del dashboard
│   │   │   ├── historial/     # CRUD historial + import/export CSV
│   │   │   ├── opportunities/ # CRUD oportunidades
│   │   │   ├── products/      # CRUD productos/inventario
│   │   │   ├── market-prices/ # CRUD precios de mercado
│   │   │   └── lots/          # CRUD lotes
│   │   ├── dashboard/     # Página principal con métricas y gráficos
│   │   ├── calculator/    # Calculadora de rentabilidad
│   │   ├── historial/     # Historial de operaciones (CSV import/export)
│   │   ├── opportunities/ # Radar de oportunidades
│   │   ├── inventory/     # Inventario y lotes
│   │   ├── market/        # Comparador de precios de mercado
│   │   ├── layout.tsx     # Layout raíz con providers
│   │   ├── page.tsx       # Redirección a /dashboard
│   │   └── globals.css    # Estilos globales + Design System
│   ├── components/
│   │   ├── ui/            # Componentes base shadcn/ui (21 componentes)
│   │   ├── dashboard/     # Sidebar, Header, Breadcrumbs, ThemeProvider
│   │   ├── mobile/        # BottomNavigation, FAB, PWAInstallPrompt, OfflineIndicator
│   │   ├── calculator/    # (vacío - lógica en lib/)
│   │   ├── opportunities/ # (vacío - lógica en page.tsx)
│   │   ├── inventory/     # (vacío - lógica en page.tsx)
│   │   ├── market/        # (vacío - lógica en page.tsx)
│   │   └── historial/     # (vacío - lógica en page.tsx)
│   └── lib/
│       ├── prisma.ts      # Cliente Prisma (singleton)
│       ├── calculations.ts # Lógica financiera pura (300+ líneas)
│       ├── utils.ts       # Utilidades (cn para classnames)
│       └── validations.ts # Esquemas Zod para formularios
```

## Modelo de Datos (Prisma)

```
User (1) ──────< Product (>1)
    │
    ├──< Opportunity (>1)
    ├──< MarketPrice (>1)
    └──< Lot (1) ──────< Product (>1)

Enums:
- Condition: NEW, LIKE_NEW, GOOD, FAIR, POOR, FOR_PARTS
- ProductStatus: IN_INVENTORY, LISTED, SOLD, RETURNED, LOST
- OpportunityStatus: PENDING, CONTACTING, BOUGHT, DISCARDED, EXPIRED
- OpportunityRating: GOOD, QUESTIONABLE, NOT_PROFITABLE, UNKNOWN
- Platform: VINTED, WALLAPOP, EBAY, FACEBOOK_MARKETPLACE, CASH_CONVERTERS, GAME, CEC, OTHER
```

### Campos clave Product
- **Costes**: purchasePrice, shippingCost, repairCost, accessoriesCost, otherCosts → **totalCost** (calculado)
- **Venta**: salePrice, salePlatform, saleDate, saleFees → **profit** (calculado), **daysToSell** (calculado)
- **isHistorical**: distingue operaciones históricas de productos actuales
- **photos**: JSON array de URLs
- **lotId**: opcional, para compras en lote

## Cálculos Financieros (src/lib/calculations.ts)

Funciones puras y determinísticas para testing:

| Cálculo | Fórmula |
|---------|---------|
| **Coste Total** | purchasePrice + shippingCost + repairCost + accessoriesCost + otherCosts |
| **Beneficio Neto** | salePrice - totalCost - saleFees |
| **Margen %** | (netProfit / totalCost) × 100 |
| **ROI %** | (netProfit / totalCost) × 100 |
| **Precio Equilibrio** | totalCost + saleFees |
| **Máx. Compra (objetivo)** | salePrice - saleFees - fixedCosts - targetProfit |
| **Escenarios** | Optimista: +15%, Realista: 0%, Conservador: -20% sobre beneficio base |

## 🆕 Funcionalidades PWA (Progressive Web App)

### Instalación
- **iPhone/iPad**: Safari → Compartir → "Añadir a pantalla de inicio"
- **Android**: Chrome → Banner automático o Menú → "Instalar aplicación"
- **Escritorio**: Chrome/Edge → Icono instalar en barra de direcciones

### Características Móviles
- ✅ Navegación inferior (Bottom Navigation) para acceso rápido
- ✅ Botón flotante (FAB) para acciones rápidas (comprar, calcular, oportunidad)
- ✅ Formularios optimizados para una mano
- ✅ Pantalla de carga personalizada (Splash screen)
- ✅ Iconos adaptativos (múltiples tamaños 72x72 a 512x512)
- ✅ Funcionamiento offline (consultar datos, registrar operaciones)
- ✅ Sincronización automática al recuperar conexión (Background Sync)
- ✅ Indicador de estado online/offline
- ✅ Prompt de instalación inteligente (con cooldown 7 días)

Ver [PWA_INSTALLATION_GUIDE.md](PWA_INSTALLATION_GUIDE.md) para guía completa.

## Despliegue a Producción

### Vercel (Recomendado)
1. Conecta repositorio a Vercel
2. Configura variables de entorno:
   - `DATABASE_URL`: PostgreSQL (ej. Neon, Supabase, Railway)
   - `NEXTAUTH_SECRET`: `openssl rand -base64 32`
3. Deploy automático

### Docker
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

### Variables de Entorno
```env
DATABASE_URL="postgresql://user:pass@host:5432/db?schema=public"
NEXTAUTH_SECRET="tu-secreto-seguro-aqui"
# Desarrollo local con SQLite:
# DATABASE_URL="file:./dev.db"
```

## Seguridad

- Autenticación preparada (NextAuth.js compatible)
- Validación de entrada con Zod en todas las APIs
- Sanitización de datos
- Headers de seguridad configurados en Next.js
- HTTPS obligatorio en producción (requerido para PWA)

## Roadmap / Próximas Mejoras

- [ ] Autenticación completa (NextAuth)
- [ ] Alertas automáticas (webhooks, email, push)
- [ ] Importación masiva CSV/Excel mejorada
- [ ] Gráficos avanzados (heatmaps, dispersión)
- [ ] Multi-moneda
- [ ] Integración APIs oficiales (cuando estén disponibles)
- [ ] Notificaciones push en PWA
- [ ] Modo colaborativo multi-usuario

## Licencia

Proyecto privado - Todos los derechos reservados.