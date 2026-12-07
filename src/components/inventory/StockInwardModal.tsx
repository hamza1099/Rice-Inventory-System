import React, { useState, useEffect, useMemo, useRef } from 'react';
import type { InventoryItem } from '../../types';
import {
  X,
  PackagePlus,
  ArrowDownToLine,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  BadgePercent,
  Calculator,
  Layers,
  Search,
  ChevronDown,
  Check
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { notifySuccess, notifyWarning } from '../../utils/toast';
import { DEFAULT_RICE_IMAGE, SVG_RICE_FALLBACK } from '../../utils/productImages';
import { NumberInput } from '../common/NumberInput';

interface StockInwardModalProps {
  isOpen: boolean;
  item: InventoryItem | null;
  onClose: () => void;
}

export const StockInwardModal: React.FC<StockInwardModalProps> = ({
  isOpen,
  item: initialItem,
  onClose
}) => {
  const { inventory, addStockInward, language } = usePos();
  const isUr = language === 'ur';
  const [selectedItemId, setSelectedItemId] = useState<string>('');

  const [bags, setBags] = useState<number>(0);
  const [weightPerBag, setWeightPerBag] = useState<number>(25);

  // Inward Purchase Cost state
  const [costMode, setCostMode] = useState<'bag' | 'kg'>('bag');
  const [inwardCostPerBag, setInwardCostPerBag] = useState<number>(0);
  const [inwardCostPerKg, setInwardCostPerKg] = useState<number>(0);

  // Selling rate adjustment
  const [sellingRatePerBag, setSellingRatePerBag] = useState<number>(0);
  const [sellingRatePerKg, setSellingRatePerKg] = useState<number>(0);
  const [isSellingRateModified, setIsSellingRateModified] = useState<boolean>(false);

  const [sourceMandi, setSourceMandi] = useState<string>('');
  const [lotNote, setLotNote] = useState<string>('');

  // Searchable variety dropdown state
  const [isVarietyDropdownOpen, setIsVarietyDropdownOpen] = useState<boolean>(false);
  const [varietySearch, setVarietySearch] = useState<string>('');
  const [highlightedIndex, setHighlightedIndex] = useState<number>(0);
  const varietyDropdownRef = useRef<HTMLDivElement | null>(null);
  const varietySearchInputRef = useRef<HTMLInputElement | null>(null);

  // Initialize or reset selectedItemId when modal opens or initialItem changes
  useEffect(() => {
    if (isOpen) {
      setBags(0);
      setVarietySearch('');
      setIsVarietyDropdownOpen(false);
      setHighlightedIndex(0);
      if (initialItem) {
        setSelectedItemId(initialItem.id);
      } else {
        setSelectedItemId('');
      }
    }
  }, [isOpen, initialItem]);

  useEffect(() => {
    if (!isVarietyDropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (varietyDropdownRef.current && !varietyDropdownRef.current.contains(e.target as Node)) {
        setIsVarietyDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isVarietyDropdownOpen]);

  useEffect(() => {
    if (isVarietyDropdownOpen) {
      setHighlightedIndex(0);
      const timer = setTimeout(() => {
        varietySearchInputRef.current?.focus();
      }, 10);
      return () => clearTimeout(timer);
    }
  }, [isVarietyDropdownOpen]);

  const filteredVarieties = useMemo(() => {
    const q = varietySearch.trim().toLowerCase();
    if (!q) return inventory;
    const tokens = q.split(/\s+/).filter(Boolean);
    return inventory.filter((inv) => {
      const haystack = [
        inv.varietyName,
        inv.urduName,
        inv.category,
        inv.sku,
        inv.packagingStandard
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return tokens.every((tok) => haystack.includes(tok));
    });
  }, [inventory, varietySearch]);

  const formatOptionLabel = (inv: InventoryItem) => {
    const isInvLoose =
      inv.packagingStandard?.includes('Loose') ||
      inv.packagingStandard?.includes('Minor') ||
      inv.packagingStandard === 'loose_minor';
    const stockDesc = isInvLoose
      ? `${inv.physicalStockKg < 1 ? `${Math.round(inv.physicalStockKg * 1000)}g` : `${inv.physicalStockKg} kg`} ${isUr ? 'کھلا' : 'Loose'}`
      : `${inv.physicalStockKg.toLocaleString()} ${inv.unitType === 'piece' ? (isUr ? 'دانے' : 'pcs') : inv.unitType === 'liter' ? (isUr ? 'لیٹر' : 'L') : (isUr ? 'کلو' : 'kg')} (${inv.bagsCount} ${isUr ? 'بوری' : 'bags'})`;
    return isUr
      ? `${inv.urduName || inv.varietyName} • سٹاک: ${stockDesc} • سابقہ لاگت: PKR ${inv.costPerKg}/کلو`
      : `${inv.varietyName} • Stock: ${stockDesc} • Prev Cost: PKR ${inv.costPerKg}/kg`;
  };

  const handleSelectVariety = (invId: string) => {
    setSelectedItemId(invId);
    setIsVarietyDropdownOpen(false);
    setVarietySearch('');
  };

  const activeItem = inventory.find((i) => i.id === selectedItemId) || null;
  const isMinorLoose = Boolean(
    activeItem &&
    (activeItem.packagingStandard?.includes('Loose') ||
      activeItem.packagingStandard?.includes('Minor') ||
      activeItem.packagingStandard === 'loose_minor' ||
      activeItem.bagTypeLabel?.includes('Loose') ||
      activeItem.bagTypeLabel?.includes('کھلا'))
  );

  // Whenever active item or weight per bag changes, re-sync values
  useEffect(() => {
    if (activeItem) {
      const isLoose =
        activeItem.packagingStandard?.includes('Loose') ||
        activeItem.packagingStandard?.includes('Minor') ||
        activeItem.packagingStandard === 'loose_minor';

      const bagWeight = isLoose
        ? 1
        : (activeItem.unitsPerPack ||
          (activeItem.packagingStandard.includes('25 kg')
            ? 25
            : activeItem.packagingStandard.includes('40 kg')
            ? 40
            : 50));
      setWeightPerBag(bagWeight);
      if (isLoose) setCostMode('kg');

      const bagCost = Math.round(activeItem.costPerKg * bagWeight);
      setInwardCostPerBag(bagCost);
      setInwardCostPerKg(activeItem.costPerKg);

      const bagSell = Math.round(activeItem.counterRatePerKg * bagWeight);
      setSellingRatePerBag(bagSell);
      setSellingRatePerKg(activeItem.counterRatePerKg);
      setIsSellingRateModified(false);
    }
  }, [selectedItemId]);

  if (!isOpen) return null;

  // Handle Cost Inputs Sync
  const handleCostPerBagChange = (val: number) => {
    setInwardCostPerBag(val);
    if (weightPerBag > 0) {
      setInwardCostPerKg(Math.round((val / weightPerBag) * 100) / 100);
    }
  };

  const handleCostPerKgChange = (val: number) => {
    setInwardCostPerKg(val);
    setInwardCostPerBag(Math.round(val * weightPerBag));
  };

  // Handle Selling Rate Inputs Sync
  const handleSellingRatePerBagChange = (val: number) => {
    setSellingRatePerBag(val);
    setIsSellingRateModified(true);
    if (weightPerBag > 0) {
      setSellingRatePerKg(Math.round((val / weightPerBag) * 100) / 100);
    }
  };

  const handleSellingRatePerKgChange = (val: number) => {
    setSellingRatePerKg(val);
    setIsSellingRateModified(true);
    setSellingRatePerBag(Math.round(val * weightPerBag));
  };

  const totalInwardKg = bags * weightPerBag;
  const totalInwardAmount = bags * inwardCostPerBag;

  // Calculations for Old Stock vs New Inward Stock & Profit Differentiation
  const oldStockKg = activeItem ? activeItem.physicalStockKg : 0;
  const oldStockBags = activeItem ? activeItem.bagsCount : 0;
  const oldCostPerKg = activeItem ? activeItem.costPerKg : 0;
  const oldCostPerBag = Math.round(oldCostPerKg * weightPerBag);
  const oldTotalValue = oldStockKg * oldCostPerKg;

  // Cost Difference
  const costDiffPerBag = inwardCostPerBag - oldCostPerBag;
  const costDiffPerKg = inwardCostPerKg - oldCostPerKg;
  const costPercentDiff = oldCostPerBag > 0 ? (costDiffPerBag / oldCostPerBag) * 100 : 0;

  // Weighted Average Cost (WAC)
  const totalCombinedKg = oldStockKg + totalInwardKg;
  const totalCombinedBags = oldStockBags + bags;
  const totalCombinedValuation = oldTotalValue + totalInwardAmount;
  const weightedAvgCostPerKg =
    totalCombinedKg > 0 ? totalCombinedValuation / totalCombinedKg : inwardCostPerKg;
  const weightedAvgCostPerBag = weightedAvgCostPerKg * weightPerBag;

  // Profit Margins based on the current/updated Counter Selling Rate
  const profitOldPerBag = sellingRatePerBag - oldCostPerBag;
  const profitOldPerKg = sellingRatePerKg - oldCostPerKg;
  const profitOldMarginPct = oldCostPerBag > 0 ? (profitOldPerBag / oldCostPerBag) * 100 : 0;

  const profitNewPerBag = sellingRatePerBag - inwardCostPerBag;
  const profitNewPerKg = sellingRatePerKg - inwardCostPerKg;
  const profitNewMarginPct = inwardCostPerBag > 0 ? (profitNewPerBag / inwardCostPerBag) * 100 : 0;

  const profitDifferencePerBag = profitNewPerBag - profitOldPerBag;

  const profitBlendedPerBag = sellingRatePerBag - weightedAvgCostPerBag;
  const profitBlendedMarginPct =
    weightedAvgCostPerBag > 0 ? (profitBlendedPerBag / weightedAvgCostPerBag) * 100 : 0;

  const handleConfirm = () => {
    if (!activeItem) {
      notifyWarning(isUr ? 'پہلے چاول کی جنس منتخب کریں' : 'Please select a rice variety first');
      return;
    }
    if (bags <= 0) {
      notifyWarning(isUr ? 'تعداد بوری درج کریں' : 'Please enter a valid number of bags');
      return;
    }
    if (inwardCostPerKg <= 0) {
      notifyWarning(isUr ? 'خریداری ریٹ درج کریں' : 'Please enter a valid purchase cost');
      return;
    }

    addStockInward(
      activeItem.id,
      totalInwardKg,
      bags,
      inwardCostPerKg,
      isSellingRateModified ? sellingRatePerKg : undefined
    );

    notifySuccess(
      isUr
        ? `مال آمد محفوظ ہو گئی! ${activeItem.urduName || activeItem.varietyName} کی ${bags} بوریاں شامل ہو گئیں۔ کل بل: PKR ${totalInwardAmount.toLocaleString()}`
        : `Stock Inward Confirmed! Added ${bags} bags (${totalInwardKg.toLocaleString()} KG) of ${activeItem.varietyName}. Total Bill: PKR ${totalInwardAmount.toLocaleString()}`
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-xl w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-4 text-xs">
        {/* Modal Header */}
        <div className="bg-emerald-800 text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ArrowDownToLine className="w-5 h-5 text-emerald-200" />
            <div>
              <h3 className="font-bold text-sm">
                {isUr ? 'آمد گودام اور لاگت کا حساب' : 'New Stock Inward & Cost Accounting'}
              </h3>
              <p className="text-[11px] text-emerald-100 font-sans">
                {activeItem ? (isUr ? (activeItem.urduName || activeItem.varietyName) : activeItem.varietyName) : (isUr ? 'آمد برائے جنس منتخب کریں' : 'Select variety for inward arrival')}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-emerald-200 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 space-y-3.5 max-h-[82vh] overflow-y-auto">
          {/* Searchable Variety Selector Combobox */}
          <div
            ref={varietyDropdownRef}
            className="bg-emerald-50/90 p-3 rounded-lg border-2 border-emerald-600 space-y-1.5 shadow-2xs relative"
          >
            <div className="flex items-center justify-between">
              <label className="text-xs font-black text-emerald-950 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-emerald-700" />
                <span>{isUr ? 'کس جنس / آئٹم کی آمد درج کرنی ہے؟:' : 'Select Variety / Item:'}</span>
              </label>
              <span className="text-[10px] font-bold text-emerald-800">
                {inventory.length} {isUr ? 'اشیاء' : 'Items'}
              </span>
            </div>

            {/* Trigger Button */}
            <button
              type="button"
              onClick={() => setIsVarietyDropdownOpen((prev) => !prev)}
              className="w-full flex items-center justify-between gap-2 text-left text-xs font-bold px-3 py-2 border-2 border-emerald-600 rounded-lg bg-white text-slate-900 shadow-2xs hover:bg-emerald-50/40 focus:outline-hidden cursor-pointer transition-colors"
            >
              <span className="truncate">
                {activeItem
                  ? formatOptionLabel(activeItem)
                  : (isUr ? '-- تلاش یا منتخب کرنے کے لیے کلک کریں --' : '-- Click to search or select item --')}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-emerald-700 shrink-0 transition-transform duration-150 ${
                  isVarietyDropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {/* Dropdown Search & Filtered Options Panel */}
            {isVarietyDropdownOpen && (
              <div className="absolute left-3 right-3 top-[calc(100%-6px)] z-40 bg-white border-2 border-emerald-600 rounded-xl shadow-2xl overflow-hidden animate-in fade-in duration-100">
                {/* Search Input Box */}
                <div className="p-2 bg-emerald-50/80 border-b border-emerald-200 flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-emerald-700 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={varietySearchInputRef}
                      type="text"
                      value={varietySearch}
                      onChange={(e) => {
                        setVarietySearch(e.target.value);
                        setHighlightedIndex(0);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          setHighlightedIndex((prev) =>
                            filteredVarieties.length > 0 ? Math.min(prev + 1, filteredVarieties.length - 1) : 0
                          );
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          setHighlightedIndex((prev) => Math.max(prev - 1, 0));
                        } else if (e.key === 'Enter') {
                          e.preventDefault();
                          const target = filteredVarieties[highlightedIndex];
                          if (target) handleSelectVariety(target.id);
                        } else if (e.key === 'Escape') {
                          e.preventDefault();
                          setIsVarietyDropdownOpen(false);
                        }
                      }}
                      placeholder={
                        isUr
                          ? 'یہاں نام لکھ کر تلاش کریں (مثلاً daal, basmati, mirch)...'
                          : 'Type name to filter (e.g. daal, basmati, mirch)...'
                      }
                      className="w-full pl-8 pr-7 py-1.5 bg-white border border-emerald-400 focus:border-emerald-700 rounded-lg text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20"
                    />
                    {varietySearch && (
                      <button
                        type="button"
                        onClick={() => {
                          setVarietySearch('');
                          varietySearchInputRef.current?.focus();
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        title={isUr ? 'صاف کریں' : 'Clear search'}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <span className="text-[10px] font-bold text-emerald-800 whitespace-nowrap px-1.5">
                    {filteredVarieties.length}/{inventory.length}
                  </span>
                </div>

                {/* Filtered Results List */}
                <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                  {filteredVarieties.length === 0 ? (
                    <div className="py-6 px-3 text-center text-slate-500 text-xs">
                      <p className="font-bold text-slate-700">
                        {isUr
                          ? `"${varietySearch}" سے ملتی جلتی کوئی جنس نہیں ملی`
                          : `No items found matching "${varietySearch}"`}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {isUr ? 'کوئی دوسرا لفظ لکھ کر تلاش کریں۔' : 'Try a different keyword or SKU.'}
                      </p>
                    </div>
                  ) : (
                    filteredVarieties.map((inv, idx) => {
                      const isSelected = inv.id === selectedItemId;
                      const isHighlighted = idx === highlightedIndex;
                      const isInvLoose =
                        inv.packagingStandard?.includes('Loose') ||
                        inv.packagingStandard?.includes('Minor') ||
                        inv.packagingStandard === 'loose_minor';
                      const stockDesc = isInvLoose
                        ? `${inv.physicalStockKg < 1 ? `${Math.round(inv.physicalStockKg * 1000)}g` : `${inv.physicalStockKg} kg`} ${isUr ? 'کھلا' : 'Loose'}`
                        : `${inv.physicalStockKg.toLocaleString()} ${inv.unitType === 'piece' ? (isUr ? 'دانے' : 'pcs') : inv.unitType === 'liter' ? (isUr ? 'لیٹر' : 'L') : (isUr ? 'کلو' : 'kg')} (${inv.bagsCount} ${isUr ? 'بوری' : 'bags'})`;

                      return (
                        <button
                          key={inv.id}
                          type="button"
                          onMouseEnter={() => setHighlightedIndex(idx)}
                          onClick={() => handleSelectVariety(inv.id)}
                          className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-100/90 text-emerald-950'
                              : isHighlighted
                              ? 'bg-emerald-50 text-slate-900'
                              : 'hover:bg-slate-50 text-slate-800'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <img
                              src={inv.imageUrl || DEFAULT_RICE_IMAGE}
                              alt={inv.varietyName}
                              className="w-7 h-7 rounded object-cover border border-slate-200 bg-white shrink-0"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = SVG_RICE_FALLBACK;
                              }}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-xs truncate">
                                  {inv.varietyName}
                                </span>
                                {inv.urduName && (
                                  <span className="urdu-text text-[11px] font-semibold text-emerald-800 truncate" dir="rtl">
                                    ({inv.urduName})
                                  </span>
                                )}
                              </div>
                              <div className="text-[10.5px] text-slate-500 font-mono-num truncate">
                                {isUr ? 'سٹاک:' : 'Stock:'} <strong className="text-slate-700">{stockDesc}</strong> • {isUr ? 'سابقہ لاگت:' : 'Prev Cost:'} PKR {inv.costPerKg}/{isUr ? 'کلو' : 'kg'}
                              </div>
                            </div>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-emerald-700 shrink-0" />}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {!activeItem ? (
            /* Empty State when no variety is selected yet */
            <div className="text-center py-10 px-4 space-y-3 bg-slate-50 rounded-lg border-2 border-dashed border-slate-300 my-2">
              <div className="w-12 h-12 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center mx-auto">
                <PackagePlus className="w-6 h-6" />
              </div>
              <h4 className="font-bold text-sm text-slate-800">
                {isUr ? 'پہلے اوپر دی گئی لسٹ سے چاول کی جنس منتخب کریں' : 'Please select a rice variety from the list above'}
              </h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                {isUr ? 'جیسے ہی آپ چاول کی جنس منتخب کریں گے، اس کا موجودہ سٹاک، سابقہ خریداری لاگت اور منافع کا موازنہ خودکار طور پر ظاہر ہو جائے گا۔' : 'Selecting a variety will load its current godown stock, historical cost, and profit comparison.'}
              </p>
            </div>
          ) : (
            /* Loaded State for Selected Variety */
            <>
              {/* Selected Variety Card with Image Preview */}
              <div className="flex items-center space-x-3 bg-slate-50 border border-slate-200 rounded-lg p-2 shadow-xs">
                <img
                  src={activeItem.imageUrl || DEFAULT_RICE_IMAGE}
                  alt={activeItem.varietyName}
                  className="w-12 h-12 rounded-lg object-cover border border-slate-200 shadow-xs bg-white shrink-0"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = SVG_RICE_FALLBACK;
                  }}
                />
                <div className="flex-1 min-w-0">
                  <span className="font-extrabold text-xs text-slate-900 block truncate">
                    {activeItem.varietyName}
                  </span>
                  <span className="urdu-text text-[11px] text-emerald-800 font-bold block !leading-none" dir="rtl">
                    {activeItem.urduName}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    SKU: {activeItem.sku} • {activeItem.packagingStandard}
                  </span>
                </div>
              </div>

              {/* Current Stock & Cost Banner */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 grid grid-cols-3 gap-2 font-mono-num">
                <div>
                  <span className="text-[10px] text-slate-500 font-sans block">
                    Current Godown Stock:
                  </span>
                  <span className="text-xs font-bold text-slate-900">
                    {oldStockKg.toLocaleString()} KG
                  </span>
                  <span className="text-[10px] text-emerald-700 block">
                    ({oldStockBags} Bori)
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 font-sans block">
                    Previous Purchase Cost:
                  </span>
                  <span className="text-xs font-black text-slate-800">
                    PKR {oldCostPerBag.toLocaleString()} / bag
                  </span>
                  <span className="text-[10px] text-slate-500 block">
                    (PKR {oldCostPerKg.toFixed(2)}/kg)
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 font-sans block">
                    Current Counter Selling:
                  </span>
                  <span className="text-xs font-black text-emerald-800">
                    PKR {activeItem.counterRatePerKg.toFixed(2)} / kg
                  </span>
                  <span className="text-[10px] text-emerald-700 block">
                    (PKR {(activeItem.counterRatePerKg * weightPerBag).toLocaleString()} / bag)
                  </span>
                </div>
              </div>

              {/* Section 1: Inward Quantity */}
              {isMinorLoose ? (
                <div className="bg-emerald-50/70 border-2 border-emerald-600 rounded-lg p-3 space-y-1.5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-bold text-emerald-950">
                      {isUr ? 'آمد مقدار (کلو گرام / گرام):' : 'Inward Quantity (KG / Grams):'}
                    </label>
                    {bags > 0 && (
                      <span className="text-xs font-black text-emerald-800 font-mono-num bg-white px-2 py-0.5 rounded border border-emerald-300">
                        {bags < 1 ? `= ${Math.round(bags * 1000)} Grams (${Math.round(bags * 1000)} گرام)` : `= ${bags} KG`}
                      </span>
                    )}
                  </div>
                  <NumberInput
                    min="0.001"
                    step="any"
                    value={bags}
                    onChange={(val) => setBags(val)}
                    className="w-full text-base font-bold font-mono-num px-3 py-1.5 border border-emerald-600 rounded bg-white focus:outline-hidden"
                    placeholder="e.g. 0.400"
                    allowDecimals={true}
                  />
                  <span className="text-[10px] text-slate-500 font-medium block">
                    {isUr
                      ? 'بغیر بوری مائنر آئٹم: مطلوبہ کلو یا گرام (مثلاً 0.400 یا 1.5) درج کریں۔'
                      : 'Loose Item (No Bags): Enter weight directly in KG (e.g. 0.400 for 400g).'}
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      {isUr ? 'تعداد بوری:' : 'Number of Bags:'}
                    </label>
                    <NumberInput
                      min="1"
                      value={bags}
                      onChange={(val) => setBags(Math.max(1, val))}
                      className="w-full text-base font-bold font-mono-num px-3 py-1.5 border border-slate-300 rounded focus:border-emerald-600 focus:outline-hidden"
                      placeholder="1"
                      allowDecimals={false}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      {isUr ? 'پیکنگ وزن (KG یا کسٹم):' : 'Bag / Pack Weight (KG):'}
                    </label>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        step="any"
                        min="0.001"
                        value={weightPerBag === 0 ? '' : weightPerBag}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0;
                          setWeightPerBag(val);
                          if (val > 0) {
                            if (costMode === 'bag') {
                              setInwardCostPerKg(Math.round((inwardCostPerBag / val) * 100) / 100);
                            } else {
                              setInwardCostPerBag(Math.round(inwardCostPerKg * val));
                            }
                          }
                        }}
                        list="inward-wt-presets"
                        placeholder="25, 0.5, 5..."
                        className="w-full text-xs font-bold px-2 py-2 border border-slate-300 rounded bg-white text-center focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                      />
                      <datalist id="inward-wt-presets">
                        <option value="25">25 KG (Poly Woven)</option>
                        <option value="50">50 KG (Standard Jute)</option>
                        <option value="40">40 KG (1 Maan)</option>
                        <option value="100">100 KG (Katta)</option>
                        <option value="10">10 KG</option>
                        <option value="5">5 KG</option>
                        <option value="1">1 KG</option>
                        <option value="0.5">0.500 KG (500g)</option>
                        <option value="0.25">0.250 KG (250g)</option>
                      </datalist>
                    </div>
                  </div>
                </div>
              )}

              {/* Section 2: Inward Purchase Cost Entry */}
              <div className="bg-amber-50/60 border border-amber-200 rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-amber-950 flex items-center gap-1.5">
                    <Calculator className="w-3.5 h-3.5 text-amber-700" />
                    <span>{isUr ? 'اس بار مال کتنے کا پڑا ہے؟:' : 'New Inward Purchase Cost:'}</span>
                  </label>
                  <div className="flex items-center space-x-1 bg-amber-100/70 p-0.5 rounded text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => setCostMode('bag')}
                      className={`px-2 py-0.5 rounded cursor-pointer ${
                        costMode === 'bag'
                          ? 'bg-amber-800 text-white'
                          : 'text-amber-900 hover:bg-amber-200'
                      }`}
                    >
                      {isUr ? 'فی بوری' : 'Per Bag'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCostMode('kg')}
                      className={`px-2 py-0.5 rounded cursor-pointer ${
                        costMode === 'kg'
                          ? 'bg-amber-800 text-white'
                          : 'text-amber-900 hover:bg-amber-200'
                      }`}
                    >
                      {isUr ? 'فی کلو' : 'Per KG'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                      {isUr ? 'ریٹ فی بوری:' : 'Cost Rate per Bag:'}
                    </label>
                    <div className="relative">
                      <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold font-mono">
                        PKR
                      </span>
                      <NumberInput
                        min="0"
                        step="1"
                        value={inwardCostPerBag}
                        onChange={(val) => handleCostPerBagChange(val)}
                        className="w-full text-sm font-black font-mono-num pl-12 pr-3 py-1.5 border-2 border-amber-500 rounded bg-white text-slate-900 focus:outline-hidden"
                        placeholder="0"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                      {isUr ? 'ریٹ فی کلو:' : 'Equivalent Rate per KG:'}
                    </label>
                    <div className="relative">
                      <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold font-mono">
                        PKR
                      </span>
                      <NumberInput
                        min="0"
                        step="any"
                        value={inwardCostPerKg}
                        onChange={(val) => handleCostPerKgChange(val)}
                        className="w-full text-sm font-black font-mono-num pl-12 pr-3 py-1.5 border border-slate-300 rounded bg-white text-slate-900 focus:outline-hidden"
                        placeholder="0"
                      />
                    </div>
                  </div>
                </div>

                {/* Total Inward Purchase Amount Summary */}
                <div className="bg-white p-2 rounded border border-amber-200 flex items-center justify-between font-mono-num text-[11px]">
                  <div>
                    <span className="text-slate-600 block text-[10px]">
                      {isUr ? 'کل خریداری بل برائے منڈی:' : 'Total Inward Shipment Bill:'}
                    </span>
                    <span className="font-bold text-slate-800">
                      {bags} {isUr ? 'بوریاں' : 'Bags'} × PKR {inwardCostPerBag.toLocaleString()} =
                    </span>
                  </div>
                  <div className="text-base font-black text-amber-900">
                    PKR {totalInwardAmount.toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Section 3: Cost Shift & Profit Differentiation */}
              <div className="bg-slate-50 border border-slate-300 rounded-lg p-3 space-y-2.5">
                <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                  <div className="flex items-center space-x-1.5">
                    <BadgePercent className="w-4 h-4 text-emerald-800" />
                    <h4 className="font-extrabold text-xs text-slate-900">
                      {isUr ? 'لاگت میں فرق اور منافع کا موازنہ' : 'Cost Shift & Profit Analysis'}
                    </h4>
                  </div>
                  {costDiffPerBag !== 0 && (
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 font-mono-num ${
                        costDiffPerBag > 0
                          ? 'bg-red-100 text-red-800 border border-red-200'
                          : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      }`}
                    >
                      {costDiffPerBag > 0 ? (
                        <TrendingUp className="w-3 h-3 text-red-600" />
                      ) : (
                        <TrendingDown className="w-3 h-3 text-emerald-600" />
                      )}
                      <span>
                        {costDiffPerBag > 0 ? '+' : ''}PKR {costDiffPerBag.toLocaleString()}/bag (
                        {costPercentDiff > 0 ? '+' : ''}
                        {costPercentDiff.toFixed(1)}% {costDiffPerBag > 0 ? (isUr ? 'مہنگا ہوا' : 'Higher') : (isUr ? 'سستا ہوا' : 'Cheaper')})
                      </span>
                    </span>
                  )}
                </div>

                {/* Comparison Grid: Old Batch vs New Inward Batch */}
                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono-num">
                  {/* Old Batch */}
                  <div className="bg-white p-2.5 rounded border border-slate-200 space-y-1">
                    <div className="text-[10px] font-bold text-slate-500 uppercase flex items-center justify-between">
                      <span>{isUr ? 'پچھلا مال' : 'Previous Batch'}</span>
                      <span className="text-slate-400">{oldStockBags} {isUr ? 'بوریاں' : 'Bags'}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>{isUr ? 'خریداری لاگت:' : 'Purchase Cost:'}</span>
                      <strong className="text-slate-800">
                        PKR {oldCostPerBag.toLocaleString()}/bag
                      </strong>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>{isUr ? 'فروخت ریٹ:' : 'Counter Sale Rate:'}</span>
                      <strong className="text-slate-800">
                        PKR {sellingRatePerBag.toLocaleString()}/bag
                      </strong>
                    </div>
                    <div className="border-t border-slate-100 pt-1 flex justify-between font-bold">
                      <span>{isUr ? 'منافع:' : 'Profit Margin:'}</span>
                      <span
                        className={
                          profitOldPerBag >= 0 ? 'text-emerald-700' : 'text-red-700'
                        }
                      >
                        {profitOldPerBag >= 0 ? '+' : ''}PKR {profitOldPerBag.toLocaleString()} (
                        {profitOldMarginPct.toFixed(1)}%)
                      </span>
                    </div>
                  </div>

                  {/* New Batch */}
                  <div
                    className={`p-2.5 rounded border space-y-1 ${
                      profitNewPerBag < 0
                        ? 'bg-red-50 border-red-300'
                        : costDiffPerBag > 0
                        ? 'bg-amber-50/70 border-amber-200'
                        : 'bg-emerald-50/70 border-emerald-200'
                    }`}
                  >
                    <div className="text-[10px] font-bold text-slate-700 uppercase flex items-center justify-between">
                      <span>{isUr ? 'نیا مال' : 'New Inward Batch'}</span>
                      <span className="text-slate-500">{bags} {isUr ? 'بوریاں' : 'Bags'}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>{isUr ? 'خریداری لاگت:' : 'Purchase Cost:'}</span>
                      <strong className="text-amber-900">
                        PKR {inwardCostPerBag.toLocaleString()}/bag
                      </strong>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>{isUr ? 'فروخت ریٹ:' : 'Counter Sale Rate:'}</span>
                      <strong className="text-slate-800">
                        PKR {sellingRatePerBag.toLocaleString()}/bag
                      </strong>
                    </div>
                    <div className="border-t border-slate-200 pt-1 flex justify-between font-bold">
                      <span>{isUr ? 'منافع:' : 'Profit Margin:'}</span>
                      <span
                        className={
                          profitNewPerBag >= 0 ? 'text-emerald-800' : 'text-red-700'
                        }
                      >
                        {profitNewPerBag >= 0 ? '+' : ''}PKR {profitNewPerBag.toLocaleString()} (
                        {profitNewMarginPct.toFixed(1)}%)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Cost Differentiation Alert */}
                {profitDifferencePerBag !== 0 && (
                  <div
                    className={`p-2 rounded text-[11px] flex items-start gap-1.5 ${
                      profitDifferencePerBag < 0
                        ? 'bg-red-50 border border-red-200 text-red-900'
                        : 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                    }`}
                  >
                    <AlertTriangle
                      className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                        profitDifferencePerBag < 0 ? 'text-red-600' : 'text-emerald-600'
                      }`}
                    />
                    <div>
                      {profitDifferencePerBag < 0 ? (
                        <span>
                          <strong>{isUr ? 'منافع میں کمی کا انتباہ:' : 'Profit Warning:'}</strong> {isUr ? `نیا مال پچھلے مال سے PKR ${Math.abs(costDiffPerBag).toLocaleString()} فی بوری مہنگا ہے، جس سے منافع فی بوری PKR ${Math.abs(profitDifferencePerBag).toLocaleString()} کم ہو جائے گا، اگر فروخت ریٹ نہ بڑھایا گیا۔` : `New batch cost is PKR ${Math.abs(costDiffPerBag).toLocaleString()} higher per bag, reducing profit margin by PKR ${Math.abs(profitDifferencePerBag).toLocaleString()} per bag unless selling rate is adjusted.`}
                        </span>
                      ) : (
                        <span>
                          <strong>{isUr ? 'خوشخبری:' : 'Profit Boost:'}</strong> {isUr ? `نیا مال پچھلے مال سے PKR ${Math.abs(costDiffPerBag).toLocaleString()} فی بوری سستا ملا ہے، جس سے منافع PKR ${profitDifferencePerBag.toLocaleString()} بڑھ گیا ہے!` : `New batch cost is PKR ${Math.abs(costDiffPerBag).toLocaleString()} lower per bag, boosting margin by PKR ${profitDifferencePerBag.toLocaleString()} per bag!`}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Weighted Average Cost Breakdown */}
                <div className="bg-emerald-900 text-white p-2.5 rounded-lg flex items-center justify-between font-mono-num">
                  <div>
                    <span className="text-[10px] text-emerald-200 font-sans block">
                      {isUr ? `نئی مجموعی اوسط لاگت (کل ${totalCombinedBags} بوری):` : `New Weighted Average Cost (Total ${totalCombinedBags} Bags):`}
                    </span>
                    <span className="text-xs text-emerald-100">
                      {isUr ? `(سابقہ ${oldStockBags} بوری × ${oldCostPerBag} + نئی ${bags} بوری × ${inwardCostPerBag}) ÷ ${totalCombinedBags} =` : `(${oldStockBags} bags × ${oldCostPerBag} + ${bags} bags × ${inwardCostPerBag}) ÷ ${totalCombinedBags} =`}
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-black text-emerald-300">
                      PKR {Math.round(weightedAvgCostPerBag).toLocaleString()} / bag
                    </div>
                    <div className="text-[10px] text-emerald-200">
                      (PKR {weightedAvgCostPerKg.toFixed(2)} / kg)
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 4: Optional Selling Rate Adjustment */}
              <div className="bg-slate-100/80 p-3 rounded-lg border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-slate-800">
                    {isUr ? 'فروخت ریٹ اپ ڈیٹ کریں:' : 'Adjust Counter Selling Rate:'}
                  </label>
                  {isSellingRateModified && (
                    <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                      ✓ {isUr ? 'تبدیل شدہ' : 'Modified'}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] text-slate-600 mb-0.5 font-bold">
                      {isUr ? 'فروخت ریٹ فی بوری:' : 'Selling Rate per Bag:'}
                    </label>
                    <NumberInput
                      value={sellingRatePerBag}
                      onChange={(val) => handleSellingRatePerBagChange(val)}
                      className="w-full text-sm font-black font-mono-num px-3 py-1.5 border border-slate-300 rounded bg-white text-slate-900 focus:border-emerald-600 focus:outline-hidden"
                      placeholder="0"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-slate-600 mb-0.5 font-bold">
                      {isUr ? 'فروخت ریٹ فی کلو:' : 'Selling Rate per KG:'}
                    </label>
                    <NumberInput
                      step="any"
                      value={sellingRatePerKg}
                      onChange={(val) => handleSellingRatePerKgChange(val)}
                      className="w-full text-sm font-black font-mono-num px-3 py-1.5 border border-slate-300 rounded bg-white text-slate-900 focus:border-emerald-600 focus:outline-hidden"
                      placeholder="0"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] text-slate-600 pt-1">
                  <span>{isUr ? 'متوقع اوسط منافع:' : 'Expected Average Profit:'}</span>
                  <strong className="text-emerald-800 font-bold font-mono-num">
                    +PKR {Math.round(profitBlendedPerBag).toLocaleString()} / bag ({profitBlendedMarginPct.toFixed(1)}% Margin)
                  </strong>
                </div>
              </div>

              {/* Section 5: Mandi Seller & Notes */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                    {isUr ? 'منڈی / بیوپاری:' : 'Source Mandi / Seller:'}
                  </label>
                  <input
                    type="text"
                    value={sourceMandi}
                    onChange={(e) => setSourceMandi(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                    {isUr ? 'آمد لاٹ تفصیل:' : 'Inward Lot Chit Notes:'}
                  </label>
                  <input
                    type="text"
                    value={lotNote}
                    onChange={(e) => setLotNote(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs"
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Modal Actions */}
        <div className="bg-slate-50 px-5 py-3 border-t border-slate-200 flex items-center justify-between">
          <div className="text-[11px] font-mono-num text-slate-600">
            {activeItem ? (
              <>
                {isUr ? 'کل آمد شامل شدہ:' : 'Total Inward Added:'}{' '}
                <strong className="text-emerald-800">
                  +{bags} {isUr ? 'بوریاں' : 'Bags'} (+{totalInwardKg.toLocaleString()} KG)
                </strong>
              </>
            ) : (
              <span className="text-slate-400">{isUr ? 'کوئی جنس منتخب نہیں ہے' : 'No variety selected'}</span>
            )}
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-100 font-bold text-xs cursor-pointer"
            >
              {isUr ? 'منسوخ' : 'Cancel'}
            </button>
            <button
              onClick={handleConfirm}
              disabled={!activeItem}
              className={`px-5 py-1.5 rounded font-bold text-xs flex items-center space-x-1.5 shadow-xs transition-all ${
                activeItem
                  ? 'bg-emerald-800 hover:bg-emerald-900 text-white cursor-pointer'
                  : 'bg-slate-300 text-slate-500 cursor-not-allowed'
              }`}
            >
              <PackagePlus className="w-4 h-4" />
              <span>{isUr ? 'آمد محفوظ کریں' : 'Confirm Inward Entry'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
