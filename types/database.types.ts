export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      admin_users: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          is_active: boolean;
          permissions: Json;
          role: Database["public"]["Enums"]["admin_role"];
          user_id: string;
        };
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_active?: boolean;
          permissions?: Json;
          role: Database["public"]["Enums"]["admin_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_active?: boolean;
          permissions?: Json;
          role?: Database["public"]["Enums"]["admin_role"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "admin_users_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "admin_users";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_log: {
        Row: {
          action: string;
          actor_admin_id: string | null;
          actor_type: string;
          actor_user_id: string;
          created_at: string;
          details: Json;
          entity_id: string;
          entity_type: string;
          id: string;
        };
        Insert: {
          action: string;
          actor_admin_id?: string | null;
          actor_type: string;
          actor_user_id: string;
          created_at?: string;
          details?: Json;
          entity_id: string;
          entity_type: string;
          id?: string;
        };
        Update: {
          action?: string;
          actor_admin_id?: string | null;
          actor_type?: string;
          actor_user_id?: string;
          created_at?: string;
          details?: Json;
          entity_id?: string;
          entity_type?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "audit_log_entity_id_fkey";
            columns: ["entity_id"];
            isOneToOne: false;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
        ];
      };
      geography_catalog_versions: {
        Row: {
          active: boolean;
          created_at: string;
          id: string;
          source_description: string;
        };
        Insert: {
          active?: boolean;
          created_at?: string;
          id: string;
          source_description: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          id?: string;
          source_description?: string;
        };
        Relationships: [];
      };
      geography_localities: {
        Row: {
          active: boolean;
          catalog_version: string;
          city_slug: string;
          display_name: string;
          governorate: Database["public"]["Enums"]["lebanese_governorate"];
          id: string;
        };
        Insert: {
          active?: boolean;
          catalog_version: string;
          city_slug: string;
          display_name: string;
          governorate: Database["public"]["Enums"]["lebanese_governorate"];
          id: string;
        };
        Update: {
          active?: boolean;
          catalog_version?: string;
          city_slug?: string;
          display_name?: string;
          governorate?: Database["public"]["Enums"]["lebanese_governorate"];
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "geography_localities_catalog_version_fkey";
            columns: ["catalog_version"];
            isOneToOne: false;
            referencedRelation: "geography_catalog_versions";
            referencedColumns: ["id"];
          },
        ];
      };
      geography_neighborhoods: {
        Row: {
          active: boolean;
          catalog_version: string;
          display_name: string;
          id: string;
          locality_id: string;
        };
        Insert: {
          active?: boolean;
          catalog_version: string;
          display_name: string;
          id: string;
          locality_id: string;
        };
        Update: {
          active?: boolean;
          catalog_version?: string;
          display_name?: string;
          id?: string;
          locality_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "geography_neighborhoods_locality_id_catalog_version_fkey";
            columns: ["locality_id", "catalog_version"];
            isOneToOne: false;
            referencedRelation: "geography_localities";
            referencedColumns: ["id", "catalog_version"];
          },
        ];
      };
      platform_settings: {
        Row: {
          annual_price_usd: number;
          default_deposit_deadline_hours: number;
          id: number;
          monthly_price_usd: number;
          trial_days: number;
        };
        Insert: {
          annual_price_usd?: number;
          default_deposit_deadline_hours?: number;
          id?: number;
          monthly_price_usd?: number;
          trial_days?: number;
        };
        Update: {
          annual_price_usd?: number;
          default_deposit_deadline_hours?: number;
          id?: number;
          monthly_price_usd?: number;
          trial_days?: number;
        };
        Relationships: [];
      };
      service_price_history: {
        Row: {
          buffer_minutes: number;
          changed_by: string;
          created_at: string;
          duration_minutes: number;
          effective_from: string;
          id: string;
          price_usd: number;
          service_id: string;
          shop_id: string;
          version: number;
        };
        Insert: {
          buffer_minutes: number;
          changed_by: string;
          created_at: string;
          duration_minutes: number;
          effective_from: string;
          id?: string;
          price_usd: number;
          service_id: string;
          shop_id: string;
          version: number;
        };
        Update: {
          buffer_minutes?: number;
          changed_by?: string;
          created_at?: string;
          duration_minutes?: number;
          effective_from?: string;
          id?: string;
          price_usd?: number;
          service_id?: string;
          shop_id?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "service_price_history_service_id_shop_id_fkey";
            columns: ["service_id", "shop_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["id", "shop_id"];
          },
        ];
      };
      services: {
        Row: {
          buffer_minutes: number;
          category: Database["public"]["Enums"]["shop_category"];
          created_at: string;
          created_by: string;
          deleted_at: string | null;
          deleted_by: string | null;
          description: string | null;
          display_order: number;
          duration_minutes: number;
          id: string;
          is_active: boolean;
          name: string;
          price_usd: number;
          shop_id: string;
          updated_at: string;
          updated_by: string;
          version: number;
        };
        Insert: {
          buffer_minutes?: number;
          category: Database["public"]["Enums"]["shop_category"];
          created_at?: string;
          created_by: string;
          deleted_at?: string | null;
          deleted_by?: string | null;
          description?: string | null;
          display_order?: number;
          duration_minutes: number;
          id?: string;
          is_active?: boolean;
          name: string;
          price_usd: number;
          shop_id: string;
          updated_at?: string;
          updated_by: string;
          version?: number;
        };
        Update: {
          buffer_minutes?: number;
          category?: Database["public"]["Enums"]["shop_category"];
          created_at?: string;
          created_by?: string;
          deleted_at?: string | null;
          deleted_by?: string | null;
          description?: string | null;
          display_order?: number;
          duration_minutes?: number;
          id?: string;
          is_active?: boolean;
          name?: string;
          price_usd?: number;
          shop_id?: string;
          updated_at?: string;
          updated_by?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "services_shop_id_category_fkey";
            columns: ["shop_id", "category"];
            isOneToOne: false;
            referencedRelation: "shop_categories";
            referencedColumns: ["shop_id", "category"];
          },
          {
            foreignKeyName: "services_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: false;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
        ];
      };
      shop_categories: {
        Row: {
          category: Database["public"]["Enums"]["shop_category"];
          shop_id: string;
        };
        Insert: {
          category: Database["public"]["Enums"]["shop_category"];
          shop_id: string;
        };
        Update: {
          category?: Database["public"]["Enums"]["shop_category"];
          shop_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "shop_categories_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: false;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
        ];
      };
      shop_closures: {
        Row: {
          cancelled_at: string | null;
          cancelled_by: string | null;
          created_at: string;
          created_by: string;
          ends_at: string;
          fields: Json;
          id: string;
          resolution_version: number;
          resolved_end_offset: string;
          resolved_start_offset: string;
          shop_id: string;
          starts_at: string;
          timezone: string;
          updated_at: string;
          updated_by: string;
          version: number;
        };
        Insert: {
          cancelled_at?: string | null;
          cancelled_by?: string | null;
          created_at: string;
          created_by: string;
          ends_at: string;
          fields: Json;
          id: string;
          resolution_version?: number;
          resolved_end_offset: string;
          resolved_start_offset: string;
          shop_id: string;
          starts_at: string;
          timezone: string;
          updated_at: string;
          updated_by: string;
          version: number;
        };
        Update: {
          cancelled_at?: string | null;
          cancelled_by?: string | null;
          created_at?: string;
          created_by?: string;
          ends_at?: string;
          fields?: Json;
          id?: string;
          resolution_version?: number;
          resolved_end_offset?: string;
          resolved_start_offset?: string;
          shop_id?: string;
          starts_at?: string;
          timezone?: string;
          updated_at?: string;
          updated_by?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "shop_closures_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: false;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
        ];
      };
      shop_deposit_settings: {
        Row: {
          default_payment_deadline_hours: number;
          payment_instructions: string | null;
          shop_id: string;
          updated_at: string;
        };
        Insert: {
          default_payment_deadline_hours?: number;
          payment_instructions?: string | null;
          shop_id: string;
          updated_at?: string;
        };
        Update: {
          default_payment_deadline_hours?: number;
          payment_instructions?: string | null;
          shop_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "shop_deposit_settings_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: true;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
        ];
      };
      shop_members: {
        Row: {
          accepted_at: string | null;
          id: string;
          invited_at: string;
          invited_by: string | null;
          is_active: boolean;
          role: Database["public"]["Enums"]["shop_member_role"];
          shop_id: string;
          user_id: string;
        };
        Insert: {
          accepted_at?: string | null;
          id?: string;
          invited_at?: string;
          invited_by?: string | null;
          is_active?: boolean;
          role: Database["public"]["Enums"]["shop_member_role"];
          shop_id: string;
          user_id: string;
        };
        Update: {
          accepted_at?: string | null;
          id?: string;
          invited_at?: string;
          invited_by?: string | null;
          is_active?: boolean;
          role?: Database["public"]["Enums"]["shop_member_role"];
          shop_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "shop_members_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: false;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
        ];
      };
      shop_weekly_hours: {
        Row: {
          days: Json;
          shop_id: string;
          timezone: string;
          updated_at: string;
          updated_by: string;
          version: number;
        };
        Insert: {
          days: Json;
          shop_id: string;
          timezone: string;
          updated_at: string;
          updated_by: string;
          version: number;
        };
        Update: {
          days?: Json;
          shop_id?: string;
          timezone?: string;
          updated_at?: string;
          updated_by?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "shop_weekly_hours_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: true;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
        ];
      };
      shops: {
        Row: {
          address_line: string | null;
          approved_at: string | null;
          approved_by: string | null;
          catalog_version: string;
          city: string;
          city_id: string;
          city_slug: string;
          country: string;
          created_at: string;
          deleted_at: string | null;
          deleted_by: string | null;
          description: string | null;
          email: string | null;
          id: string;
          last_active_at: string | null;
          name: string;
          neighborhood: string | null;
          neighborhood_id: string | null;
          phone: string | null;
          region: Database["public"]["Enums"]["lebanese_governorate"];
          rejected_reason: string | null;
          slug: string;
          status: Database["public"]["Enums"]["shop_status"];
          submitted_by: string;
          timezone: string;
          updated_at: string;
          verification_expires_at: string | null;
          verification_notes: string | null;
          verification_status: Database["public"]["Enums"]["verification_status"];
          verified_at: string | null;
          verified_by: string | null;
        };
        Insert: {
          address_line?: string | null;
          approved_at?: string | null;
          approved_by?: string | null;
          catalog_version: string;
          city: string;
          city_id: string;
          city_slug: string;
          country?: string;
          created_at?: string;
          deleted_at?: string | null;
          deleted_by?: string | null;
          description?: string | null;
          email?: string | null;
          id?: string;
          last_active_at?: string | null;
          name: string;
          neighborhood?: string | null;
          neighborhood_id?: string | null;
          phone?: string | null;
          region: Database["public"]["Enums"]["lebanese_governorate"];
          rejected_reason?: string | null;
          slug: string;
          status?: Database["public"]["Enums"]["shop_status"];
          submitted_by: string;
          timezone?: string;
          updated_at?: string;
          verification_expires_at?: string | null;
          verification_notes?: string | null;
          verification_status?: Database["public"]["Enums"]["verification_status"];
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Update: {
          address_line?: string | null;
          approved_at?: string | null;
          approved_by?: string | null;
          catalog_version?: string;
          city?: string;
          city_id?: string;
          city_slug?: string;
          country?: string;
          created_at?: string;
          deleted_at?: string | null;
          deleted_by?: string | null;
          description?: string | null;
          email?: string | null;
          id?: string;
          last_active_at?: string | null;
          name?: string;
          neighborhood?: string | null;
          neighborhood_id?: string | null;
          phone?: string | null;
          region?: Database["public"]["Enums"]["lebanese_governorate"];
          rejected_reason?: string | null;
          slug?: string;
          status?: Database["public"]["Enums"]["shop_status"];
          submitted_by?: string;
          timezone?: string;
          updated_at?: string;
          verification_expires_at?: string | null;
          verification_notes?: string | null;
          verification_status?: Database["public"]["Enums"]["verification_status"];
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "shops_approved_by_fkey";
            columns: ["approved_by"];
            isOneToOne: false;
            referencedRelation: "admin_users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "shops_city_id_catalog_version_fkey";
            columns: ["city_id", "catalog_version"];
            isOneToOne: false;
            referencedRelation: "geography_localities";
            referencedColumns: ["id", "catalog_version"];
          },
          {
            foreignKeyName: "shops_city_id_city_slug_region_fkey";
            columns: ["city_id", "city_slug", "region"];
            isOneToOne: false;
            referencedRelation: "geography_localities";
            referencedColumns: ["id", "city_slug", "governorate"];
          },
          {
            foreignKeyName: "shops_neighborhood_id_city_id_fkey";
            columns: ["neighborhood_id", "city_id"];
            isOneToOne: false;
            referencedRelation: "geography_neighborhoods";
            referencedColumns: ["id", "locality_id"];
          },
          {
            foreignKeyName: "shops_verified_by_fkey";
            columns: ["verified_by"];
            isOneToOne: false;
            referencedRelation: "admin_users";
            referencedColumns: ["id"];
          },
        ];
      };
      staff: {
        Row: {
          archived_at: string | null;
          archived_by: string | null;
          created_at: string;
          created_by: string;
          display_order: number;
          id: string;
          is_active: boolean;
          name: string;
          shop_id: string;
          updated_at: string;
          updated_by: string;
          version: number;
        };
        Insert: {
          archived_at?: string | null;
          archived_by?: string | null;
          created_at: string;
          created_by: string;
          display_order?: number;
          id?: string;
          is_active?: boolean;
          name: string;
          shop_id: string;
          updated_at: string;
          updated_by: string;
          version?: number;
        };
        Update: {
          archived_at?: string | null;
          archived_by?: string | null;
          created_at?: string;
          created_by?: string;
          display_order?: number;
          id?: string;
          is_active?: boolean;
          name?: string;
          shop_id?: string;
          updated_at?: string;
          updated_by?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "staff_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: false;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
        ];
      };
      staff_services: {
        Row: {
          service_id: string;
          shop_id: string;
          staff_id: string;
        };
        Insert: {
          service_id: string;
          shop_id: string;
          staff_id: string;
        };
        Update: {
          service_id?: string;
          shop_id?: string;
          staff_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "staff_services_service_id_shop_id_fkey";
            columns: ["service_id", "shop_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["id", "shop_id"];
          },
          {
            foreignKeyName: "staff_services_staff_id_shop_id_fkey";
            columns: ["staff_id", "shop_id"];
            isOneToOne: false;
            referencedRelation: "staff";
            referencedColumns: ["id", "shop_id"];
          },
        ];
      };
      staff_time_off: {
        Row: {
          cancelled_at: string | null;
          cancelled_by: string | null;
          created_at: string;
          created_by: string;
          ends_at: string;
          fields: Json;
          id: string;
          resolution_version: number;
          resolved_end_offset: string;
          resolved_start_offset: string;
          shop_id: string;
          staff_id: string;
          starts_at: string;
          timezone: string;
          updated_at: string;
          updated_by: string;
          version: number;
        };
        Insert: {
          cancelled_at?: string | null;
          cancelled_by?: string | null;
          created_at: string;
          created_by: string;
          ends_at: string;
          fields: Json;
          id: string;
          resolution_version?: number;
          resolved_end_offset: string;
          resolved_start_offset: string;
          shop_id: string;
          staff_id: string;
          starts_at: string;
          timezone: string;
          updated_at: string;
          updated_by: string;
          version: number;
        };
        Update: {
          cancelled_at?: string | null;
          cancelled_by?: string | null;
          created_at?: string;
          created_by?: string;
          ends_at?: string;
          fields?: Json;
          id?: string;
          resolution_version?: number;
          resolved_end_offset?: string;
          resolved_start_offset?: string;
          shop_id?: string;
          staff_id?: string;
          starts_at?: string;
          timezone?: string;
          updated_at?: string;
          updated_by?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "staff_time_off_staff_id_shop_id_fkey";
            columns: ["staff_id", "shop_id"];
            isOneToOne: false;
            referencedRelation: "staff";
            referencedColumns: ["id", "shop_id"];
          },
        ];
      };
      staff_weekly_hours: {
        Row: {
          days: Json;
          shop_id: string;
          staff_id: string;
          timezone: string;
          updated_at: string;
          updated_by: string;
          version: number;
        };
        Insert: {
          days: Json;
          shop_id: string;
          staff_id: string;
          timezone: string;
          updated_at: string;
          updated_by: string;
          version: number;
        };
        Update: {
          days?: Json;
          shop_id?: string;
          staff_id?: string;
          timezone?: string;
          updated_at?: string;
          updated_by?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "staff_weekly_hours_staff_id_shop_id_fkey";
            columns: ["staff_id", "shop_id"];
            isOneToOne: true;
            referencedRelation: "staff";
            referencedColumns: ["id", "shop_id"];
          },
        ];
      };
      subscription_history: {
        Row: {
          created_at: string;
          event_type: string;
          id: string;
          notes: string | null;
          period_after: Database["public"]["Enums"]["billing_period"];
          period_before: Database["public"]["Enums"]["billing_period"] | null;
          shop_id: string;
          status_after: Database["public"]["Enums"]["subscription_status"];
          status_before:
            Database["public"]["Enums"]["subscription_status"] | null;
          subscription_id: string;
          triggered_by: string;
        };
        Insert: {
          created_at?: string;
          event_type: string;
          id?: string;
          notes?: string | null;
          period_after: Database["public"]["Enums"]["billing_period"];
          period_before?: Database["public"]["Enums"]["billing_period"] | null;
          shop_id: string;
          status_after: Database["public"]["Enums"]["subscription_status"];
          status_before?:
            Database["public"]["Enums"]["subscription_status"] | null;
          subscription_id: string;
          triggered_by: string;
        };
        Update: {
          created_at?: string;
          event_type?: string;
          id?: string;
          notes?: string | null;
          period_after?: Database["public"]["Enums"]["billing_period"];
          period_before?: Database["public"]["Enums"]["billing_period"] | null;
          shop_id?: string;
          status_after?: Database["public"]["Enums"]["subscription_status"];
          status_before?:
            Database["public"]["Enums"]["subscription_status"] | null;
          subscription_id?: string;
          triggered_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subscription_history_subscription_id_shop_id_fkey";
            columns: ["subscription_id", "shop_id"];
            isOneToOne: false;
            referencedRelation: "subscriptions";
            referencedColumns: ["id", "shop_id"];
          },
        ];
      };
      subscriptions: {
        Row: {
          annual_refund_used: boolean;
          annual_refund_used_at: string | null;
          billing_period: Database["public"]["Enums"]["billing_period"];
          cancel_at_period_end: boolean;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          created_at: string;
          current_period_end: string | null;
          current_period_start: string | null;
          grace_period_ends_at: string | null;
          id: string;
          price_usd: number;
          shop_id: string;
          status: Database["public"]["Enums"]["subscription_status"];
          suspended_at: string | null;
          suspended_by: string | null;
          suspension_reason: string | null;
          trial_ends_at: string;
          trial_started_at: string;
          updated_at: string;
        };
        Insert: {
          annual_refund_used?: boolean;
          annual_refund_used_at?: string | null;
          billing_period?: Database["public"]["Enums"]["billing_period"];
          cancel_at_period_end?: boolean;
          cancellation_reason?: string | null;
          cancelled_at?: string | null;
          created_at?: string;
          current_period_end?: string | null;
          current_period_start?: string | null;
          grace_period_ends_at?: string | null;
          id?: string;
          price_usd: number;
          shop_id: string;
          status?: Database["public"]["Enums"]["subscription_status"];
          suspended_at?: string | null;
          suspended_by?: string | null;
          suspension_reason?: string | null;
          trial_ends_at: string;
          trial_started_at: string;
          updated_at?: string;
        };
        Update: {
          annual_refund_used?: boolean;
          annual_refund_used_at?: string | null;
          billing_period?: Database["public"]["Enums"]["billing_period"];
          cancel_at_period_end?: boolean;
          cancellation_reason?: string | null;
          cancelled_at?: string | null;
          created_at?: string;
          current_period_end?: string | null;
          current_period_start?: string | null;
          grace_period_ends_at?: string | null;
          id?: string;
          price_usd?: number;
          shop_id?: string;
          status?: Database["public"]["Enums"]["subscription_status"];
          suspended_at?: string | null;
          suspended_by?: string | null;
          suspension_reason?: string | null;
          trial_ends_at?: string;
          trial_started_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subscriptions_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: true;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "subscriptions_suspended_by_fkey";
            columns: ["suspended_by"];
            isOneToOne: false;
            referencedRelation: "admin_users";
            referencedColumns: ["id"];
          },
        ];
      };
      user_profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          full_name: string;
          phone: string | null;
          preferred_language: Database["public"]["Enums"]["user_language"];
          updated_at: string;
          user_id: string;
        };
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          full_name: string;
          phone?: string | null;
          preferred_language?: Database["public"]["Enums"]["user_language"];
          updated_at?: string;
          user_id: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          full_name?: string;
          phone?: string | null;
          preferred_language?: Database["public"]["Enums"]["user_language"];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      admin_access_state: { Args: never; Returns: string };
      admin_landing: { Args: never; Returns: Json };
      admin_shop_application_detail: {
        Args: { shop_id: string };
        Returns: Json;
      };
      admin_shop_application_queue: {
        Args: { cursor?: Json; page_size?: number };
        Returns: Json;
      };
      change_owner_service: {
        Args: {
          change: Json;
          expected_version: number;
          request_id: string;
          service_id: string;
          shop_id: string;
        };
        Returns: Json;
      };
      change_owner_shop_closure: {
        Args: {
          change: Json;
          closure_id: string;
          expected_version: number;
          request_id: string;
          shop_id: string;
        };
        Returns: Json;
      };
      change_owner_staff: {
        Args: {
          change: Json;
          expected_version: number;
          request_id: string;
          shop_id: string;
          staff_id: string;
        };
        Returns: Json;
      };
      create_owner_service: {
        Args: { fields: Json; request_id: string; shop_id: string };
        Returns: Json;
      };
      create_owner_shop_closure: {
        Args: { fields: Json; request_id: string; shop_id: string };
        Returns: Json;
      };
      create_owner_staff: {
        Args: {
          fields: Json;
          request_id: string;
          service_ids?: Json;
          shop_id: string;
        };
        Returns: Json;
      };
      decide_shop_application: {
        Args: {
          decision: string;
          expected_review_token: string;
          rejection_reason: string;
          request_id: string;
          shop_id: string;
        };
        Returns: Json;
      };
      mutate_owner_staff_schedule: { Args: { input: Json }; Returns: Json };
      onboarding_catalog: { Args: never; Returns: Json };
      owner_schedule_fit: { Args: { "": Json }; Returns: Json };
      owner_service_catalog: {
        Args: {
          cursor?: Json;
          filter?: string;
          page_size?: number;
          shop_id: string;
        };
        Returns: Json;
      };
      owner_service_detail: {
        Args: { service_id: string; shop_id: string };
        Returns: Json;
      };
      owner_shop_applications: { Args: never; Returns: Json };
      owner_shop_closure_detail: {
        Args: { closure_id: string; shop_id: string };
        Returns: Json;
      };
      owner_shop_closures: {
        Args: {
          cursor?: Json;
          filter?: string;
          from_date: string;
          page_size?: number;
          shop_id: string;
          through_date: string;
        };
        Returns: Json;
      };
      owner_shop_hours: { Args: { shop_id: string }; Returns: Json };
      owner_staff_catalog: {
        Args: {
          cursor?: Json;
          filter?: string;
          page_size?: number;
          shop_id: string;
        };
        Returns: Json;
      };
      owner_staff_detail: {
        Args: { shop_id: string; staff_id: string };
        Returns: Json;
      };
      owner_staff_service_options: {
        Args: { cursor?: Json; page_size?: number; shop_id: string };
        Returns: Json;
      };
      owner_staff_time_off: {
        Args: {
          cursor?: Json;
          filter?: string;
          from_date: string;
          page_size?: number;
          shop_id: string;
          staff_id: string;
          through_date: string;
        };
        Returns: Json;
      };
      owner_staff_time_off_detail: {
        Args: { shop_id: string; staff_id: string; time_off_id: string };
        Returns: Json;
      };
      owner_staff_weekly_hours: {
        Args: { shop_id: string; staff_id: string };
        Returns: Json;
      };
      pending_shop_applications: { Args: never; Returns: Json };
      replace_owner_shop_hours: {
        Args: {
          days: Json;
          expected_version: number;
          request_id: string;
          shop_id: string;
        };
        Returns: Json;
      };
      submit_shop_application: {
        Args: { application: Json; request_id: string };
        Returns: Json;
      };
    };
    Enums: {
      admin_role: "owner" | "partner" | "employee";
      billing_period: "monthly" | "annual";
      lebanese_governorate:
        | "akkar"
        | "baalbek_hermel"
        | "beirut"
        | "bekaa"
        | "keserwen_jbeil"
        | "mount_lebanon"
        | "north"
        | "south"
        | "nabatieh";
      shop_category: "barber" | "hair_salon" | "nails" | "makeup" | "spa";
      shop_member_role: "owner" | "manager" | "staff";
      shop_status: "pending" | "active" | "suspended" | "rejected";
      subscription_status:
        | "trialing"
        | "active"
        | "past_due"
        | "cancelled"
        | "suspended"
        | "expired";
      user_language: "en" | "ar" | "fr";
      verification_status:
        | "unverified"
        | "pending_verification"
        | "verified"
        | "verification_expired";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      admin_role: ["owner", "partner", "employee"],
      billing_period: ["monthly", "annual"],
      lebanese_governorate: [
        "akkar",
        "baalbek_hermel",
        "beirut",
        "bekaa",
        "keserwen_jbeil",
        "mount_lebanon",
        "north",
        "south",
        "nabatieh",
      ],
      shop_category: ["barber", "hair_salon", "nails", "makeup", "spa"],
      shop_member_role: ["owner", "manager", "staff"],
      shop_status: ["pending", "active", "suspended", "rejected"],
      subscription_status: [
        "trialing",
        "active",
        "past_due",
        "cancelled",
        "suspended",
        "expired",
      ],
      user_language: ["en", "ar", "fr"],
      verification_status: [
        "unverified",
        "pending_verification",
        "verified",
        "verification_expired",
      ],
    },
  },
} as const;
