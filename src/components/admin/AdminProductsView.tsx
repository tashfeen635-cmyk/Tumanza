'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { ProductItem } from '@/lib/types';
import { useModalAccessibility } from '@/lib/useModalAccessibility';
import {
  Card,
  EmptyState,
  PageHeader,
  Pagination,
  SearchInput,
  StatusBadge,
  TableHead,
  TableShell,
  money,
  matchesSearch,
} from './admin-ui';
import { AdminCrudProps } from './admin-types';

const PAGE_SIZE = 12;

interface FormState {
  name: string;
  urduName: string;
  category: string;
  price: number;
  oldPrice: number;
  stock: string;
  image: string;
  gallery1: string;
  gallery2: string;
  section: string;
  badge: string;
  rating: number;
  description: string;
  sortOrder: number;
  specifications: string;
  benefits: string;
  shippingInfo: string;
  returnPolicy: string;
  sku: string;
  costPrice: number | '' | null;
  stockQuantity: number | '' | null;
  lowStockThreshold: number;
}

function emptyForm(category: string): FormState {
  return {
    name: '',
    urduName: '',
    category,
    price: 0,
    oldPrice: 0,
    stock: 'In Stock',
    image: '',
    gallery1: '',
    gallery2: '',
    section: 'popular',
    badge: '',
    rating: 5,
    description: '',
    sortOrder: 0,
    specifications: '',
    benefits: '',
    shippingInfo: '',
    returnPolicy: '',
    sku: '',
    costPrice: '',
    stockQuantity: '',
    lowStockThreshold: 0,
  };
}

function formFromProduct(p: ProductItem): FormState {
  return {
    name: p.name,
    urduName: p.urduName || '',
    category: p.category || 'Nuts',
    price: p.price || 0,
    oldPrice: p.oldPrice || 0,
    stock: p.stock || 'In Stock',
    image: p.image || '',
    gallery1: p.images?.[0] || '',
    gallery2: p.images?.[1] || '',
    section: p.section || '',
    badge: p.badge || '',
    rating: p.rating || 5,
    description: p.description || '',
    sortOrder: p.sortOrder || 0,
    specifications: p.specifications || '',
    benefits: p.benefits || '',
    shippingInfo: p.shippingInfo || '',
    returnPolicy: p.returnPolicy || '',
    sku: (p as any).sku || '',
    costPrice: (p as any).costPrice ?? '',
    stockQuantity: (p as any).stockQuantity ?? '',
    lowStockThreshold: Number((p as any).lowStockThreshold || 0),
  };
}

function handleAuth(res: Response, onSessionExpired: () => void): boolean {
  if (res.status === 401) {
    onSessionExpired();
    return true;
  }
  return false;
}

export default function AdminProductsView({
  products,
  categories,
  adminToken,
  notify,
  onSessionExpired,
  onRefresh,
}: AdminCrudProps & { products: ProductItem[]; categories: string[] }) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductItem | null>(null);
  const [form, setForm] = useState<FormState>(() => emptyForm(categories[0] || 'Nuts'));
  const [extraImages, setExtraImages] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);

  useModalAccessibility(modalOpen, () => setModalOpen(false), modalRef);

  useEffect(() => setPage(1), [query, categoryFilter]);

  const filtered = useMemo(() => {
    return products.filter(
      (p) =>
        matchesSearch(`${p.name} ${p.urduName} ${p.sku || ''} ${p.category}`, query) &&
        (!categoryFilter || p.category === categoryFilter)
    );
  }, [products, query, categoryFilter]);

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm(categories[0] || 'Nuts'));
    setExtraImages([]);
    setModalOpen(true);
  };

  const openEdit = (p: ProductItem) => {
    setEditing(p);
    setForm(formFromProduct(p));
    setExtraImages(p.images?.slice(2) || []);
    setModalOpen(true);
  };

  const uploadImage = async (
    field: 'image' | 'gallery1' | 'gallery2',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify({ type: 'error', text: 'Please select a valid image file.' });
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      notify({ type: 'error', text: 'Image must be smaller than 4MB.' });
      return;
    }
    setUploading(true);
    const body = new FormData();
    body.append('file', file);
    try {
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body,
      });
      if (handleAuth(res, onSessionExpired)) return;
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) {
        setForm((prev) => ({ ...prev, [field]: data.url }));
      } else {
        notify({ type: 'error', text: data.error || 'Image upload failed.' });
      }
    } catch {
      notify({ type: 'error', text: 'Network error during image upload.' });
    } finally {
      setUploading(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    const payload = {
      ...form,
      images: [form.gallery1, form.gallery2, ...extraImages].filter(Boolean),
      costPrice: form.costPrice === '' || form.costPrice === null ? null : Number(form.costPrice),
      stockQuantity:
        form.stockQuantity === '' || form.stockQuantity === null
          ? null
          : Math.floor(Number(form.stockQuantity)),
      lowStockThreshold: Math.max(0, Math.floor(Number(form.lowStockThreshold) || 0)),
    };
    try {
      const res = await fetch(editing ? `/api/products/${editing._id}` : '/api/products', {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify(payload),
      });
      if (handleAuth(res, onSessionExpired)) return;
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify({ type: 'error', text: data.error || 'Failed to save product.' });
        return;
      }
      setModalOpen(false);
      notify({ type: 'success', text: editing ? 'Product updated.' : 'Product created.' });
      await onRefresh();
    } catch {
      notify({ type: 'error', text: 'Network error saving product.' });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (p: ProductItem) => {
    if (!window.confirm(`Delete "${p.name}"? Historical order records remain intact.`)) return;
    try {
      const res = await fetch(`/api/products/${p._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (handleAuth(res, onSessionExpired)) return;
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify({ type: 'error', text: data.error || 'Failed to delete product.' });
        return;
      }
      notify({ type: 'success', text: 'Product deleted.' });
      await onRefresh();
    } catch {
      notify({ type: 'error', text: 'Network error deleting product.' });
    }
  };

  const renderImageSlot = (
    field: 'image' | 'gallery1' | 'gallery2',
    label: string,
    uploadLabel: string
  ) => (
    <div className="border-2 border-dashed border-gray-300 rounded-lg p-3 text-center bg-gray-50">
      <span className="block text-[11px] font-bold text-gray-700 mb-2">{label}</span>
      {form[field] ? (
        <div className="flex flex-col items-center">
          <img src={form[field]} alt={label} className="w-20 h-20 object-cover rounded-md mb-2 border" />
          <label className="cursor-pointer text-[10px] bg-brand-charcoal text-white px-2 py-1 rounded font-semibold">
            {uploading ? 'Uploading...' : 'Change'}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploading}
              onChange={(e) => uploadImage(field, e)}
            />
          </label>
        </div>
      ) : (
        <label className="cursor-pointer block py-2">
          <Upload className="w-6 h-6 text-gray-400 mx-auto mb-1" />
          <span className="text-[10px] font-bold text-gray-700 block">{uploadLabel}</span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            disabled={uploading}
            onChange={(e) => uploadImage(field, e)}
          />
        </label>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products"
        subtitle="Manage catalog, pricing, inventory levels, costs, and product images."
        actions={
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-charcoal hover:bg-black text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow"
          >
            <Plus className="w-4 h-4" /> Add Product
          </button>
        }
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search by name, Urdu name, SKU, or category..."
          className="flex-1"
        />
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="text-xs p-2.5 rounded-xl border border-gray-300 bg-white focus:outline-none focus:border-brand-charcoal sm:w-56"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            title="No products found"
            message={products.length === 0 ? 'Add your first product to start building the catalog.' : 'Try a different search or category.'}
          />
        ) : (
          <>
            <TableShell>
              <TableHead
                columns={['Product', 'Category', 'Price', 'Stock', 'Badge', 'Rating', 'Order', 'Actions']}
              />
              <tbody className="divide-y divide-gray-100">
                {paged.map((p) => (
                  <tr key={p._id} className="hover:bg-gray-50 transition-colors">
                    <td className="p-3">
                      <div className="flex items-center space-x-3 min-w-[200px]">
                        <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0">
                          {p.image && (
                            <Image
                              src={p.image.includes('unsplash') ? '/images/product-pack.jpg' : p.image}
                              alt={p.name}
                              fill
                              unoptimized
                              className="object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <span className="font-bold text-brand-charcoal block truncate">{p.name}</span>
                          {p.urduName && <span className="text-[11px] text-gray-400">{p.urduName}</span>}
                          {p.sku && <span className="text-[10px] text-gray-400 block">{p.sku}</span>}
                        </div>
                      </div>
                    </td>
                    <td className="p-3 text-gray-600">{p.category}</td>
                    <td className="p-3 font-semibold text-brand-charcoal whitespace-nowrap">
                      {money(p.price)}
                      {p.oldPrice > 0 && (
                        <span className="text-[10px] text-gray-400 line-through ml-1.5">
                          {money(p.oldPrice)}
                        </span>
                      )}
                    </td>
                    <td className="p-3">
                      <StatusBadge status={p.stock} />
                      {typeof (p as any).stockQuantity === 'number' && (
                        <span className="block text-[10px] text-gray-400 mt-0.5">
                          {(p as any).stockQuantity} units
                        </span>
                      )}
                    </td>
                    <td className="p-3">
                      {p.badge && (
                        <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-[10px] font-bold">
                          {p.badge}
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-amber-500 font-semibold">{p.rating} ★</td>
                    <td className="p-3 text-gray-600 font-medium">{p.sortOrder ?? 0}</td>
                    <td className="p-3 text-right whitespace-nowrap space-x-1.5">
                      <button
                        onClick={() => openEdit(p)}
                        className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:text-brand-charcoal hover:border-gray-400"
                        title="Edit product"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => remove(p)}
                        className="p-1.5 rounded-lg border border-red-200 text-red-500 hover:bg-red-50"
                        title="Delete product"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={filtered.length}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-stretch justify-center p-0 overflow-hidden">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setModalOpen(false)} />
          <div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-label={editing ? 'Edit Product' : 'Add New Product'}
            className="relative bg-white w-full h-full max-w-none max-h-none rounded-none p-6 sm:p-8 z-10 overflow-y-auto"
          >
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              aria-label="Close product editor"
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-xl font-serif font-bold text-brand-charcoal mb-4">
              {editing ? 'Edit Product' : 'Add New Product'}
            </h3>
            <form onSubmit={save} className="space-y-3.5 text-xs max-w-5xl mx-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-gray-300 focus:outline-none focus:border-brand-charcoal"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Urdu Name</label>
                  <input
                    type="text"
                    value={form.urduName}
                    onChange={(e) => setForm({ ...form, urduName: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-gray-300 focus:outline-none focus:border-brand-charcoal"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Category *</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-gray-300 bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Section</label>
                  <select
                    value={form.section}
                    onChange={(e) => setForm({ ...form, section: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-gray-300 bg-white"
                  >
                    <option value="popular">Popular</option>
                    <option value="trending">Trending</option>
                    <option value="bestselling">Bestselling</option>
                    <option value="">None</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Price (Rs.) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2.5 rounded-lg border border-gray-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Old Price (Rs.)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.oldPrice}
                    onChange={(e) => setForm({ ...form, oldPrice: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2.5 rounded-lg border border-gray-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Stock Status</label>
                  <select
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-gray-300 bg-white"
                  >
                    <option value="In Stock">In Stock</option>
                    <option value="Low Stock">Low Stock</option>
                    <option value="Out of Stock">Out of Stock</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Badge</label>
                  <input
                    type="text"
                    value={form.badge}
                    onChange={(e) => setForm({ ...form, badge: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-gray-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Rating (1-5)</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={form.rating}
                    onChange={(e) => setForm({ ...form, rating: parseInt(e.target.value) || 5 })}
                    className="w-full p-2.5 rounded-lg border border-gray-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Sort Order</label>
                  <input
                    type="number"
                    value={form.sortOrder}
                    onChange={(e) => setForm({ ...form, sortOrder: parseInt(e.target.value) || 0 })}
                    className="w-full p-2.5 rounded-lg border border-gray-300"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">SKU</label>
                  <input
                    type="text"
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-gray-300"
                    placeholder="e.g. TMZ-ALM-01"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Cost Price (Rs.)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.costPrice ?? ''}
                    onChange={(e) =>
                      setForm({ ...form, costPrice: e.target.value === '' ? '' : parseFloat(e.target.value) })
                    }
                    className="w-full p-2.5 rounded-lg border border-gray-300"
                    placeholder="Unknown if empty"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Stock Qty</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={form.stockQuantity ?? ''}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        stockQuantity: e.target.value === '' ? '' : parseInt(e.target.value, 10),
                      })
                    }
                    className="w-full p-2.5 rounded-lg border border-gray-300"
                    placeholder="Untracked if empty"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Low Stock Threshold</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={form.lowStockThreshold}
                    onChange={(e) =>
                      setForm({ ...form, lowStockThreshold: parseInt(e.target.value, 10) || 0 })
                    }
                    className="w-full p-2.5 rounded-lg border border-gray-300"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-2">Product Images (3 Separate Images)</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {renderImageSlot('image', '1. Main Cover Image', 'Upload Main')}
                  {renderImageSlot('gallery1', '2. Gallery Image 2', 'Upload Photo 2')}
                  {renderImageSlot('gallery2', '3. Gallery Image 3', 'Upload Photo 3')}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-gray-300"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Specifications</label>
                  <textarea
                    rows={2}
                    value={form.specifications}
                    onChange={(e) => setForm({ ...form, specifications: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-gray-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Key Benefits</label>
                  <textarea
                    rows={2}
                    value={form.benefits}
                    onChange={(e) => setForm({ ...form, benefits: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-gray-300"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Shipping Info</label>
                  <input
                    type="text"
                    value={form.shippingInfo}
                    onChange={(e) => setForm({ ...form, shippingInfo: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-gray-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Return Policy</label>
                  <input
                    type="text"
                    value={form.returnPolicy}
                    onChange={(e) => setForm({ ...form, returnPolicy: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-gray-300"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 bg-brand-charcoal hover:bg-black text-white font-bold uppercase tracking-wider rounded-lg shadow disabled:opacity-50"
              >
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Product'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
