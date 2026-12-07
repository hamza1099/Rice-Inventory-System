import React, { useState } from 'react';
import {
  X,
  Plus,
  Edit3,
  Trash2,
  Check,
  Tag,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Sparkles
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { transliterateEnglishToUrduName } from '../../utils/urduTransliterator';
import { notifySuccess, notifyWarning } from '../../utils/toast';
import type { FilterTag } from '../../utils/categories';

interface ManageFilterTagsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ManageFilterTagsModal: React.FC<ManageFilterTagsModalProps> = ({
  isOpen,
  onClose
}) => {
  const {
    filterTags,
    addFilterTag,
    updateFilterTag,
    deleteFilterTag,
    moveFilterTag,
    resetFilterTags,
    language
  } = usePos();
  const isUr = language === 'ur';

  // New tag form state
  const [newEn, setNewEn] = useState<string>('');
  const [newUr, setNewUr] = useState<string>('');
  const [isUrManuallyEdited, setIsUrManuallyEdited] = useState<boolean>(false);
  const [newKeywords, setNewKeywords] = useState<string>('');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editEn, setEditEn] = useState<string>('');
  const [editUr, setEditUr] = useState<string>('');
  const [editKeywords, setEditKeywords] = useState<string>('');

  const [confirmReset, setConfirmReset] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleNewEnChange = (val: string) => {
    setNewEn(val);
    if (!isUrManuallyEdited) {
      setNewUr(transliterateEnglishToUrduName(val));
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEn = newEn.trim();
    if (!trimmedEn) {
      notifyWarning(isUr ? 'پہلے ٹیگ کا نام درج کریں!' : 'Please enter a tag name first!');
      return;
    }

    const duplicate = filterTags.some(
      (t) => t.en.trim().toLowerCase() === trimmedEn.toLowerCase()
    );
    if (duplicate) {
      notifyWarning(isUr ? `"${trimmedEn}" ٹیگ پہلے سے موجود ہے۔` : `Tag "${trimmedEn}" already exists!`);
      return;
    }

    addFilterTag({
      en: trimmedEn,
      ur: newUr.trim() || transliterateEnglishToUrduName(trimmedEn) || trimmedEn,
      keywords: newKeywords.trim() || undefined
    });

    notifySuccess(isUr ? `نیا ٹیگ "${trimmedEn}" شامل ہو گیا!` : `Filter tag "${trimmedEn}" added!`);
    setNewEn('');
    setNewUr('');
    setNewKeywords('');
    setIsUrManuallyEdited(false);
  };

  const startEdit = (tag: FilterTag) => {
    setEditingId(tag.id);
    setEditEn(tag.en);
    setEditUr(tag.ur);
    setEditKeywords(tag.keywords || '');
  };

  const saveEdit = (id: string) => {
    const trimmedEn = editEn.trim();
    if (!trimmedEn) {
      notifyWarning(isUr ? 'ٹیگ کا نام خالی نہیں ہو سکتا۔' : 'Tag name cannot be empty.');
      return;
    }
    updateFilterTag(id, {
      en: trimmedEn,
      ur: editUr.trim() || trimmedEn,
      keywords: editKeywords.trim() || undefined
    });
    setEditingId(null);
    notifySuccess(isUr ? 'ٹیگ اپڈیٹ ہو گیا!' : 'Filter tag updated!');
  };

  const handleDelete = (tag: FilterTag) => {
    deleteFilterTag(tag.id);
    if (editingId === tag.id) setEditingId(null);
    notifySuccess(isUr ? `"${tag.en}" ٹیگ حذف کر دیا گیا۔` : `Tag "${tag.en}" deleted.`);
  };

  const handleReset = () => {
    resetFilterTags();
    setConfirmReset(false);
    setEditingId(null);
    notifySuccess(isUr ? 'ڈیفالٹ فلٹر ٹیگز بحال ہو گئے!' : 'Default filter tags restored!');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-xl w-full overflow-hidden text-xs flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="bg-emerald-900 text-white px-5 py-3.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-emerald-300" />
            <div>
              <h3 className="font-extrabold text-sm tracking-tight">
                {isUr ? 'فلٹر ٹیگز کی ترتیب (شامل، ترمیم یا حذف کریں)' : 'Manage Filter Tags (Add, Edit & Delete)'}
              </h3>
              <p className="text-[10.5px] text-emerald-200">
                {isUr
                  ? 'یہ ٹیگز گودام انوینٹری اور POS کاؤنٹر دونوں جگہ خودکار اپڈیٹ ہوں گے۔'
                  : 'Changes sync across both Stock & Inventory and POS Counter.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-emerald-200 hover:text-white p-1 rounded-md hover:bg-emerald-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Add New Tag Form */}
        <form onSubmit={handleAdd} className="p-4 bg-emerald-50/70 border-b border-emerald-200 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between">
            <span className="font-extrabold text-emerald-950 text-xs flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-emerald-700" />
              <span>{isUr ? 'نیا فلٹر ٹیگ شامل کریں' : 'Add New Filter Tag'}</span>
            </span>
            <span className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              <span>{isUr ? 'اردو نام خودکار بنے گا' : 'Auto Urdu transliteration'}</span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block text-[10.5px] font-bold text-slate-700 mb-0.5">
                {isUr ? 'ٹیگ کا نام (English):' : 'Tag Name (English):'}
              </label>
              <input
                type="text"
                value={newEn}
                onChange={(e) => handleNewEnChange(e.target.value)}
                placeholder={isUr ? 'مثلاً Mecroni / Pasta' : 'e.g. Mecroni / Pasta'}
                className="w-full px-2.5 py-1.5 bg-white border border-emerald-300 focus:border-emerald-700 rounded-lg text-xs font-bold text-slate-900 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-[10.5px] font-bold text-slate-700 mb-0.5">
                {isUr ? 'اردو نام (Urdu):' : 'Urdu Name:'}
              </label>
              <input
                type="text"
                dir="rtl"
                value={newUr}
                onChange={(e) => {
                  setNewUr(e.target.value);
                  setIsUrManuallyEdited(Boolean(e.target.value.trim()));
                }}
                placeholder="اردو نام..."
                className="w-full px-2.5 py-1.5 bg-white border border-emerald-300 focus:border-emerald-700 rounded-lg urdu-text text-sm font-semibold text-emerald-950 focus:outline-hidden"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-end">
            <div className="flex-1">
              <label className="block text-[10.5px] font-bold text-slate-600 mb-0.5">
                {isUr ? 'میچنگ الفاظ (اختیاری - کوما لگا کر لکھیں):' : 'Match Keywords (Optional, comma-separated):'}
              </label>
              <input
                type="text"
                value={newKeywords}
                onChange={(e) => setNewKeywords(e.target.value)}
                placeholder={isUr ? 'مثلاً pasta, mecroni, spaghetti' : 'e.g. pasta, mecroni, spaghetti'}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 focus:border-emerald-700 rounded-lg text-xs text-slate-800 focus:outline-hidden"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg shadow-xs cursor-pointer transition-colors shrink-0 h-[34px]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isUr ? 'شامل کریں' : 'Add Tag'}</span>
            </button>
          </div>
        </form>

        {/* Active Tags List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-1.5 min-h-0">
          <div className="flex items-center justify-between text-[10.5px] font-bold text-slate-500 uppercase px-1 pb-1">
            <span>{isUr ? `موجودہ فلٹر ٹیگز (${filterTags.length})` : `Active Filter Tags (${filterTags.length})`}</span>
            <span>{isUr ? 'ترتیب / ترمیم / حذف' : 'Order / Edit / Delete'}</span>
          </div>

          {filterTags.length === 0 ? (
            <div className="py-8 text-center text-slate-400 border border-dashed border-slate-300 rounded-xl">
              {isUr ? 'کوئی ٹیگ موجود نہیں۔ اوپر سے نیا شامل کریں یا ڈیفالٹ بحال کریں۔' : 'No tags found. Add one above or restore defaults.'}
            </div>
          ) : (
            filterTags.map((tag, idx) => {
              const isEditing = editingId === tag.id;
              return (
                <div
                  key={tag.id}
                  className={`border rounded-xl p-2.5 transition-all ${
                    isEditing
                      ? 'bg-emerald-50/70 border-emerald-500 shadow-xs'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {isEditing ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={editEn}
                          onChange={(e) => setEditEn(e.target.value)}
                          placeholder="English Name"
                          className="px-2 py-1 bg-white border border-emerald-400 rounded text-xs font-bold focus:outline-hidden"
                        />
                        <input
                          type="text"
                          dir="rtl"
                          value={editUr}
                          onChange={(e) => setEditUr(e.target.value)}
                          placeholder="اردو نام"
                          className="px-2 py-1 bg-white border border-emerald-400 rounded urdu-text text-sm font-semibold focus:outline-hidden"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editKeywords}
                          onChange={(e) => setEditKeywords(e.target.value)}
                          placeholder={isUr ? 'اضافی الفاظ (کوما سے الگ کریں)...' : 'Optional keywords (comma separated)...'}
                          className="flex-1 px-2 py-1 bg-white border border-slate-300 rounded text-xs focus:outline-hidden"
                        />
                        <button
                          type="button"
                          onClick={() => saveEdit(tag.id)}
                          className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-lg cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isUr ? 'محفوظ' : 'Save'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg cursor-pointer"
                        >
                          {isUr ? 'منسوخ' : 'Cancel'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold text-xs truncate">
                          {tag.en}
                        </span>
                        {tag.ur && (
                          <span className="urdu-text text-xs font-bold text-emerald-800 truncate" dir="rtl">
                            {tag.ur}
                          </span>
                        )}
                        {tag.keywords && (
                          <span className="text-[10px] text-slate-400 truncate hidden sm:inline">
                            [{tag.keywords}]
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveFilterTag(tag.id, 'up')}
                          disabled={idx === 0}
                          className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                          title={isUr ? 'اوپر لے جائیں' : 'Move left / up'}
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveFilterTag(tag.id, 'down')}
                          disabled={idx === filterTags.length - 1}
                          className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                          title={isUr ? 'نیچے لے جائیں' : 'Move right / down'}
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(tag)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 hover:bg-emerald-100 text-slate-700 hover:text-emerald-900 font-bold text-[11px] cursor-pointer transition-colors"
                          title={isUr ? 'نام یا الفاظ تبدیل کریں' : 'Edit tag'}
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>{isUr ? 'ایڈٹ' : 'Edit'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(tag)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-800 font-bold text-[11px] cursor-pointer transition-colors"
                          title={isUr ? 'ٹیگ حذف کریں' : 'Delete tag'}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 px-5 py-3 border-t border-slate-200 flex items-center justify-between shrink-0">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-100 font-semibold text-[11px] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isUr ? 'ڈیفالٹ ٹیگز بحال کریں' : 'Reset to Defaults'}</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-rose-700">
                {isUr ? 'واقعی ڈیفالٹ بحال کریں؟' : 'Restore defaults?'}
              </span>
              <button
                type="button"
                onClick={handleReset}
                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded text-[11px] cursor-pointer"
              >
                {isUr ? 'ہاں' : 'Yes'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2 py-1 bg-white border border-slate-300 text-slate-700 font-semibold rounded text-[11px] cursor-pointer"
              >
                {isUr ? 'نہیں' : 'No'}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold cursor-pointer"
          >
            {isUr ? 'بند کریں' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
};
