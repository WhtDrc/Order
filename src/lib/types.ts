import type { OrderStatus } from "./constants";

export type PaymentMethod = "cash" | "qris";
export type OrderType = "dine_in" | "takeaway" | "preorder";

export interface Category { id: string; name: string; sort_order: number; is_active: boolean }
export interface MenuOption { id: string; group_id: string; name: string; price_delta: number; is_available: boolean; sort_order: number }
export interface OptionGroup {
  id: string; menu_item_id: string; name: string; is_required: boolean; allow_multiple: boolean; sort_order: number;
  options: MenuOption[];
}
export interface MenuItem {
  id: string; category_id: string | null; name: string; description: string | null; price: number;
  image_url: string | null; is_available: boolean; sort_order: number; prep_minutes: number; badge: string | null; option_groups: OptionGroup[];
}
export interface PoPeriod {
  id: string; name: string; opens_at: string; closes_at: string; pickup_date: string | null;
  quota: number | null; is_closed_manually: boolean;
}

export interface OrderItemOption { group: string; name: string; price: number }
export interface OrderItem {
  id: string; order_id: string; menu_item_id: string | null; name: string; price: number; qty: number;
  note: string | null; options: OrderItemOption[]; prep_minutes: number;
}
export interface Order {
  id: string; order_no: number; order_token: string; table_id: string | null; po_period_id: string | null;
  order_type: OrderType; customer_name: string | null; customer_phone: string | null; note: string | null;
  status: OrderStatus; payment_status: "unpaid" | "paid"; payment_method: PaymentMethod | null;
  payment_claimed: boolean; subtotal: number; tax: number; service_fee: number; total: number;
  pickup_date: string | null; paid_at: string | null; cancel_reason: string | null;
  payment_ref: string | null; qris_payload: string | null; payment_expires_at: string | null;
  paid_via: "manual" | "gateway" | null; estimated_ready_at: string | null; estimated_minutes: number | null;
  created_at: string; updated_at: string;
}
export interface OrderWithRelations extends Order {
  order_items: OrderItem[];
  dining_tables: { label: string } | null;
}

export interface TodaySummary { count: number; revenue: number; cash: number; qris: number }
export type ActionResult = { ok: true } | { ok: false; error: string };
