'use client';

import React from 'react';
import Link from 'next/link';
import {
  BarChart3,
  Bell,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Database,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  Package,
  RefreshCw,
  ShoppingCart,
  Star,
  Store,
  Tag,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { InstagramIcon } from '@/components/common/Icons';

export type AdminSection =
  | 'dashboard'
  | 'products'
  | 'signature'
  | 'catalog-settings'
  | 'reviews'
  | 'orders'
  | 'customers'
  | 'subscribers'
  | 'analytics'
  | 'expenses'
  | 'purchases'
  | 'inventory'
  | 'instagram'
  | 'knowledge-articles'
  | 'knowledge-categories'
  | 'knowledge-contributors'
  | 'settings'
  | 'notifications';

export interface SidebarItem {
  id: AdminSection;
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  count?: number;
}

export interface SidebarGroup {
  id: string;
  label: string;
  items: SidebarItem[];
}

export function buildSidebarGroups(counts: {
  products: number;
  reviews: number;
  orders: number;
  subscribers: number;
  expenses: number;
  purchases: number;
}): SidebarGroup[] {
  return [
    {
      id: 'overview',
      label: 'Dashboard',
      items: [{ id: 'dashboard', name: 'Business Overview', icon: LayoutDashboard }],
    },
    {
      id: 'store',
      label: 'Store Management',
      items: [
        { id: 'products', name: 'Products', icon: Package, count: counts.products },
        { id: 'signature', name: 'Signature Product', icon: Store },
        { id: 'catalog-settings', name: 'Categories & Tags', icon: Tag },
        { id: 'reviews', name: 'Product Reviews', icon: Star, count: counts.reviews },
      ],
    },
    {
      id: 'sales',
      label: 'Orders & Customers',
      items: [
        { id: 'orders', name: 'Orders', icon: ShoppingCart, count: counts.orders },
        { id: 'customers', name: 'Customers', icon: Users },
        { id: 'subscribers', name: 'Subscribers', icon: Mail, count: counts.subscribers },
      ],
    },
    {
      id: 'finance',
      label: 'Finance & Inventory',
      items: [
        { id: 'analytics', name: 'Financial Overview', icon: BarChart3 },
        { id: 'expenses', name: 'Expenses', icon: Wallet, count: counts.expenses },
        { id: 'purchases', name: 'Purchases', icon: Package, count: counts.purchases },
        { id: 'inventory', name: 'Stock & Cost', icon: Tag },
      ],
    },
    {
      id: 'marketing',
      label: 'Marketing',
      items: [{ id: 'instagram', name: 'Instagram Feed', icon: InstagramIcon }],
    },
    {
      id: 'knowledge',
      label: 'Knowledge Library',
      items: [
        { id: 'knowledge-articles', name: 'Articles', icon: BookOpen },
        { id: 'knowledge-categories', name: 'Categories', icon: Tag },
        { id: 'knowledge-contributors', name: 'Authors & Reviewers', icon: Users },
      ],
    },
    {
      id: 'system',
      label: 'System Settings',
      items: [
        { id: 'settings', name: 'Account Settings', icon: KeyRound },
        { id: 'notifications', name: 'Notifications', icon: Bell },
      ],
    },
  ];
}

interface AdminSidebarProps {
  activeSection: AdminSection;
  groups: SidebarGroup[];
  openGroups: Record<string, boolean>;
  mobileOpen: boolean;
  loadingData: boolean;
  onToggleGroup: (id: string) => void;
  onNavigate: (section: AdminSection) => void;
  onCloseMobile: () => void;
  onRefresh: () => void;
  onSeed: () => void;
  onLogout: () => void;
}

export default function AdminSidebar({
  activeSection,
  groups,
  openGroups,
  mobileOpen,
  loadingData,
  onToggleGroup,
  onNavigate,
  onCloseMobile,
  onRefresh,
  onSeed,
  onLogout,
}: AdminSidebarProps) {
  const sidebarContent = (
    <aside className="w-full md:w-64 bg-brand-charcoal text-gray-300 flex flex-col flex-shrink-0 h-full">
      <div className="p-5 border-b border-white/10 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-serif font-bold text-white tracking-wider">Tumanza</h2>
          <span className="text-[10px] tracking-widest font-semibold uppercase text-accent bg-accent/10 px-2 py-0.5 rounded">
            Business Portal
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onRefresh}
            title="Refresh Data"
            aria-label="Refresh data"
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300"
          >
            <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={onCloseMobile}
            title="Close menu"
            aria-label="Close menu"
            className="md:hidden p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-2 overflow-y-auto" aria-label="Admin navigation">
        {groups.map((group) => {
          const isOpen = openGroups[group.id] !== false;
          const hasActive = group.items.some((item) => item.id === activeSection);
          return (
            <div key={group.id} className="space-y-1">
              <button
                type="button"
                onClick={() => onToggleGroup(group.id)}
                aria-expanded={isOpen}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-colors ${
                  hasActive ? 'text-brand-gold' : 'text-gray-500 hover:text-gray-300'
                }`}
              >
                <span>{group.label}</span>
                {isOpen ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
              </button>
              {isOpen && (
                <div className="space-y-1 pl-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => onNavigate(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                          isActive
                            ? 'bg-accent text-white font-semibold'
                            : 'text-gray-400 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <Icon className="w-4 h-4 flex-shrink-0" />
                          <span className="truncate">{item.name}</span>
                        </div>
                        {item.count !== undefined && (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${
                              isActive ? 'bg-white/20 text-white' : 'bg-white/5 text-gray-400'
                            }`}
                          >
                            {item.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10 space-y-1">
        <button
          onClick={onSeed}
          className="w-full flex items-center gap-2 text-left text-xs text-gray-400 hover:text-white px-3 py-2 rounded-lg hover:bg-white/5"
        >
          <Database className="w-4 h-4" />
          <span>Seed Sample Data</span>
        </button>
        <Link
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="w-full flex items-center space-x-2 text-xs text-gray-400 hover:text-white px-3 py-2 rounded-lg hover:bg-white/5"
        >
          <Store className="w-4 h-4" />
          <span>View Storefront</span>
        </Link>
        <button
          onClick={onLogout}
          className="w-full flex items-center space-x-2 text-xs text-red-400 hover:text-red-300 px-3 py-2 rounded-lg hover:bg-white/5"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <div className="hidden md:block h-screen sticky top-0">{sidebarContent}</div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-black/70" onClick={onCloseMobile} />
          <div className="relative w-64 max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
