export interface ProductItem {
  _id: string;
  name: string;
  category: string;
  price: number;
  stock: string;
  image: string;
  images?: string[];
  section: string;
  badge: string;
  oldPrice: number;
  rating: number;
  description: string;
  urduName: string;
  sortOrder?: number;
  reviewAvg?: number | null;
  reviewCount?: number;
  specifications?: string;
  benefits?: string;
  shippingInfo?: string;
  returnPolicy?: string;
  // Additive financial/inventory fields
  sku?: string;
  costPrice?: number | null;
  stockQuantity?: number | null;
  lowStockThreshold?: number;
  costPriceKnown?: boolean;
  updatedAt?: string;
}

export interface OrderItem {
  productId?: string;
  name: string;
  qty: number;
  price: number;
  unitCost?: number | null;
  lineRevenue?: number;
  lineCogs?: number | null;
  costKnown?: boolean;
}

export interface OrderRecord {
  _id: string;
  orderId: string;
  userId?: string;
  customer: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  status: 'Pending' | 'Shipped' | 'Delivered' | 'Cancelled' | string;
  date: string;
  items: OrderItem[];
  paymentMethod?: string;
  paymentStatus?: 'Pending' | 'Paid' | 'Failed' | 'Refunded' | 'Partially Refunded';
  subtotal?: number;
  shippingFee?: number;
  discountTotal?: number;
  total?: number;
  refundAmount?: number;
  currency?: string;
  revenueRecognized?: boolean;
  inventoryDeducted?: boolean;
  notes?: string;
}

export interface ReviewRecord {
  _id: string;
  rating: number;
  comment: string;
  createdAt: string;
  userName: string;
  productName?: string;
}

export interface SubscriberRecord {
  _id: string;
  email: string;
  date: string;
}

export interface RevenueData {
  labels: string[];
  values: number[];
}

export interface ExpenseRecord {
  _id: string;
  title: string;
  category: string;
  amount: number;
  date: string;
  description?: string;
  paymentStatus?: 'Paid' | 'Pending';
  reference?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface InventoryMovementRecord {
  _id: string;
  productId: string;
  type: string;
  quantityDelta: number;
  unitCost: number;
  totalCost: number;
  referenceType?: string;
  referenceId?: string;
  note?: string;
  createdAt?: string;
}
