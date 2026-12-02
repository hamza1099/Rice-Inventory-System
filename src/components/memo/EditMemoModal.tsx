import React, { useState, useEffect } from 'react';
import { X, Save, ShoppingCart, RefreshCw, AlertCircle, Trash2, RotateCcw } from 'lucide-react';
import type { MemoRecord, CartItem, PaymentMode } from '../../types';
import { usePos } from '../../context/PosContext';
import { useNavigate } from 'react-router-dom';
import { RouteName } from '../../routes/RouteName';
import { notifySuccess, notifyInfo } from '../../utils/toast';

interface EditMemoModalProps {
  memo: MemoRecord | null;
  isOpen: boolean;
  onClose: () => void;
}

export const EditMemoModal: React.FC<EditMemoModalProps> = ({ memo, isOpen, onClose }) => {
  const { updateMemo, deleteMemo, reloadMemoToCart, language } = usePos();
  const navigate = useNavigate();
  const isUr = language === 'ur';

  const [customerName, setCustomerName] = useState<string>('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('SPOT CASH');
  const [discount, setDiscount] = useState<number>(0);
  const [memoDate, setMemoDate] = useState<string>('');
  const [items, setItems] = useState<CartItem[]>([]);
  const [removedItems, setRemovedItems] = useState<CartItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const todayStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

  useEffect(() => {
    if (memo) {
      setCustomerName(memo.customerName || 'Counter Retail Buyer');
      setPaymentMode(memo.paymentMode || 'SPOT CASH');
      setDiscount(memo.discount || 0);
      setMemoDate(memo.dateStr || todayStr);
      setItems(JSON.parse(JSON.stringify(memo.items || [])));
      setRemovedItems([]);
    }
  }, [memo]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, isSubmitting]);

  if (!isOpen || !memo) return null;

  const handleWeightChange = (index: number, newWeight: number) => {
    setItems((prev) => {
      const copy = [...prev];
      const target = copy[index];
      if (!target) return prev;
      const validWeight = Math.max(0.001, newWeight);
      copy[index] = {
        ...target,
        netWeight: validWeight,
        grossWeight: validWeight + (target.tareWeight || 0),
        subtotal: Math.round(validWeight * target.ratePerKg)
      };
      return copy;
    });
  };

  const handleRateChange = (index: number, newRate: number) => {
    setItems((prev) => {
      const copy = [...prev];
      const target = copy[index];
      if (!target) return prev;
      const validRate = Math.max(0, newRate);
      copy[index] = {
        ...target,
        ratePerKg: validRate,
        subtotal: Math.round(target.netWeight * validRate)
      };
      return copy;
    });
  };

  const handleRemoveItem = (index: number) => {
    const target = items[index];
    if (!target) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
    setRemovedItems((prev) => [...prev, target]);
  };

  const handleRestoreRemovedItem = (removedIdx: number) => {
    const target = removedItems[removedIdx];
    if (!target) return;
    setRemovedItems((prev) => prev.filter((_, i) => i !== removedIdx));
    setItems((prev) => [...prev, target]);
  };

  const grossTotal = items.reduce((sum, item) => sum + item.subtotal, 0);
  const safeDiscount = Math.min(discount, grossTotal);
  const netTotal = Math.max(0, grossTotal - safeDiscount);
  const totalWeight = items.reduce((sum, item) => sum + item.netWeight, 0);
  const amountDiff = netTotal - memo.netAmount;

  const handleSave = async () => {
    setIsSubmitting(true);
    try {
      if (items.length === 0) {
        await deleteMemo(memo.id);
        notifySuccess(
          isUr
            ? `میمو ${memo.memoNo} کے تمام آئٹمز واپس لے لیے گئے اور سٹاک بحال ہو گیا۔`
            : `All items returned. Memo ${memo.memoNo} deleted and stock restored.`
        );
        onClose();
        return;
      }

      const updatedRecord: MemoRecord = {
        ...memo,
        customerName: customerName.trim() || 'Counter Retail Buyer',
        dateStr: memoDate.trim() || memo.dateStr,
        paymentMode,
        discount: safeDiscount,
        grossAmount: grossTotal,
        netAmount: netTotal,
        items,
        weightSummary: `${items.length} Items (${totalWeight.toFixed(2)} KG)`,
        itemsSummary: items.map((c) => c.product.name).join(' + ')
      };

      await updateMemo(updatedRecord);
      notifySuccess(
        isUr
          ? `میمو ${memo.memoNo} کامیابی سے اپڈیٹ ہو گیا؛ سٹاک، گلہ اور کھاتہ خودکار درست ہو گئے۔`
          : `Memo ${memo.memoNo} updated! Stock, cash drawer, and ledger synchronized.`
      );
      onClose();
    } catch (err) {
      console.error('Failed to update memo:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReloadToPos = async () => {
    setIsSubmitting(true);
    try {
      await reloadMemoToCart(memo.id);
      notifyInfo(
        isUr
          ? `میمو ${memo.memoNo} کاؤنٹر میں لوڈ کر دیا گیا ہے۔ اب آپ وزن یا ریٹ درست کر کے نئی رسید بنا سکتے ہیں۔`
          : `Memo ${memo.memoNo} loaded into POS Counter. You can adjust items and print a new slip.`
      );
      onClose();
      navigate(RouteName.POS_COUNTER);
    } catch (err) {
      console.error('Failed to reload memo to cart:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden text-xs flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2">
            <RefreshCw className="w-4 h-4 text-emerald-400" />
            <div>
              <h3 className="font-extrabold text-sm tracking-tight flex items-center gap-2">
                <span>{isUr ? 'کیش میمو میں ترمیم' : 'Edit Cash Memo'}</span>
                <span className="bg-emerald-600/60 text-emerald-200 px-2 py-0.5 rounded text-xs font-mono font-bold">
                  {memo.memoNo}
                </span>
              </h3>
              <p className="text-[10px] text-slate-400">
                {memo.dateStr} • {memo.timeStr} • {memo.cashier}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="text-slate-400 hover:text-white p-1 rounded-md hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Customer Name, Date & Payment Mode */}
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                {isUr ? 'گاہک کا نام:' : 'Customer Name:'}
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-sans text-xs"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold text-slate-700">
                  {isUr ? 'تاریخ:' : 'Memo Date:'}
                </label>
                {memoDate !== todayStr && (
                  <button
                    type="button"
                    onClick={() => setMemoDate(todayStr)}
                    className="text-[9.5px] font-bold text-emerald-700 hover:text-emerald-900 underline cursor-pointer"
                  >
                    {isUr ? 'آج کی تاریخ' : 'Set Today'}
                  </button>
                )}
              </div>
              <input
                type="text"
                value={memoDate}
                onChange={(e) => setMemoDate(e.target.value)}
                placeholder="e.g. 17 Nov 2026"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono-num text-xs font-semibold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                {isUr ? 'طریقہ ادائیگی:' : 'Payment Mode:'}
              </label>
              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  onClick={() => setPaymentMode('SPOT CASH')}
                  className={`py-1.5 px-1 rounded-lg font-bold text-[9px] transition-all border cursor-pointer ${
                    paymentMode === 'SPOT CASH'
                      ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  SPOT CASH
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMode('RAAST ONLINE')}
                  className={`py-1.5 px-1 rounded-lg font-bold text-[9px] transition-all border cursor-pointer ${
                    paymentMode === 'RAAST ONLINE'
                      ? 'bg-blue-700 text-white border-blue-700 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  RAAST
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMode('KHATA / CREDIT')}
                  className={`py-1.5 px-1 rounded-lg font-bold text-[9px] transition-all border cursor-pointer ${
                    paymentMode === 'KHATA / CREDIT'
                      ? 'bg-purple-700 text-white border-purple-700 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  KHATA
                </button>
              </div>
            </div>
          </div>

          {/* Items Table */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
              {isUr
                ? 'میمو آئٹمز (وزن، ریٹ تبدیل کریں یا آئٹم واپس/ڈیلیٹ کریں):'
                : 'Memo Items (Adjust Weight/Rate or Delete to Return Stock):'}
            </label>
            <div className="border border-slate-200 rounded-lg overflow-hidden divide-y divide-slate-100">
              <div className="bg-slate-100/90 text-slate-600 font-bold text-[10px] uppercase grid grid-cols-12 py-2 px-3 items-center">
                <span className="col-span-4">{isUr ? 'جنس / ورائٹی' : 'Item / Variety'}</span>
                <span className="col-span-3 text-right">{isUr ? 'خالص وزن' : 'Net Weight'}</span>
                <span className="col-span-2 text-right">{isUr ? 'ریٹ' : 'Rate'}</span>
                <span className="col-span-2 text-right">{isUr ? 'رقم' : 'Total'}</span>
                <span className="col-span-1 text-center">{isUr ? 'واپس' : 'Del'}</span>
              </div>
              {items.length === 0 ? (
                <div className="p-4 bg-rose-50/70 text-rose-800 text-center space-y-1">
                  <p className="font-bold text-xs">
                    {isUr
                      ? 'اس بل کے تمام آئٹمز ہٹا دیے گئے ہیں!'
                      : 'All items removed from this memo!'}
                  </p>
                  <p className="text-[11px] text-rose-700">
                    {isUr
                      ? 'محفوظ کرنے پر یہ میمو مکمل منسوخ ہو جائے گا اور سارا مال سٹاک میں واپس آ جائے گا۔'
                      : 'Saving will delete this memo, return all stock to inventory, and reverse cash/Khata totals.'}
                  </p>
                </div>
              ) : (
                items.map((item, idx) => (
                  <div key={item.id || `${item.product.id}-${idx}`} className="grid grid-cols-12 py-2.5 px-3 items-center gap-1.5 hover:bg-slate-50">
                    <div className="col-span-4 min-w-0">
                      <span className="font-bold text-slate-800 block truncate">{item.product.name}</span>
                      {item.product.urduName && (
                        <span className="text-[10px] text-slate-500 font-urdu block truncate">
                          {item.product.urduName}
                        </span>
                      )}
                    </div>
                    <div className="col-span-3 flex justify-end">
                      <input
                        type="number"
                        step="any"
                        min="0.001"
                        value={item.netWeight}
                        onChange={(e) => handleWeightChange(idx, parseFloat(e.target.value) || 0)}
                        className="w-20 text-right font-mono font-bold px-2 py-1 border border-slate-300 rounded focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>
                    <div className="col-span-2 flex justify-end">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={item.ratePerKg}
                        onChange={(e) => handleRateChange(idx, parseFloat(e.target.value) || 0)}
                        className="w-16 text-right font-mono font-bold px-2 py-1 border border-slate-300 rounded focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>
                    <div className="col-span-2 text-right font-mono font-extrabold text-slate-900">
                      PKR {item.subtotal.toLocaleString()}
                    </div>
                    <div className="col-span-1 flex justify-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        title={isUr ? 'آئٹم بل سے ہٹائیں (سٹاک میں واپس آئے گا)' : 'Delete / return item to stock'}
                        className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Removed / Returned Items Preview with Undo */}
            {removedItems.length > 0 && (
              <div className="mt-2.5 bg-amber-50 border border-amber-200 rounded-lg p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-amber-900">
                  <span>
                    {isUr
                      ? `واپس کیے جانے والے آئٹمز (${removedItems.length}) — محفوظ کرنے پر سٹاک میں شامل ہوں گے:`
                      : `Items Marked for Return (${removedItems.length}) — will return to stock on Save:`}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {removedItems.map((rItem, rIdx) => (
                    <span
                      key={`${rItem.id || rItem.product.id}-removed-${rIdx}`}
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-white border border-amber-300 text-[10.5px] font-semibold text-slate-800 shadow-2xs"
                    >
                      <span className="line-through text-rose-600">{rItem.product.name}</span>
                      <span className="font-mono text-slate-600">
                        ({rItem.netWeight} {rItem.mode === 'packet' ? 'pkt' : 'kg'} • PKR {rItem.subtotal.toLocaleString()})
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRestoreRemovedItem(rIdx)}
                        className="inline-flex items-center gap-0.5 text-emerald-700 hover:text-emerald-900 font-bold ml-1 cursor-pointer"
                        title={isUr ? 'واپس بل میں شامل کریں' : 'Undo remove'}
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>{isUr ? 'واپس' : 'Undo'}</span>
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Discount & Totals */}
          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2 font-mono">
            <div className="flex justify-between items-center text-slate-600">
              <span className="font-sans font-medium">{isUr ? 'مجموعی بل (Gross):' : 'Gross Subtotal:'}</span>
              <span className="font-bold text-slate-900">PKR {grossTotal.toLocaleString()}</span>
            </div>

            <div className="flex justify-between items-center text-slate-600">
              <span className="font-sans font-medium">{isUr ? 'رعایت / ڈسکاؤنٹ (PKR):' : 'Spot Discount (PKR):'}</span>
              <input
                type="number"
                min="0"
                value={discount}
                onChange={(e) => setDiscount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                className="w-24 text-right font-mono font-bold px-2 py-0.5 border border-slate-300 rounded focus:ring-1 focus:ring-emerald-500 bg-white"
              />
            </div>

            <div className="border-t border-slate-200 pt-2 flex justify-between items-center text-sm">
              <span className="font-sans font-extrabold text-slate-900">
                {isUr ? 'قابل ادا رقم (Net Total):' : 'Net Total Payable:'}
              </span>
              <span className="text-base font-black text-emerald-800">PKR {netTotal.toLocaleString()}</span>
            </div>

            {amountDiff < 0 && (
              <div className="border-t border-rose-200 pt-1.5 flex justify-between items-center text-xs text-rose-700 font-bold">
                <span className="font-sans">
                  {isUr ? 'گاہک کو واپسی / بل میں کمی:' : 'Refund / Reduction vs Original Bill:'}
                </span>
                <span>- PKR {Math.abs(amountDiff).toLocaleString()}</span>
              </div>
            )}
          </div>

          {/* Notice info */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 flex items-start space-x-2 text-[11px] text-emerald-900">
            <AlertCircle className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              {isUr
                ? 'کسی آئٹم کو ڈیلیٹ کرنے یا وزن کم کرنے پر وہ مال خودکار سٹاک (Inventory و POS) میں واپس آ جائے گا، روزنامچہ و گلہ کیش درست ہو جائے گا، اور کھاتہ بل ہونے کی صورت میں گاہک کا بقایا بھی خودکار کم ہو جائے گا۔'
                : 'Deleting an item or reducing weight automatically returns stock to Inventory & POS, adjusts Daily Memo & cash drawer totals, and updates Customer Khata balance if applicable.'}
            </p>
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="bg-slate-50 px-5 py-3 border-t border-slate-200 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={handleReloadToPos}
            disabled={isSubmitting}
            className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold transition-colors cursor-pointer text-[11px]"
            title={isUr ? 'اس میمو کو کینسل کر کے POS کاؤنٹر میں لوڈ کریں' : 'Reload into live POS Counter to weigh or change items'}
          >
            <ShoppingCart className="w-3.5 h-3.5 text-amber-700" />
            <span>{isUr ? 'کاؤنٹر میں لوڈ کریں' : 'Open in POS Counter'}</span>
          </button>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold transition-colors cursor-pointer"
            >
              {isUr ? 'منسوخ' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSubmitting}
              className={`inline-flex items-center space-x-1.5 px-4 py-2 rounded-lg text-white font-bold transition-all shadow-xs cursor-pointer disabled:opacity-60 ${
                items.length === 0
                  ? 'bg-rose-700 hover:bg-rose-800'
                  : 'bg-emerald-800 hover:bg-emerald-700'
              }`}
            >
              {items.length === 0 ? <Trash2 className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
              <span>
                {items.length === 0
                  ? (isUr ? 'میمو حذف کر کے تمام مال واپس لیں' : 'Delete Memo & Return All')
                  : (isUr ? 'تبدیلیاں محفوظ کریں' : 'Save Changes')}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
