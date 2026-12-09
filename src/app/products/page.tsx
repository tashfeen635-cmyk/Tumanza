import { Features, Newsletter, ProductsCatalog } from '@/components';
import StoreSeeder from '@/components/common/StoreSeeder';
import { getAllProducts } from '@/lib/products';

export const dynamic = 'force-dynamic';

export default async function ProductsPage() {
  const products = await getAllProducts();

  return (
    <div>
      <StoreSeeder products={products} />

      {/* ========== HERO ========== */}
      <section className="hero" style={{ minHeight: '50vh' }}>
        <div className="hero-inner">
          <div className="hero-content">
            <p className="hero-subtitle">TUMANZA COLLECTION</p>
            <h1 className="hero-title">All Products</h1>
            <p className="hero-text">
              Explore our full range of premium organic nuts, seeds, herbs, teas and supplements.
            </p>
          </div>
        </div>
      </section>

      {/* ========== FILTERS + PRODUCTS GRID + PAGINATION ========== */}
      <ProductsCatalog products={products} />

      {/* ========== FEATURES ========== */}
      <Features />

      {/* ========== NEWSLETTER ========== */}
      <Newsletter />
    </div>
  );
}
