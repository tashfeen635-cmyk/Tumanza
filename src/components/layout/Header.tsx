'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useStore } from '@/context/StoreContext';

export default function Header() {
  const pathname = usePathname();
  const { setSearchOpen } = useStore();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  if (pathname?.startsWith('/tumanza-control-7x9p')) {
    return null;
  }

  return (
    <>
      <header className={`site-header ${scrolled ? 'scrolled' : ''}`} id="siteHeader">
        <div className="header-container">
          {/* Left Nav */}
          <nav className="main-nav header-left" id="mainNav">
            <ul className="nav-menu">
              <li>
                <Link href="/" className={pathname === '/' ? 'active' : ''}>
                  HOME
                </Link>
              </li>
              <li>
                <Link href="/products" className={pathname === '/products' ? 'active' : ''}>
                  PRODUCT
                </Link>
              </li>
              <li>
                <Link href="/about" className={pathname === '/about' ? 'active' : ''}>
                  ABOUT
                </Link>
              </li>
              <li>
                <Link href="/blog" className={pathname === '/blog' || pathname?.startsWith('/blog/') ? 'active' : ''}>
                  JOURNAL
                </Link>
              </li>
              <li>
                <Link href="/contact" className={pathname === '/contact' ? 'active' : ''}>
                  CONTACT
                </Link>
              </li>
            </ul>
          </nav>

          {/* Center Logo */}
          <div className="header-center">
            <Link href="/" className="site-logo inline-block">
              <Image src="/img/tumanza-logo.webp" alt="Tumanza" width={193} height={35} priority className="h-[35px] w-[193px] object-contain" />
            </Link>
          </div>

          {/* Right Header Icons */}
          <div className="header-right">
            <div className="header-icons">
              <button
                type="button"
                className="header-icon"
                aria-label="Search"
                onClick={() => setSearchOpen(true)}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
              </button>

              <Link href="/products" className="header-icon" aria-label="Products">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="9" cy="21" r="1"></circle>
                  <circle cx="20" cy="21" r="1"></circle>
                  <path d="M1 1h4l2.68 13.39A2 2 0 0 0 9.66 17h8.66a2 2 0 0 0 1.97-1.61L23 6H6"></path>
                </svg>
              </Link>

            </div>

            <button
              className={`mobile-toggle ${mobileMenuOpen ? 'active' : ''}`}
              id="mobileToggle"
              aria-label="Menu"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              <span></span>
              <span></span>
              <span></span>
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        <div className={`mobile-menu ${mobileMenuOpen ? 'active' : ''}`} id="mobileMenu">
          <ul className="mobile-nav-menu">
            <li>
              <Link href="/" onClick={() => setMobileMenuOpen(false)}>
                HOME
              </Link>
            </li>
            <li>
              <Link href="/products" onClick={() => setMobileMenuOpen(false)}>
                PRODUCT
              </Link>
            </li>
            <li>
              <Link href="/about" onClick={() => setMobileMenuOpen(false)}>
                ABOUT
              </Link>
            </li>
            <li>
              <Link href="/blog" onClick={() => setMobileMenuOpen(false)}>
                JOURNAL
              </Link>
            </li>
            <li>
              <Link href="/contact" onClick={() => setMobileMenuOpen(false)}>
                CONTACT
              </Link>
            </li>
          </ul>
        </div>
        <div
          className={`mobile-menu-overlay ${mobileMenuOpen ? 'active' : ''}`}
          id="mobileMenuOverlay"
          onClick={() => setMobileMenuOpen(false)}
        ></div>
      </header>
    </>
  );
}
