import React, { createContext, useContext, useState, useEffect, useRef, useMemo } from 'react';
import type {
  Product,
  CartItem,
  MemoRecord,
  PaymentMode,
  InventoryItem,
  DenominationRow,
  ImagePreviewData,
  KhataCustomer,
  KhataTransaction,
  KhataItemEntry,
  Supplier,
  SupplierTransaction,
  SupplierItemEntry
} from '../types';
import type { TerminalUser } from '../components/users/AddUserModal';
import { INITIAL_DENOMINATIONS } from '../data/mockData';
import {
  auth,
  onAuthStateChanged,
  logoutFirebase,
  type FirebaseUser
} from '../service/firebaseClient';
import {
  subscribeToInventory,
  subscribeToProducts,
  subscribeToMemos,
  subscribeToKhataCustomers,
  subscribeToKhataTransactions,
  subscribeToSuppliers,
  subscribeToSupplierTransactions,
  subscribeToCashDrawer,
  addInventoryItemDoc,
  updateInventoryItemDoc,
  deleteInventoryItemDoc,
  addStockInwardDoc,
  createMemoDoc,
  deleteMemoDoc,
  updateMemoDoc,
  addKhataCustomerDoc,
  updateKhataCustomerDoc,
  deleteKhataCustomerDoc,
  addKhataTransactionDoc,
  deleteKhataTransactionDoc,
  updateKhataTransactionAndBalanceDoc,
  addSupplierDoc,
  updateSupplierDoc,
  deleteSupplierDoc,
  addSupplierTransactionDoc,
  deleteSupplierTransactionDoc,
  saveCashDrawerOpeningDoc,
  closeCashDrawerDoc,
  saveDayClosingDoc,
  getOrCreateUserDoc,
  verifyUserSessionDoc,
  clearMockDataIfPresent,
  subscribeToFilterTags,
  saveFilterTagsDoc
} from '../service/firestoreService';
import { getPakistanDateIso, getPakistanDateStr, parseDateStrToIso, formatIsoToHuman } from '../utils/dateUtils';
import { getPackagingPreset } from '../utils/packaging';
import {
  DEFAULT_FILTER_TAGS,
  getInitialFilterTags,
  saveFilterTagsToStorage,
  saveCustomCategory,
  type FilterTag
} from '../utils/categories';

interface PosContextType {
  // Authentication & Logged In User
  currentUser: FirebaseUser | null;
  userProfile: TerminalUser | null;
  setUserProfile: React.Dispatch<React.SetStateAction<TerminalUser | null>>;
  isAuthLoading: boolean;
  loginWithProfile: (profile: TerminalUser) => void;
  logout: () => Promise<void>;
  // Products & Cart
  products: Product[];
  isProductsLoading: boolean;
  cart: CartItem[];
  addToCart: (item: CartItem) => void;
  removeFromCart: (id: string) => void;
  updateCartItemRate: (id: string, newRate: number) => void;
  updateCartItemQty: (id: string, newQtyOrWeight: number) => void;
  clearCart: () => void;
  selectedProductForModal: Product | null;
  setSelectedProductForModal: (p: Product | null) => void;

  // Scale Terminal Simulation
  liveScaleWeight: number;
  setLiveScaleWeight: (wt: number) => void;
  isScaleLocked: boolean;
  setIsScaleLocked: (locked: boolean) => void;
  scaleTare: number;
  setScaleTare: (tare: number) => void;

  // Checkout & Memos
  spotDiscount: number;
  setSpotDiscount: (disc: number) => void;
  paymentMode: PaymentMode;
  setPaymentMode: (mode: PaymentMode) => void;
  selectedKhataCustomerForBill: KhataCustomer | null;
  setSelectedKhataCustomerForBill: (cust: KhataCustomer | null) => void;
  cashReceived: number;
  setCashReceived: (val: number) => void;
  completeSale: (options?: {
    khataCustomer?: KhataCustomer | null;
    partialCash?: number;
    customPaymentMode?: PaymentMode;
  }) => MemoRecord | null;
  memos: MemoRecord[];
  isMemosLoading: boolean;
  activeReceipt: MemoRecord | null;
  setActiveReceipt: (rec: MemoRecord | null) => void;
  deleteMemo: (memoId: string) => Promise<void>;
  updateMemo: (updatedMemo: MemoRecord) => Promise<void>;
  reloadMemoToCart: (memoId: string) => Promise<void>;

  // Inventory & Product CRUD
  inventory: InventoryItem[];
  isInventoryLoading: boolean;
  addInventoryItem: (item: InventoryItem) => void;
  updateInventoryItem: (id: string, updated: Partial<InventoryItem>) => void;
  deleteInventoryItem: (id: string) => void;
  updateInventoryRate: (id: string, newRate: number, newCost?: number) => void;
  addStockInward: (
    id: string,
    additionalKg: number,
    additionalBags: number,
    inwardCostPerKg?: number,
    updatedSellingRate?: number
  ) => void;

  // Day-End Reconciliation & Cash Drawer Float
  sessionMemos: MemoRecord[];
  sessionDateIso: string;
  sessionDateStr: string;
  denominations: DenominationRow[];
  updateDenominationCount: (index: number, count: number) => void;
  openingFloat: number;
  setOpeningFloat: (val: number) => void;
  isDrawerOpen: boolean;
  drawerOpenedAt: string | null;
  isOpeningModalOpen: boolean;
  setIsOpeningModalOpen: (open: boolean) => void;
  isPreviousSessionUnclosed: boolean;
  isUnclosedModalOpen: boolean;
  setIsUnclosedModalOpen: (open: boolean) => void;
  openDrawer: (amount: number, cashierName?: string, notes?: string) => void;
  closeDrawer: () => void;
  startNewDay: () => void;
  supervisorPin: string;
  setSupervisorPin: (pin: string) => void;
  handoverNotes: string;
  setHandoverNotes: (notes: string) => void;
  isDayClosed: boolean;
  finalizeDayEnd: () => boolean;

  // Terminal Lock & Mandi Chit
  isTerminalLocked: boolean;
  setIsTerminalLocked: (locked: boolean) => void;
  isMandiChitOpen: boolean;
  setIsMandiChitOpen: (open: boolean) => void;

  // Image Preview Lightbox Modal
  imagePreview: ImagePreviewData | null;
  setImagePreview: (data: ImagePreviewData | null) => void;
  openImagePreview: (data: ImagePreviewData) => void;
  closeImagePreview: () => void;

  // Khata / Udhar Customer Book
  khataCustomers: KhataCustomer[];
  isCustomersLoading: boolean;
  khataTransactions: KhataTransaction[];
  selectedKhataCustomerId: string | null;
  setSelectedKhataCustomerId: (id: string | null) => void;
  addKhataCustomer: (data: {
    customerName: string;
    urduName?: string;
    shopName: string;
    phone: string;
    address: string;
    creditLimit?: number;
    openingBalance?: number;
    notes?: string;
  }) => KhataCustomer;
  updateKhataCustomer: (id: string, updated: Partial<KhataCustomer>) => void;
  deleteKhataCustomer: (id: string) => void;
  addKhataPurchase: (
    customerId: string,
    amount: number,
    description: string,
    items?: KhataItemEntry[],
    notes?: string
  ) => void;
  addKhataPayment: (
    customerId: string,
    amount: number,
    paymentMode: 'CASH' | 'RAAST' | 'BANK' | 'CHEQUE',
    notes?: string,
    referenceNo?: string
  ) => void;
  deleteKhataTransaction: (txId: string) => void;

  // ==================== SUPPLIER / MILL KHATA BOOK ====================
  suppliers: Supplier[];
  isSuppliersLoading: boolean;
  supplierTransactions: SupplierTransaction[];
  selectedSupplierId: string | null;
  setSelectedSupplierId: (id: string | null) => void;
  addSupplier: (data: {
    name: string;
    urduName?: string;
    contactPerson?: string;
    phone: string;
    city: string;
    address?: string;
    openingBalance?: number;
    notes?: string;
  }) => Supplier;
  updateSupplier: (id: string, updated: Partial<Supplier>) => void;
  deleteSupplier: (id: string) => void;
  addSupplierPurchase: (
    supplierId: string,
    data: {
      billAmount: number;
      description: string;
      items?: SupplierItemEntry[];
      vehicleNo?: string;
      biltyNo?: string;
      notes?: string;
      updateInventoryStock?: boolean;
    }
  ) => void;
  addSupplierPayment: (
    supplierId: string,
    data: {
      paidAmount: number;
      paymentMode: 'CASH' | 'RAAST' | 'BANK' | 'CHEQUE';
      referenceNo?: string;
      notes?: string;
    }
  ) => void;
  deleteSupplierTransaction: (txId: string) => void;

  // Language Toggle (English / Urdu)
  language: 'en' | 'ur';
  setLanguage: (lang: 'en' | 'ur') => void;

  // Custom Filter Tags (Inventory & POS)
  filterTags: FilterTag[];
  addFilterTag: (tag: { en: string; ur?: string; keywords?: string }) => void;
  updateFilterTag: (id: string, updates: { en: string; ur?: string; keywords?: string }) => void;
  deleteFilterTag: (id: string) => void;
  moveFilterTag: (id: string, direction: 'up' | 'down') => void;
  resetFilterTags: () => void;

  // Mobile Navigation Drawer
  isMobileSidebarOpen: boolean;
  setIsMobileSidebarOpen: (open: boolean) => void;
}

const PosContext = createContext<PosContextType | undefined>(undefined);

export const PosProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<TerminalUser | null>(() => {
    const saved = localStorage.getItem('ricecms_user_profile');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return null;
      }
    }
    return null;
  });
  const [isTerminalLocked, setIsTerminalLocked] = useState<boolean>(() => {
    return localStorage.getItem('ricecms_auth_active') !== 'true';
  });
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(() => {
    return localStorage.getItem('ricecms_auth_active') !== 'true';
  });

  const [products, setProducts] = useState<Product[]>(() => {
    try {
      const cached = localStorage.getItem('ricecms_cached_products');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [isProductsLoading, setIsProductsLoading] = useState<boolean>(() => {
    try {
      const cached = localStorage.getItem('ricecms_cached_products');
      return !cached || JSON.parse(cached).length === 0;
    } catch {
      return true;
    }
  });
  const [cart, setCart] = useState<CartItem[]>([]);

  const [selectedProductForModal, setSelectedProductForModal] = useState<Product | null>(null);

  // Live scale
  const [liveScaleWeight, setLiveScaleWeight] = useState<number>(0.00);
  const [isScaleLocked, setIsScaleLocked] = useState<boolean>(true);
  const [scaleTare, setScaleTare] = useState<number>(0.00);

  // Checkout
  const [spotDiscount, setSpotDiscount] = useState<number>(0);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('SPOT CASH');
  const [selectedKhataCustomerForBill, setSelectedKhataCustomerForBill] = useState<KhataCustomer | null>(null);
  const [cashReceived, setCashReceived] = useState<number>(0);
  const [memos, setMemos] = useState<MemoRecord[]>(() => {
    try {
      const cached = localStorage.getItem('ricecms_cached_memos');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [isMemosLoading, setIsMemosLoading] = useState<boolean>(() => {
    try {
      const cached = localStorage.getItem('ricecms_cached_memos');
      return !cached || JSON.parse(cached).length === 0;
    } catch {
      return true;
    }
  });
  const memosRef = useRef<MemoRecord[]>([]);
  const [activeReceipt, setActiveReceipt] = useState<MemoRecord | null>(null);

  // Inventory
  const [inventory, setInventory] = useState<InventoryItem[]>(() => {
    try {
      const cached = localStorage.getItem('ricecms_cached_inventory');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [isInventoryLoading, setIsInventoryLoading] = useState<boolean>(() => {
    try {
      const cached = localStorage.getItem('ricecms_cached_inventory');
      return !cached || JSON.parse(cached).length === 0;
    } catch {
      return true;
    }
  });

  // Helper to verify if an ISO date string matches today in Pakistan Standard Time (PKT)
  const isDateToday = (isoStr: string | null): boolean => {
    if (!isoStr) return false;
    try {
      const todayPkt = getPakistanDateIso();
      const targetDate = isoStr.includes('T') ? isoStr.split('T')[0] : parseDateStrToIso(isoStr);
      return targetDate === todayPkt;
    } catch {
      return false;
    }
  };

  // Day-End & Cash Drawer Opening
  const [denominations, setDenominations] = useState<DenominationRow[]>(INITIAL_DENOMINATIONS);

  useEffect(() => {
    // Ensure all 8 denominations (including PKR 20, PKR 10) are present
    setDenominations((prev) => {
      if (prev.length < INITIAL_DENOMINATIONS.length) {
        return INITIAL_DENOMINATIONS.map((initDeno) => {
          const existing = prev.find((p) => p.denomination === initDeno.denomination);
          return existing ? existing : initDeno;
        });
      }
      return prev;
    });
  }, []);
  const [openingFloat, setOpeningFloatState] = useState<number>(() => {
    const savedActive = localStorage.getItem('ricecms_drawer_active');
    if (savedActive !== 'true') return 0;
    const saved = localStorage.getItem('ricecms_opening_float');
    return saved ? parseFloat(saved) : 0;
  });

  const [drawerOpenedAt, setDrawerOpenedAt] = useState<string | null>(() => {
    return localStorage.getItem('ricecms_drawer_opened_at');
  });

  const [isPreviousSessionUnclosed, setIsPreviousSessionUnclosed] = useState<boolean>(false);
  const [isUnclosedModalOpen, setIsUnclosedModalOpen] = useState<boolean>(false);

  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(() => {
    try {
      const savedDate = localStorage.getItem('ricecms_drawer_date');
      const todayPkt = getPakistanDateIso();
      const savedActive = localStorage.getItem('ricecms_drawer_active');
      if (savedActive === 'true' && savedDate === todayPkt) {
        return true;
      }
      return savedActive === 'true';
    } catch {
      return false;
    }
  });

  const [isOpeningModalOpen, setIsOpeningModalOpen] = useState<boolean>(false);

  const setOpeningFloat = (val: number) => {
    setOpeningFloatState(val);
    localStorage.setItem('ricecms_opening_float', val.toString());
  };

  const openDrawer = (amount: number, cashierName?: string, notes?: string) => {
    const todayStr = getPakistanDateIso();
    const now = new Date().toISOString();
    setOpeningFloatState(amount);
    setIsDrawerOpen(true);
    setIsDayClosed(false);
    setIsPreviousSessionUnclosed(false);
    setIsUnclosedModalOpen(false);
    setDrawerOpenedAt(now);
    setIsOpeningModalOpen(false);
    localStorage.removeItem('ricecms_day_closed_date');
    localStorage.setItem('ricecms_opening_float', amount.toString());
    localStorage.setItem('ricecms_drawer_active', 'true');
    localStorage.setItem('ricecms_drawer_opened_at', now);
    localStorage.setItem('ricecms_drawer_date', todayStr);
    saveCashDrawerOpeningDoc(amount, now, cashierName, notes).catch(console.error);
  };

  const closeDrawer = () => {
    setIsDrawerOpen(false);
    setIsPreviousSessionUnclosed(false);
    setIsUnclosedModalOpen(false);
    localStorage.setItem('ricecms_drawer_active', 'false');
    closeCashDrawerDoc().catch(console.error);
  };

  const startNewDay = () => {
    setIsDayClosed(false);
    setIsDrawerOpen(false);
    setIsPreviousSessionUnclosed(false);
    setIsUnclosedModalOpen(false);
    localStorage.setItem('ricecms_drawer_active', 'false');
    localStorage.removeItem('ricecms_day_closed_date');
    setOpeningFloatState(0);
    setDenominations(INITIAL_DENOMINATIONS);
    setCart([]);
    setSupervisorPin('');
    setHandoverNotes('');
    setIsOpeningModalOpen(true);
  };

  const [supervisorPin, setSupervisorPin] = useState<string>('');
  const [handoverNotes, setHandoverNotes] = useState<string>('');
  const [isDayClosed, setIsDayClosed] = useState<boolean>(() => {
    const closedDate = localStorage.getItem('ricecms_day_closed_date');
    const todayPkt = getPakistanDateIso();
    return closedDate === todayPkt;
  });

  // Calculate current session date and session memos (Only memos belonging to this shift / day)
  const sessionDateIso = useMemo(() => {
    if (isPreviousSessionUnclosed && drawerOpenedAt) {
      const parsed = drawerOpenedAt.includes('T') ? drawerOpenedAt.split('T')[0] : parseDateStrToIso(drawerOpenedAt);
      if (parsed) return parsed;
    }
    return getPakistanDateIso();
  }, [isPreviousSessionUnclosed, drawerOpenedAt]);

  const sessionDateStr = useMemo(() => {
    return formatIsoToHuman(sessionDateIso) || getPakistanDateStr();
  }, [sessionDateIso]);

  const sessionMemos = useMemo(() => {
    return memos.filter((m) => {
      const memoIso = parseDateStrToIso(m.dateStr);
      return memoIso === sessionDateIso;
    });
  }, [memos, sessionDateIso]);

  const [isMandiChitOpen, setIsMandiChitOpen] = useState<boolean>(false);

  // Global Image Preview Lightbox
  const [imagePreview, setImagePreview] = useState<ImagePreviewData | null>(null);

  const openImagePreview = (data: ImagePreviewData) => {
    setImagePreview(data);
  };

  const closeImagePreview = () => {
    setImagePreview(null);
  };

  // Language State: 'en' or 'ur' (Persisted in localStorage)
  const [language, setLanguageState] = useState<'en' | 'ur'>(() => {
    return (localStorage.getItem('ricecms_lang') as 'en' | 'ur') || 'en';
  });

  const setLanguage = (lang: 'en' | 'ur') => {
    setLanguageState(lang);
    localStorage.setItem('ricecms_lang', lang);
  };

  // Mobile Navigation Drawer State
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  // ==================== KHATA / UDHAR CUSTOMER BOOK ====================
  const [khataCustomers, setKhataCustomers] = useState<KhataCustomer[]>(() => {
    try {
      const cached = localStorage.getItem('ricecms_cached_khata_customers');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [isCustomersLoading, setIsCustomersLoading] = useState<boolean>(() => {
    try {
      const cached = localStorage.getItem('ricecms_cached_khata_customers');
      return !cached || JSON.parse(cached).length === 0;
    } catch {
      return true;
    }
  });
  const [khataTransactions, setKhataTransactions] = useState<KhataTransaction[]>([]);
  const [selectedKhataCustomerId, setSelectedKhataCustomerId] = useState<string | null>(null);

  // ==================== SUPPLIER / MILL KHATA BOOK ====================
  const [suppliers, setSuppliers] = useState<Supplier[]>(() => {
    try {
      const cached = localStorage.getItem('ricecms_cached_suppliers');
      if (cached) {
        const parsed: Supplier[] = JSON.parse(cached);
        return parsed.filter(
          (s) =>
            !s.id.startsWith('supp-00') &&
            !s.name.toLowerCase().includes('al-rehman') &&
            !s.name.toLowerCase().includes('hafizabad') &&
            !s.name.toLowerCase().includes('madina rice') &&
            !s.name.toLowerCase().includes('mandi bahauddin')
        );
      }
      return [];
    } catch {
      return [];
    }
  });
  const [isSuppliersLoading, setIsSuppliersLoading] = useState<boolean>(() => {
    try {
      const cached = localStorage.getItem('ricecms_cached_suppliers');
      return !cached || JSON.parse(cached).length === 0;
    } catch {
      return true;
    }
  });
  const [supplierTransactions, setSupplierTransactions] = useState<SupplierTransaction[]>(() => {
    try {
      const cached = localStorage.getItem('ricecms_cached_supplier_txs');
      if (cached) {
        const parsed: SupplierTransaction[] = JSON.parse(cached);
        return parsed.filter(
          (t) =>
            !t.id.startsWith('stx-1') &&
            !t.id.startsWith('stx-2') &&
            !t.id.startsWith('stx-3') &&
            !t.id.startsWith('stx-4')
        );
      }
      return [];
    } catch {
      return [];
    }
  });
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);

  // Customizable Filter Tags (Inventory + POS Counter)
  const [filterTags, setFilterTags] = useState<FilterTag[]>(() => getInitialFilterTags());

  const persistFilterTags = (next: FilterTag[]) => {
    setFilterTags(next);
    saveFilterTagsToStorage(next);
    saveFilterTagsDoc(next).catch((err) => console.warn('Filter tags Firestore sync note:', err));
  };

  const addFilterTag = (tag: { en: string; ur?: string; keywords?: string }) => {
    const en = tag.en.trim();
    if (!en) return;
    const ur = (tag.ur || en).trim();
    const id = `tag-${Date.now()}`;
    const nextTag: FilterTag = {
      id,
      en,
      ur,
      keywords: tag.keywords?.trim() || undefined
    };

    // Place new tag before 'Other' if present, otherwise at the end
    const otherIdx = filterTags.findIndex((t) => t.id === 'Other');
    const next =
      otherIdx >= 0
        ? [...filterTags.slice(0, otherIdx), nextTag, ...filterTags.slice(otherIdx)]
        : [...filterTags, nextTag];

    saveCustomCategory(en);
    persistFilterTags(next);
  };

  const updateFilterTag = (id: string, updates: { en: string; ur?: string; keywords?: string }) => {
    const next = filterTags.map((t) =>
      t.id === id
        ? {
            ...t,
            en: updates.en.trim() || t.en,
            ur: updates.ur !== undefined ? (updates.ur.trim() || updates.en.trim()) : t.ur,
            keywords: updates.keywords !== undefined ? (updates.keywords.trim() || undefined) : t.keywords
          }
        : t
    );
    persistFilterTags(next);
  };

  const deleteFilterTag = (id: string) => {
    const next = filterTags.filter((t) => t.id !== id);
    persistFilterTags(next);
  };

  const moveFilterTag = (id: string, direction: 'up' | 'down') => {
    const idx = filterTags.findIndex((t) => t.id === id);
    if (idx < 0) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= filterTags.length) return;
    const next = [...filterTags];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    persistFilterTags(next);
  };

  const resetFilterTags = () => {
    persistFilterTags(DEFAULT_FILTER_TAGS);
  };

  const loginWithProfile = (profile: TerminalUser) => {
    try {
      localStorage.setItem('ricecms_auth_active', 'true');
      localStorage.setItem('ricecms_firestore_auth', 'true');
      localStorage.setItem('ricecms_user_profile', JSON.stringify(profile));
    } catch (_) {}
    setUserProfile(profile);
    setIsTerminalLocked(false);
    setIsAuthLoading(false);
  };

  const logout = async () => {
    try {
      localStorage.removeItem('ricecms_auth_active');
      localStorage.removeItem('ricecms_firestore_auth');
      localStorage.removeItem('ricecms_user_profile');
      await logoutFirebase();
    } catch (e) {
      console.error('Logout error:', e);
    }
    setCurrentUser(null);
    setUserProfile(null);
    setIsTerminalLocked(true);
  };

  // Synchronize Firebase Auth & Firestore in real time
  useEffect(() => {
    // Purge any cached mock data from localStorage immediately on startup
    try {
      const cachedSupps = localStorage.getItem('ricecms_cached_suppliers');
      if (
        cachedSupps &&
        (cachedSupps.includes('Al-Rehman') ||
          cachedSupps.includes('supp-001') ||
          cachedSupps.includes('Hafizabad') ||
          cachedSupps.includes('Madina Rice'))
      ) {
        localStorage.removeItem('ricecms_cached_suppliers');
        localStorage.removeItem('ricecms_cached_supplier_txs');
      }
      const cachedCusts = localStorage.getItem('ricecms_cached_khata_customers');
      if (cachedCusts && (cachedCusts.includes('khata-cust-01') || cachedCusts.includes('Haji Rasheed'))) {
        localStorage.removeItem('ricecms_cached_khata_customers');
      }
    } catch (_) {}

    // Clean any legacy mock data from Firestore
    clearMockDataIfPresent().catch((err) => {
      console.warn('Mock cleanup notice:', err);
    });

    // Listen to Firebase Authentication State
    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const profile = await getOrCreateUserDoc(fbUser);
          if (profile && profile.status === 'Inactive') {
            localStorage.removeItem('ricecms_auth_active');
            localStorage.removeItem('ricecms_firestore_auth');
            localStorage.removeItem('ricecms_user_profile');
            await logoutFirebase().catch(console.error);
            setCurrentUser(null);
            setUserProfile(null);
            setIsTerminalLocked(true);
            setIsAuthLoading(false);
            return;
          }
          localStorage.setItem('ricecms_auth_active', 'true');
          localStorage.removeItem('ricecms_firestore_auth');
          setCurrentUser(fbUser);
          setIsTerminalLocked(false);
          setUserProfile(profile);
          if (profile) {
            localStorage.setItem('ricecms_user_profile', JSON.stringify(profile));
          }
        } catch (err) {
          console.error('Failed to sync user profile:', err);
          localStorage.setItem('ricecms_auth_active', 'true');
          setCurrentUser(fbUser);
          setIsTerminalLocked(false);
        }
      } else {
        const isFirestoreAuth = localStorage.getItem('ricecms_firestore_auth') === 'true';
        const savedProfileRaw = localStorage.getItem('ricecms_user_profile');
        if (isFirestoreAuth && savedProfileRaw) {
          try {
            const parsed: TerminalUser = JSON.parse(savedProfileRaw);
            const verified = await verifyUserSessionDoc(parsed.id, parsed.email);
            if (verified && verified.status !== 'Inactive') {
              localStorage.setItem('ricecms_auth_active', 'true');
              localStorage.setItem('ricecms_user_profile', JSON.stringify(verified));
              setUserProfile(verified);
              setIsTerminalLocked(false);
              setIsAuthLoading(false);
              return;
            }
          } catch (err) {
            console.error('Firestore session check failed:', err);
          }
        }
        localStorage.removeItem('ricecms_auth_active');
        localStorage.removeItem('ricecms_firestore_auth');
        localStorage.removeItem('ricecms_user_profile');
        setCurrentUser(null);
        setUserProfile(null);
        setIsTerminalLocked(true);
      }
      setIsAuthLoading(false);
    });

    // Live Firestore Subscriptions (Clean direct sync, no mock fallback)
    const unsubInv = subscribeToInventory((items) => {
      const sanitized = (items || []).map((item) => {
        let packWeight = item.unitsPerPack;
        if (!packWeight || packWeight <= 0) {
          const matched = getPackagingPreset(item.packagingStandard);
          packWeight = matched.unitsPerPack || 25;
        }

        // Auto-correct any mismatched bagsCount from previous /50 bug
        if (packWeight > 0 && item.physicalStockKg > 0) {
          const expectedBags = Math.floor(item.physicalStockKg / packWeight);
          if (item.bagsCount > expectedBags) {
            updateInventoryItemDoc(item.id, { bagsCount: expectedBags }).catch(console.error);
            return { ...item, bagsCount: expectedBags, unitsPerPack: packWeight };
          }
        }
        return item;
      });

      setInventory(sanitized);
      setIsInventoryLoading(false);
      try {
        localStorage.setItem('ricecms_cached_inventory', JSON.stringify(sanitized));
      } catch (_) {}
    });

    const unsubProds = subscribeToProducts((prods) => {
      setProducts(prods || []);
      setIsProductsLoading(false);
      try {
        localStorage.setItem('ricecms_cached_products', JSON.stringify(prods || []));
      } catch (_) {}
    });

    const unsubMemos = subscribeToMemos((memosList) => {
      memosRef.current = memosList || [];
      setMemos(memosList || []);
      setIsMemosLoading(false);
      try {
        localStorage.setItem('ricecms_cached_memos', JSON.stringify(memosList || []));
      } catch (_) {}
    });

    const unsubCusts = subscribeToKhataCustomers((custs) => {
      // Auto-correct any customer whose opening balance was doubled due to previous firestore update
      const sanitized = (custs || []).map((c) => {
        if (c.shopName.toLowerCase().includes('ali clinic') && c.currentBalance === 400 && c.totalCredit === 0) {
          updateKhataCustomerDoc(c.id, { totalDebit: 200, currentBalance: 200 }).catch(console.error);
          return { ...c, totalDebit: 200, currentBalance: 200 };
        }
        return c;
      });
      setKhataCustomers(sanitized);
      setIsCustomersLoading(false);
      try {
        localStorage.setItem('ricecms_cached_khata_customers', JSON.stringify(sanitized || []));
      } catch (_) {}
      if (sanitized && sanitized.length > 0) {
        setSelectedKhataCustomerId((prev) => prev || sanitized[0].id);
      }
    });

    const unsubTxs = subscribeToKhataTransactions((txs) => {
      setKhataTransactions(txs || []);
    });

    const unsubSupps = subscribeToSuppliers((supps) => {
      const cleaned = (supps || []).filter(
        (s) =>
          !s.id.startsWith('supp-00') &&
          !s.name.toLowerCase().includes('al-rehman') &&
          !s.name.toLowerCase().includes('hafizabad') &&
          !s.name.toLowerCase().includes('madina rice') &&
          !s.name.toLowerCase().includes('mandi bahauddin')
      );
      setSuppliers(cleaned);
      setIsSuppliersLoading(false);
      try {
        localStorage.setItem('ricecms_cached_suppliers', JSON.stringify(cleaned));
      } catch (_) {}
      if (cleaned.length > 0) {
        setSelectedSupplierId((prev) => (prev && cleaned.some((s) => s.id === prev) ? prev : cleaned[0].id));
      } else {
        setSelectedSupplierId(null);
      }
    });

    const unsubSuppTxs = subscribeToSupplierTransactions((txs) => {
      const cleaned = (txs || []).filter(
        (t) =>
          !t.id.startsWith('stx-1') &&
          !t.id.startsWith('stx-2') &&
          !t.id.startsWith('stx-3') &&
          !t.id.startsWith('stx-4')
      );
      setSupplierTransactions(cleaned);
      try {
        localStorage.setItem('ricecms_cached_supplier_txs', JSON.stringify(cleaned));
      } catch (_) {}
    });

    const unsubDrawer = subscribeToCashDrawer((d) => {
      if (d) {
        const todayPkt = getPakistanDateIso();
        const openedDate = d.drawerOpenedAt
          ? (d.drawerOpenedAt.includes('T') ? d.drawerOpenedAt.split('T')[0] : parseDateStrToIso(d.drawerOpenedAt))
          : null;
        const isToday = openedDate === todayPkt;

        if (d.isDrawerOpen && isToday) {
          // Active drawer for today - keep open across reloads and tab navigations
          setOpeningFloatState(d.openingFloat || 0);
          setDrawerOpenedAt(d.drawerOpenedAt || null);
          setIsDrawerOpen(true);
          setIsOpeningModalOpen(false);
          setIsPreviousSessionUnclosed(false);
          setIsUnclosedModalOpen(false);
          localStorage.setItem('ricecms_drawer_active', 'true');
          localStorage.setItem('ricecms_drawer_date', todayPkt);
          localStorage.setItem('ricecms_opening_float', (d.openingFloat || 0).toString());
          if (d.drawerOpenedAt) {
            localStorage.setItem('ricecms_drawer_opened_at', d.drawerOpenedAt);
          }
          return;
        }

        if (d.isDrawerOpen && !isToday && d.drawerOpenedAt) {
          // Drawer was opened on a previous day and not closed
          if (memosRef.current.length > 0) {
            setIsPreviousSessionUnclosed(true);
            setIsUnclosedModalOpen(true);
            setIsDrawerOpen(false);
          } else {
            // Clean reset if there were no memos recorded
            closeCashDrawerDoc().catch(console.error);
            setIsPreviousSessionUnclosed(false);
            setIsUnclosedModalOpen(false);
            setIsDrawerOpen(false);
            localStorage.setItem('ricecms_drawer_active', 'false');
            localStorage.removeItem('ricecms_drawer_opened_at');
            localStorage.removeItem('ricecms_drawer_date');
          }
          return;
        }

        if (!d.isDrawerOpen) {
          // Fallback: check if opened locally today
          const localActive = localStorage.getItem('ricecms_drawer_active') === 'true';
          const localDate = localStorage.getItem('ricecms_drawer_date');
          if (localActive && localDate === todayPkt) {
            setIsDrawerOpen(true);
            setIsOpeningModalOpen(false);
            return;
          }

          setOpeningFloatState(0);
          setDrawerOpenedAt(null);
          setIsDrawerOpen(false);
          setIsPreviousSessionUnclosed(false);
          setIsUnclosedModalOpen(false);
          localStorage.setItem('ricecms_drawer_active', 'false');
          localStorage.setItem('ricecms_opening_float', '0');
          localStorage.removeItem('ricecms_drawer_opened_at');
          localStorage.removeItem('ricecms_drawer_date');
        }
      }
    });

    const unsubTags = subscribeToFilterTags((remoteTags) => {
      if (remoteTags && remoteTags.length > 0) {
        setFilterTags(remoteTags);
        saveFilterTagsToStorage(remoteTags);
      }
    });

    return () => {
      unsubAuth();
      unsubInv();
      unsubProds();
      unsubMemos();
      unsubCusts();
      unsubTxs();
      unsubSupps();
      unsubSuppTxs();
      unsubDrawer();
      unsubTags();
    };
  }, []);

  const addKhataCustomer = (data: {
    customerName: string;
    urduName?: string;
    shopName: string;
    phone: string;
    address: string;
    creditLimit?: number;
    openingBalance?: number;
    notes?: string;
  }): KhataCustomer => {
    const openingBal = data.openingBalance || 0;
    const newCust: KhataCustomer = {
      id: `khata-cust-${Date.now()}`,
      customerName: data.customerName.trim(),
      urduName: data.urduName?.trim() || data.customerName.trim(),
      shopName: data.shopName.trim(),
      phone: data.phone.trim(),
      address: data.address.trim(),
      creditLimit: data.creditLimit || 50000,
      totalDebit: openingBal,
      totalCredit: 0,
      currentBalance: openingBal,
      status: openingBal > 0 ? 'ACTIVE' : 'SETTLED',
      createdAt: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      lastTransactionDate: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      notes: data.notes?.trim() || ''
    };

    setKhataCustomers((prev) => [newCust, ...prev]);
    setSelectedKhataCustomerId(newCust.id);

    // Persist to Firestore
    addKhataCustomerDoc(newCust).catch(console.error);

    if (openingBal > 0) {
      const now = new Date();
      const openTx: KhataTransaction = {
        id: `tx-${Date.now()}`,
        customerId: newCust.id,
        dateStr: now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        timeStr: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} PKT`,
        timestamp: Date.now(),
        type: 'OPENING_BALANCE',
        description: 'سابقہ پرانا کھاتہ (Opening Balance Brought Forward)',
        debit: openingBal,
        credit: 0,
        balanceAfter: openingBal,
        notes: 'Initial balance recorded at account opening'
      };
      setKhataTransactions((prev) => [openTx, ...prev]);
      addKhataTransactionDoc(openTx).catch(console.error);
    }

    return newCust;
  };

  const updateKhataCustomer = (id: string, updated: Partial<KhataCustomer>) => {
    setKhataCustomers((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...updated } : c))
    );
    updateKhataCustomerDoc(id, updated).catch(console.error);
  };

  const deleteKhataCustomer = (id: string) => {
    setKhataCustomers((prev) => prev.filter((c) => c.id !== id));
    setKhataTransactions((prev) => prev.filter((tx) => tx.customerId !== id));
    if (selectedKhataCustomerId === id) {
      const remaining = khataCustomers.filter((c) => c.id !== id);
      setSelectedKhataCustomerId(remaining[0]?.id || null);
    }
    deleteKhataCustomerDoc(id).catch(console.error);
  };

  const addKhataPurchase = (
    customerId: string,
    amount: number,
    description: string,
    items?: KhataItemEntry[],
    notes?: string
  ) => {
    const cust = khataCustomers.find((c) => c.id === customerId);
    if (!cust) return;

    const newBalance = cust.currentBalance + amount;
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} PKT`;

    const newTx: KhataTransaction = {
      id: `tx-${Date.now()}`,
      customerId,
      dateStr,
      timeStr,
      timestamp: Date.now(),
      type: 'PURCHASE',
      description,
      items,
      debit: amount,
      credit: 0,
      balanceAfter: newBalance,
      referenceNo: `INV-${Math.floor(10000 + Math.random() * 90000)}`,
      notes
    };

    setKhataTransactions((prev) => [newTx, ...prev]);

    setKhataCustomers((prev) =>
      prev.map((c) => {
        if (c.id === customerId) {
          return {
            ...c,
            totalDebit: c.totalDebit + amount,
            currentBalance: newBalance,
            status: newBalance > 0 ? 'ACTIVE' : 'SETTLED',
            lastTransactionDate: dateStr
          };
        }
        return c;
      })
    );

    addKhataTransactionDoc(newTx).catch(console.error);
  };

  const addKhataPayment = (
    customerId: string,
    amount: number,
    paymentMode: 'CASH' | 'RAAST' | 'BANK' | 'CHEQUE',
    notes?: string,
    referenceNo?: string
  ) => {
    const cust = khataCustomers.find((c) => c.id === customerId);
    if (!cust) return;

    const newBalance = Math.max(0, cust.currentBalance - amount);
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} PKT`;

    const newTx: KhataTransaction = {
      id: `tx-${Date.now()}`,
      customerId,
      dateStr,
      timeStr,
      timestamp: Date.now(),
      type: 'PAYMENT',
      description:
        language === 'ur'
          ? `وصولی رقم (${paymentMode}): PKR ${amount.toLocaleString()} ادا کی گئی`
          : `Payment Received (${paymentMode}): PKR ${amount.toLocaleString()}`,
      debit: 0,
      credit: amount,
      balanceAfter: newBalance,
      paymentMode,
      referenceNo: referenceNo || `RCPT-${Math.floor(100 + Math.random() * 900)}`,
      notes
    };

    setKhataTransactions((prev) => [newTx, ...prev]);

    setKhataCustomers((prev) =>
      prev.map((c) => {
        if (c.id === customerId) {
          return {
            ...c,
            totalCredit: c.totalCredit + amount,
            currentBalance: newBalance,
            status: newBalance <= 0 ? 'SETTLED' : 'ACTIVE',
            lastTransactionDate: dateStr
          };
        }
        return c;
      })
    );

    addKhataTransactionDoc(newTx).catch(console.error);
  };

  const deleteKhataTransaction = (txId: string) => {
    const tx = khataTransactions.find((t) => t.id === txId);
    if (!tx) return;

    setKhataTransactions((prev) => prev.filter((t) => t.id !== txId));

    setKhataCustomers((prev) =>
      prev.map((c) => {
        if (c.id === tx.customerId) {
          const newDebit = (tx.type === 'PURCHASE' || tx.type === 'OPENING_BALANCE') ? c.totalDebit - tx.debit : c.totalDebit;
          const newCredit = tx.type === 'PAYMENT' ? c.totalCredit - tx.credit : c.totalCredit;
          const newBalance = Math.max(0, newDebit - newCredit);
          return {
            ...c,
            totalDebit: newDebit,
            totalCredit: newCredit,
            currentBalance: newBalance,
            status: newBalance <= 0 ? 'SETTLED' : 'ACTIVE'
          };
        }
        return c;
      })
    );

    deleteKhataTransactionDoc(tx.id, tx.customerId, tx.debit || 0, tx.credit || 0, tx.type).catch(console.error);
  };

  // ==================== SUPPLIER / MILL KHATA ACTIONS ====================
  const addSupplier = (data: {
    name: string;
    urduName?: string;
    contactPerson?: string;
    phone: string;
    city: string;
    address?: string;
    openingBalance?: number;
    notes?: string;
  }) => {
    const openingBal = data.openingBalance || 0;
    const newSupp: Supplier = {
      id: `supp-${Date.now()}`,
      name: data.name.trim(),
      urduName: data.urduName?.trim() || undefined,
      contactPerson: data.contactPerson?.trim() || undefined,
      phone: data.phone.trim(),
      city: data.city.trim(),
      address: data.address?.trim() || undefined,
      totalPurchases: openingBal,
      totalPaid: 0,
      currentBalance: openingBal,
      status: openingBal > 0 ? 'ACTIVE' : 'SETTLED',
      createdAt: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      lastTransactionDate: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      notes: data.notes?.trim() || ''
    };

    setSuppliers((prev) => {
      const next = [newSupp, ...prev];
      try { localStorage.setItem('ricecms_cached_suppliers', JSON.stringify(next)); } catch (_) {}
      return next;
    });
    setSelectedSupplierId(newSupp.id);

    addSupplierDoc(newSupp).catch(console.error);

    if (openingBal > 0) {
      const now = new Date();
      const openTx: SupplierTransaction = {
        id: `stx-${Date.now()}`,
        supplierId: newSupp.id,
        dateStr: now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        timeStr: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} PKT`,
        timestamp: Date.now(),
        type: 'OPENING_BALANCE',
        description: 'سابقہ پرانا کھاتہ (Opening Balance Payable)',
        billAmount: openingBal,
        paidAmount: 0,
        balanceAfter: openingBal,
        notes: 'Initial balance recorded at supplier account opening'
      };
      setSupplierTransactions((prev) => {
        const next = [openTx, ...prev];
        try { localStorage.setItem('ricecms_cached_supplier_txs', JSON.stringify(next)); } catch (_) {}
        return next;
      });
      addSupplierTransactionDoc(openTx).catch(console.error);
    }

    return newSupp;
  };

  const updateSupplier = (id: string, updated: Partial<Supplier>) => {
    setSuppliers((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, ...updated } : s));
      try { localStorage.setItem('ricecms_cached_suppliers', JSON.stringify(next)); } catch (_) {}
      return next;
    });
    updateSupplierDoc(id, updated).catch(console.error);
  };

  const deleteSupplier = (id: string) => {
    setSuppliers((prev) => {
      const next = prev.filter((s) => s.id !== id);
      try { localStorage.setItem('ricecms_cached_suppliers', JSON.stringify(next)); } catch (_) {}
      return next;
    });
    setSupplierTransactions((prev) => {
      const next = prev.filter((tx) => tx.supplierId !== id);
      try { localStorage.setItem('ricecms_cached_supplier_txs', JSON.stringify(next)); } catch (_) {}
      return next;
    });
    if (selectedSupplierId === id) {
      const remaining = suppliers.filter((s) => s.id !== id);
      setSelectedSupplierId(remaining[0]?.id || null);
    }
    deleteSupplierDoc(id).catch(console.error);
  };

  const addSupplierPurchase = (
    supplierId: string,
    data: {
      billAmount: number;
      description: string;
      items?: SupplierItemEntry[];
      vehicleNo?: string;
      biltyNo?: string;
      notes?: string;
      updateInventoryStock?: boolean;
    }
  ) => {
    const supp = suppliers.find((s) => s.id === supplierId);
    if (!supp) return;

    const newBalance = supp.currentBalance + data.billAmount;
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} PKT`;

    const newTx: SupplierTransaction = {
      id: `stx-${Date.now()}`,
      supplierId,
      dateStr,
      timeStr,
      timestamp: Date.now(),
      type: 'PURCHASE',
      description: data.description,
      items: data.items,
      vehicleNo: data.vehicleNo?.trim() || undefined,
      biltyNo: data.biltyNo?.trim() || undefined,
      billAmount: data.billAmount,
      paidAmount: 0,
      balanceAfter: newBalance,
      notes: data.notes
    };

    setSupplierTransactions((prev) => {
      const next = [newTx, ...prev];
      try { localStorage.setItem('ricecms_cached_supplier_txs', JSON.stringify(next)); } catch (_) {}
      return next;
    });

    setSuppliers((prev) => {
      const next = prev.map((s) => {
        if (s.id === supplierId) {
          return {
            ...s,
            totalPurchases: s.totalPurchases + data.billAmount,
            currentBalance: newBalance,
            status: (newBalance > 0 ? 'ACTIVE' : 'SETTLED') as 'ACTIVE' | 'SETTLED',
            lastTransactionDate: dateStr
          };
        }
        return s;
      });
      try { localStorage.setItem('ricecms_cached_suppliers', JSON.stringify(next)); } catch (_) {}
      return next;
    });

    addSupplierTransactionDoc(newTx).catch(console.error);

    // If auto-update stock is selected
    if (data.updateInventoryStock && data.items && data.items.length > 0) {
      data.items.forEach((it) => {
        const matchedItem = inventory.find(
          (inv) =>
            inv.varietyName.toLowerCase().includes(it.productName.toLowerCase()) ||
            it.productName.toLowerCase().includes(inv.varietyName.toLowerCase())
        );
        if (matchedItem) {
          addStockInward(
            matchedItem.id,
            it.totalKg,
            it.bags,
            it.ratePerKg || (it.ratePerBag ? Math.round(it.ratePerBag / it.weightPerBag) : matchedItem.costPerKg)
          );
        }
      });
    }
  };

  const addSupplierPayment = (
    supplierId: string,
    data: {
      paidAmount: number;
      paymentMode: 'CASH' | 'RAAST' | 'BANK' | 'CHEQUE';
      referenceNo?: string;
      notes?: string;
    }
  ) => {
    const supp = suppliers.find((s) => s.id === supplierId);
    if (!supp) return;

    const newBalance = Math.max(0, supp.currentBalance - data.paidAmount);
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} PKT`;

    const newTx: SupplierTransaction = {
      id: `stx-${Date.now()}`,
      supplierId,
      dateStr,
      timeStr,
      timestamp: Date.now(),
      type: 'PAYMENT',
      description:
        language === 'ur'
          ? `ادائیگی بذریعہ (${data.paymentMode}): PKR ${data.paidAmount.toLocaleString()} ادا کی گئی`
          : `Payment via (${data.paymentMode}): PKR ${data.paidAmount.toLocaleString()} paid`,
      billAmount: 0,
      paidAmount: data.paidAmount,
      balanceAfter: newBalance,
      paymentMode: data.paymentMode,
      referenceNo: data.referenceNo,
      notes: data.notes
    };

    setSupplierTransactions((prev) => {
      const next = [newTx, ...prev];
      try { localStorage.setItem('ricecms_cached_supplier_txs', JSON.stringify(next)); } catch (_) {}
      return next;
    });

    setSuppliers((prev) => {
      const next = prev.map((s) => {
        if (s.id === supplierId) {
          return {
            ...s,
            totalPaid: s.totalPaid + data.paidAmount,
            currentBalance: newBalance,
            status: (newBalance <= 0 ? 'SETTLED' : 'ACTIVE') as 'ACTIVE' | 'SETTLED',
            lastTransactionDate: dateStr
          };
        }
        return s;
      });
      try { localStorage.setItem('ricecms_cached_suppliers', JSON.stringify(next)); } catch (_) {}
      return next;
    });

    addSupplierTransactionDoc(newTx).catch(console.error);
  };

  const deleteSupplierTransaction = (txId: string) => {
    const tx = supplierTransactions.find((t) => t.id === txId);
    if (!tx) return;

    setSupplierTransactions((prev) => {
      const next = prev.filter((t) => t.id !== txId);
      try { localStorage.setItem('ricecms_cached_supplier_txs', JSON.stringify(next)); } catch (_) {}
      return next;
    });

    setSuppliers((prev) => {
      const next = prev.map((s) => {
        if (s.id === tx.supplierId) {
          const newPurchases = (tx.type === 'PURCHASE' || tx.type === 'OPENING_BALANCE')
            ? Math.max(0, s.totalPurchases - tx.billAmount)
            : s.totalPurchases;
          const newPaid = tx.type === 'PAYMENT'
            ? Math.max(0, s.totalPaid - tx.paidAmount)
            : s.totalPaid;
          const newBalance = Math.max(0, newPurchases - newPaid);
          return {
            ...s,
            totalPurchases: newPurchases,
            totalPaid: newPaid,
            currentBalance: newBalance,
            status: (newBalance <= 0 ? 'SETTLED' : 'ACTIVE') as 'ACTIVE' | 'SETTLED'
          };
        }
        return s;
      });
      try { localStorage.setItem('ricecms_cached_suppliers', JSON.stringify(next)); } catch (_) {}
      return next;
    });

    deleteSupplierTransactionDoc(tx.id, tx.supplierId, tx.billAmount || 0, tx.paidAmount || 0, tx.type).catch(console.error);
  };

  const addToCart = (newItem: CartItem) => {
    setCart((prev) => [...prev, newItem]);
  };

  const removeFromCart = (id: string) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const updateCartItemRate = (id: string, newRate: number) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const validRate = Math.max(0, newRate);
          return {
            ...item,
            ratePerKg: validRate,
            subtotal: Math.round(item.netWeight * validRate)
          };
        }
        return item;
      })
    );
  };

  const updateCartItemQty = (id: string, newQtyOrWeight: number) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const validWeight = Math.max(0.001, newQtyOrWeight);
          return {
            ...item,
            netWeight: validWeight,
            grossWeight: validWeight + (item.tareWeight || 0),
            subtotal: Math.round(validWeight * item.ratePerKg)
          };
        }
        return item;
      })
    );
  };

  const clearCart = () => {
    setCart([]);
    setSpotDiscount(0);
  };

  const completeSale = (options?: {
    khataCustomer?: KhataCustomer | null;
    partialCash?: number;
    customPaymentMode?: PaymentMode;
  }): MemoRecord | null => {
    if (cart.length === 0) return null;

    const gross = cart.reduce((sum, item) => sum + item.subtotal, 0);
    const net = gross - spotDiscount;
    const totalWeight = cart.reduce((sum, item) => sum + item.netWeight, 0);

    const now = new Date();
    const maxSeq = memos.reduce((max, m) => {
      const num = parseInt(m.memoNo.replace(/\D/g, ''), 10);
      return !isNaN(num) && num > max ? num : max;
    }, 0);
    const memoSeq = String(Math.max(memos.length, maxSeq) + 1).padStart(4, '0');
    const memoId = `memo-${memoSeq}`;

    const cashierLabel = userProfile
      ? (language === 'ur' ? userProfile.urduName || userProfile.name : userProfile.name)
      : currentUser?.displayName || currentUser?.email?.split('@')[0] || (language === 'ur' ? 'کیشیئر' : 'Cashier');

    const effectivePaymentMode = options?.customPaymentMode || paymentMode;
    const targetKhataCust = options?.khataCustomer !== undefined ? options.khataCustomer : selectedKhataCustomerForBill;
    const isKhata = effectivePaymentMode === 'KHATA / CREDIT' || Boolean(targetKhataCust && effectivePaymentMode !== 'SPOT CASH' && effectivePaymentMode !== 'RAAST ONLINE');

    let customerName = 'Counter Retail Buyer';
    let customerMeta = 'Spot Cash • Counter 01';
    let finalPaymentMode: PaymentMode = effectivePaymentMode;
    let khataCustId: string | undefined = undefined;

    if (isKhata && targetKhataCust) {
      finalPaymentMode = 'KHATA / CREDIT';
      khataCustId = targetKhataCust.id;
      const shop = targetKhataCust.shopName?.trim();
      const person = targetKhataCust.customerName?.trim();
      customerName = shop ? `${shop}${person && person !== shop ? ` (${person})` : ''}` : (person || 'Khata Customer');
      customerMeta = `Khata Account • ${targetKhataCust.phone || 'Udhar'}`;
    }

    const newRecord: MemoRecord = {
      id: memoId,
      memoNo: `#${memoSeq}`,
      dateStr: now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      timeStr: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')} PKT`,
      customerName,
      customerMeta,
      itemsSummary: cart.map((c) => c.product.name).join(' + '),
      weightSummary: `${cart.length} Items (${totalWeight.toFixed(2)} KG)`,
      paymentMode: finalPaymentMode,
      grossAmount: gross,
      discount: spotDiscount,
      netAmount: net,
      items: [...cart],
      cashier: cashierLabel,
      counterId: 'Counter 01',
      khataCustomerId: khataCustId
    };

    setMemos([newRecord, ...memos]);
    setActiveReceipt(newRecord);

    // If Khata sale, automatically record purchase to customer's Khata ledger
    if (finalPaymentMode === 'KHATA / CREDIT' && targetKhataCust) {
      const itemSummary = cart
        .map((c) => `${c.product.urduName || c.product.name} (${c.netWeight < 1 ? c.netWeight.toFixed(3) : c.netWeight.toFixed(2)} ${c.mode === 'packet' ? 'pkt' : 'kg'})`)
        .join(', ');

      const desc = language === 'ur'
        ? `کیش میمو ${newRecord.memoNo} (کاؤنٹر بل) - ${itemSummary}`
        : `Cash Memo ${newRecord.memoNo} (POS Counter Bill) - ${itemSummary}`;

      const khataItems: KhataItemEntry[] = cart.map((c) => ({
        productName: c.product.name,
        urduName: c.product.urduName,
        quantity: c.netWeight,
        unit: c.mode === 'packet' ? 'packet' : 'kg',
        rate: c.ratePerKg,
        subtotal: c.subtotal
      }));

      addKhataPurchase(
        targetKhataCust.id,
        net,
        desc,
        khataItems,
        `POS Counter Memo ${newRecord.memoNo}. Spot Discount: PKR ${spotDiscount}`
      );

      const partial = options?.partialCash || 0;
      if (partial > 0) {
        addKhataPayment(
          targetKhataCust.id,
          partial,
          'CASH',
          language === 'ur'
            ? `برائے میمو ${newRecord.memoNo} کے موقع پر نقد وصولی (Spot Cash on Counter)`
            : `Cash paid on spot for Memo ${newRecord.memoNo}`,
          newRecord.memoNo
        );
      }

      setSelectedKhataCustomerForBill(null);
    }

    // Optimistically decrement local stock for inventory & products in real time
    const soldItems = [...cart];
    if (soldItems.length > 0) {
      setInventory((prev) => {
        const updated = prev.map((invItem) => {
          const matching = soldItems.filter(
            (c) =>
              c.product.id === invItem.id ||
              (c.product.name && c.product.name.trim().toLowerCase() === invItem.varietyName.trim().toLowerCase()) ||
              (c.product.urduName && invItem.urduName && c.product.urduName.trim() === invItem.urduName.trim())
          );
          const totalSold = matching.reduce((sum, c) => sum + (c.netWeight || 0), 0);
          if (totalSold > 0) {
            const newQty = Math.max(0, invItem.physicalStockKg - totalSold);
            const packWeight = invItem.unitsPerPack && invItem.unitsPerPack > 0 ? invItem.unitsPerPack : 25;
            const isLoose = invItem.packagingStandard?.includes('Loose') || invItem.packagingStandard?.includes('Minor') || invItem.packagingStandard === 'loose_minor';
            const newBags = isLoose ? 0 : Math.floor(newQty / packWeight);
            const threshold = invItem.minStockThreshold !== undefined ? invItem.minStockThreshold : 20;
            const computedStatus: InventoryItem['lotStatus'] = newQty <= 0 ? 'Out of Stock' : newQty <= (threshold / 2) ? 'Critical Low' : newQty <= threshold ? 'Low Stock' : 'In Stock';
            return {
              ...invItem,
              physicalStockKg: Math.round(newQty * 100) / 100,
              bagsCount: newBags,
              lotStatus: computedStatus
            };
          }
          return invItem;
        });
        try {
          localStorage.setItem('ricecms_cached_inventory', JSON.stringify(updated));
        } catch (_) {}
        return updated;
      });

      setProducts((prev) => {
        const updated = prev.map((prod) => {
          const matching = soldItems.filter(
            (c) =>
              c.product.id === prod.id ||
              (c.product.name && c.product.name.trim().toLowerCase() === prod.name.trim().toLowerCase()) ||
              (c.product.urduName && prod.urduName && c.product.urduName.trim() === prod.urduName.trim())
          );
          const totalSold = matching.reduce((sum, c) => sum + (c.netWeight || 0), 0);
          if (totalSold > 0) {
            const newAvail = Math.max(0, (prod.availableKg || 0) - totalSold);
            const threshold = prod.minStockThreshold !== undefined ? prod.minStockThreshold : 20;
            const isPcs = prod.unitLabel?.includes('pc') || prod.unitLabel?.includes('piece') || prod.unitLabel?.includes('pkt') || prod.unitLabel?.includes('can') || prod.unitLabel?.includes('tin');
            const isLiter = prod.unitLabel?.includes('liter') || prod.unitLabel?.includes('L');
            const roundedAvail = Math.round(newAvail * 100) / 100;
            const stockLabel = isPcs
              ? `${Math.round(roundedAvail)} Pcs`
              : isLiter
              ? `${roundedAvail} L`
              : (roundedAvail < 1 && roundedAvail > 0 ? `${Math.round(roundedAvail * 1000)}g (${roundedAvail} kg)` : `${roundedAvail} KG`);
            return {
              ...prod,
              availableKg: roundedAvail,
              availableStockLabel: stockLabel,
              isLowStock: roundedAvail <= threshold
            };
          }
          return prod;
        });
        try {
          localStorage.setItem('ricecms_cached_products', JSON.stringify(updated));
        } catch (_) {}
        return updated;
      });
    }

    clearCart();

    // Persist to Firestore and decrement stock in real time
    createMemoDoc(newRecord).catch(console.error);

    return newRecord;
  };

  const deleteMemo = async (memoId: string): Promise<void> => {
    const target = memos.find((m) => m.id === memoId);
    if (!target) return;

    // 1. Remove from local memos state
    setMemos((prev) => {
      const updated = prev.filter((m) => m.id !== memoId);
      try {
        localStorage.setItem('ricecms_cached_memos', JSON.stringify(updated));
      } catch (_) {}
      return updated;
    });
    if (activeReceipt?.id === memoId) {
      setActiveReceipt(null);
    }

    // 2. Restore stock locally for sold items
    if (target.items && target.items.length > 0) {
      setInventory((prev) => {
        const updated = prev.map((invItem) => {
          const totalSold = target.items
            .filter(
              (it) =>
                it.product?.id === invItem.id ||
                (it.product?.name && it.product.name.trim().toLowerCase() === invItem.varietyName.trim().toLowerCase()) ||
                (it.product?.urduName && invItem.urduName && it.product.urduName.trim() === invItem.urduName.trim())
            )
            .reduce((sum, it) => sum + (it.netWeight || 0), 0);

          if (totalSold > 0) {
            const restoredQty = invItem.physicalStockKg + totalSold;
            const packWeight = invItem.unitsPerPack && invItem.unitsPerPack > 0 ? invItem.unitsPerPack : 25;
            const isLoose = invItem.packagingStandard?.includes('Loose') || invItem.packagingStandard?.includes('Minor') || invItem.packagingStandard === 'loose_minor';
            const newBags = isLoose ? 0 : Math.floor(restoredQty / packWeight);
            const threshold = invItem.minStockThreshold !== undefined ? invItem.minStockThreshold : 20;
            const computedStatus: InventoryItem['lotStatus'] = restoredQty <= 0 ? 'Out of Stock' : restoredQty <= (threshold / 2) ? 'Critical Low' : restoredQty <= threshold ? 'Low Stock' : 'In Stock';
            return {
              ...invItem,
              physicalStockKg: Math.round(restoredQty * 100) / 100,
              bagsCount: newBags,
              lotStatus: computedStatus
            };
          }
          return invItem;
        });
        try {
          localStorage.setItem('ricecms_cached_inventory', JSON.stringify(updated));
        } catch (_) {}
        return updated;
      });

      setProducts((prev) => {
        const updated = prev.map((prod) => {
          const totalSold = target.items
            .filter(
              (it) =>
                it.product?.id === prod.id ||
                (it.product?.name && it.product.name.trim().toLowerCase() === prod.name.trim().toLowerCase()) ||
                (it.product?.urduName && prod.urduName && it.product.urduName.trim() === prod.urduName.trim())
            )
            .reduce((sum, it) => sum + (it.netWeight || 0), 0);

          if (totalSold > 0) {
            const restoredAvail = (prod.availableKg || 0) + totalSold;
            const threshold = prod.minStockThreshold !== undefined ? prod.minStockThreshold : 20;
            const isPcs = prod.unitLabel?.includes('pc') || prod.unitLabel?.includes('piece') || prod.unitLabel?.includes('pkt') || prod.unitLabel?.includes('can') || prod.unitLabel?.includes('tin');
            const isLiter = prod.unitLabel?.includes('liter') || prod.unitLabel?.includes('L');
            const roundedAvail = Math.round(restoredAvail * 100) / 100;
            const stockLabel = isPcs
              ? `${Math.round(roundedAvail)} Pcs`
              : isLiter
              ? `${roundedAvail} L`
              : (roundedAvail < 1 && roundedAvail > 0 ? `${Math.round(roundedAvail * 1000)}g (${roundedAvail} kg)` : `${roundedAvail} KG`);
            return {
              ...prod,
              availableKg: roundedAvail,
              availableStockLabel: stockLabel,
              isLowStock: restoredAvail <= threshold
            };
          }
          return prod;
        });
        try {
          localStorage.setItem('ricecms_cached_products', JSON.stringify(updated));
        } catch (_) {}
        return updated;
      });
    }

    // 3. If Khata memo, reverse Khata ledger and customer balance
    if (target.paymentMode === 'KHATA / CREDIT' && target.khataCustomerId) {
      const custId = target.khataCustomerId;
      const cust = khataCustomers.find((c) => c.id === custId);
      if (cust) {
        const reversedBalance = Math.max(0, cust.currentBalance - target.netAmount);
        setKhataCustomers((prev) =>
          prev.map((c) => {
            if (c.id === custId) {
              return {
                ...c,
                totalDebit: Math.max(0, c.totalDebit - target.netAmount),
                currentBalance: reversedBalance,
                status: reversedBalance > 0 ? 'ACTIVE' : 'SETTLED'
              };
            }
            return c;
          })
        );
        const relatedTx = khataTransactions.find(
          (t) => t.customerId === custId && (t.description.includes(target.memoNo) || t.notes?.includes(target.memoNo))
        );
        if (relatedTx) {
          deleteKhataTransaction(relatedTx.id);
        }
      }
    }

    // 4. Persist deletion and stock restoration to Firestore
    await deleteMemoDoc(memoId, target.items);
  };

  const updateMemo = async (updatedMemo: MemoRecord): Promise<void> => {
    const oldMemo = memos.find((m) => m.id === updatedMemo.id);
    if (!oldMemo) return;

    // Calculate net weight differences per product (weightDiff = newWeight - oldWeight; negative = returned to stock)
    const diffByKey = new Map<string, { productId: string; productName?: string; weightDiff: number }>();

    const getProductKey = (item: CartItem) =>
      item.product?.id || `name:${(item.product?.name || '').trim().toLowerCase()}`;

    for (const oldItem of oldMemo.items) {
      const key = getProductKey(oldItem);
      const existing = diffByKey.get(key);
      if (existing) {
        existing.weightDiff -= oldItem.netWeight;
      } else {
        diffByKey.set(key, {
          productId: oldItem.product.id,
          productName: oldItem.product.name,
          weightDiff: -oldItem.netWeight
        });
      }
    }

    for (const newItem of updatedMemo.items) {
      const key = getProductKey(newItem);
      const existing = diffByKey.get(key);
      if (existing) {
        existing.weightDiff += newItem.netWeight;
      } else {
        diffByKey.set(key, {
          productId: newItem.product.id,
          productName: newItem.product.name,
          weightDiff: newItem.netWeight
        });
      }
    }

    const stockAdjustments = Array.from(diffByKey.values()).filter(
      (adj) => Math.abs(adj.weightDiff) > 0.0001
    );

    // 1. Update local memos state
    setMemos((prev) => {
      const updated = prev.map((m) => (m.id === updatedMemo.id ? updatedMemo : m));
      try {
        localStorage.setItem('ricecms_cached_memos', JSON.stringify(updated));
      } catch (_) {}
      return updated;
    });
    if (activeReceipt?.id === updatedMemo.id) {
      setActiveReceipt(updatedMemo);
    }

    // 2. Adjust local inventory & products (returns/reductions restore stock; increases deduct stock)
    if (stockAdjustments.length > 0) {
      setInventory((prev) => {
        const updated = prev.map((invItem) => {
          const totalDiff = stockAdjustments
            .filter(
              (a) =>
                a.productId === invItem.id ||
                (a.productName && invItem.varietyName && a.productName.trim().toLowerCase() === invItem.varietyName.trim().toLowerCase())
            )
            .reduce((sum, a) => sum + a.weightDiff, 0);

          if (Math.abs(totalDiff) > 0.0001) {
            const newQty = Math.max(0, invItem.physicalStockKg - totalDiff);
            const packWeight = invItem.unitsPerPack && invItem.unitsPerPack > 0 ? invItem.unitsPerPack : 25;
            const isLoose = invItem.packagingStandard?.includes('Loose') || invItem.packagingStandard?.includes('Minor') || invItem.packagingStandard === 'loose_minor';
            const newBags = isLoose ? 0 : Math.floor(newQty / packWeight);
            const threshold = invItem.minStockThreshold !== undefined ? invItem.minStockThreshold : 20;
            const computedStatus: InventoryItem['lotStatus'] = newQty <= 0 ? 'Out of Stock' : newQty <= (threshold / 2) ? 'Critical Low' : newQty <= threshold ? 'Low Stock' : 'In Stock';
            return {
              ...invItem,
              physicalStockKg: Math.round(newQty * 1000) / 1000,
              bagsCount: newBags,
              lotStatus: computedStatus
            };
          }
          return invItem;
        });
        try {
          localStorage.setItem('ricecms_cached_inventory', JSON.stringify(updated));
        } catch (_) {}
        return updated;
      });

      setProducts((prev) => {
        const updated = prev.map((prod) => {
          const totalDiff = stockAdjustments
            .filter(
              (a) =>
                a.productId === prod.id ||
                (a.productName && prod.name && a.productName.trim().toLowerCase() === prod.name.trim().toLowerCase())
            )
            .reduce((sum, a) => sum + a.weightDiff, 0);

          if (Math.abs(totalDiff) > 0.0001) {
            const newAvail = Math.max(0, (prod.availableKg || 0) - totalDiff);
            const threshold = prod.minStockThreshold !== undefined ? prod.minStockThreshold : 20;
            const isPcs = prod.unitLabel?.includes('pc') || prod.unitLabel?.includes('piece') || prod.unitLabel?.includes('pkt') || prod.unitLabel?.includes('can') || prod.unitLabel?.includes('tin');
            const isLiter = prod.unitLabel?.includes('liter') || prod.unitLabel?.includes('L');
            const roundedAvail = Math.round(newAvail * 1000) / 1000;
            const stockLabel = isPcs
              ? `${Math.round(roundedAvail)} Pcs`
              : isLiter
              ? `${roundedAvail} L`
              : (roundedAvail < 1 && roundedAvail > 0 ? `${Math.round(roundedAvail * 1000)}g (${roundedAvail} kg)` : `${roundedAvail} KG`);
            return {
              ...prod,
              availableKg: roundedAvail,
              availableStockLabel: stockLabel,
              isLowStock: roundedAvail <= threshold
            };
          }
          return prod;
        });
        try {
          localStorage.setItem('ricecms_cached_products', JSON.stringify(updated));
        } catch (_) {}
        return updated;
      });
    }

    // 3. Synchronize Customer Khata ledger & balance if this memo had a Khata customer entry
    if (oldMemo.paymentMode === 'KHATA / CREDIT' && oldMemo.khataCustomerId) {
      const custId = oldMemo.khataCustomerId;
      const relatedTx = khataTransactions.find(
        (t) =>
          t.customerId === custId &&
          t.type === 'PURCHASE' &&
          (t.description.includes(oldMemo.memoNo) || t.notes?.includes(oldMemo.memoNo))
      );

      if (updatedMemo.paymentMode !== 'KHATA / CREDIT') {
        // Switched away from Khata to Cash/Raast -> reverse Khata entry
        const cust = khataCustomers.find((c) => c.id === custId);
        if (cust) {
          const reversedBalance = Math.max(0, cust.currentBalance - oldMemo.netAmount);
          setKhataCustomers((prev) =>
            prev.map((c) =>
              c.id === custId
                ? {
                    ...c,
                    totalDebit: Math.max(0, c.totalDebit - oldMemo.netAmount),
                    currentBalance: reversedBalance,
                    status: reversedBalance > 0 ? 'ACTIVE' : 'SETTLED'
                  }
                : c
            )
          );
        }
        if (relatedTx) {
          deleteKhataTransaction(relatedTx.id);
        }
      } else if (relatedTx) {
        const oldDebit = relatedTx.debit || 0;
        const newDebit = updatedMemo.netAmount;
        const amountDiff = newDebit - oldDebit;
        const newBalanceAfter = Math.max(0, (relatedTx.balanceAfter || 0) + amountDiff);

        const updatedKhataItems: KhataItemEntry[] = updatedMemo.items.map((c) => ({
          productName: c.product.name,
          urduName: c.product.urduName,
          quantity: c.netWeight,
          unit: c.mode === 'packet' ? 'packet' : 'kg',
          rate: c.ratePerKg,
          subtotal: c.subtotal
        }));

        const itemSummary = updatedMemo.items
          .map(
            (c) =>
              `${c.product.urduName || c.product.name} (${c.netWeight < 1 ? c.netWeight.toFixed(3) : c.netWeight.toFixed(2)} ${c.mode === 'packet' ? 'pkt' : 'kg'})`
          )
          .join(', ');

        const updatedDesc =
          language === 'ur'
            ? `کیش میمو ${updatedMemo.memoNo} (کاؤنٹر بل - ترمیم شدہ) - ${itemSummary}`
            : `Cash Memo ${updatedMemo.memoNo} (POS Counter Bill - Updated) - ${itemSummary}`;

        const updatedNotes = `POS Counter Memo ${updatedMemo.memoNo}. Spot Discount: PKR ${updatedMemo.discount}`;

        setKhataTransactions((prev) =>
          prev.map((t) =>
            t.id === relatedTx.id
              ? {
                  ...t,
                  debit: newDebit,
                  items: updatedKhataItems,
                  description: updatedDesc,
                  balanceAfter: newBalanceAfter,
                  notes: updatedNotes
                }
              : t
          )
        );

        if (amountDiff !== 0) {
          setKhataCustomers((prev) =>
            prev.map((c) => {
              if (c.id === custId) {
                const updatedBal = Math.max(0, c.currentBalance + amountDiff);
                return {
                  ...c,
                  totalDebit: Math.max(0, c.totalDebit + amountDiff),
                  currentBalance: updatedBal,
                  status: updatedBal > 0 ? 'ACTIVE' : 'SETTLED'
                };
              }
              return c;
            })
          );
        }

        updateKhataTransactionAndBalanceDoc(relatedTx.id, custId, oldDebit, newDebit, {
          items: updatedKhataItems,
          description: updatedDesc,
          balanceAfter: newBalanceAfter,
          notes: updatedNotes
        }).catch(console.error);
      }
    }

    // 4. Persist memo & stock adjustments to Firestore
    await updateMemoDoc(updatedMemo, stockAdjustments);
  };

  const reloadMemoToCart = async (memoId: string): Promise<void> => {
    const target = memos.find((m) => m.id === memoId);
    if (!target) return;

    // Load items into active cart
    setCart([...target.items]);
    setSpotDiscount(target.discount || 0);
    setPaymentMode(target.paymentMode || 'SPOT CASH');

    // Delete the old memo and restore stock
    await deleteMemo(memoId);
  };

  const addInventoryItem = (newItem: InventoryItem) => {
    setInventory((prev) => [newItem, ...prev]);

    // Also create or sync product in POS Counter
    const categoryMapping: string = newItem.category || 'Rice (چاول)';
    const threshold = newItem.minStockThreshold !== undefined ? newItem.minStockThreshold : 20;

    const isLoose = newItem.packagingStandard?.includes('Loose') || newItem.packagingStandard?.includes('Minor') || newItem.packagingStandard === 'loose_minor';
    const newProd: Product = {
      id: newItem.id,
      name: newItem.varietyName,
      urduName: newItem.urduName,
      category: categoryMapping,
      badgeLabel: newItem.category.toUpperCase().slice(0, 12),
      ratePerKg: newItem.counterRatePerKg,
      costPerKg: newItem.costPerKg,
      unitLabel: newItem.unitLabel || (newItem.unitType === 'piece' ? '/ pc' : newItem.unitType === 'liter' ? '/ liter' : '/ kg'),
      availableKg: newItem.physicalStockKg,
      availableStockLabel: newItem.unitType === 'piece'
        ? `${newItem.physicalStockKg} Pcs`
        : newItem.unitType === 'liter'
        ? `${newItem.physicalStockKg} L`
        : (newItem.physicalStockKg < 1 ? `${Math.round(newItem.physicalStockKg * 1000)}g (${newItem.physicalStockKg} kg)` : `${newItem.physicalStockKg} KG`),
      binLocation: newItem.packagingStandard || 'Godown Stack',
      imageUrl: newItem.imageUrl,
      shortcut: `F${100 + inventory.length + 1}`,
      tareWeightDefault: isLoose ? 0 : (newItem.tareDeductionKg || 0.10),
      minStockThreshold: threshold,
      isLowStock: newItem.physicalStockKg <= threshold,
      boriWeightKg: isLoose ? 1 : (newItem.unitsPerPack || 25),
      isWholesalePack: !isLoose && Boolean(newItem.unitsPerPack && newItem.unitsPerPack > 1),
      wholesaleBoriPrice: isLoose ? newItem.counterRatePerKg : newItem.counterRatePerBag
    };
    setProducts((prev) => [...prev, newProd]);

    // Persist to Firestore
    addInventoryItemDoc(newItem).catch(console.error);
  };

  const updateInventoryItem = (id: string, updated: Partial<InventoryItem>) => {
    setInventory((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const cost = updated.costPerKg !== undefined ? updated.costPerKg : item.costPerKg;
          const rate = updated.counterRatePerKg !== undefined ? updated.counterRatePerKg : item.counterRatePerKg;
          const margin = rate - cost;
          const marginPct = cost > 0 ? (margin / cost) * 100 : 0;
          const kg = updated.physicalStockKg !== undefined ? updated.physicalStockKg : item.physicalStockKg;
          const threshold = updated.minStockThreshold !== undefined
            ? updated.minStockThreshold
            : (item.minStockThreshold !== undefined ? item.minStockThreshold : 20);
          const computedLotStatus = updated.lotStatus || (kg <= 0
            ? 'Out of Stock'
            : kg <= (threshold / 2)
              ? 'Critical Low'
              : kg <= threshold
                ? 'Low Stock'
                : 'In Stock');
          return {
            ...item,
            ...updated,
            costPerKg: cost,
            counterRatePerKg: rate,
            marginPerKg: Math.round(margin * 100) / 100,
            marginPercentage: Math.round(marginPct * 10) / 10,
            minStockThreshold: threshold,
            lotStatus: computedLotStatus
          };
        }
        return item;
      })
    );

    // Keep products synchronized
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id === id) {
          const newAvail = updated.physicalStockKg !== undefined ? updated.physicalStockKg : p.availableKg;
          const threshold = updated.minStockThreshold !== undefined
            ? updated.minStockThreshold
            : (p.minStockThreshold !== undefined ? p.minStockThreshold : 20);
          const isLoose = (updated.packagingStandard || p.binLocation)?.includes('Loose') || (updated.packagingStandard || p.binLocation)?.includes('Minor');
          return {
            ...p,
            name: updated.varietyName || p.name,
            urduName: updated.urduName || p.urduName,
            ratePerKg: updated.counterRatePerKg !== undefined ? updated.counterRatePerKg : p.ratePerKg,
            costPerKg: updated.costPerKg !== undefined ? updated.costPerKg : p.costPerKg,
            availableKg: newAvail,
            availableStockLabel: p.unitLabel?.includes('pc')
              ? `${newAvail} Pcs`
              : p.unitLabel?.includes('liter')
              ? `${newAvail} L`
              : (newAvail < 1 ? `${Math.round(newAvail * 1000)}g (${newAvail} kg)` : `${newAvail} KG`),
            binLocation: updated.packagingStandard || p.binLocation,
            imageUrl: updated.imageUrl !== undefined ? updated.imageUrl : p.imageUrl,
            minStockThreshold: threshold,
            isLowStock: newAvail <= threshold,
            boriWeightKg: isLoose ? 1 : (updated.unitsPerPack || p.boriWeightKg || 25),
            isWholesalePack: !isLoose && Boolean(updated.unitsPerPack ? updated.unitsPerPack > 1 : p.isWholesalePack)
          };
        }
        return p;
      })
    );

    // Persist to Firestore
    updateInventoryItemDoc(id, updated).catch(console.error);
  };

  const deleteInventoryItem = (id: string) => {
    setInventory((prev) => prev.filter((item) => item.id !== id));
    setProducts((prev) => prev.filter((p) => p.id !== id));
    deleteInventoryItemDoc(id).catch(console.error);
  };

  const updateInventoryRate = (id: string, newRate: number, newCost?: number) => {
    let updatedItemProps: Partial<InventoryItem> = {};
    setInventory((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const cost = newCost !== undefined && newCost > 0 ? newCost : item.costPerKg;
          const prevCost = newCost !== undefined && newCost > 0 ? item.costPerKg : item.previousCostPerKg;
          const costDiff = newCost !== undefined && newCost > 0 ? newCost - item.costPerKg : item.costDifferencePerKg;
          const newMargin = newRate - cost;
          const marginPct = cost > 0 ? (newMargin / cost) * 100 : 0;
          updatedItemProps = {
            costPerKg: cost,
            previousCostPerKg: prevCost,
            costDifferencePerKg: costDiff,
            counterRatePerKg: newRate,
            marginPerKg: Math.round(newMargin * 100) / 100,
            marginPercentage: Math.round(marginPct * 10) / 10
          };
          return {
            ...item,
            ...updatedItemProps
          };
        }
        return item;
      })
    );

    setProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ratePerKg: newRate } : p))
    );

    updateInventoryItemDoc(id, updatedItemProps).catch(console.error);
  };

  const addStockInward = (
    id: string,
    additionalKg: number,
    additionalBags: number,
    inwardCostPerKg?: number,
    updatedSellingRate?: number
  ) => {
    setInventory((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const oldKg = item.physicalStockKg;
          const oldBags = item.bagsCount;
          const oldCostPerKg = item.costPerKg;
          const updatedKg = oldKg + additionalKg;
          const updatedBags = oldBags + additionalBags;

          let newCostPerKg = oldCostPerKg;
          let prevCost = item.costPerKg;
          let latestCost = inwardCostPerKg !== undefined ? inwardCostPerKg : oldCostPerKg;
          let costDiff = inwardCostPerKg !== undefined ? inwardCostPerKg - oldCostPerKg : 0;

          if (inwardCostPerKg !== undefined && inwardCostPerKg > 0) {
            // Weighted Average Cost: (Old Stock * Old Cost + New Stock * New Cost) / Total Stock
            const oldValuation = oldKg * oldCostPerKg;
            const inwardValuation = additionalKg * inwardCostPerKg;
            if (updatedKg > 0) {
              newCostPerKg = (oldValuation + inwardValuation) / updatedKg;
            } else {
              newCostPerKg = inwardCostPerKg;
            }
          }

          const sellingRate = updatedSellingRate !== undefined && updatedSellingRate > 0
            ? updatedSellingRate
            : item.counterRatePerKg;
          const newMargin = sellingRate - newCostPerKg;
          const marginPct = newCostPerKg > 0 ? (newMargin / newCostPerKg) * 100 : 0;

          return {
            ...item,
            physicalStockKg: updatedKg,
            bagsCount: updatedBags,
            previousCostPerKg: prevCost,
            latestInwardCostPerKg: latestCost,
            costDifferencePerKg: costDiff,
            costPerKg: Math.round(newCostPerKg * 100) / 100,
            counterRatePerKg: sellingRate,
            marginPerKg: Math.round(newMargin * 100) / 100,
            marginPercentage: Math.round(marginPct * 10) / 10,
            latestInwardDate: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
            lotStatus: updatedKg <= 0 ? 'Out of Stock' : updatedKg <= (item.minStockThreshold ?? 20) ? 'Low Stock' : 'In Stock'
          };
        }
        return item;
      })
    );

    if (updatedSellingRate || additionalKg > 0) {
      setProducts((prev) =>
        prev.map((p) => {
          if (p.id === id) {
            const newAvail = p.availableKg + additionalKg;
            const threshold = p.minStockThreshold !== undefined ? p.minStockThreshold : 20;
            return {
              ...p,
              ratePerKg: updatedSellingRate || p.ratePerKg,
              availableKg: newAvail,
              isLowStock: newAvail <= threshold
            };
          }
          return p;
        })
      );
    }

    addStockInwardDoc(id, additionalKg, additionalBags, inwardCostPerKg, updatedSellingRate).catch(console.error);
  };

  const updateDenominationCount = (index: number, count: number) => {
    setDenominations((prev) => {
      const copy = [...prev];
      const target = copy[index];
      if (!target) return prev;
      const newCount = Math.max(0, count);
      copy[index] = {
        ...target,
        count: newCount,
        subtotal: target.denomination === 0 ? newCount : target.denomination * newCount
      };
      return copy;
    });
  };

  const finalizeDayEnd = (): boolean => {
    if (supervisorPin.trim().length > 0) {
      const todayPkt = getPakistanDateIso();
      setIsDayClosed(true);
      setIsDrawerOpen(false);
      setIsPreviousSessionUnclosed(false);
      setIsUnclosedModalOpen(false);
      localStorage.setItem('ricecms_drawer_active', 'false');
      localStorage.removeItem('ricecms_drawer_opened_at');
      localStorage.setItem('ricecms_day_closed_date', todayPkt);
      setCart([]);

      // Persist day closing record to Firestore with accurate session statistics
      const sessionSpotMemos = sessionMemos.filter((m) => m.paymentMode === 'SPOT CASH');
      const sessionSpotCash = sessionSpotMemos.reduce((sum, m) => sum + m.netAmount, 0);
      const sessionRaastMemos = sessionMemos.filter((m) => m.paymentMode === 'RAAST ONLINE');
      const sessionRaast = sessionRaastMemos.reduce((sum, m) => sum + m.netAmount, 0);
      const sessionGrossBusiness = sessionMemos.reduce((sum, m) => sum + m.netAmount, 0);
      const totalCounted = denominations.reduce((sum, d) => sum + d.subtotal, 0);
      const expectedPhysicalCash = openingFloat + sessionSpotCash;
      const variance = totalCounted - expectedPhysicalCash;

      saveDayClosingDoc({
        closedAt: new Date().toISOString(),
        closingDateStr: sessionDateStr,
        closingDateIso: sessionDateIso,
        openingFloat,
        denominations,
        handoverNotes,
        supervisorPin,
        memosCount: sessionMemos.length,
        totalSales: sessionGrossBusiness,
        spotCash: sessionSpotCash,
        onlineRaast: sessionRaast,
        countedCash: totalCounted,
        expectedCash: expectedPhysicalCash,
        variance: variance
      }).catch(console.error);

      // Close drawer in Firestore so next session starts fresh with clean 0 float
      closeCashDrawerDoc().catch(console.error);

      return true;
    }
    return false;
  };

  return (
    <PosContext.Provider
      value={{
        currentUser,
        userProfile,
        setUserProfile,
        isAuthLoading,
        loginWithProfile,
        logout,
        products,
        isProductsLoading,
        cart,
        addToCart,
        removeFromCart,
        updateCartItemRate,
        updateCartItemQty,
        clearCart,
        selectedProductForModal,
        setSelectedProductForModal,
        liveScaleWeight,
        setLiveScaleWeight,
        isScaleLocked,
        setIsScaleLocked,
        scaleTare,
        setScaleTare,
        spotDiscount,
        setSpotDiscount,
        paymentMode,
        setPaymentMode,
        selectedKhataCustomerForBill,
        setSelectedKhataCustomerForBill,
        cashReceived,
        setCashReceived,
        completeSale,
        memos,
        isMemosLoading,
        activeReceipt,
        setActiveReceipt,
        deleteMemo,
        updateMemo,
        reloadMemoToCart,
        inventory,
        isInventoryLoading,
        addInventoryItem,
        updateInventoryItem,
        deleteInventoryItem,
        updateInventoryRate,
        addStockInward,
        denominations,
        updateDenominationCount,
        sessionMemos,
        sessionDateIso,
        sessionDateStr,
        openingFloat,
        setOpeningFloat,
        isDrawerOpen,
        drawerOpenedAt,
        isOpeningModalOpen,
        setIsOpeningModalOpen,
        isPreviousSessionUnclosed,
        isUnclosedModalOpen,
        setIsUnclosedModalOpen,
        openDrawer,
        closeDrawer,
        startNewDay,
        supervisorPin,
        setSupervisorPin,
        handoverNotes,
        setHandoverNotes,
        isDayClosed,
        finalizeDayEnd,
        isTerminalLocked,
        setIsTerminalLocked,
        isMandiChitOpen,
        setIsMandiChitOpen,
        imagePreview,
        setImagePreview,
        openImagePreview,
        closeImagePreview,
        khataCustomers,
        isCustomersLoading,
        khataTransactions,
        selectedKhataCustomerId,
        setSelectedKhataCustomerId,
        addKhataCustomer,
        updateKhataCustomer,
        deleteKhataCustomer,
        addKhataPurchase,
        addKhataPayment,
        deleteKhataTransaction,
        suppliers,
        isSuppliersLoading,
        supplierTransactions,
        selectedSupplierId,
        setSelectedSupplierId,
        addSupplier,
        updateSupplier,
        deleteSupplier,
        addSupplierPurchase,
        addSupplierPayment,
        deleteSupplierTransaction,
        language,
        setLanguage,
        filterTags,
        addFilterTag,
        updateFilterTag,
        deleteFilterTag,
        moveFilterTag,
        resetFilterTags,
        isMobileSidebarOpen,
        setIsMobileSidebarOpen
      }}
    >
      {children}
    </PosContext.Provider>
  );
};

export const usePos = () => {
  const context = useContext(PosContext);
  if (!context) {
    throw new Error('usePos must be used within a PosProvider');
  }
  return context;
};
