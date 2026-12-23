/**
 * Raghav Motors: database types for supabase-js v2 (`createClient<Database>(...)`).
 *
 * OWNER: Backend stream. Hand-written to match supabase/migrations/*.sql
 * exactly, in the shape `supabase gen types typescript` produces. Once a real
 * Supabase project exists, regenerate with:
 *   npx supabase gen types typescript --project-id <ref> --schema public > src/lib/database.types.ts
 * and diff against this file (the hand-written one is slightly stricter:
 * view columns are non-null where the SQL guarantees it, enum-like text
 * columns are unions, and trigger-filled columns are optional on Insert).
 *
 * Conventions:
 *  - uuid, text, timestamptz -> string (timestamps are ISO strings)
 *  - smallint / integer / bigint -> number
 *  - Columns filled by triggers (slug, code, part_numbers_norm, search_text,
 *    updated_at) are optional on Insert. Never send
 *    part_numbers_norm or search_text from the app: the trigger overwrites them.
 *  - Visitors (anon key, not logged in) can only INSERT the four columns
 *    product_id, channel, source, page_path into enquiry_taps.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

/** Why a product is not on the public site (admin_product_list.not_live_reason). null = live. */
export type NotLiveReason = 'deleted' | 'hidden' | 'needs_photo' | 'category_hidden';

/** Where an enquiry tap came from (enquiry_taps.source check constraint). */
export type EnquirySource =
  | 'product'
  | 'sticky_bar'
  | 'header'
  | 'cant_find'
  | 'workshops'
  | 'contact'
  | 'home'
  | 'jump_start'
  | 'other';

/** One element of the p_fitments array passed to set_product_fitments. */
export interface FitmentInput {
  make_id: string;
  /** null = every model of that make */
  model_id: string | null;
  year_from: number | null;
  /** null = "onwards" */
  year_to: number | null;
  note: string | null;
}

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '12';
  };
  public: {
    Tables: {
      admin_users: {
        Row: {
          user_id: string;
          display_name: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          display_name: string;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          display_name?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          id: string;
          parent_id: string | null;
          name: string;
          slug: string;
          description: string | null;
          image_path: string | null;
          sort_order: number;
          is_visible: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          parent_id?: string | null;
          name: string;
          /** Leave empty ('' or omitted) to auto-fill from name. */
          slug?: string;
          description?: string | null;
          image_path?: string | null;
          sort_order?: number;
          is_visible?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          parent_id?: string | null;
          name?: string;
          slug?: string;
          description?: string | null;
          image_path?: string | null;
          sort_order?: number;
          is_visible?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'categories_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
        ];
      };
      brands: {
        Row: {
          id: string;
          name: string;
          slug: string;
          is_oem: boolean;
          logo_path: string | null;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug?: string;
          is_oem?: boolean;
          logo_path?: string | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          is_oem?: boolean;
          logo_path?: string | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      car_makes: {
        Row: {
          id: string;
          name: string;
          slug: string;
          logo_path: string | null;
          show_on_home: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug?: string;
          logo_path?: string | null;
          show_on_home?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          logo_path?: string | null;
          show_on_home?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      car_models: {
        Row: {
          id: string;
          make_id: string;
          name: string;
          slug: string;
          year_from: number | null;
          year_to: number | null;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          make_id: string;
          name: string;
          slug?: string;
          year_from?: number | null;
          year_to?: number | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          make_id?: string;
          name?: string;
          slug?: string;
          year_from?: number | null;
          year_to?: number | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'car_models_make_id_fkey';
            columns: ['make_id'];
            isOneToOne: false;
            referencedRelation: 'car_makes';
            referencedColumns: ['id'];
          },
        ];
      };
      products: {
        Row: {
          id: string;
          /** Shop code for the shop's own use (admin, WhatsApp lookups). Not shown on the public site. */
          code: string;
          name: string;
          slug: string;
          category_id: string;
          brand_id: string | null;
          part_number: string | null;
          alt_part_numbers: string[];
          description: string | null;
          /** Maker's facts, flat { key: "display value" }; null/empty fields are not shown. */
          specs: Record<string, string | number | null>;
          stock: Database['public']['Enums']['stock_status'];
          is_universal: boolean;
          is_featured: boolean;
          featured_order: number;
          is_visible: boolean;
          /** Trigger-maintained search helper. Do not write. */
          part_numbers_norm: string;
          /** Trigger-maintained search helper. Do not write. */
          search_text: string;
          created_at: string;
          updated_at: string;
          /** Set = in "Recently deleted" (purged 30 days later). */
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          code?: string;
          name: string;
          slug?: string;
          category_id: string;
          brand_id?: string | null;
          part_number?: string | null;
          alt_part_numbers?: string[];
          description?: string | null;
          specs?: Record<string, string | number | null>;
          stock?: Database['public']['Enums']['stock_status'];
          is_universal?: boolean;
          is_featured?: boolean;
          featured_order?: number;
          is_visible?: boolean;
          part_numbers_norm?: string;
          search_text?: string;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          code?: string;
          name?: string;
          slug?: string;
          category_id?: string;
          brand_id?: string | null;
          part_number?: string | null;
          alt_part_numbers?: string[];
          description?: string | null;
          specs?: Record<string, string | number | null>;
          stock?: Database['public']['Enums']['stock_status'];
          is_universal?: boolean;
          is_featured?: boolean;
          featured_order?: number;
          is_visible?: boolean;
          part_numbers_norm?: string;
          search_text?: string;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'products_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'products_brand_id_fkey';
            columns: ['brand_id'];
            isOneToOne: false;
            referencedRelation: 'brands';
            referencedColumns: ['id'];
          },
        ];
      };
      product_images: {
        Row: {
          id: string;
          product_id: string;
          /** products/<product_id>/<image_id>-1200.webp (bucket product-images) */
          path_full: string;
          /** products/<product_id>/<image_id>-400.webp (bucket product-images) */
          path_thumb: string;
          width: number;
          height: number;
          bytes: number | null;
          alt: string | null;
          /** 0 = cover photo */
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          path_full: string;
          path_thumb: string;
          width: number;
          height: number;
          bytes?: number | null;
          alt?: string | null;
          /** Leave out (or null) to put the photo after the existing ones; the first photo gets 0. */
          sort_order?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          path_full?: string;
          path_thumb?: string;
          width?: number;
          height?: number;
          bytes?: number | null;
          alt?: string | null;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'product_images_product_id_fkey';
            columns: ['product_id'];
            isOneToOne: false;
            referencedRelation: 'products';
            referencedColumns: ['id'];
          },
        ];
      };
      product_fitments: {
        Row: {
          id: string;
          product_id: string;
          make_id: string;
          /** null = every model of the make */
          model_id: string | null;
          year_from: number | null;
          /** null = "onwards" */
          year_to: number | null;
          note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          make_id: string;
          model_id?: string | null;
          year_from?: number | null;
          year_to?: number | null;
          note?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          make_id?: string;
          model_id?: string | null;
          year_from?: number | null;
          year_to?: number | null;
          note?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'product_fitments_product_id_fkey';
            columns: ['product_id'];
            isOneToOne: false;
            referencedRelation: 'products';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'product_fitments_make_id_fkey';
            columns: ['make_id'];
            isOneToOne: false;
            referencedRelation: 'car_makes';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'product_fitments_make_id_model_id_fkey';
            columns: ['make_id', 'model_id'];
            isOneToOne: false;
            referencedRelation: 'car_models';
            referencedColumns: ['make_id', 'id'];
          },
        ];
      };
      /** Who added / last changed a product. Admin read only; written by a trigger. */
      product_edits: {
        Row: {
          product_id: string;
          created_by: string | null;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          product_id: string;
          created_by?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          product_id?: string;
          created_by?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'product_edits_product_id_fkey';
            columns: ['product_id'];
            isOneToOne: true;
            referencedRelation: 'products';
            referencedColumns: ['id'];
          },
        ];
      };
      shop_settings: {
        Row: {
          /** Always 1 (single row). */
          id: number;
          shop_name: string;
          /** Digits only, e.g. 09719191710 */
          phone: string;
          /** Second shop number for calls, digits only (10 to 13), e.g. 07536013474. WhatsApp stays on `whatsapp`. */
          phone_alt: string | null;
          /** Country code + number, e.g. 919719191710 (for wa.me links) */
          whatsapp: string;
          address: string;
          map_url: string | null;
          hours_text: string;
          supply_note: string;
          instagram_url: string | null;
          facebook_url: string | null;
          google_profile_url: string | null;
          banner_title: string | null;
          banner_text: string | null;
          banner_image_path: string | null;
          banner_link: string | null;
          stock_label_in: string;
          stock_label_order: string;
          /** Placeholders: {name} {code} {part_number} {car} {link} */
          whatsapp_template: string;
          /** Website look: 'dark' (default) or 'light' (migration 20261208000100). Set in the admin, More > Website look. */
          site_theme: 'dark' | 'light';
          /** Review counts typed in the admin (More > Review counts); null = show the number built into the site. Migration 20261223000100. */
          google_review_count: number | null;
          /** YYYY-MM-DD, stamped by the database when the count changes. */
          google_review_count_date: string | null;
          justdial_rating_count: number | null;
          justdial_rating_count_date: string | null;
          updated_at: string;
        };
        Insert: {
          id?: number;
          shop_name?: string;
          phone: string;
          phone_alt?: string | null;
          whatsapp: string;
          address: string;
          map_url?: string | null;
          hours_text?: string;
          supply_note?: string;
          instagram_url?: string | null;
          facebook_url?: string | null;
          google_profile_url?: string | null;
          banner_title?: string | null;
          banner_text?: string | null;
          banner_image_path?: string | null;
          banner_link?: string | null;
          stock_label_in?: string;
          stock_label_order?: string;
          whatsapp_template?: string;
          site_theme?: 'dark' | 'light';
          google_review_count?: number | null;
          google_review_count_date?: string | null;
          justdial_rating_count?: number | null;
          justdial_rating_count_date?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: number;
          shop_name?: string;
          phone?: string;
          /** Send null (not '') to clear it. */
          phone_alt?: string | null;
          whatsapp?: string;
          address?: string;
          map_url?: string | null;
          hours_text?: string;
          supply_note?: string;
          instagram_url?: string | null;
          facebook_url?: string | null;
          google_profile_url?: string | null;
          banner_title?: string | null;
          banner_text?: string | null;
          banner_image_path?: string | null;
          banner_link?: string | null;
          stock_label_in?: string;
          stock_label_order?: string;
          whatsapp_template?: string;
          site_theme?: 'dark' | 'light';
          google_review_count?: number | null;
          google_review_count_date?: string | null;
          justdial_rating_count?: number | null;
          justdial_rating_count_date?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      enquiry_taps: {
        Row: {
          id: number;
          product_id: string | null;
          channel: Database['public']['Enums']['enquiry_channel'];
          source: EnquirySource;
          /** Path only, starts with "/", no domain, query string or hash. */
          page_path: string;
          created_at: string;
        };
        /** Visitors may only send product_id, channel, source, page_path. Do not call .select() after insert (they cannot read the table). */
        Insert: {
          id?: never;
          product_id?: string | null;
          channel: Database['public']['Enums']['enquiry_channel'];
          source?: EnquirySource;
          page_path: string;
          /** Not sendable: only the 4 columns above are granted. */
          created_at?: never;
        };
        Update: {
          id?: never;
          product_id?: string | null;
          channel?: Database['public']['Enums']['enquiry_channel'];
          source?: EnquirySource;
          page_path?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'enquiry_taps_product_id_fkey';
            columns: ['product_id'];
            isOneToOne: false;
            referencedRelation: 'products';
            referencedColumns: ['id'];
          },
        ];
      };
      /**
       * Saved enquiries. PERSONAL DATA: only admins can read (RLS). Visitors
       * may INSERT the columns in Insert only, with return=minimal (never
       * .select() after insert). The browser makes the id (crypto.randomUUID()).
       */
      enquiries: {
        Row: {
          id: string;
          type: Database['public']['Enums']['enquiry_type'];
          name: string | null;
          /** Indian mobile, 10 digits, stored normalised (e.g. 9719191710). A row has a phone or an email. */
          phone: string | null;
          email: string | null;
          message: string | null;
          car_make: string | null;
          car_model: string | null;
          /** 4 digits, e.g. "2016". */
          car_year: string | null;
          product_id: string | null;
          /** Catalogue product id or slug (the /part/<slug> page) and its name, for product price leads. */
          product_ref: string | null;
          product_name: string | null;
          /** Google Maps link only (https://www.google.com/maps?q=lat,lng, maps.app.goo.gl/...). */
          location_url: string | null;
          location_text: string | null;
          battery_details: string | null;
          /** Customer ticked "Send me offers on WhatsApp". Offers go only to these. */
          offers_ok: boolean;
          page_path: string;
          source: string;
          status: Database['public']['Enums']['enquiry_status'];
          admin_note: string | null;
          /** Spam check could not vouch for it; set only through submit_enquiry. */
          suspect: boolean;
          created_at: string;
          updated_at: string;
        };
        /** Visitor insert: exactly these columns are granted. */
        Insert: {
          /** Send it (crypto.randomUUID(), lower-case): photo paths and the WhatsApp link use it. */
          id?: string;
          type: Database['public']['Enums']['enquiry_type'];
          /** 1 to 60 characters after trimming; optional for product leads. */
          name?: string | null;
          /** Any of 9719191710, +91 97191 91710, 09719191710: stored as 10 digits. Mobile numbers only (6-9 first). */
          phone?: string | null;
          email?: string | null;
          /** Up to 1000 characters. Required for part_request. */
          message?: string | null;
          car_make?: string | null;
          car_model?: string | null;
          car_year?: string | null;
          /** Live products only. */
          product_id?: string | null;
          product_ref?: string | null;
          product_name?: string | null;
          /** jump_start needs location_url or location_text. */
          location_url?: string | null;
          location_text?: string | null;
          battery_details?: string | null;
          offers_ok?: boolean;
          /** Path only, starts with "/", no query string or hash. */
          page_path: string;
          /** Lower-case slug, 1 to 30 of a-z 0-9 _ (default 'form'). */
          source?: string;
          status?: never;
          admin_note?: never;
          suspect?: never;
          created_at?: never;
          updated_at?: never;
        };
        /** Admins may change status and admin_note only. */
        Update: {
          status?: Database['public']['Enums']['enquiry_status'];
          admin_note?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'enquiries_product_id_fkey';
            columns: ['product_id'];
            isOneToOne: false;
            referencedRelation: 'products';
            referencedColumns: ['id'];
          },
        ];
      };
      /** The shop's changes to the bundled catalogue (admins only; the site reads them through site_overlay()). */
      shop_products: {
        Row: { id: string; is_new: boolean; status: 'published' | 'hidden' | 'discontinued'; doc: Json; slug: string | null; deleted_at: string | null; updated_at: string; updated_by: string | null };
        Insert: { id: string; is_new: boolean; status: 'published' | 'hidden' | 'discontinued'; doc?: Json; slug?: string | null; deleted_at?: string | null; updated_at?: string; updated_by?: string | null };
        Update: { id?: string; is_new?: boolean; status?: 'published' | 'hidden' | 'discontinued'; doc?: Json; slug?: string | null; deleted_at?: string | null; updated_at?: string; updated_by?: string | null };
        Relationships: [];
      };
      shop_categories: {
        Row: { id: string; parent_id: string | null; name: string; slug: string; sort_order: number | null; hidden: boolean; is_new: boolean; updated_at: string };
        Insert: { id: string; parent_id?: string | null; name: string; slug: string; sort_order?: number | null; hidden?: boolean; is_new: boolean; updated_at?: string };
        Update: { id?: string; parent_id?: string | null; name?: string; slug?: string; sort_order?: number | null; hidden?: boolean; is_new?: boolean; updated_at?: string };
        Relationships: [];
      };
      shop_brands: {
        Row: { name: string; created_at: string };
        Insert: { name: string; created_at?: string };
        Update: { name?: string; created_at?: string };
        Relationships: [];
      };
      shop_featured: {
        Row: { product_id: string; position: number };
        Insert: { product_id: string; position: number };
        Update: { product_id?: string; position?: number };
        Relationships: [];
      };
      /** Append-only (admins can insert and read, never update or delete). by_name is filled by a trigger. */
      shop_history: {
        Row: { id: number; at: string; by_user: string | null; by_name: string | null; entity: string; entity_id: string | null; action: string; label: string | null };
        Insert: { id?: number; at?: string; by_user?: string | null; by_name?: string | null; entity: string; entity_id?: string | null; action: string; label?: string | null };
        Update: never;
        Relationships: [];
      };
    };
    Views: {
      /** Admin list screen. security_invoker: anon has no grant; non-admins see only live rows. */
      admin_product_list: {
        Row: {
          id: string;
          code: string;
          name: string;
          slug: string;
          part_number: string | null;
          stock: Database['public']['Enums']['stock_status'];
          is_visible: boolean;
          is_featured: boolean;
          deleted_at: string | null;
          updated_at: string;
          category_id: string;
          category_name: string;
          parent_category_id: string | null;
          parent_category_name: string | null;
          brand_id: string | null;
          brand_name: string | null;
          photo_count: number;
          /** Path in bucket product-images, or null when no photo. */
          cover_thumb: string | null;
          not_live_reason: NotLiveReason | null;
          search_text: string;
          /** display_name of the admin who last changed it (null when unknown, or for non-admins). */
          last_edited_by: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'products_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'products_brand_id_fkey';
            columns: ['brand_id'];
            isOneToOne: false;
            referencedRelation: 'brands';
            referencedColumns: ['id'];
          },
        ];
      };
      /** Admin enquiries screen. Admins only (security_invoker; anon has no grant). */
      admin_enquiry_list: {
        Row: {
          id: string;
          type: Database['public']['Enums']['enquiry_type'];
          status: Database['public']['Enums']['enquiry_status'];
          name: string | null;
          phone: string | null;
          email: string | null;
          message: string | null;
          car_make: string | null;
          car_model: string | null;
          car_year: string | null;
          product_id: string | null;
          product_code: string | null;
          product_ref: string | null;
          product_name: string | null;
          location_url: string | null;
          location_text: string | null;
          battery_details: string | null;
          offers_ok: boolean;
          page_path: string;
          source: string;
          admin_note: string | null;
          created_at: string;
          updated_at: string;
          /** Paths in the PRIVATE bucket enquiry-photos: pass to storage.from('enquiry-photos').createSignedUrls(paths, 3600). */
          photo_paths: string[];
          photo_count: number;
          /** created_at + 90 days: the weekly job deletes the photos after this. */
          photos_expire_at: string;
          suspect: boolean;
        };
        Relationships: [];
      };
      /** One row per person (phone, else email) across their enquiries. Admins only. */
      admin_leads: {
        Row: Record<string, unknown>;
        Relationships: [];
      };
    };
    Functions: {
      /** Lead gate (docs/spam-protection.md): the site's /api/lead saves through this with LEAD_GATE_SECRET. Returns the enquiry id. */
      submit_enquiry: {
        Args: { payload: Record<string, unknown>; gate: string };
        Returns: string;
      };
      /** Service role / SQL editor only: store the gate secret's hash and switch require_gate. */
      set_lead_gate: {
        Args: { secret: string; require: boolean };
        Returns: undefined;
      };
      /** true when the caller is logged in and listed in admin_users. */
      is_admin: {
        Args: never;
        Returns: boolean;
      };
      /** true when the product is visible, not deleted, has a photo and its category (and parent) is visible. */
      product_is_live: {
        Args: { p_id: string };
        Returns: boolean;
      };
      /** true when the category and its parent (if any) are visible. */
      category_is_public: {
        Args: { p_id: string };
        Returns: boolean;
      };
      slugify: {
        Args: { t: string };
        Returns: string;
      };
      norm_part: {
        Args: { t: string };
        Returns: string;
      };
      /**
       * Public search (anon OK; RLS hides non-live products from visitors).
       * q = '' lists everything matching the filters. p_limit is clamped to 1..60.
       * Embeds work on the result: .rpc('search_products', {...}).select('*, product_images(path_thumb, sort_order)')
       */
      search_products: {
        Args: {
          q: string;
          p_category?: string | null;
          p_brand?: string | null;
          p_model?: string | null;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: Database['public']['Tables']['products']['Row'][];
        SetofOptions: {
          from: '*';
          to: 'products';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      /** Admin only. Copies fields + fitments (not photos); copy is hidden. Returns the new product id. */
      duplicate_product: {
        Args: { p_id: string };
        Returns: string;
      };
      /** Admin only. Image ids in the new order; first = cover. */
      reorder_product_images: {
        Args: { p_product: string; p_image_ids: string[] };
        Returns: undefined;
      };
      /** Admin only. Replaces all fitments of the product. */
      set_product_fitments: {
        Args: { p_product: string; p_fitments: Json };
        Returns: undefined;
      };
      /** Admin only. Soft delete ("Recently deleted", 30 days). */
      trash_product: {
        Args: { p_id: string };
        Returns: undefined;
      };
      /** Admin only. */
      restore_product: {
        Args: { p_id: string };
        Returns: undefined;
      };
      /** Admin only (non-admins get no rows). p_days clamped to 1..400. */
      enquiry_stats: {
        Args: { p_days?: number };
        Returns: {
          product_id: string | null;
          product_name: string | null;
          product_code: string | null;
          whatsapp_taps: number;
          call_taps: number;
          last_tap: string;
        }[];
      };
      /** Admin (and service_role). Sum of product_images.bytes plus enquiry-photos file sizes. Show as MB with 1 MB = 1,000,000 bytes: "Storage used: X MB of 1,000 MB". */
      storage_used_bytes: {
        Args: never;
        Returns: number;
      };
      /** SERVICE ROLE ONLY (weekly Worker). Not callable with the anon key. */
      purge_old_data: {
        Args: never;
        Returns: { storage_path: string }[];
      };
      /** SERVICE ROLE ONLY (weekly Worker). Orphan photo files, oldest first; p_limit clamped to 1..1000. */
      find_orphan_files: {
        Args: { p_limit?: number | null };
        Returns: { storage_path: string }[];
      };
      /** SERVICE ROLE ONLY (weekly Worker). enquiry-photos files whose enquiry is over 90 days old or deleted; p_limit clamped to 1..1000. */
      find_expired_enquiry_photos: {
        Args: { p_limit?: number | null };
        Returns: { storage_path: string }[];
      };
      /** Used by the upload policy on enquiry-photos. The site never needs to call it. */
      enquiry_photo_upload_ok: {
        Args: { p_name: string };
        Returns: boolean;
      };
      /** Anyone. The whole overlay as one JSON document (shape: Overlay in src/lib/data/overlay-types.ts). */
      site_overlay: {
        Args: never;
        Returns: Json;
      };
      /** Anyone. The overlay version as text; changes on every write to a shop_* table. */
      set_shop_featured: {
        Args: { ids: string[] };
        Returns: undefined;
      };
      get_site_version: {
        Args: never;
        Returns: string;
      };
      /** SERVICE ROLE ONLY (weekly job). Removes shop products deleted more than 30 days ago; returns how many. */
      purge_deleted_shop_products: {
        Args: never;
        Returns: number;
      };
    };
    Enums: {
      stock_status: 'in_stock' | 'on_order';
      enquiry_channel: 'whatsapp' | 'call';
      enquiry_type: 'part_request' | 'jump_start' | 'workshop' | 'product' | 'other';
      enquiry_status: 'new' | 'contacted' | 'closed';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

// ---------------------------------------------------------------------------
// Helper types (same names as the Supabase CLI output)
// ---------------------------------------------------------------------------
type PublicSchema = Database['public'];

export type Tables<T extends keyof PublicSchema['Tables'] | keyof PublicSchema['Views']> =
  T extends keyof PublicSchema['Tables']
    ? PublicSchema['Tables'][T]['Row']
    : T extends keyof PublicSchema['Views']
      ? PublicSchema['Views'][T]['Row']
      : never;

export type TablesInsert<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Insert'];
export type TablesUpdate<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Update'];
export type Enums<T extends keyof PublicSchema['Enums']> = PublicSchema['Enums'][T];
export type FunctionArgs<T extends keyof PublicSchema['Functions']> = PublicSchema['Functions'][T]['Args'];
export type FunctionReturns<T extends keyof PublicSchema['Functions']> = PublicSchema['Functions'][T]['Returns'];

export const Constants = {
  public: {
    Enums: {
      stock_status: ['in_stock', 'on_order'],
      enquiry_channel: ['whatsapp', 'call'],
      enquiry_type: ['part_request', 'jump_start', 'workshop', 'product', 'other'],
      enquiry_status: ['new', 'contacted', 'closed'],
    },
  },
} as const;
