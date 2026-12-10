export type ProductCategory =
  | "Men"
  | "Women"
  | "Kids"
  | "Ethnic"
  | "Footwear"
  | "Accessories";

export type ProductGender = "Men" | "Women" | "Boys" | "Girls" | "Unisex";

export type UserRole = "customer" | "seller" | "admin";

export type ReturnStatus =
  | "None"
  | "Requested"
  | "Approved"
  | "Rejected"
  | "Refunded";

export interface Banner {
  id: string;
  badge: string;
  headline: string;
  subheadline: string;
  cta_label: string;
  cta_href: string;
  coupon_hint: string;
  image_url: string;
  sort_order: number;
  is_active: boolean;
  created_at?: string;
}

export interface SellerStore {
  seller_id: string;
  shop_name: string;
  phone: string;
  pickup_address: string;
  city: string;
  state: string;
  pincode: string;
  gstin: string;
  upi_id: string;
  bank_account_name: string;
  bank_account_number: string;
  bank_ifsc: string;
  commission_percent: number;
  updated_at?: string;
}

export interface SellerApplication {
  id: string;
  user_id: string;
  shop_name: string;
  owner_name: string;
  phone: string;
  city: string;
  state: string;
  pincode: string;
  gstin: string;
  business_note: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  updated_at?: string;
}

export interface Product {
  id: string;
  slug: string;
  seller_id?: string | null;
  title: string;
  brand: string;
  description: string;
  material_care: string;
  category: ProductCategory;
  sub_category: string;
  gender: ProductGender;
  mrp: number;
  price: number;
  discount_percent: number;
  sizes: Record<string, number>;
  color: string;
  color_hex: string;
  images: string[];
  rating: number;
  rating_count: number;
  is_trending: boolean;
  is_deal_of_day: boolean;
  created_at: string;
  updated_at?: string;
}

export interface ShippingAddress {
  full_name: string;
  phone: string;
  pincode: string;
  address_line: string;
  locality: string;
  city: string;
  state: string;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: UserRole;
  default_address: ShippingAddress | null;
  created_at?: string;
}

export interface CartItem {
  id: string;
  product_id: string;
  size: string;
  quantity: number;
  product: Product;
}

export interface GuestCartItem {
  product_id: string;
  size: string;
  quantity: number;
  product: Product;
}

export interface Coupon {
  id: string;
  code: string;
  discount_type: "percentage" | "flat";
  discount_value: number;
  min_order_amount: number;
  max_discount: number | null;
  is_active: boolean;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  seller_id?: string | null;
  product_title: string;
  product_brand: string;
  product_image: string;
  size: string;
  quantity: number;
  price_at_purchase: number;
  mrp_at_purchase: number;
  product?: { slug: string } | { slug: string }[] | null;
}

export type OrderStatus =
  | "Order Placed"
  | "Packed"
  | "Shipped"
  | "Out for Delivery"
  | "Delivered"
  | "Cancelled";

export interface Order {
  id: string;
  order_number: string;
  user_id: string;
  seller_id?: string | null;
  checkout_group_id?: string | null;
  status: OrderStatus;
  payment_method: "COD" | "UPI" | "CARD";
  payment_status: "Pending" | "Paid" | "Failed";
  subtotal: number;
  discount_amount: number;
  coupon_code: string | null;
  shipping_fee: number;
  total_amount: number;
  shipping_address: ShippingAddress;
  courier_name?: string | null;
  tracking_number?: string | null;
  delivered_at?: string | null;
  return_status?: ReturnStatus;
  return_reason?: string | null;
  return_note?: string | null;
  return_requested_at?: string | null;
  commission_percent?: number;
  payout_status?: "Pending" | "Settled";
  payout_utr?: string | null;
  payout_settled_at?: string | null;
  created_at: string;
  updated_at?: string;
  order_items?: OrderItem[];
}

export interface Review {
  id: string;
  product_id: string;
  user_id: string;
  user_name: string;
  rating: number;
  comment: string;
  verified_purchase: boolean;
  created_at: string;
}

export interface EmailLog {
  id: string;
  event_type: string;
  order_number: string | null;
  recipient_email: string;
  subject: string;
  provider: string;
  status: "sent" | "failed";
  error_message: string | null;
  opened_at: string | null;
  open_count: number;
  clicked_at: string | null;
  click_count: number;
  last_clicked_url: string | null;
  created_at: string;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: UserRole;
  default_address: ShippingAddress | null;
  is_banned?: boolean;
  banned_reason?: string | null;
  banned_at?: string | null;
  created_at?: string;
}

export interface BannedEmail {
  email: string;
  reason: string | null;
  banned_by: string | null;
  created_at: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  order_number: string | null;
  subject: string;
  message: string;
  status: "open" | "resolved";
  created_at: string;
  updated_at?: string;
}