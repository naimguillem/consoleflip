# Guía de Instalación de ConsoleFlip como PWA

ConsoleFlip está diseñado como una **Progressive Web App (PWA)** que puedes instalar en tu teléfono como una aplicación nativa.

## 📱 Instalación en iPhone (iOS/Safari)

### Método 1: Desde Safari (Recomendado)
1. Abre **Safari** en tu iPhone
2. Navega a la URL de tu ConsoleFlip (ej: `https://tu-dominio.com/dashboard`)
3. Toca el botón **Compartir** (cuadrado con flecha hacia arriba) en la barra inferior
4. Desplázate hacia abajo y toca **"Añadir a pantalla de inicio"**
5. Personaliza el nombre si lo deseas (por defecto: "ConsoleFlip")
6. Toca **"Añadir"** en la esquina superior derecha

### Método 2: Banner de instalación automático
- Si visitas la web varias veces, iOS mostrará automáticamente un banner sugiriendo la instalación
- Toca "Instalar" en el banner

### Notas importantes para iOS:
- ✅ Funciona en iOS 11.3+
- ✅ Modo standalone (sin barra de navegación del navegador)
- ✅ Icono en pantalla de inicio
- ✅ Pantalla de carga personalizada
- ⚠️ Los Service Workers tienen limitaciones en iOS (caché de 50MB máx)
- ⚠️ No soporta notificaciones push en versiones antiguas

---

## 🤖 Instalación en Android (Chrome/Edge/Firefox)

### Método 1: Desde Chrome (Recomendado)
1. Abre **Chrome** en tu Android
2. Navega a la URL de tu ConsoleFlip
3. Aparecerá automáticamente un **banner de instalación** en la parte inferior
4. Toca **"Instalar"**
5. Confirma en el diálogo "Añadir a pantalla de inicio"

### Método 2: Menú de Chrome
1. Abre la web en Chrome
2. Toca el menú **⋮** (tres puntos) en la esquina superior derecha
3. Selecciona **"Instalar aplicación"** o **"Añadir a pantalla de inicio"**
4. Confirma la instalación

### Método 3: Desde Edge/Firefox
- Similar a Chrome: menú → "Instalar" o "Añadir a pantalla de inicio"

### Notas importantes para Android:
- ✅ Soporte completo de Service Workers
- ✅ Funcionamiento offline completo
- ✅ Sincronización en segundo plano
- ✅ Notificaciones push (cuando se implementen)
- ✅ Acceso a archivos locales para importar/exportar CSV

---

## 💻 Instalación en Escritorio

### Chrome/Edge (Windows, Mac, Linux)
1. Abre la web en Chrome o Edge
2. Busca el icono de **instalación** en la barra de direcciones (➕ o monitor con flecha)
3. Haz clic en **"Instalar ConsoleFlip"**
4. La app se abrirá en su propia ventana

### Safari (macOS)
1. Abre en Safari
2. Menú **Archivo** → **"Añadir al Dock"**
3. Se crea un acceso directo en el Dock

---

## 🔧 Despliegue para Acceso Remoto

### Opción 1: Vercel (Recomendado - Gratis)
```bash
# 1. Sube tu código a GitHub
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/tu-usuario/consoleflip.git
git push -u origin main

# 2. En Vercel:
# - Importa el repositorio
# - Configura variable de entorno: DATABASE_URL
# - Deploy automático
```

**Variables de entorno en Vercel:**
```
DATABASE_URL=postgresql://user:pass@host:5432/db?schema=public
NEXTAUTH_SECRET=tu-secreto-seguro-aqui
```

### Opción 2: Railway/Render/Neon (Base de datos PostgreSQL)
1. Crea una base de datos PostgreSQL en [Neon](https://neon.tech) (gratis)
2. Copia la connection string
3. En tu proveedor de hosting, configura `DATABASE_URL`

### Opción 3: VPS/Docker (Control total)
```dockerfile
# Dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

```bash
# Construir y ejecutar
docker build -t consoleflip .
docker run -d -p 3000:3000 -e DATABASE_URL="..." consoleflip
```

### Opción 4: Cloudflare Pages + D1/Turso
- Para edge computing y base de datos SQLite distribuida
- Requiere adaptar Prisma a libSQL/Turso

---

## 📋 Checklist Pre-Despliegue

- [ ] Cambiar `DATABASE_URL` a PostgreSQL de producción
- [ ] Generar `NEXTAUTH_SECRET` seguro: `openssl rand -base64 32`
- [ ] Configurar dominio personalizado (opcional)
- [ ] Verificar que HTTPS funciona (requerido para PWA)
- [ ] Probar instalación en iPhone y Android
- [ ] Verificar funcionamiento offline
- [ ] Configurar backups de base de datos

---

## 🔒 Seguridad en Producción

1. **Autenticación**: Implementa NextAuth.js con proveedores (Email, GitHub, Google)
2. **HTTPS**: Obligatorio para PWA (Vercel/Netlify lo dan gratis)
3. **Headers de seguridad**: Ya configurados en `next.config.ts`
4. **Rate limiting**: Considera añadir en API routes sensibles
5. **Backups**: Programa backups diarios de PostgreSQL

---

## 📱 Pruebas de PWA

### Lighthouse Audit
```bash
# En Chrome DevTools → Lighthouse
# Selecciona "Progressive Web App"
# Ejecuta auditoría
```

Debe pasar:
- ✅ Service Worker registrado
- ✅ Manifest válido
- ✅ Icons en múltiples tamaños
- ✅ Pantalla de carga (splash screen)
- ✅ Funciona offline
- ✅ HTTPS
- ✅ Responsive design

### Checklist Manual
- [ ] Instalar en iPhone → Verificar icono y pantalla completa
- [ ] Instalar en Android → Verificar icono y pantalla completa
- [ ] Desconectar internet → Verificar que carga datos cacheados
- [ ] Añadir operación offline → Verificar sincronización al reconectar
- [ ] Exportar CSV → Verificar descarga
- [ ] Importar CSV → Verificar importación

---

## 🐛 Solución de Problemas Comunes

### "No aparece el banner de instalación"
- Verifica HTTPS
- Verifica manifest.json accesible
- Verifica Service Worker registrado
- En iOS: necesita varias visitas antes de mostrar banner

### "No funciona offline"
- Verifica Service Worker en DevTools → Application → Service Workers
- Verifica caché en Application → Cache Storage
- Revisa consola por errores de fetch

### "Iconos no se ven bien"
- Verifica que `/public/icons/` tiene todos los tamaños
- Ejecuta `node scripts/generate-icons.js` tras cambios

### "Base de datos no conecta en producción"
- Verifica `DATABASE_URL` en variables de entorno
- Verifica IP permitidas en proveedor de BD (Neon, Railway, etc.)
- Verifica que Prisma Client se regeneró: `npx prisma generate`

---

## 📞 Soporte

Para dudas sobre la instalación o despliegue:
1. Revisa esta guía
2. Verifica los logs del navegador (F12 → Console)
3. Verifica los logs del servidor (Vercel/hosting logs)
4. Ejecuta `npm run build` localmente para ver errores de TypeScript

---

**¡Disfruta de ConsoleFlip en tu móvil!** 🎮📱