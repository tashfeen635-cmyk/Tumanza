'use client';

import { useState } from 'react';
import Link from 'next/link';
import ProductCard from './ProductCard';
import { useStore } from '@/context/StoreContext';
import { ProductItem } from '@/lib/types';

interface HomeCatalogSectionProps {
  products: ProductItem[];
}

export default function HomeCatalogSection({ products: serverProducts }: HomeCatalogSectionProps) {
  const { allProducts, collectionCategories } = useStore();
  const [selectedCollectionCategory, setSelectedCollectionCategory] = useState('All');

  const products = serverProducts && serverProducts.length > 0 ? serverProducts : allProducts;

  const collectionCategoriesList = ['All', ...collectionCategories];

  const popularProducts = products.filter(
    (p) => !p.section || p.section === 'popular' || p.section === 'trending' || p.section === 'bestselling'
  );
  const baseProducts = popularProducts.length > 0 ? popularProducts : products;

  const filteredCollectionProducts = selectedCollectionCategory === 'All'
    ? baseProducts
    : baseProducts.filter((p) => p.category === selectedCollectionCategory);

  const displayProducts = filteredCollectionProducts.slice(0, 6);

  return (
    <section className="products-section" id="shop" data-section-name="popular">
      <div className="container">
        <div className="section-header">
          <h2 className="section-title">Tumanza&apos;s Collection</h2>
          <p className="section-subtitle">
            Our most loved organic nuts and wellness products that customers keep coming back for
          </p>
        </div>

        {/* Collection Category Filter Tabs */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            marginBottom: '35px',
          }}
        >
          {collectionCategoriesList.map((cat) => {
            const isActive = selectedCollectionCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCollectionCategory(cat)}
                style={{
                  padding: '8px 18px',
                  borderRadius: '30px',
                  fontSize: '12px',
                  fontWeight: isActive ? 600 : 400,
                  letterSpacing: '1px',
                  textTransform: 'uppercase',
                  cursor: 'pointer',
                  transition: 'all 0.3s ease',
                  background: isActive ? '#541d2b' : '#f9f6f0',
                  color: isActive ? '#fff' : '#5d5b5b',
                  border: isActive ? '1px solid #541d2b' : '1px solid #e5dbcd',
                  boxShadow: isActive ? '0 4px 12px rgba(84, 29, 43, 0.2)' : 'none',
                }}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="products-grid" id="popularGrid">
          {displayProducts.map((p) => (
            <ProductCard key={p._id} product={p} />
          ))}
        </div>
        {filteredCollectionProducts.length === 0 && (
          <div style={{ textAlign: 'center', padding: '40px 0', color: '#999' }}>
            <p>No products found in this category.</p>
          </div>
        )}
        {baseProducts.length > 0 && (
          <div style={{ textAlign: 'center', marginTop: '45px' }}>
            <Link href="/products" className="btn btn-primary">
              MORE PRODUCTS
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
