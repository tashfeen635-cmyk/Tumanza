'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import '@/app/admin.css';
import { Eye, EyeOff, Loader2, Menu, RefreshCw } from 'lucide-react';
import { ProductItem, OrderRecord, SubscriberRecord } from '@/lib/types';
import { unlockNotificationAudio } from '@/lib/notificationSound';
import AdminSidebar, { AdminSection, buildSidebarGroups } from '@/components/admin/AdminSidebar';
import AdminNotifications from '@/components/admin/AdminNotifications';
import SignatureProductEditor from '@/components/admin/SignatureProductEditor';
import InstagramFeedEditor from '@/components/admin/InstagramFeedEditor';
import AdminDashboardView from '@/components/admin/AdminDashboardView';
import AdminProductsView from '@/components/admin/AdminProductsView';
import AdminOrdersView from '@/components/admin/AdminOrdersView';
import AdminCustomersView from '@/components/admin/AdminCustomersView';
import AdminSubscribersView from '@/components/admin/AdminSubscribersView';
import AdminReviewsView from '@/components/admin/AdminReviewsView';
import AdminFinancialOverviewView from '@/components/admin/AdminFinancialOverviewView';
import AdminExpensesView from '@/components/admin/AdminExpensesView';
import AdminPurchasesView from '@/components/admin/AdminPurchasesView';
import AdminInventoryView from '@/components/admin/AdminInventoryView';
import AdminCatalogSettingsView from '@/components/admin/AdminCatalogSettingsView';
import AdminAccountSettingsView from '@/components/admin/AdminAccountSettingsView';
import AdminNotificationsView from '@/components/admin/AdminNotificationsView';
import AdminKnowledgeArticlesView from '@/components/admin/knowledge/AdminKnowledgeArticlesView';
import AdminArticleCategoriesView from '@/components/admin/knowledge/AdminArticleCategoriesView';
import AdminContributorsView from '@/components/admin/knowledge/AdminContributorsView';
import { ConfirmDialog, ToastBanner } from '@/components/admin/admin-ui';
import type { AdminNotice } from '@/components/admin/admin-types';

const TOKEN_KEY = 'peaknuts_admin_token';
const LOCK_KEY = 'peaknuts_admin_lock_until';

const ALL_SECTIONS: AdminSection[] = [
  'dashboard',
  'products',
  'signature',
  'catalog-settings',
  'reviews',
  'orders',
  'customers',
  'subscribers',
  'analytics',
  'expenses',
  'purchases',
  'inventory',
  'instagram',
  'knowledge-articles',
  'knowledge-categories',
  'knowledge-contributors',
  'settings',
  'notifications',
];

// Legacy URL sections kept reachable after the sidebar reorganization.
const LEGACY_SECTION_MAP: Record<string, AdminSection> = {
  tags: 'catalog-settings',
  categories: 'catalog-settings',
};

export default function AdminPage() {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [dataError, setDataError] = useState('');
  const [loadingData, setLoadingData] = useState(false);
  const [toast, setToast] = useState<AdminNotice | null>(null);

  // Login form
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [lockSeconds, setLockSeconds] = useState(0);
  const [loggingIn, setLoggingIn] = useState(false);

  // Navigation
  const [activeSection, setActiveSection] = useState<AdminSection>('dashboard');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    overview: true,
    store: true,
    sales: true,
    finance: true,
    marketing: false,
    knowledge: true,
    system: false,
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [seedDialogOpen, setSeedDialogOpen] = useState(false);

  // Cached data
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [subscribers, setSubscribers] = useState<SubscriberRecord[]>([]);
  const [reviewsList, setReviewsList] = useState<any[]>([]);
  const [analyticsData, setAnalyticsData] = useState<any>(null);
  const [quickSearchTags, setQuickSearchTags] = useState<string[]>(['Almonds', 'Seeds', 'Herbs', 'Tea', 'Shilajit']);
  const [collectionCategories, setCollectionCategories] = useState<string[]>([
    'Nuts',
    'Herbs & Supplements',
    'Teas',
    'Mixes & Butters',
    'Spices',
  ]);
  const [financeOverview, setFinanceOverview] = useState<any>(null);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [expenseTotal, setExpenseTotal] = useState(0);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [signatureProduct, setSignatureProduct] = useState<any>(null);
  const [viewingOrder, setViewingOrder] = useState<OrderRecord | null>(null);

  const notify = useCallback((notice: AdminNotice) => setToast(notice), []);

  const handleSessionExpired = useCallback(() => {
    setAdminToken(null);
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {}
    setLoginError('Your session has expired. Please sign in again.');
  }, []);

  // Verify saved token on mount
  useEffect(() => {
    let cancelled = false;
    const saved = localStorage.getItem(TOKEN_KEY);
    if (!saved) {
      setCheckingAuth(false);
      return;
    }
    fetch('/api/admin/account', {
      headers: { Authorization: `Bearer ${saved}` },
      cache: 'no-store',
    })
      .then((res) => {
        if (cancelled) return;
        if (res.ok) setAdminToken(saved);
        else {
          localStorage.removeItem(TOKEN_KEY);
          setLoginError('Your session has expired. Please sign in again.');
        }
      })
      .catch(() => {
        if (cancelled) return;
        localStorage.removeItem(TOKEN_KEY);
        setLoginError('Could not verify your session. Please sign in again.');
      })
      .finally(() => {
        if (!cancelled) setCheckingAuth(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Restore login lockout countdown
  useEffect(() => {
    try {
      const raw = localStorage.getItem(LOCK_KEY);
      if (!raw) return;
      const remaining = Math.ceil((Number(raw) - Date.now()) / 1000);
      if (remaining > 0) setLockSeconds(remaining);
      else localStorage.removeItem(LOCK_KEY);
    } catch {}
  }, []);

  useEffect(() => {
    if (lockSeconds <= 0) return;
    const timer = window.setTimeout(() => setLockSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [lockSeconds]);

  useEffect(() => {
    if (lockSeconds > 0) return;
    try {
      const raw = localStorage.getItem(LOCK_KEY);
      if (raw && Number(raw) <= Date.now()) localStorage.removeItem(LOCK_KEY);
    } catch {}
  }, [lockSeconds]);

  // Keep ?section= in sync and allow deep-linking / browser back-forward
  useEffect(() => {
    const syncFromUrl = () => {
      const param = new URLSearchParams(window.location.search).get('section') || '';
      const mapped = LEGACY_SECTION_MAP[param] || param;
      if (ALL_SECTIONS.includes(mapped as AdminSection)) {
        setActiveSection(mapped as AdminSection);
      }
    };
    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, []);

  const navigateToSection = useCallback((section: AdminSection) => {
    setActiveSection(section);
    setMobileNavOpen(false);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('section', section);
      window.history.replaceState(null, '', `${url.pathname}${url.search}`);
    } catch {}
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const toggleGroup = useCallback((id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: prev[id] === false }));
  }, []);

  const fetchAllData = useCallback(async () => {
    if (!adminToken) return;
    setLoadingData(true);
    setDataError('');
    const headers = { Authorization: `Bearer ${adminToken}` };

    try {
      const responses = await Promise.all([
        fetch('/api/products', { cache: 'no-store' }),
        fetch('/api/orders', { headers, cache: 'no-store' }),
        fetch('/api/subscribers', { headers, cache: 'no-store' }),
        fetch('/api/admin/reviews', { headers, cache: 'no-store' }),
        fetch('/api/admin/analytics', { headers, cache: 'no-store' }),
        fetch('/api/tags', { cache: 'no-store' }),
        fetch('/api/categories', { cache: 'no-store' }),
        fetch('/api/admin/finance/overview', { headers, cache: 'no-store' }),
        fetch('/api/admin/expenses', { headers, cache: 'no-store' }),
        fetch('/api/admin/purchases', { headers, cache: 'no-store' }),
        fetch('/api/signature-product', { cache: 'no-store' }),
      ]);

      if (responses.some((res) => res.status === 401)) {
        handleSessionExpired();
        return;
      }
      if (responses.some((res) => !res.ok)) {
        setDataError('Some data could not be loaded. Use Refresh to try again.');
      }

      const [
        prodsRes, ordsRes, subsRes, revsRes, anaRes, tagsRes, catsRes,
        finOverviewRes, expensesRes, purchasesRes, sigRes,
      ] = responses;

      if (prodsRes.ok) setProducts(await prodsRes.json());
      if (ordsRes.ok) setOrders(await ordsRes.json());
      if (subsRes.ok) setSubscribers(await subsRes.json());
      if (revsRes.ok) setReviewsList(await revsRes.json());
      if (anaRes.ok) setAnalyticsData(await anaRes.json());
      if (tagsRes.ok) {
        const d = await tagsRes.json();
        if (Array.isArray(d)) setQuickSearchTags(d);
      }
      if (catsRes.ok) {
        const d = await catsRes.json();
        if (Array.isArray(d)) setCollectionCategories(d);
      }
      if (finOverviewRes.ok) setFinanceOverview(await finOverviewRes.json());
      if (expensesRes.ok) {
        const d = await expensesRes.json();
        setExpenses(Array.isArray(d?.expenses) ? d.expenses : []);
        setExpenseTotal(Number(d?.total || 0));
      }
      if (purchasesRes.ok) {
        const d = await purchasesRes.json();
        setPurchases(Array.isArray(d?.purchases) ? d.purchases : []);
      }
      if (sigRes.ok) setSignatureProduct(await sigRes.json());
    } catch (e) {
      console.error('Failed to load admin data:', e);
      setDataError('Could not load dashboard data. Use Refresh to try again.');
    } finally {
      setLoadingData(false);
    }
  }, [adminToken, handleSessionExpired]);

  useEffect(() => {
    if (adminToken) void fetchAllData();
  }, [adminToken, fetchAllData]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);

    unlockNotificationAudio();
    if (typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'default') {
      window.Notification.requestPermission().catch(() => {});
    }

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (res.ok && data.token) {
        setAdminToken(data.token);
        localStorage.setItem(TOKEN_KEY, data.token);
        setPassword('');
        setLockSeconds(0);
        localStorage.removeItem(LOCK_KEY);
      } else if (res.status === 429 && typeof data.retryAfter === 'number' && data.retryAfter > 0) {
        localStorage.setItem(LOCK_KEY, String(Date.now() + data.retryAfter * 1000));
        setLockSeconds(data.retryAfter);
        setLoginError('');
      } else {
        setLoginError(data.error || 'Invalid credentials');
      }
    } catch {
      setLoginError('Network error. Please try again.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleAdminLogout = async () => {
    if (adminToken) {
      fetch('/api/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => {});
    }
    setAdminToken(null);
    localStorage.removeItem(TOKEN_KEY);
    setPassword('');
  };

  const handleSeed = async () => {
    setSeedDialogOpen(false);
    if (!adminToken) return;
    try {
      const res = await fetch('/api/seed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ confirm: true }),
      });
      if (res.status === 401) return handleSessionExpired();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify({ type: 'error', text: data.error || 'Failed to seed sample data.' });
        return;
      }
      notify({ type: 'success', text: data.message || 'Sample data check completed.' });
      await fetchAllData();
    } catch {
      notify({ type: 'error', text: 'Network error seeding sample data.' });
    }
  };

  const groups = useMemo(
    () =>
      buildSidebarGroups({
        products: products.length,
        reviews: reviewsList.length,
        orders: orders.length,
        subscribers: subscribers.length,
        expenses: expenses.length,
        purchases: purchases.length,
      }),
    [products.length, reviewsList.length, orders.length, subscribers.length, expenses.length, purchases.length]
  );

  const currentLabel = useMemo(() => {
    for (const g of groups) {
      const found = g.items.find((i) => i.id === activeSection);
      if (found) return found.name;
    }
    return 'Business Overview';
  }, [groups, activeSection]);

  const crudProps = {
    adminToken: adminToken || '',
    notify,
    onSessionExpired: handleSessionExpired,
    onRefresh: fetchAllData,
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-brand-charcoal flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-white animate-spin mx-auto mb-3" />
          <p className="text-xs text-gray-300">Verifying session...</p>
        </div>
      </div>
    );
  }

  if (!adminToken) {
    return (
      <div className="min-h-screen bg-brand-charcoal flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl p-8 sm:p-10 w-full max-w-md">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-serif font-bold text-brand-charcoal tracking-wider">Tumanza</h1>
            <p className="text-xs text-gray-400 uppercase tracking-[0.2em] mt-2">Business Management Portal</p>
          </div>
          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Username</label>
              <input
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
                className="w-full text-xs p-3 rounded-xl border border-gray-300 focus:outline-none focus:border-brand-charcoal"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Password</label>
              <div className="relative">
                <input
                  type={showLoginPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full text-xs p-3 pr-10 rounded-xl border border-gray-300 focus:outline-none focus:border-brand-charcoal"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((v) => !v)}
                  aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-brand-charcoal"
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {loginError && (
              <p className="text-xs text-red-600 bg-red-50 rounded-lg p-2.5 font-medium">{loginError}</p>
            )}
            {lockSeconds > 0 && (
              <p className="text-xs text-amber-700 bg-amber-50 rounded-lg p-2.5 font-medium">
                Too many failed attempts. Try again in {lockSeconds} seconds.
              </p>
            )}

            <button
              type="submit"
              disabled={loggingIn || lockSeconds > 0}
              className="w-full py-3 bg-accent hover:bg-brand-darkgreen text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow transition-colors disabled:opacity-50"
            >
              {loggingIn ? 'Signing in...' : 'Sign In to Dashboard'}
            </button>
          </form>
          <p className="text-[11px] text-gray-400 text-center mt-6">
            Authorized Tumanza administrators only.
          </p>
        </div>
      </div>
    );
  }

  const renderSection = () => {
    switch (activeSection) {
      case 'dashboard':
        return (
          <AdminDashboardView
            financeOverview={financeOverview}
            analyticsData={analyticsData}
            orders={orders}
            products={products}
            expenses={expenses}
            purchases={purchases}
            signatureProduct={signatureProduct}
            loading={loadingData}
            onNavigate={navigateToSection}
            onViewOrder={setViewingOrder}
          />
        );
      case 'products':
        return (
          <AdminProductsView
            {...crudProps}
            products={products}
            categories={collectionCategories.length ? collectionCategories : ['Nuts', 'Herbs & Supplements', 'Teas', 'Mixes & Butters', 'Spices']}
          />
        );
      case 'signature':
        return <SignatureProductEditor adminToken={adminToken} />;
      case 'catalog-settings':
        return (
          <AdminCatalogSettingsView
            {...crudProps}
            tags={quickSearchTags}
            categories={collectionCategories}
          />
        );
      case 'reviews':
        return <AdminReviewsView {...crudProps} reviews={reviewsList} />;
      case 'orders':
        return (
          <AdminOrdersView
            {...crudProps}
            orders={orders}
            viewingOrder={viewingOrder}
            setViewingOrder={setViewingOrder}
          />
        );
      case 'customers':
        return <AdminCustomersView {...crudProps} />;
      case 'subscribers':
        return <AdminSubscribersView {...crudProps} subscribers={subscribers} />;
      case 'analytics':
        return <AdminFinancialOverviewView {...crudProps} expenses={expenses} />;
      case 'expenses':
        return <AdminExpensesView {...crudProps} expenses={expenses} expenseTotal={expenseTotal} />;
      case 'purchases':
        return <AdminPurchasesView {...crudProps} purchases={purchases} products={products} />;
      case 'inventory':
        return <AdminInventoryView {...crudProps} />;
      case 'instagram':
        return <InstagramFeedEditor adminToken={adminToken} />;
      case 'knowledge-articles':
        return (
          <AdminKnowledgeArticlesView
            adminToken={adminToken}
            notify={notify}
            onSessionExpired={handleSessionExpired}
          />
        );
      case 'knowledge-categories':
        return (
          <AdminArticleCategoriesView
            adminToken={adminToken}
            notify={notify}
            onSessionExpired={handleSessionExpired}
          />
        );
      case 'knowledge-contributors':
        return (
          <AdminContributorsView
            adminToken={adminToken}
            notify={notify}
            onSessionExpired={handleSessionExpired}
          />
        );
      case 'settings':
        return <AdminAccountSettingsView {...crudProps} />;
      case 'notifications':
        return <AdminNotificationsView {...crudProps} />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-brand-offwhite flex flex-col md:flex-row">
      <AdminSidebar
        activeSection={activeSection}
        groups={groups}
        openGroups={openGroups}
        mobileOpen={mobileNavOpen}
        loadingData={loadingData}
        onToggleGroup={toggleGroup}
        onNavigate={navigateToSection}
        onCloseMobile={() => setMobileNavOpen(false)}
        onRefresh={() => void fetchAllData()}
        onSeed={() => setSeedDialogOpen(true)}
        onLogout={handleAdminLogout}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-gray-100 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="md:hidden p-2 rounded-lg bg-brand-charcoal text-white"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-widest text-gray-400 font-bold">
                Tumanza Business Portal
              </p>
              <p className="text-sm font-serif font-bold text-brand-charcoal truncate">
                {currentLabel}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {loadingData && <Loader2 className="w-4 h-4 animate-spin text-gray-400" />}
            <button
              type="button"
              onClick={() => void fetchAllData()}
              aria-label="Refresh data"
              title="Refresh data"
              className="p-2 rounded-xl bg-white border border-gray-200 text-gray-600 hover:text-brand-charcoal hover:bg-gray-50"
            >
              <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
            </button>
            <AdminNotifications
              adminToken={adminToken}
              onNavigate={(section) => navigateToSection(section)}
              variant="light"
            />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto space-y-6">
          {dataError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-red-700">
              <span>{dataError}</span>
              <button
                type="button"
                onClick={() => void fetchAllData()}
                className="font-bold underline self-start sm:self-auto"
              >
                Retry
              </button>
            </div>
          )}
          {renderSection()}
        </main>
      </div>

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
      <ConfirmDialog
        open={seedDialogOpen}
        title="Seed sample data?"
        message="This checks and creates default sample products, orders, and revenue only if the collections are empty. Use with caution on a live store."
        confirmLabel="Run Seed Check"
        onConfirm={handleSeed}
        onCancel={() => setSeedDialogOpen(false)}
      />
    </div>
  );
}
