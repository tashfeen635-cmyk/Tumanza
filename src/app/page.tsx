import Link from 'next/link';
import Image from 'next/image';
import {
  Features,
  Newsletter,
  SignatureProductSection,
  HomeCatalogSection,
  InstagramFeed,
} from '@/components';
import StoreSeeder from '@/components/common/StoreSeeder';
import { getAllProducts } from '@/lib/products';
import { getSignaturePayload } from '@/lib/signature';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [products, signatureConfig] = await Promise.all([
    getAllProducts(),
    getSignaturePayload().catch(() => null),
  ]);

  const testimonials = [
    {
      name: 'Sarah M.',
      role: 'Verified Buyer',
      text: "The freshest almonds I've ever tasted. You can really tell the difference with organic. My family goes through a bag every week now!",
    },
    {
      name: 'Emily R.',
      role: 'Verified Buyer',
      text: "I've tried every nut brand out there, and Tumanza is hands down the best. The trail mix is addictive, and I love that everything is organic.",
    },
    {
      name: 'James L.',
      role: 'Verified Buyer',
      text: 'Fast delivery, eco-friendly packaging, and the cashews are unbelievably fresh. Tumanza has become our household staple. Highly recommend!',
    },
  ];

  return (
    <div>
      <StoreSeeder products={products} />

      {/* ========== HERO SECTION ========== */}
      <section className="hero hero-home">
        {/* Desktop Hero Image */}
        <div className="absolute inset-0 z-0 hidden md:block">
          <Image
            src="/img/hero.jpg"
            alt="Tumanza Hero Background"
            fill
            priority
            fetchPriority="high"
            sizes="100vw"
            quality={75}
            className="object-cover object-right"
          />
        </div>
        {/* Mobile Hero Image */}
        <div className="absolute inset-0 z-0 block md:hidden">
          <Image
            src="/img/hero-mobile.jpg"
            alt="Tumanza Hero Background"
            fill
            priority
            fetchPriority="high"
            sizes="100vw"
            quality={75}
            className="object-cover object-bottom"
          />
        </div>
        <div className="hero-overlay"></div>
        <div className="hero-inner">
          <div className="hero-content">
            <p className="hero-subtitle">100% ORGANIC</p>
            <h1 className="hero-title">NATURAL WELLNESS &amp; ORGANIC PRODUCTS</h1>
            <p className="hero-text">
              Discover premium Shilajit, wild herbal tea, dry fruits and Nuts. Natural goodness,
              carefully sourced for better living.
            </p>
            <Link href="/products" className="btn btn-white">
              SHOP NOW
            </Link>
          </div>
        </div>
      </section>

      {/* ========== SIGNATURE PRODUCT SECTION ========== */}
      <SignatureProductSection initialConfig={signatureConfig} />

      {/* ========== POPULAR PRODUCTS ========== */}
      <HomeCatalogSection products={products} />

      {/* ========== TESTIMONIALS ========== */}
      <section className="testimonials">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title">What Our Customers Say</h2>
          </div>
          <div className="testimonials-grid">
            {testimonials.map((t, idx) => (
              <div key={idx} className="testimonial-card">
                <div className="testimonial-stars">&#9733;&#9733;&#9733;&#9733;&#9733;</div>
                <p className="testimonial-text">&ldquo;{t.text}&rdquo;</p>
                <div className="testimonial-author">
                  <div className="author-info">
                    <h4>{t.name}</h4>
                    <span>{t.role}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== FEATURES ========== */}
      <Features />

      {/* ========== NEWSLETTER ========== */}
      <Newsletter />

      {/* ========== INSTAGRAM FEED ========== */}
      <InstagramFeed />
    </div>
  );
}
