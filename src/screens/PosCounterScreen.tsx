import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePos } from '../context/PosContext';
import { ProductCard } from '../components/pos/ProductCard';
import { CashMemoBill } from '../components/pos/CashMemoBill';
import { WeightEntryModal } from '../components/pos/WeightEntryModal';
import { ReceiptPrintModal } from '../components/pos/ReceiptPrintModal';
import { CashDrawerOpeningModal } from '../components/pos/CashDrawerOpeningModal';
import { ManageFilterTagsModal } from '../components/common/ManageFilterTagsModal';
import { Search, Filter, Banknote, AlertTriangle, PlayCircle, Plus, PackagePlus, Check, SlidersHorizontal } from 'lucide-react';
import { RouteName } from '../routes/RouteName';
import { matchesFilterTag } from '../utils/categories';

type PosSortMode = 'most_used' | 'in_stock_only' | 'low_stock' | 'price_asc' | 'price_desc' | 'name_asc';

export const PosCounterScreen: React.FC = () => {
  const navigate = useNavigate();
  const {
    products,
    memos,
    filterTags,
    cart,
    language,
    isDrawerOpen,
    isDayClosed,
    openingFloat,
    isPreviousSessionUnclosed,
    setIsUnclosedModalOpen,
    setIsOpeningModalOpen,
    startNewDay,
    isProductsLoading
  } = usePos();

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortMode, setSortMode] = useState<PosSortMode>('most_used');
  const [isFilterOpen, setIsFilterOpen] = useState<boolean>(false);
  const [isManageTagsOpen, setIsManageTagsOpen] = useState<boolean>(false);
  const filterDropdownRef = useRef<HTMLDivElement | null>(null);
  const [mobileTab, setMobileTab] = useState<'catalog' | 'bill'>('catalog');

  useEffect(() => {
    if (selectedCategory !== 'All' && !filterTags.some((t) => t.id === selectedCategory)) {
      setSelectedCategory('All');
    }
  }, [filterTags, selectedCategory]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (filterDropdownRef.current && !filterDropdownRef.current.contains(e.target as Node)) {
        setIsFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const cartCount = cart.length;
  const cartTotal = cart.reduce((sum, item) => sum + item.subtotal, 0);

  // Automatically prompt only if an unclosed session from a past day is detected
  useEffect(() => {
    if (isPreviousSessionUnclosed) {
      setIsUnclosedModalOpen(true);
      setIsOpeningModalOpen(false);
    } else if (isDayClosed) {
      startNewDay();
    }
  }, [isPreviousSessionUnclosed, isDayClosed]);

  const categories = [
    { id: 'All', en: 'All Items', ur: 'سب اشیاء' },
    ...filterTags
  ];

  // Compute how frequently each product appears across all recorded memos (plus recency tie-breaker)
  const salesFrequencyMap = useMemo(() => {
    const byId = new Map<string, { count: number; latestIndex: number }>();
    const byName = new Map<string, { count: number; latestIndex: number }>();

    memos.forEach((memo, memoIdx) => {
      const seenKeysInMemo = new Set<string>();
      for (const item of memo.items || []) {
        const prodId = item.product?.id;
        const prodName = item.product?.name?.trim().toLowerCase();

        if (prodId && !seenKeysInMemo.has(`id:${prodId}`)) {
          seenKeysInMemo.add(`id:${prodId}`);
          const prev = byId.get(prodId);
          if (prev) {
            prev.count += 1;
            if (memoIdx < prev.latestIndex) prev.latestIndex = memoIdx;
          } else {
            byId.set(prodId, { count: 1, latestIndex: memoIdx });
          }
        }

        if (prodName && !seenKeysInMemo.has(`name:${prodName}`)) {
          seenKeysInMemo.add(`name:${prodName}`);
          const prev = byName.get(prodName);
          if (prev) {
            prev.count += 1;
            if (memoIdx < prev.latestIndex) prev.latestIndex = memoIdx;
          } else {
            byName.set(prodName, { count: 1, latestIndex: memoIdx });
          }
        }
      }
    });

    return { byId, byName };
  }, [memos]);

  const activeCatTag = filterTags.find((t) => t.id === selectedCategory);

  const filteredProducts = useMemo(() => {
    const filtered = products.filter((p) => {
      let matchesCat = true;
      if (selectedCategory !== 'All' && activeCatTag) {
        matchesCat = matchesFilterTag(
          activeCatTag,
          {
            category: p.category,
            name: p.name,
            urduName: p.urduName,
            brand: p.brand,
            badgeLabel: p.badgeLabel
          },
          filterTags
        );
      }

      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.urduName.includes(q) ||
        p.shortcut.toLowerCase().includes(q) ||
        p.badgeLabel.toLowerCase().includes(q) ||
        (p.brand && p.brand.toLowerCase().includes(q)) ||
        p.binLocation.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);

      if (!matchesCat || !matchesSearch) return false;

      if (sortMode === 'in_stock_only') {
        return (p.availableKg ?? 0) > 0;
      }
      if (sortMode === 'low_stock') {
        const threshold = p.minStockThreshold !== undefined ? p.minStockThreshold : 20;
        return (p.availableKg ?? 0) > 0 && (p.availableKg ?? 0) <= threshold;
      }

      return true;
    });

    const getUsageStat = (p: (typeof products)[number]) => {
      const idStat = salesFrequencyMap.byId.get(p.id);
      const nameStat = p.name ? salesFrequencyMap.byName.get(p.name.trim().toLowerCase()) : undefined;
      if (idStat && nameStat) {
        return {
          count: Math.max(idStat.count, nameStat.count),
          latestIndex: Math.min(idStat.latestIndex, nameStat.latestIndex)
        };
      }
      return idStat || nameStat || { count: 0, latestIndex: Number.MAX_SAFE_INTEGER };
    };

    return [...filtered].sort((a, b) => {
      // Always place In-Stock items at the top and Out-of-Stock (0 KG) at the bottom
      const aInStock = (a.availableKg ?? 0) > 0 ? 1 : 0;
      const bInStock = (b.availableKg ?? 0) > 0 ? 1 : 0;
      if (aInStock !== bInStock) return bInStock - aInStock;

      if (sortMode === 'low_stock') {
        return (a.availableKg ?? 0) - (b.availableKg ?? 0);
      }
      if (sortMode === 'price_asc') {
        return a.ratePerKg - b.ratePerKg;
      }
      if (sortMode === 'price_desc') {
        return b.ratePerKg - a.ratePerKg;
      }
      if (sortMode === 'name_asc') {
        return a.name.localeCompare(b.name);
      }

      // Default ('most_used' & 'in_stock_only'): most frequently sold items first, then most recent
      const statA = getUsageStat(a);
      const statB = getUsageStat(b);
      if (statB.count !== statA.count) return statB.count - statA.count;
      if (statA.latestIndex !== statB.latestIndex) return statA.latestIndex - statB.latestIndex;
      return a.name.localeCompare(b.name);
    });
  }, [products, selectedCategory, activeCatTag, filterTags, searchQuery, sortMode, salesFrequencyMap]);

  const filterOptions: { id: PosSortMode; en: string; ur: string }[] = [
    { id: 'most_used', en: 'Most Used (In Stock First)', ur: 'سب سے زیادہ بکنے والی (سٹاک کے ساتھ)' },
    { id: 'in_stock_only', en: 'In Stock Only (Most Used)', ur: 'صرف دستیاب سٹاک' },
    { id: 'low_stock', en: 'Low Stock Alert', ur: 'کم سٹاک والی اشیاء' },
    { id: 'price_asc', en: 'Price: Low to High', ur: 'کم قیمت سے زیادہ' },
    { id: 'price_desc', en: 'Price: High to Low', ur: 'زیادہ قیمت سے کم' },
    { id: 'name_asc', en: 'Name: A–Z', ur: 'نام کے لحاظ سے (A-Z)' }
  ];

  return (
    <div className="h-full flex flex-col space-y-2 overflow-hidden">
      {/* Mobile Top Segmented View Switch (Only visible on < lg screens) */}
      <div className="lg:hidden flex items-center bg-slate-200/90 p-1 rounded-xl gap-1 shrink-0">
        <button
          type="button"
          onClick={() => setMobileTab('catalog')}
          className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            mobileTab === 'catalog'
              ? 'bg-emerald-800 text-white shadow-xs'
              : 'text-slate-700 hover:bg-slate-300/60'
          }`}
        >
          <span>{language === 'ur' ? 'اشیاء کی لسٹ' : 'Products'}</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/20 font-mono-num">
            {filteredProducts.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMobileTab('bill')}
          className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            mobileTab === 'bill'
              ? 'bg-emerald-800 text-white shadow-xs'
              : 'text-slate-700 hover:bg-slate-300/60'
          }`}
        >
          <span>{language === 'ur' ? 'کیش میمو بل' : 'Current Bill'}</span>
          {cartCount > 0 && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black font-mono-num animate-pulse">
              {cartCount} • PKR {cartTotal.toLocaleString()}
            </span>
          )}
        </button>
      </div>

      {/* Main 2-Column POS Layout */}
      <div className="flex-1 flex gap-2.5 min-h-0 overflow-hidden items-stretch">
        {/* Left Column: Catalog */}
        <div className={`flex-1 min-w-0 flex flex-col h-full space-y-2 overflow-hidden ${
          mobileTab === 'bill' ? 'hidden lg:flex' : 'flex'
        }`}>
          {/* Search & Category Filter Chips */}
          <div className="shrink-0 bg-white border border-slate-200 rounded-lg p-2 shadow-2xs space-y-1.5">
            <div className="flex items-center space-x-2">
              <div className="relative flex-1 group">
                <input
                  type="text"
                  placeholder={
                    language === 'ur'
                      ? 'یہاں چاول، دال، مصالحہ یا SKU تلاش کریں...'
                      : 'Search grain, daal, spices, SKU or barcode here...'
                  }
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-emerald-50/70 hover:bg-emerald-50 border-2 border-emerald-400/80 focus:border-emerald-700 focus:bg-white rounded-lg text-xs font-semibold text-slate-900 placeholder-emerald-800/60 shadow-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20 transition-all"
                />
                <Search className="w-4 h-4 text-emerald-700 absolute left-3 top-2.5 pointer-events-none group-focus-within:text-emerald-800 group-focus-within:scale-110 transition-all" />
              </div>
              <div className="relative" ref={filterDropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsFilterOpen((prev) => !prev)}
                  className={`flex items-center space-x-1.5 px-3.5 py-2 font-bold rounded-lg border text-xs transition-all shadow-2xs cursor-pointer ${
                    sortMode !== 'most_used'
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-400'
                      : 'bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-900 border-slate-300 hover:border-emerald-300'
                  }`}
                >
                  <Filter className="w-3.5 h-3.5 text-emerald-700" />
                  <span>{language === 'ur' ? 'فلٹر' : 'Filter'}</span>
                </button>

                {isFilterOpen && (
                  <div className="absolute right-0 mt-1.5 w-60 bg-white border border-slate-200 rounded-xl shadow-xl z-40 py-1.5 overflow-hidden">
                    <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100">
                      {language === 'ur' ? 'ترتیب اور فلٹر' : 'Sort & Stock Filter'}
                    </div>
                    {filterOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSortMode(opt.id);
                          setIsFilterOpen(false);
                        }}
                        className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                          sortMode === opt.id
                            ? 'bg-emerald-50 text-emerald-900 font-bold'
                            : 'text-slate-700 hover:bg-slate-50 font-medium'
                        }`}
                      >
                        <span>{opt[language]}</span>
                        {sortMode === opt.id && <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Cash Drawer Opening Button */}
              <button
                type="button"
                onClick={() => setIsOpeningModalOpen(true)}
                className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg border text-xs font-bold font-mono-num transition-all shadow-2xs cursor-pointer shrink-0 ${
                  isDrawerOpen
                    ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-300'
                    : 'bg-amber-100 hover:bg-amber-200 text-amber-900 border-amber-300 animate-pulse'
                }`}
                title={language === 'ur' ? 'گلے کا اوپننگ کیش درج یا تبدیل کریں' : 'Click to view or edit Opening Cash Float'}
              >
                <Banknote className="w-3.5 h-3.5 text-emerald-700" />
                <span className="font-sans text-[11px] text-slate-600">
                  {language === 'ur' ? 'گلہ:' : 'Ghala:'}
                </span>
                <span>
                  {isDrawerOpen
                    ? `PKR ${openingFloat.toLocaleString()}`
                    : (language === 'ur' ? 'اوپن کریں' : 'Open')}
                </span>
              </button>
            </div>

            {/* Categories Horizontal Scroll Chips + Manage Tags Button */}
            <div className="flex items-center gap-1.5">
              <div className="flex-1 flex items-center space-x-1.5 overflow-x-auto pb-0.5 scrollbar-thin">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3 py-1 rounded-md text-[11px] font-bold transition-all whitespace-nowrap cursor-pointer ${
                      language === 'ur' ? 'font-urdu font-semibold' : ''
                    } ${
                      selectedCategory === cat.id
                        ? 'bg-emerald-800 text-white shadow-2xs'
                        : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    {cat[language]}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setIsManageTagsOpen(true)}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-bold cursor-pointer transition-colors"
                title={language === 'ur' ? 'فلٹر ٹیگز شامل، ترمیم یا حذف کریں' : 'Add, edit or delete filter tags'}
              >
                <SlidersHorizontal className="w-3 h-3 text-emerald-700" />
                <span>{language === 'ur' ? 'ٹیگز' : 'Tags'}</span>
              </button>
            </div>
          </div>

          {/* Drawer Closed Banner */}
          {!isDrawerOpen && (
            <div
              onClick={() => setIsOpeningModalOpen(true)}
              className="shrink-0 bg-amber-50 border border-amber-300 hover:bg-amber-100/80 rounded-xl px-3 py-2 flex items-center justify-between text-amber-900 cursor-pointer transition-colors"
            >
              <div className="flex items-center space-x-2">
                <Banknote className="w-4 h-4 text-amber-700 shrink-0" />
                <span className="font-bold text-xs">
                  {language === 'ur'
                    ? 'کاؤنٹر گلہ ابھی اوپن نہیں ہوا • صبح کا اوپننگ کیش درج کرنے کے لیے یہاں کلک کریں'
                    : 'Cash Drawer is not opened yet • Click here to enter starting morning cash'}
                </span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsOpeningModalOpen(true);
                }}
                className="px-2.5 py-1 bg-amber-700 hover:bg-amber-800 text-white font-bold text-[10px] rounded-lg cursor-pointer"
              >
                {language === 'ur' ? 'اوپن کریں' : 'Open Drawer'}
              </button>
            </div>
          )}

          {/* Product Cards Grid: ONLY THIS CONTAINER SCROLLS! ("mid wala card khali scrol hona chahya") */}
          <div className="flex-1 min-h-0 overflow-y-auto pr-1">
            {isProductsLoading && products.length === 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 gap-2 auto-rows-max pb-1">
                {Array.from({ length: 15 }).map((_, i) => (
                  <div
                    key={i}
                    className="bg-white rounded-xl border border-slate-200 p-2.5 flex flex-col justify-between h-[155px] animate-pulse"
                  >
                    <div className="flex items-start justify-between">
                      <div className="w-12 h-12 bg-slate-100 rounded-lg" />
                      <div className="w-10 h-4 bg-slate-100 rounded-md" />
                    </div>
                    <div className="space-y-1.5 my-2">
                      <div className="w-3/4 h-3 bg-slate-100 rounded" />
                      <div className="w-1/2 h-2.5 bg-slate-100 rounded" />
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                      <div className="w-14 h-4 bg-slate-100 rounded" />
                      <div className="w-12 h-4 bg-slate-100 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 gap-2 auto-rows-max pb-1">
                  {filteredProducts.map((prod) => (
                    <ProductCard key={prod.id} product={prod} />
                  ))}
                </div>
                {filteredProducts.length === 0 && (
                  <div className="py-12 text-center text-slate-400">
                    <p className="font-bold text-xs">
                      {language === 'ur' ? 'کوئی پروڈکٹ نہیں ملا' : 'No products found matching filter.'}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {language === 'ur' ? 'فلٹر یا تلاش کے الفاظ تبدیل کریں' : 'Change search keyword or category filter.'}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Floating Mobile Cart Banner when items in cart (Only visible on mobile in catalog mode) */}
          {cartCount > 0 && (
            <button
              type="button"
              onClick={() => setMobileTab('bill')}
              className="lg:hidden shrink-0 bg-emerald-800 hover:bg-emerald-900 active:scale-98 text-white p-2.5 rounded-xl shadow-lg flex items-center justify-between font-bold text-xs cursor-pointer transition-all"
            >
              <div className="flex items-center gap-2">
                <span className="bg-amber-400 text-slate-950 px-2 py-0.5 rounded-full text-[10px] font-black font-mono-num">
                  {cartCount} {language === 'ur' ? 'آئٹم' : 'Items'}
                </span>
                <span>{language === 'ur' ? 'بل اور وصولی دیکھیں' : 'View Bill & Checkout'}</span>
              </div>
              <span className="font-mono-num font-black text-amber-300">
                PKR {cartTotal.toLocaleString()} →
              </span>
            </button>
          )}
        </div>

        {/* Right Column: Cash Memo & Checkout */}
        <div className={`w-full lg:w-[325px] 2xl:w-[350px] shrink-0 h-full min-h-0 flex flex-col overflow-hidden ${
          mobileTab === 'catalog' ? 'hidden lg:flex' : 'flex'
        }`}>
          {/* Mobile Back to Products Button */}
          <div className="lg:hidden shrink-0 mb-1.5 flex items-center justify-between bg-white border border-slate-200 rounded-lg p-2 shadow-2xs">
            <button
              type="button"
              onClick={() => setMobileTab('catalog')}
              className="text-xs font-bold text-emerald-800 hover:text-emerald-900 flex items-center gap-1 cursor-pointer"
            >
              <span>←</span>
              <span>{language === 'ur' ? 'اشیاء کی لسٹ پر واپس جائیں' : 'Back to Product Catalog'}</span>
            </button>
            <span className="text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
              {cartCount} {language === 'ur' ? 'آئٹمز' : 'items'}
            </span>
          </div>

          <CashMemoBill />
        </div>
      </div>

      {/* Popups / Modals */}
      <WeightEntryModal />
      <ReceiptPrintModal />
      <CashDrawerOpeningModal />
      <ManageFilterTagsModal
        isOpen={isManageTagsOpen}
        onClose={() => setIsManageTagsOpen(false)}
      />
    </div>
  );
};
