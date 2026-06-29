"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import {
  Search,
  Loader2,
  ExternalLink,
  AlertCircle,
  Heart,
  Library,
  Sparkles,
  Music,
  BookOpen,
  Clock,
  TrendingUp,
  Trash2,
  Filter,
  Globe,
  RefreshCw,
  Download,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { PWAInstaller } from "@/components/pwa-installer";

// ---------- انواع ----------

interface Poem {
  id: string;
  title: string;
  author: string;
  type: "poem" | "lyric";
  language: string;
  originalLines: string[];
  translation: string[];
  source: string;
  sourceUrl?: string;
  album?: string;
  duration?: number;
  category?: string;
  favorite: boolean;
  viewed: boolean;
  createdAt?: string;
}

interface Stats {
  total: number;
  lyrics: number;
  poems: number;
  favorites: number;
  viewed: number;
  categories: Array<{ name: string; count: number }>;
  languages: Array<{ code: string; count: number }>;
  lastFetch: string | null;
  totalFetched: number;
  recentLogs: Array<any>;
}

type Tab = "search" | "library" | "stats";

// ---------- آیکون‌ها و هدر ----------

function BloomiaLogo({ size = 32 }: { size?: number }) {
  return (
    <div
      className="rounded-2xl bg-gradient-to-br from-rose-500 via-pink-500 to-purple-600 flex items-center justify-center shadow-lg"
      style={{ width: size, height: size }}
    >
      <Sparkles className="text-white" style={{ width: size * 0.6, height: size * 0.6 }} />
    </div>
  );
}

const LANG_FLAGS: Record<string, string> = {
  en: "🇬🇧", fr: "🇫🇷", de: "🇩🇪", es: "🇪🇸", pt: "🇵🇹",
  it: "🇮🇹", ar: "🇸🇦", zh: "🇨🇳", ja: "🇯🇵", fa: "🇮🇷",
};

const LANG_NAMES: Record<string, string> = {
  en: "انگلیسی", fr: "فرانسوی", de: "آلمانی", es: "اسپانیایی",
  pt: "پرتغالی", it: "ایتالیایی", ar: "عربی", zh: "چینی", ja: "ژاپنی", fa: "فارسی",
};

// ---------- کامپوننت اصلی ----------

export default function Home() {
  const [tab, setTab] = useState<Tab>("search");
  const [query, setQuery] = useState("");
  const [searchType, setSearchType] = useState<"poem" | "lyric" | "both">("lyric");
  const [loading, setLoading] = useState(false);
  const [poems, setPoems] = useState<Poem[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [newCount, setNewCount] = useState(0);

  // کتابخانه
  const [library, setLibrary] = useState<Poem[]>([]);
  const [libraryTotal, setLibraryTotal] = useState(0);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [filterCategory, setFilterCategory] = useState<string>("");
  const [filterType, setFilterType] = useState<string>("");
  const [filterFavorite, setFilterFavorite] = useState(false);
  const [libraryPage, setLibraryPage] = useState(1);
  const [libraryHasMore, setLibraryHasMore] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);

  // آمار
  const [stats, setStats] = useState<Stats | null>(null);

  // جستجوی خودکار
  const [autoFetchEnabled, setAutoFetchEnabled] = useState(false); // پیش‌فرض: خاموش تا rate limit نخوریم
  const [autoFetchStatus, setAutoFetchStatus] = useState<string>("");
  const [lastAutoFetch, setLastAutoFetch] = useState<Date | null>(null);
  const [nextFetchIn, setNextFetchIn] = useState<number>(300);
  const autoFetchRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ---------- جستجو ----------

  const handleSearch = useCallback(async () => {
    setLoading(true);
    setErrors([]);
    setPoems([]);

    try {
      const resp = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: query.trim(),
          preferredType: searchType,
          limit: 10,
          saveToLibrary: true,
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.errors?.[0] || "خطا");
      }

      setPoems(data.poems || []);
      setErrors(data.errors || []);
      setNewCount(data.newCount || 0);

      if ((data.poems || []).length === 0) {
        toast.info("چیزی پیدا نشد. دوباره تلاش کن.");
      } else {
        toast.success(
          `${data.poems.length} مورد پیدا شد! (${data.newCount} جدید به کتابخانه اضافه شد)`
        );
      }
    } catch (err: any) {
      console.error(err);
      setErrors([err?.message || "خطا"]);
      toast.error("جستجو ناموفق بود");
    } finally {
      setLoading(false);
    }
  }, [query, searchType]);

  // ---------- کتابخانه ----------

  const loadLibrary = useCallback(
    async (reset = false) => {
      setLibraryLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(reset ? 1 : libraryPage + 1),
          pageSize: "30",
        });
        if (filterCategory) params.set("category", filterCategory);
        if (filterType) params.set("type", filterType);
        if (filterFavorite) params.set("favorite", "true");

        const resp = await fetch(`/api/library?${params}`);
        const data = await resp.json();

        if (reset) {
          setLibrary(data.poems);
          setLibraryPage(1);
        } else {
          setLibrary((prev) => [...prev, ...data.poems]);
          setLibraryPage(libraryPage + 1);
        }
        setLibraryTotal(data.total);
        setLibraryHasMore(data.hasMore);
        setCategories(data.categories || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLibraryLoading(false);
      }
    },
    [libraryPage, filterCategory, filterType, filterFavorite]
  );

  // ---------- آمار ----------

  const loadStats = useCallback(async () => {
    try {
      const resp = await fetch("/api/stats");
      const data = await resp.json();
      setStats(data);
      if (data.lastFetch) {
        setLastAutoFetch(new Date(data.lastFetch));
      }
    } catch (err) {
      console.error(err);
    }
  }, []);

  // ---------- مورد علاقه ----------

  const toggleFavorite = async (id: string, current: boolean) => {
    try {
      await fetch("/api/library/favorite", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, favorite: !current }),
      });

      // آپدیت تو هر دو لیست
      setPoems((prev) =>
        prev.map((p) => (p.id === id ? { ...p, favorite: !current } : p))
      );
      setLibrary((prev) =>
        prev.map((p) => (p.id === id ? { ...p, favorite: !current } : p))
      );
      toast.success(!current ? "به مورد علاقه‌ها اضافه شد" : "از مورد علاقه‌ها حذف شد");
    } catch (err) {
      toast.error("خطا در تغییر وضعیت");
    }
  };

  // ---------- حذف ----------

  const deletePoem = async (id: string) => {
    if (!confirm("مطمئنی حذف بشه؟")) return;
    try {
      await fetch(`/api/library/${id}`, { method: "DELETE" });
      setLibrary((prev) => prev.filter((p) => p.id !== id));
      setPoems((prev) => prev.filter((p) => p.id !== id));
      toast.success("حذف شد");
      loadStats();
    } catch (err) {
      toast.error("خطا در حذف");
    }
  };

  // ---------- جستجوی خودکار هر ۵ دقیقه ----------

  const runAutoFetch = useCallback(async () => {
    setAutoFetchStatus("در حال جستجوی خودکار...");
    try {
      const resp = await fetch("/api/auto-fetch", { method: "POST" });
      const data = await resp.json();

      if (data.success) {
        setLastAutoFetch(new Date());
        setNextFetchIn(300);

        if (data.newItems > 0) {
          toast.success(
            `جستجوی خودکار: ${data.found} مورد پیدا شد، ${data.newItems} جدید به کتابخانه اضافه شد`
          );
          // رفرش کتابخانه و آمار
          loadStats();
          loadLibrary(true);
        } else if (data.skipped) {
          console.log("جستجوی خودکار رد شد (در حال اجرا)");
        } else {
          console.log(`جستجوی خودکار: ${data.found} مورد پیدا شد، همه تکراری بودن`);
        }
      } else {
        console.log("جستجوی خودکار ناموفق:", data);
      }
    } catch (err) {
      console.error("auto-fetch error:", err);
    } finally {
      setAutoFetchStatus("");
      setNextFetchIn(300);
    }
  }, [loadStats, loadLibrary]);

  // تنظیم تایمر جستجوی خودکار
  useEffect(() => {
    if (autoFetchEnabled) {
      // اولین اجرا بعد از ۳ ثانیه
      const initialTimer = setTimeout(() => {
        runAutoFetch();
      }, 3000);

      // بعد هر ۵ دقیقه
      autoFetchRef.current = setInterval(
        () => {
          runAutoFetch();
        },
        5 * 60 * 1000
      );

      // شمارش معکوس
      countdownRef.current = setInterval(() => {
        setNextFetchIn((prev) => Math.max(0, prev - 1));
      }, 1000);

      return () => {
        clearTimeout(initialTimer);
        if (autoFetchRef.current) clearInterval(autoFetchRef.current);
        if (countdownRef.current) clearInterval(countdownRef.current);
      };
    } else {
      if (autoFetchRef.current) clearInterval(autoFetchRef.current);
      if (countdownRef.current) clearInterval(countdownRef.current);
    }
  }, [autoFetchEnabled, runAutoFetch]);

  // بارگذاری اولیه
  useEffect(() => {
    loadStats();
    loadLibrary(true);
  }, [loadStats, loadLibrary]);

  // رفرش کتابخانه وقتی فیلتر عوض میشه
  useEffect(() => {
    loadLibrary(true);
  }, [filterCategory, filterType, filterFavorite, loadLibrary]);

  return (
    <div dir="rtl" className="min-h-screen bg-gradient-to-br from-rose-50 via-purple-50 to-indigo-50 flex flex-col">
      {/* هدر */}
      <header className="border-b border-rose-200/50 bg-white/80 backdrop-blur-md sticky top-0 z-20 shadow-sm">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <BloomiaLogo size={44} />
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-l from-rose-600 to-purple-600 bg-clip-text text-transparent">
                  بلومیا
                </h1>
                <p className="text-xs text-stone-500">
                  کتابخانه شعر و ترانه جهانی
                </p>
              </div>
            </div>

            {/* تب‌ها */}
            <div className="flex gap-1 bg-white/60 p-1 rounded-xl border border-rose-200">
              <TabButton
                active={tab === "search"}
                onClick={() => setTab("search")}
                icon={<Search className="w-4 h-4" />}
                label="جستجو"
              />
              <TabButton
                active={tab === "library"}
                onClick={() => setTab("library")}
                icon={<Library className="w-4 h-4" />}
                label={`کتابخانه${libraryTotal > 0 ? ` (${libraryTotal})` : ""}`}
              />
              <TabButton
                active={tab === "stats"}
                onClick={() => setTab("stats")}
                icon={<TrendingUp className="w-4 h-4" />}
                label="آمار"
              />
            </div>

            {/* وضعیت جستجوی خودکار */}
            <div className="flex items-center gap-2 text-xs">
              <button
                onClick={() => setAutoFetchEnabled(!autoFetchEnabled)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-colors ${
                  autoFetchEnabled
                    ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                    : "bg-stone-100 border-stone-300 text-stone-500"
                }`}
                title="جستجوی خودکار هر ۵ دقیقه"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${autoFetchEnabled ? "animate-spin-slow" : ""}`} />
                {autoFetchEnabled
                  ? `خودکار: ${Math.floor(nextFetchIn / 60)}:${String(nextFetchIn % 60).padStart(2, "0")}`
                  : "خاموش"}
              </button>
              <button
                onClick={() => runAutoFetch()}
                disabled={!!autoFetchStatus}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border bg-rose-50 border-rose-300 text-rose-700 hover:bg-rose-100 transition-colors disabled:opacity-50"
                title="اجرا کنید"
              >
                {autoFetchStatus ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                اجرا
              </button>
            </div>
          </div>

          {autoFetchStatus && (
            <div className="mt-2 text-xs text-emerald-700 flex items-center gap-2">
              <Loader2 className="w-3 h-3 animate-spin" />
              {autoFetchStatus}
            </div>
          )}
        </div>
      </header>

      {/* محتوای اصلی */}
      <main className="container mx-auto px-4 py-6 max-w-6xl flex-1">
        {tab === "search" && (
          <SearchTab
            query={query}
            setQuery={setQuery}
            searchType={searchType}
            setSearchType={setSearchType}
            loading={loading}
            poems={poems}
            errors={errors}
            newCount={newCount}
            onSearch={handleSearch}
            onFavorite={toggleFavorite}
            onDelete={deletePoem}
          />
        )}

        {tab === "library" && (
          <LibraryTab
            poems={library}
            total={libraryTotal}
            loading={libraryLoading}
            categories={categories}
            filterCategory={filterCategory}
            setFilterCategory={setFilterCategory}
            filterType={filterType}
            setFilterType={setFilterType}
            filterFavorite={filterFavorite}
            setFilterFavorite={setFilterFavorite}
            hasMore={libraryHasMore}
            onLoadMore={() => loadLibrary(false)}
            onFavorite={toggleFavorite}
            onDelete={deletePoem}
            onRefresh={() => loadLibrary(true)}
          />
        )}

        {tab === "stats" && <StatsTab stats={stats} onRefresh={loadStats} />}
      </main>

      {/* نصب اپ روی گوشی */}
      <PWAInstaller />

      {/* فوتر */}
      <footer className="mt-auto border-t border-rose-200/50 bg-white/70 backdrop-blur-md py-4">
        <div className="container mx-auto px-4 text-center text-xs text-stone-500">
          بلومیا - ساخته شده با <Heart className="w-3 h-3 inline text-rose-500 fill-rose-500" /> برای عاشقان شعر و موسیقی
          <span className="mx-2">•</span>
          منابع: LRCLIB، Lyrics.ovh، Wikisource (۱۰ زبان)
        </div>
      </footer>
    </div>
  );
}

// ---------- دکمه تب ----------

function TabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg text-sm font-medium transition-all ${
        active
          ? "bg-gradient-to-l from-rose-500 to-purple-600 text-white shadow-md"
          : "text-stone-600 hover:bg-white/80"
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

// ---------- تب جستجو ----------

function SearchTab({
  query,
  setQuery,
  searchType,
  setSearchType,
  loading,
  poems,
  errors,
  newCount,
  onSearch,
  onFavorite,
  onDelete,
}: any) {
  return (
    <div className="space-y-6">
      {/* بخش جستجو */}
      <Card className="border-rose-200/60 shadow-lg bg-white/80 backdrop-blur">
        <CardHeader>
          <CardTitle className="text-stone-800 flex items-center gap-2">
            <Search className="w-5 h-5 text-rose-500" />
            جستجوی شعر و ترانه
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !loading) onSearch();
              }}
              placeholder="کلمه‌ای برای جستجو (اختیاری)..."
              className="flex-1 text-right"
              disabled={loading}
            />
            <Button
              onClick={onSearch}
              disabled={loading}
              className="bg-gradient-to-l from-rose-500 to-purple-600 hover:from-rose-600 hover:to-purple-700 text-white shadow-md min-w-[140px]"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                  در حال جستجو...
                </>
              ) : (
                <>
                  <Search className="w-4 h-4 ml-2" />
                  جستجو
                </>
              )}
            </Button>
          </div>

          {/* نوع جستجو */}
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-stone-500">نوع:</span>
            {[
              { val: "lyric", label: "🎵 ترانه", icon: Music },
              { val: "poem", label: "📚 شعر", icon: BookOpen },
              { val: "both", label: "🌟 هر دو", icon: Sparkles },
            ].map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.val}
                  onClick={() => setSearchType(opt.val)}
                  disabled={loading}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-all ${
                    searchType === opt.val
                      ? "bg-rose-100 border-rose-400 text-rose-800"
                      : "bg-white border-stone-200 text-stone-600 hover:border-rose-300"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="text-xs text-stone-500 bg-rose-50/50 rounded-lg p-3 border border-rose-100">
            💡 با هر جستجو، اشعار پیدا شده به‌طور خودکار به کتابخانه اضافه و دسته‌بندی میشن.
            تمرکز روی ترانه‌های انگلیسی و شعر کلاسیک از ۱۰ زبون مختلف.
          </div>
        </CardContent>
      </Card>

      {/* خطاها */}
      {errors.length > 0 && (
        <Alert className="border-rose-200 bg-rose-50">
          <AlertCircle className="w-4 h-4 text-rose-600" />
          <AlertDescription className="text-rose-700">
            <ul className="list-disc list-inside space-y-1 mt-1">
              {errors.map((err: string, i: number) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* آمار جستجو */}
      {poems.length > 0 && (
        <div className="text-sm text-stone-600 bg-white/60 rounded-lg px-4 py-2 border border-rose-100 flex items-center justify-between flex-wrap gap-2">
          <span>
            <span className="font-medium">{poems.length}</span> مورد پیدا شد
          </span>
          {newCount > 0 && (
            <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
              {newCount} مورد جدید به کتابخانه اضافه شد ✓
            </Badge>
          )}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="space-y-4">
          <div className="text-center text-stone-600 text-sm flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            در حال واکشی، ترجمه و دسته‌بندی... (ممکنه ۳۰-۶۰ ثانیه طول بکشه)
          </div>
          {[1, 2, 3].map((i) => (
            <Card key={i} className="border-rose-200/60">
              <CardHeader>
                <Skeleton className="h-6 w-2/3" />
                <Skeleton className="h-4 w-1/3 mt-2" />
              </CardHeader>
              <CardContent className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* لیست اشعار */}
      {!loading && poems.length > 0 && (
        <div className="space-y-4">
          {poems.map((poem: Poem, idx: number) => (
            <PoemCard
              key={poem.id || idx}
              poem={poem}
              index={idx + 1}
              onFavorite={onFavorite}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}

      {/* حالت خالی */}
      {!loading && poems.length === 0 && errors.length === 0 && (
        <Card className="border-dashed border-rose-300 bg-white/50">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-rose-100 to-purple-100 flex items-center justify-center mb-4">
              <Music className="w-10 h-10 text-rose-400" />
            </div>
            <h3 className="text-lg font-semibold text-stone-700 mb-2">
              بذار شعر و ترانه پیدا کنیم!
            </h3>
            <p className="text-sm text-stone-500 max-w-md">
              روی دکمه «جستجو» بزن تا از منابع مختلف شعر و ترانه پیدا بشه، به فارسی ترجمه بشه و به کتابخانه اضافه بشه.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ---------- تب کتابخانه ----------

function LibraryTab({
  poems,
  total,
  loading,
  categories,
  filterCategory,
  setFilterCategory,
  filterType,
  setFilterType,
  filterFavorite,
  setFilterFavorite,
  hasMore,
  onLoadMore,
  onFavorite,
  onDelete,
  onRefresh,
}: any) {
  return (
    <div className="space-y-4">
      {/* فیلترها */}
      <Card className="border-rose-200/60 shadow-md bg-white/80 backdrop-blur">
        <CardContent className="pt-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-sm">
              <Filter className="w-4 h-4 text-rose-500" />
              <span className="font-medium">فیلتر:</span>
            </div>

            {/* دسته‌بندی */}
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="px-3 py-1.5 text-sm rounded-lg border border-stone-200 bg-white"
            >
              <option value="">همه موضوعات</option>
              {categories.map((c: string) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            {/* نوع */}
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-3 py-1.5 text-sm rounded-lg border border-stone-200 bg-white"
            >
              <option value="">همه انواع</option>
              <option value="lyric">🎵 ترانه</option>
              <option value="poem">📚 شعر</option>
            </select>

            {/* مورد علاقه */}
            <button
              onClick={() => setFilterFavorite(!filterFavorite)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg border transition-all ${
                filterFavorite
                  ? "bg-rose-100 border-rose-400 text-rose-800"
                  : "bg-white border-stone-200 text-stone-600"
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${filterFavorite ? "fill-rose-500 text-rose-500" : ""}`} />
              مورد علاقه
            </button>

            <div className="mr-auto flex items-center gap-2">
              <span className="text-xs text-stone-500">
                {total} مورد
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={onRefresh}
                className="h-8"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* لیست */}
      {loading && poems.length === 0 ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="border-rose-200/60">
              <CardHeader>
                <Skeleton className="h-6 w-2/3" />
                <Skeleton className="h-4 w-1/3 mt-2" />
              </CardHeader>
              <CardContent className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : poems.length === 0 ? (
        <Card className="border-dashed border-rose-300 bg-white/50">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Library className="w-12 h-12 text-rose-300 mb-3" />
            <h3 className="text-lg font-semibold text-stone-700 mb-2">
              کتابخانه خالیه
            </h3>
            <p className="text-sm text-stone-500 max-w-md">
              بریم به تب «جستجو» و چند تا شعر پیدا کنیم تا اینجا ذخیره بشن!
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="space-y-4">
            {poems.map((poem: Poem, idx: number) => (
              <PoemCard
                key={poem.id || idx}
                poem={poem}
                index={idx + 1}
                onFavorite={onFavorite}
                onDelete={onDelete}
              />
            ))}
          </div>

          {hasMore && (
            <div className="text-center pt-4">
              <Button
                onClick={onLoadMore}
                disabled={loading}
                variant="outline"
                className="border-rose-300 text-rose-700 hover:bg-rose-50"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                ) : null}
                بیشتر...
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ---------- تب آمار ----------

function StatsTab({ stats, onRefresh }: { stats: Stats | null; onRefresh: () => void }) {
  if (!stats) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-stone-500">
          <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
          در حال بارگذاری...
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-stone-800 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-rose-500" />
          آمار کتابخانه
        </h2>
        <Button variant="ghost" size="sm" onClick={onRefresh}>
          <RefreshCw className="w-4 h-4" />
        </Button>
      </div>

      {/* کارت‌های آمار */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard
          icon={<Library className="w-5 h-5" />}
          label="کل"
          value={stats.total}
          color="from-rose-500 to-pink-500"
        />
        <StatCard
          icon={<Music className="w-5 h-5" />}
          label="ترانه"
          value={stats.lyrics}
          color="from-purple-500 to-indigo-500"
        />
        <StatCard
          icon={<BookOpen className="w-5 h-5" />}
          label="شعر"
          value={stats.poems}
          color="from-amber-500 to-orange-500"
        />
        <StatCard
          icon={<Heart className="w-5 h-5" />}
          label="مورد علاقه"
          value={stats.favorites}
          color="from-rose-500 to-red-500"
        />
      </div>

      {/* دسته‌بندی‌ها */}
      {stats.categories.length > 0 && (
        <Card className="border-rose-200/60 shadow-md bg-white/80 backdrop-blur">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-rose-500" />
              دسته‌بندی موضوعی
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {stats.categories
                .sort((a, b) => b.count - a.count)
                .map((cat) => {
                  const max = Math.max(...stats.categories.map((c) => c.count));
                  const percent = (cat.count / max) * 100;
                  return (
                    <div key={cat.name} className="flex items-center gap-3">
                      <div className="w-24 text-sm text-stone-700">{cat.name}</div>
                      <div className="flex-1 bg-stone-100 rounded-full h-6 overflow-hidden">
                        <div
                          className="bg-gradient-to-l from-rose-400 to-purple-500 h-full rounded-full flex items-center justify-end pr-2 text-white text-xs font-medium"
                          style={{ width: `${percent}%` }}
                        >
                          {cat.count}
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* زبان‌ها */}
      {stats.languages.length > 0 && (
        <Card className="border-rose-200/60 shadow-md bg-white/80 backdrop-blur">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Globe className="w-4 h-4 text-rose-500" />
              زبان‌ها
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {stats.languages.map((lang) => (
                <Badge
                  key={lang.code}
                  variant="secondary"
                  className="text-sm py-1.5"
                >
                  {LANG_FLAGS[lang.code] || "🌐"} {LANG_NAMES[lang.code] || lang.code}: {lang.count}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* لاگ‌های اخیر */}
      {stats.recentLogs.length > 0 && (
        <Card className="border-rose-200/60 shadow-md bg-white/80 backdrop-blur">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="w-4 h-4 text-rose-500" />
              جستجوهای خودکار اخیر
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              {stats.recentLogs.slice(0, 5).map((log, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-2 rounded-lg bg-stone-50"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        log.success ? "bg-emerald-500" : "bg-rose-500"
                      }`}
                    />
                    <span className="text-stone-600">
                      {new Date(log.runAt).toLocaleString("fa-IR")}
                    </span>
                  </div>
                  <div className="text-stone-500 text-xs">
                    {log.found} پیدا شد، {log.newItems} جدید
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Backup و Restore */}
      <Card className="border-rose-200/60 shadow-md bg-white/80 backdrop-blur">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-rose-500" />
            پشتیبان‌گیری (Backup)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-stone-600 mb-3">
            از کتابخانه‌ت خروجی بگیر تا برای همیشه نگه داشتی. اگه یه روز خواستی
            منتقل کنی به یه سرور دیگه، از این فایل استفاده کن.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                window.open("/api/backup", "_blank");
                toast.success("دریافت فایل backup شروع شد");
              }}
              className="bg-gradient-to-l from-rose-500 to-purple-600 text-white"
              size="sm"
            >
              <Download className="w-4 h-4 ml-1" />
              دریافت فایل پشتیبان
            </Button>
            <label className="cursor-pointer">
              <input
                type="file"
                accept=".json"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const text = await file.text();
                    const data = JSON.parse(text);
                    const resp = await fetch("/api/restore", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify(data),
                    });
                    const result = await resp.json();
                    if (result.success) {
                      toast.success(
                        `${result.restored} شعر بازگردانده شد، ${result.skipped} تا تکراری`
                      );
                      onRefresh();
                    } else {
                      toast.error("خطا در بازگردانی");
                    }
                  } catch (err) {
                    toast.error("فایل نامعتبره");
                  }
                }}
              />
              <span className="inline-flex items-center gap-1 px-3 py-1.5 text-sm rounded-lg border border-rose-300 text-rose-700 hover:bg-rose-50 cursor-pointer">
                <Upload className="w-4 h-4 ml-1" />
                بازگردانی از فایل
              </span>
            </label>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  color: string;
}) {
  return (
    <Card className="border-rose-200/60 shadow-md bg-white/80 backdrop-blur">
      <CardContent className="pt-4">
        <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${color} flex items-center justify-center text-white mb-2`}>
          {icon}
        </div>
        <div className="text-2xl font-bold text-stone-800">{value.toLocaleString("fa-IR")}</div>
        <div className="text-xs text-stone-500">{label}</div>
      </CardContent>
    </Card>
  );
}

// ---------- کارت شعر ----------

function PoemCard({
  poem,
  index,
  onFavorite,
  onDelete,
}: {
  poem: Poem;
  index: number;
  onFavorite: (id: string, current: boolean) => void;
  onDelete: (id: string) => void;
}) {
  const [showOriginal, setShowOriginal] = useState(false);

  const flag = LANG_FLAGS[poem.language] || "🌐";
  const langName = LANG_NAMES[poem.language] || poem.language;
  const isLyric = poem.type === "lyric";

  return (
    <Card className="border-rose-200/60 shadow-md hover:shadow-lg transition-shadow bg-white/90 backdrop-blur overflow-hidden">
      <div className={`h-1 ${isLyric ? "bg-gradient-to-l from-purple-500 to-indigo-500" : "bg-gradient-to-l from-amber-500 to-orange-500"}`} />

      <CardHeader className="pb-3">
        <div className="flex items-start gap-3">
          <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm shadow-md text-white ${
            isLyric
              ? "bg-gradient-to-br from-purple-500 to-indigo-600"
              : "bg-gradient-to-br from-amber-500 to-orange-600"
          }`}>
            {isLyric ? <Music className="w-4 h-4" /> : index}
          </div>
          <div className="flex-1 min-w-0">
            <CardTitle className="text-stone-800 text-base sm:text-lg leading-tight mb-1 break-words">
              {poem.title}
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-stone-500">
              <span>✍️ {poem.author}</span>
              <span className="text-stone-300">|</span>
              <Badge variant="secondary" className="text-xs">
                {flag} {langName}
              </Badge>
              {isLyric && (
                <Badge className="text-xs bg-purple-100 text-purple-700 hover:bg-purple-100">
                  <Music className="w-3 h-3 ml-1" />
                  ترانه
                </Badge>
              )}
              {poem.album && (
                <Badge variant="outline" className="text-xs">
                  💿 {poem.album}
                </Badge>
              )}
              {poem.category && (
                <Badge className="text-xs bg-rose-100 text-rose-700 hover:bg-rose-100">
                  {poem.category}
                </Badge>
              )}
            </div>
          </div>

          {/* دکمه‌های عملیاتی */}
          <div className="flex gap-1">
            <button
              onClick={() => onFavorite(poem.id, poem.favorite)}
              className={`p-2 rounded-lg transition-colors ${
                poem.favorite
                  ? "text-rose-500 hover:bg-rose-50"
                  : "text-stone-300 hover:bg-stone-50"
              }`}
              title="مورد علاقه"
            >
              <Heart className={`w-4 h-4 ${poem.favorite ? "fill-rose-500" : ""}`} />
            </button>
            {onDelete && (
              <button
                onClick={() => onDelete(poem.id)}
                className="p-2 rounded-lg text-stone-300 hover:text-rose-500 hover:bg-rose-50 transition-colors"
                title="حذف"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {/* ترجمه فارسی */}
        <div className="mb-4">
          <div className="text-xs font-medium text-rose-700 mb-2 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            ترجمه فارسی شاعرانه
          </div>
          <div className="bg-gradient-to-br from-rose-50/50 to-purple-50/30 rounded-lg p-4 border border-rose-100">
            <div className="font-persian text-stone-800 leading-loose space-y-1">
              {poem.translation && poem.translation.length > 0 ? (
                poem.translation.map((line, i) => (
                  <p key={i} className="text-right">
                    {line}
                  </p>
                ))
              ) : (
                <p className="text-stone-400 italic">ترجمه موجود نیست</p>
              )}
            </div>
          </div>
        </div>

        {/* دکمه نمایش متن اصلی */}
        <button
          onClick={() => setShowOriginal(!showOriginal)}
          className="text-xs font-medium text-stone-600 hover:text-rose-700 transition-colors flex items-center gap-1.5 mb-2 px-3 py-1.5 rounded-lg bg-stone-50 hover:bg-rose-50 border border-stone-200 hover:border-rose-200"
        >
          <BookOpen className="w-3.5 h-3.5" />
          {showOriginal ? "🙈 مخفی کردن متن اصلی" : "📖 نمایش متن اصلی"}
          <span className="text-stone-400">
            ({langName})
          </span>
        </button>

        {/* متن اصلی */}
        {showOriginal && (
          <div className="bg-stone-50 rounded-lg p-4 border border-stone-200">
            <div
              className="font-serif text-stone-700 leading-relaxed space-y-0.5"
              dir={poem.language === "ar" || poem.language === "fa" ? "rtl" : "ltr"}
            >
              {poem.originalLines.map((line, i) => (
                <p
                  key={i}
                  className={
                    poem.language === "ar" || poem.language === "fa"
                      ? "text-right"
                      : "text-left"
                  }
                >
                  {line || "\u00A0"}
                </p>
              ))}
            </div>
          </div>
        )}

        {/* منبع */}
        {poem.sourceUrl && (
          <div className="mt-3 pt-3 border-t border-stone-100 text-xs text-stone-400 flex items-center gap-1">
            <span>منبع:</span>
            <a
              href={poem.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-rose-600 hover:text-rose-700 inline-flex items-center gap-0.5"
            >
              {poem.source}
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
