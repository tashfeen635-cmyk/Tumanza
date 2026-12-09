'use client';

import { useEffect } from 'react';
import { useStore } from '@/context/StoreContext';
import type { ProductItem } from '@/lib/types';

/**
 * Seeds the global store with server-rendered products so pages that already
 * rendered products during SSR do not trigger a redundant /api/products fetch.
 */
export default function StoreSeeder({ products }: { products: ProductItem[] }) {
  const { seedProducts } = useStore();

  useEffect(() => {
    seedProducts(products);
  }, [products, seedProducts]);

  return null;
}
