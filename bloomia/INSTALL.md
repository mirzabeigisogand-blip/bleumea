# 🌸 بلومیا - راهنمای نصب و Deploy

## 📱 نصب روی گوشی (PWA)

بلومیا یه **PWA (Progressive Web App)** هست. یعنی مثل یه اپ واقعی روی گوشی نصب میشه:

### اندروید (Chrome)
1. بلومیا رو در Chrome باز کن
2. منوی سه‌نقطه (⋮) رو بزن
3. **Add to Home screen** رو انتخاب کن
4. تمام! آیکون بلومیا روی صفحه اصلی گوشی ظاهر میشه

### آیفون (Safari)
1. بلومیا رو در Safari باز کن
2. دکمه Share (⎋) پایین صفحه رو بزن
3. **Add to Home Screen** (+) رو انتخاب کن
4. Add رو بزن

### دسکتاپ (Chrome/Edge)
1. بلومیا رو باز کن
2. آیکون نصب (📥) سمت راست نوار آدرس رو بزن
3. Install رو بزن

**مزایا:**
- مثل اپ native اجرا میشه (بدون نوار مرورگر)
- آفلاین کار می‌کنه (به لطف Service Worker)
- خودکار آپدیت میشه
- نیاز به App Store نداره

---

## 🚀 Deploy روی Vercel + Supabase (رایگان و همیشگی)

### مرحله ۱: دیتابیس رایگان بساز

1. برو به [supabase.com](https://supabase.com)
2. با GitHub ثبت‌نام کن
3. **New Project** بزن:
   - Name: `bloomia`
   - یه رمز قوی برای دیتابیس بزن
   - Region: `Frankfurt` (نزدیک‌ترین به ایران)
4. صبر کن تا ساخته بشه (۲ دقیقه)
5. برو به **Settings → Database**
6. بخش **Connection string** → **URI** رو کپی کن
   - شبیه این: `postgresql://postgres.abc:password@aws-0-frankfurt.pooler.supabase.com:6543/postgres`

### مرحله ۲: کد رو به GitHub بفرست

```bash
cd /home/z/my-project

# آماده‌سازی برای production
./scripts/prepare-deploy.sh

# git
git add .
git commit -m "Bloomia - ready for deploy"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/bloomia.git
git push -u origin main
```

### مرحله ۳: Deploy روی Vercel

1. برو به [vercel.com](https://vercel.com)
2. با GitHub ثبت‌نام کن
3. **Add New → Project**
4. ریپوی `bloomia` رو انتخاب کن
5. **Environment Variables** اضافه کن:
   - `DATABASE_URL` = (اون URI از Supabase که کپی کردی)
6. **Deploy** بزن
7. صبر کن تا build تموم بشه (۳-۵ دقیقه)

### مرحله ۴: ساخت جداول دیتابیس

بعد از deploy:

1. در Vercel: برو به **Project → Settings → Functions**
2. یا لوکالی:
   ```bash
   DATABASE_URL=your_supabase_url npx prisma db push
   ```

### مرحله ۵: تمام! 🎉

Vercel یه URL میده مثل `bloomia.vercel.app`. اون رو باز کن و از بلومیای همیشگی‌ت لذت ببر!

---

## 💾 Backup و Restore

برای اینکه **داده‌ها برای همیشه** بمونن:

### Backup گرفتن
1. برو به تب **آمار**
2. دکمه **«دریافت فایل پشتیبان»** رو بزن
3. یه فایل JSON دانلود میشه (شامل تمام اشعار)

### بازگردانی
1. برو به تب **آمار**
2. دکمه **«بازگردانی از فایل»** رو بزن
3. فایل JSON قبلی رو انتخاب کن
4. همه اشعار بازگردانده میشن

**توصیه:** هر هفته یه backup بگیر و روی Google Drive یا یه جای امن نگه دار.

---

## ⏰ جستجوی خودکار همیشگی

بلومیا دو حالت جستجوی خودکار داره:

### ۱. از سمت کلاینت (پیش‌فرض)
- وقتی بلومیا باز هست، هر ۵ دقیقه جستجو می‌کنه
- نیاز به باز بودن صفحه داره

### ۲. از سمت سرور (روی Vercel)
- فایل `vercel.json` تنظیم شده برای cron job
- هر ۵ دقیقه خودش جستجو می‌کنه، حتی اگه کسی آنلاین نباشه
- **این برای production هست و روی Vercel خودکار کار می‌کنه**

---

## 🔧 رفع اشکال

### مشکل: "Database connection failed"
- چک کن `DATABASE_URL` در Vercel درست تنظیم شده
- فرمت باید `postgresql://...` باشه (نه `file:...`)

### مشکل: "Translation failed"
- این طبیعیه اگه rate limit بخوریم
- سیستم خودش ۳ بار retry می‌کنه
- بعد از چند دقیقه دوباره کار می‌کنه

### مشکل: اپ روی گوشی باز نمیشه
- مرورگر رو آپدیت کن
- Cache مرورگر رو پاک کن
- دوباره نصب کن

### مشکل: جستجوی خودکار کار نمیکنه
- مطمئن شو دکمه «خاموش» رو به «خودکار» تبدیل کردی
- صفحه رو باز نگه دار (یا روی Vercel deploy کن برای سرور-side cron)

---

## 📊 هزینه‌ها

| سرویس | هزینه |
|-------|-------|
| Vercel (Hobby) | **رایگان** ✓ |
| Supabase (Free) | **رایگان** ✓ (تا ۵۰۰MB) |
| GitHub | **رایگان** ✓ |
| **کل** | **رایگان** ✓ |

---

## 🎯 خلاصه

1. **روی گوشی**: PWA رو نصب کن (Add to Home Screen)
2. **برای همیشه**: روی Vercel + Supabase deploy کن
3. **Backup**: هر هفته از تب آمار خروجی بگیر
4. **جستجوی خودکار**: روی Vercel خودکار کار می‌کنه

تمام! بلومیای همیشگیِ تو آماده‌ست! 🌸
