# 🌸 بلومیا - راهنمای Deploy

این راهنما تمام روش‌های deploy کردن بلومیا رو توضیح میده.

---

## 📋 فهرست

1. [مقدمه](#مقدمه)
2. [روش ۱: Vercel + Supabase (رایگان - پیشنهادی)](#روش-۱-vercel--supabase)
3. [روش ۲: Vercel + Neon (رایگان)](#روش-۲-vercel--neon)
4. [روش ۳: VPS با Docker (حرفه‌ای)](#روش-۳-vps-با-docker)
5. [روش ۴: اجرای محلی (تست)](#روش-۴-اجرای-محلی)
6. [تنظیمات بعد از Deploy](#تنظیمات-بعد-از-deploy)
7. [رفع اشکال](#رفع-اشکال)

---

## مقدمه

### معماری فعلی
- **Frontend**: Next.js 16 (App Router)
- **Backend**: API Routes در همون Next.js
- **Database**: SQLite (فقط برای توسعه)
- **AI**: Z.AI SDK (GLM-4)
- **منابع**: LRCLIB، Lyrics.ovh، Wikisource

### برای Production نیاز داریم:
1. **PostgreSQL** (به جای SQLite) - چون Vercel فایل سیستم read-only داره
2. **Environment Variables** برای کلیدهای API
3. **Build optimization** برای سرعت بالاتر

---

## روش ۱: Vercel + Supabase

**بهترین گزینه رایگان** - Vercel هاست Next.js، Supabase دیتابیس PostgreSQL.

### مرحله ۱: آماده‌سازی پروژه

اول فایل‌های لازم رو بساز:

```bash
# در پوشه پروژه
cd /path/to/bloomia

# package.json رو ویرایش کن
```

فایل `package.json` رو باز کن و scripts رو این شکلی کن:

```json
{
  "scripts": {
    "dev": "next dev -p 3000",
    "build": "prisma generate && next build",
    "start": "next start",
    "lint": "eslint .",
    "db:push": "prisma db push",
    "db:generate": "prisma generate",
    "db:migrate": "prisma migrate dev",
    "db:reset": "prisma migrate reset",
    "postinstall": "prisma generate"
  }
}
```

### مرحله ۲: تغییر Schema به PostgreSQL

فایل `prisma/schema.prisma` رو باز کن و datasource رو عوض کن:

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

### مرحله ۳: ثبت‌نام در Supabase

1. برو به [supabase.com](https://supabase.com)
2. با GitHub ثبت‌نام کن
3. **New Project** بزن
4. نام: `bloomia`
5. یه رمز قوی برای دیتابیس بزن
6. Region: نزدیک‌ترین به کاربرانت (مثلاً `Frankfurt` برای اروپا)
7. **Create new project**
8. صبر کن تا ساخته بشه (۲-۳ دقیقه)

### مرحله ۴: گرفتن Connection String

1. در Supabase برو به **Settings → Database**
2. بخش **Connection string** رو پیدا کن
3. **URI** رو کپی کن (شبیه این: `postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres`)
4. رمز دیتابیس رو جای `[password]` بذار

### مرحله ۵: push کردن به GitHub

```bash
# در پوشه پروژه
git init
git add .
git commit -m "Initial commit - Bloomia"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/bloomia.git
git push -u origin main
```

### مرحله ۶: Deploy در Vercel

1. برو به [vercel.com](https://vercel.com)
2. با GitHub ثبت‌نام کن
3. **Add New → Project**
4. ریپوی `bloomia` رو انتخاب کن
5. **Environment Variables** رو اضافه کن:
   - `DATABASE_URL` = اون connection string از Supabase
   - `ZAI_API_KEY` = (اختیاری، اگه از ZAI استفاده می‌کنی)
6. **Deploy** بزن
7. صبر کن تا build تموم بشه (۳-۵ دقیقه)

### مرحله ۷: ساخت جداول دیتابیس

بعد از deploy، در Vercel برو به **Terminal** (یا locally با DATABASE_URL از Vercel):

```bash
npx prisma db push
```

این دستور جداول Poem و FetchLog رو می‌سازه.

### مرحله ۸: تست

Vercel یه URL میده مثل `bloomia.vercel.app`. اون رو باز کن و تست کن!

---

## روش ۲: Vercel + Neon

[Neon](https://neon.tech) یه جایگزین عالی برای Supabase هست (همیشه رایگان تا ۳GB).

### مراحل (مشابه روش ۱):

1. ثبت‌نام در [neon.tech](https://neon.tech)
2. **New Project** بزن
3. Connection string رو کپی کن
4. در Vercel، `DATABASE_URL` رو با اون مقدار تنظیم کن
5. `npx prisma db push` بزن
6. تمام!

---

## روش ۳: VPS با Docker

اگه می‌خوای کنترل کامل داشته باشی (مثلاً روی Hetzner، DigitalOcean، یا یه سرور ایرانی):

### مرحله ۱: ساخت Dockerfile

فایل `Dockerfile` در پوشه اصلی:

```dockerfile
FROM node:20-alpine AS base

# نصب bun
RUN npm install -g bun

# مرحله dependencies
FROM base AS deps
WORKDIR /app
COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile

# مرحله build
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN bun run db:generate
RUN bun run build

# مرحله production
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

EXPOSE 3000

CMD ["node", "server.js"]
```

### مرحله ۲: ساخت docker-compose.yml

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    restart: always
    environment:
      POSTGRES_DB: bloomia
      POSTGRES_USER: bloomia
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  app:
    build: .
    restart: always
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: postgresql://bloomia:${DB_PASSWORD}@postgres:5432/bloomia
      NODE_ENV: production
    depends_on:
      - postgres

volumes:
  postgres_data:
```

### مرحله ۳: نصب روی سرور

```bash
# روی سرور
git clone https://github.com/YOUR_USERNAME/bloomia.git
cd bloomia

# ساخت .env
echo "DB_PASSWORD=your_strong_password" > .env

# اجرا
docker-compose up -d --build

# ساخت جداول
docker-compose exec app npx prisma db push
```

### مرحله ۴: تنظیم Nginx (اختیاری)

برای HTTPS و دامنه شخصی:

```nginx
server {
    listen 80;
    server_name bloomia.yourdomain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

بعد با Certbot SSL رایگان بگیر:
```bash
sudo certbot --nginx -d bloomia.yourdomain.com
```

---

## روش ۴: اجرای محلی

برای تست روی سیستم خودت:

```bash
# نصب وابستگی‌ها
bun install

# ساخت دیتابیس
bun run db:push

# اجرا
bun run dev
```

باز کن: `http://localhost:3000`

---

## تنظیمات بعد از Deploy

### ۱. تنظیم Z.AI SDK (اختیاری)

اگه می‌خوای ترجمه کار کنه، باید در production فایل `.z-ai-config` بسازی یا environment variable بذاری:

```bash
# در Vercel Environment Variables
ZAI_API_KEY=your_real_api_key_here
```

یا برای Docker، در `.env`:
```
ZAI_API_KEY=your_real_api_key_here
```

کلید API رو از [z.ai](https://z.ai) بگیر.

### ۲. تنظیم Cron Job برای جستجوی خودکار

الان جستجوی خودکار از کلاینت (مرورگر) اجرا میشه. برای production بهتره از server-side cron استفاده کنی:

#### گزینه الف: Vercel Cron

فایل `vercel.json`:

```json
{
  "crons": [
    {
      "path": "/api/auto-fetch",
      "schedule": "*/5 * * * *"
    }
  ]
}
```

این هر ۵ دقیقه خودش اجرا می‌کنه، حتی اگه کاربر آنلاین نباشه!

#### گزینه ب: External Cron (برای VPS)

```bash
# crontab -e
*/5 * * * * curl -X POST https://bloomia.yourdomain.com/api/auto-fetch
```

### ۳. Backup دیتابیس

#### Supabase:
- خودکار روزانه (رایگان)

#### VPS:
```bash
# بکاپ روزانه
0 3 * * * docker-compose exec postgres pg_dump -U bloomia bloomia > /backups/bloomia_$(date +\%Y\%m\%d).sql
```

---

## رفع اشکال

### مشکل: "Database connection failed"
- چک کن `DATABASE_URL` درست تنظیم شده
- برای Supabase، چک کن IP در allowlist نباشه (پیش‌فرض allow همه IP ها)
- برای Neon، چک کن `Pooler` روشنه

### مشکل: "Prisma Client not generated"
- `npx prisma generate` بزن
- در Vercel، مطمئن شو `postinstall` script هست

### مشکل: "Translation failed"
- چک کن `ZAI_API_KEY` تنظیم شده
- یا از OpenAI/Groq استفاده کن (در `src/lib/poetry/translator.ts` عوض کن)

### مشکل: Build timeout در Vercel
- در `next.config.ts`، `output: 'standalone'` اضافه کن
- وابستگی‌های غیرضروری رو حذف کن

### مشکل: Rate limit از LRCLIB
- در `src/lib/poetry/sources.ts`، delay بین درخواست‌ها رو بیشتر کن

---

## هزینه‌ها (تقریبی)

| روش | هزینه ماهانه |
|------|-------------|
| Vercel (Hobby) + Supabase (Free) | **رایگان** ✓ |
| Vercel (Pro) + Supabase (Pro) | ~$20-30 |
| VPS (Hetzner CX11) + Docker | ~€4 |
| VPS ایرانی + Docker | ~۵۰۰-۱۰۰۰ هزار تومان |

---

## 🎯 پیشنهاد نهایی

اگه می‌خوای سریع و رایگان شروع کنی: **روش ۱ (Vercel + Supabase)**

اگه می‌خوای کنترل کامل و دامنه شخصی: **روش ۳ (VPS + Docker)**

اگه سوالی داری، بپرس!
