export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type UserRole = 'student' | 'vendor' | 'admin'
export type OrderStatus = 'PLACED' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'COLLECTED' | 'REJECTED' | 'CANCELLED' | 'EXPIRED' | 'UNCOLLECTED'
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED' | 'REFUND_PENDING'
export type PaymentMethod = 'ONLINE' | 'PAY_AT_PICKUP'
export type SlotStatus = 'AVAILABLE' | 'NEARLY_FULL' | 'FULL' | 'PAST'

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          full_name: string
          student_id: string | null
          email: string
          role: UserRole
          avatar_url: string | null
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          full_name: string
          student_id?: string | null
          email: string
          role?: UserRole
          avatar_url?: string | null
          is_active?: boolean
        }
        Update: {
          full_name?: string
          student_id?: string | null
          avatar_url?: string | null
          is_active?: boolean
        }
        Relationships: []
      }
      outlets: {
        Row: {
          id: string
          name: string
          description: string | null
          location: string
          image_url: string | null
          banner_url: string | null
          opening_time: string
          closing_time: string
          operating_days: number[]
          is_active: boolean
          is_temporarily_closed: boolean
          slot_interval_minutes: number
          max_orders_per_slot: number
          preparation_capacity: number
          pickup_grace_minutes: number
          created_at: string
          updated_at: string
        }
        Insert: {
          name: string
          description?: string | null
          location: string
          image_url?: string | null
          banner_url?: string | null
          opening_time: string
          closing_time: string
          operating_days?: number[]
          is_active?: boolean
          slot_interval_minutes?: number
          max_orders_per_slot?: number
          preparation_capacity?: number
          pickup_grace_minutes?: number
          is_temporarily_closed?: boolean
        }
        Update: Partial<Database['public']['Tables']['outlets']['Insert']>
        Relationships: []
      }
      outlet_vendors: {
        Row: {
          id: string
          outlet_id: string
          user_id: string
          created_at: string
        }
        Insert: { outlet_id: string; user_id: string }
        Update: never
        Relationships: []
      }
      menu_categories: {
        Row: {
          id: string
          outlet_id: string
          name: string
          sort_order: number
          created_at: string
        }
        Insert: { outlet_id: string; name: string; sort_order?: number }
        Update: { name?: string; sort_order?: number }
        Relationships: []
      }
      menu_items: {
        Row: {
          id: string
          outlet_id: string
          category_id: string | null
          name: string
          description: string | null
          price: number
          image_url: string | null
          preparation_minutes: number
          is_available: boolean
          is_vegetarian: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          outlet_id: string
          category_id?: string | null
          name: string
          description?: string | null
          price: number
          image_url?: string | null
          preparation_minutes?: number
          is_available?: boolean
          is_vegetarian?: boolean
        }
        Update: Partial<Database['public']['Tables']['menu_items']['Insert']>
        Relationships: []
      }
      pickup_slots: {
        Row: {
          id: string
          outlet_id: string
          slot_start: string
          slot_end: string
          max_orders: number
          reserved_orders: number
          status: SlotStatus
          date: string
        }
        Insert: {
          outlet_id: string
          slot_start: string
          slot_end: string
          max_orders: number
          date: string
        }
        Update: { reserved_orders?: number; status?: SlotStatus }
        Relationships: []
      }
      orders: {
        Row: {
          id: string
          order_number: string
          student_id: string
          outlet_id: string
          pickup_slot_id: string
          subtotal: number
          platform_fee: number
          total_amount: number
          payment_method: PaymentMethod
          payment_status: PaymentStatus
          order_status: OrderStatus
          special_instructions: string | null
          scheduled_pickup_at: string
          preparation_start_at: string | null
          accepted_at: string | null
          ready_at: string | null
          collected_at: string | null
          cancelled_at: string | null
          rejection_reason: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          order_number: string
          student_id: string
          outlet_id: string
          pickup_slot_id: string
          subtotal: number
          platform_fee?: number
          total_amount: number
          payment_method: PaymentMethod
          payment_status?: PaymentStatus
          order_status?: OrderStatus
          special_instructions?: string | null
          scheduled_pickup_at: string
        }
        Update: Partial<{
          payment_status: PaymentStatus
          order_status: OrderStatus
          preparation_start_at: string | null
          accepted_at: string | null
          ready_at: string | null
          collected_at: string | null
          cancelled_at: string | null
          rejection_reason: string | null
        }>
        Relationships: []
      }
      order_items: {
        Row: {
          id: string
          order_id: string
          menu_item_id: string
          item_name_snapshot: string
          unit_price_snapshot: number
          quantity: number
          preparation_minutes_snapshot: number
          total_price: number
        }
        Insert: {
          order_id: string
          menu_item_id: string
          item_name_snapshot: string
          unit_price_snapshot: number
          quantity: number
          preparation_minutes_snapshot: number
          total_price: number
        }
        Update: never
        Relationships: []
      }
      payments: {
        Row: {
          id: string
          order_id: string
          provider: string
          provider_order_id: string | null
          provider_payment_id: string | null
          amount: number
          status: PaymentStatus
          verified_at: string | null
          created_at: string
        }
        Insert: {
          order_id: string
          provider: string
          provider_order_id?: string | null
          amount: number
          status?: PaymentStatus
        }
        Update: {
          provider_payment_id?: string | null
          status?: PaymentStatus
          verified_at?: string | null
        }
        Relationships: []
      }
      pickup_tokens: {
        Row: {
          id: string
          order_id: string
          token_hash: string
          expires_at: string
          used_at: string | null
        }
        Insert: {
          order_id: string
          token_hash: string
          expires_at: string
        }
        Update: { used_at?: string | null }
        Relationships: []
      }
      notifications: {
        Row: {
          id: string
          user_id: string
          title: string
          message: string
          type: string
          order_id: string | null
          is_read: boolean
          created_at: string
        }
        Insert: {
          user_id: string
          title: string
          message: string
          type?: string
          order_id?: string | null
        }
        Update: { is_read?: boolean }
        Relationships: []
      }
      feedback: {
        Row: {
          id: string
          order_id: string
          student_id: string
          outlet_id: string
          rating: number
          comment: string | null
          created_at: string
        }
        Insert: {
          order_id: string
          student_id: string
          outlet_id: string
          rating: number
          comment?: string | null
        }
        Update: never
        Relationships: []
      }
      platform_settings: {
        Row: {
          id: string
          key: string
          value: string
          description: string | null
          updated_at: string
        }
        Insert: { key: string; value: string; description?: string | null }
        Update: { value?: string; updated_at?: string }
        Relationships: []
      }
    }
    Views: { [_ in never]: never }
    Functions: {
      popular_items: { Args: { p_limit?: number }; Returns: PopularItem[] }
      ensure_slots: { Args: { p_outlet: string; p_date: string }; Returns: undefined }
      transition_order: { Args: { p_order: string; p_to: OrderStatus; p_reason?: string | null }; Returns: Database['public']['Tables']['orders']['Row'] }
      cancel_order: { Args: { p_order: string }; Returns: Database['public']['Tables']['orders']['Row'] }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}

// Convenience types
export type Profile = Database['public']['Tables']['profiles']['Row']
export type Outlet = Database['public']['Tables']['outlets']['Row']
export type MenuItem = Database['public']['Tables']['menu_items']['Row']
export type MenuCategory = Database['public']['Tables']['menu_categories']['Row']
export type Order = Database['public']['Tables']['orders']['Row']
export type OrderItem = Database['public']['Tables']['order_items']['Row']
export type PickupSlot = Database['public']['Tables']['pickup_slots']['Row']
export type Notification = Database['public']['Tables']['notifications']['Row']
export type Feedback = Database['public']['Tables']['feedback']['Row']
export type Payment = Database['public']['Tables']['payments']['Row']

export interface CartItem {
  menuItem: MenuItem
  quantity: number
}

export interface Cart {
  outletId: string
  outletName: string
  items: CartItem[]
}

export interface OrderWithDetails extends Order {
  outlet: Outlet
  order_items: (OrderItem & { menu_item: MenuItem })[]
  pickup_slot: PickupSlot
  student?: Profile
}

export interface OutletWithCategories extends Outlet {
  menu_categories: (MenuCategory & { menu_items: MenuItem[] })[]
}

export interface VendorOrder extends Order {
  student: Pick<Profile, 'full_name' | 'student_id' | 'email'> | null
  order_items: OrderItem[]
}

export interface PopularItem {
  menu_item_id: string; name: string; price: number; image_url: string | null; is_available: boolean
  outlet_id: string; outlet_name: string; qty: number
}
