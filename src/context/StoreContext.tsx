'use client';

import { createContext, useContext, useState, useEffect, useRef, useCallback, type ReactNode } from 'react';
import { ProductItem } from '@/lib/types';

interface StoreContextType {
  allProducts: ProductItem[];
  quickSearchTags: string[];
  collectionCategories: string[];
  selectedProduct: ProductItem | null;
  orderProduct: ProductItem | null;
  orderQuantity: number;
  activePolicy: string | null;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  openProductModal: (product: ProductItem) => void;
  closeProductModal: () => void;
  openOrderPopup: (product?: ProductItem, quantity?: number) => void;
  closeOrderPopup: () => void;
  openPolicyModal: (policy: string) => void;
  closePolicyModal: () => void;
  refreshProducts: () => Promise<void>;
  seedProducts: (products: ProductItem[]) => void;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

const DEFAULT_QUICK_TAGS = ['Almonds', 'Seeds', 'Herbs', 'Tea', 'Shilajit'];
const DEFAULT_CATEGORIES = ['Nuts', 'Herbs & Supplements', 'Teas', 'Mixes & Butters', 'Spices'];

export const StoreProvider = ({ children, initialProducts = [] }: { children: ReactNode; initialProducts?: ProductItem[] }) => {
  const [allProducts, setAllProducts] = useState<ProductItem[]>(initialProducts);
  const [quickSearchTags, setQuickSearchTags] = useState<string[]>(DEFAULT_QUICK_TAGS);
  const [collectionCategories, setCollectionCategories] = useState<string[]>(DEFAULT_CATEGORIES);
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [orderProduct, setOrderProduct] = useState<ProductItem | null>(null);
  const [orderQuantity, setOrderQuantity] = useState(1);
  const [activePolicy, setActivePolicy] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const seededRef = useRef(false);

  // Seed products that were already rendered on the server to avoid a duplicate fetch.
  const seedProducts = useCallback((products: ProductItem[]) => {
    if (!Array.isArray(products) || products.length === 0) return;
    seededRef.current = true;
    setAllProducts(products);
  }, []);

  useEffect(() => {
    const locked = Boolean(selectedProduct || orderProduct || activePolicy);
    document.body.style.overflow = locked ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [selectedProduct, orderProduct, activePolicy]);

  // Initialize Tags from localStorage / API
  useEffect(() => {
    try {
      const cachedTags = window.localStorage.getItem('tumanza_quick_tags');
      if (cachedTags) {
        const parsed = JSON.parse(cachedTags);
        if (Array.isArray(parsed)) setQuickSearchTags(parsed.filter((item) => typeof item === 'string'));
      }
      const cachedCategories = window.localStorage.getItem('tumanza_collection_cats');
      if (cachedCategories) {
        const parsed = JSON.parse(cachedCategories);
        if (Array.isArray(parsed)) setCollectionCategories(parsed.filter((item) => typeof item === 'string'));
      }
    } catch {}

    // Defer the fetch one tick so a StoreSeeder rendered by the current page can
    // populate products first; skip the fetch entirely when server data seeded it.
    const productFetchTimer = setTimeout(() => {
      if (!seededRef.current) refreshProducts();
    }, 0);

    fetch('/api/tags')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data)) {
          setQuickSearchTags(data);
          localStorage.setItem('tumanza_quick_tags', JSON.stringify(data));
        }
      })
      .catch(() => {});

    fetch('/api/categories')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data)) {
          setCollectionCategories(data);
          localStorage.setItem('tumanza_collection_cats', JSON.stringify(data));
        }
      })
      .catch(() => {});

    return () => clearTimeout(productFetchTimer);
  }, []);

  const refreshProducts = async () => {
    try {
      const res = await fetch('/api/products', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setAllProducts(data);
      }
    } catch (e) {
      console.error('Failed to load products:', e);
    }
  };

  const openProductModal = (product: ProductItem) => {
    setSelectedProduct(product);
  };

  const closeProductModal = () => {
    setSelectedProduct(null);
  };

  const openOrderPopup = (product?: ProductItem, quantity = 1) => {
    const target = product || selectedProduct;
    if (!target) return;
    const safeQuantity = Math.min(100, Math.max(1, Math.floor(quantity) || 1));
    setOrderProduct(target);
    setOrderQuantity(safeQuantity);
  };

  const closeOrderPopup = () => {
    setOrderProduct(null);
    setOrderQuantity(1);
  };

  const openPolicyModal = (policy: string) => {
    setActivePolicy(policy);
  };

  const closePolicyModal = () => {
    setActivePolicy(null);
  };

  return (
    <StoreContext.Provider
      value={{
        allProducts,
        quickSearchTags,
        collectionCategories,
        selectedProduct,
        orderProduct,
        orderQuantity,
        activePolicy,
        searchOpen,
        setSearchOpen,
        openProductModal,
        closeProductModal,
        openOrderPopup,
        closeOrderPopup,
        openPolicyModal,
        closePolicyModal,
        refreshProducts,
        seedProducts,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const context = useContext(StoreContext);
  if (!context) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return context;
};
