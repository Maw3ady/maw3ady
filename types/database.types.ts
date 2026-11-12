export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      addons: {
        Row: {
          archived_at: string | null;
          archived_by: string | null;
          created_at: string;
          created_by: string;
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
          archived_at?: string | null;
          archived_by?: string | null;
          created_at: string;
          created_by: string;
          description?: string | null;
          display_order: number;
          duration_minutes: number;
          id: string;
          is_active?: boolean;
          name: string;
          price_usd: number;
          shop_id: string;
          updated_at: string;
          updated_by: string;
          version: number;
        };
        Update: {
          archived_at?: string | null;
          archived_by?: string | null;
          created_at?: string;
          created_by?: string;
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
            foreignKeyName: "addons_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: false;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
        ];
      };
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
      appointment_addons: {
        Row: {
          addon_id: string;
          appointment_id: string;
          revision: number;
          shop_id: string;
          snapshot: Json;
        };
        Insert: {
          addon_id: string;
          appointment_id: string;
          revision: number;
          shop_id: string;
          snapshot: Json;
        };
        Update: {
          addon_id?: string;
          appointment_id?: string;
          revision?: number;
          shop_id?: string;
          snapshot?: Json;
        };
        Relationships: [
          {
            foreignKeyName: "appointment_addons_addon_id_shop_id_fkey";
            columns: ["addon_id", "shop_id"];
            isOneToOne: false;
            referencedRelation: "addons";
            referencedColumns: ["id", "shop_id"];
          },
          {
            foreignKeyName: "appointment_addons_appointment_id_shop_id_revision_fkey";
            columns: ["appointment_id", "shop_id", "revision"];
            isOneToOne: false;
            referencedRelation: "appointment_revisions";
            referencedColumns: ["appointment_id", "shop_id", "revision"];
          },
        ];
      };
      appointment_history: {
        Row: {
          actor_user_id: string | null;
          appointment_id: string;
          created_at: string;
          details: Json;
          id: string;
          operation: string;
          revision: number;
          shop_id: string;
          version: number;
        };
        Insert: {
          actor_user_id?: string | null;
          appointment_id: string;
          created_at: string;
          details: Json;
          id?: string;
          operation: string;
          revision: number;
          shop_id: string;
          version: number;
        };
        Update: {
          actor_user_id?: string | null;
          appointment_id?: string;
          created_at?: string;
          details?: Json;
          id?: string;
          operation?: string;
          revision?: number;
          shop_id?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "appointment_history_appointment_id_shop_id_revision_fkey";
            columns: ["appointment_id", "shop_id", "revision"];
            isOneToOne: false;
            referencedRelation: "appointment_revisions";
            referencedColumns: ["appointment_id", "shop_id", "revision"];
          },
        ];
      };
      appointment_resources: {
        Row: {
          appointment_id: string;
          name_snapshot: string;
          resource_id: string;
          resource_type: string;
          resource_version: number;
          revision: number;
          shop_id: string;
        };
        Insert: {
          appointment_id: string;
          name_snapshot: string;
          resource_id: string;
          resource_type: string;
          resource_version: number;
          revision: number;
          shop_id: string;
        };
        Update: {
          appointment_id?: string;
          name_snapshot?: string;
          resource_id?: string;
          resource_type?: string;
          resource_version?: number;
          revision?: number;
          shop_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "appointment_resources_appointment_id_shop_id_revision_fkey";
            columns: ["appointment_id", "shop_id", "revision"];
            isOneToOne: false;
            referencedRelation: "appointment_revisions";
            referencedColumns: ["appointment_id", "shop_id", "revision"];
          },
          {
            foreignKeyName: "appointment_resources_resource_id_shop_id_fkey";
            columns: ["resource_id", "shop_id"];
            isOneToOne: false;
            referencedRelation: "resources";
            referencedColumns: ["id", "shop_id"];
          },
        ];
      };
      appointment_revisions: {
        Row: {
          appointment_id: string;
          created_at: string;
          created_by: string;
          customer_notes: string | null;
          occupied_ends_at: string;
          requested_staff_id: string | null;
          revision: number;
          service_id: string;
          shop_id: string;
          snapshot: Json;
          staff_id: string;
          starts_at: string;
          total_amount_usd: number;
          treatment_ends_at: string;
        };
        Insert: {
          appointment_id: string;
          created_at: string;
          created_by: string;
          customer_notes?: string | null;
          occupied_ends_at: string;
          requested_staff_id?: string | null;
          revision: number;
          service_id: string;
          shop_id: string;
          snapshot: Json;
          staff_id: string;
          starts_at: string;
          total_amount_usd: number;
          treatment_ends_at: string;
        };
        Update: {
          appointment_id?: string;
          created_at?: string;
          created_by?: string;
          customer_notes?: string | null;
          occupied_ends_at?: string;
          requested_staff_id?: string | null;
          revision?: number;
          service_id?: string;
          shop_id?: string;
          snapshot?: Json;
          staff_id?: string;
          starts_at?: string;
          total_amount_usd?: number;
          treatment_ends_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "appointment_revisions_appointment_id_shop_id_fkey";
            columns: ["appointment_id", "shop_id"];
            isOneToOne: false;
            referencedRelation: "appointments";
            referencedColumns: ["id", "shop_id"];
          },
          {
            foreignKeyName: "appointment_revisions_requested_staff_id_shop_id_fkey";
            columns: ["requested_staff_id", "shop_id"];
            isOneToOne: false;
            referencedRelation: "staff";
            referencedColumns: ["id", "shop_id"];
          },
          {
            foreignKeyName: "appointment_revisions_service_id_shop_id_fkey";
            columns: ["service_id", "shop_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["id", "shop_id"];
          },
          {
            foreignKeyName: "appointment_revisions_staff_id_shop_id_fkey";
            columns: ["staff_id", "shop_id"];
            isOneToOne: false;
            referencedRelation: "staff";
            referencedColumns: ["id", "shop_id"];
          },
        ];
      };
      appointments: {
        Row: {
          cancellation_reason: string | null;
          cancellation_reason_code: string | null;
          created_at: string;
          created_by: string;
          current_revision: number;
          customer_id: string;
          id: string;
          shop_id: string;
          status: string;
          updated_at: string;
          version: number;
        };
        Insert: {
          cancellation_reason?: string | null;
          cancellation_reason_code?: string | null;
          created_at: string;
          created_by: string;
          current_revision: number;
          customer_id: string;
          id?: string;
          shop_id: string;
          status: string;
          updated_at: string;
          version: number;
        };
        Update: {
          cancellation_reason?: string | null;
          cancellation_reason_code?: string | null;
          created_at?: string;
          created_by?: string;
          current_revision?: number;
          customer_id?: string;
          id?: string;
          shop_id?: string;
          status?: string;
          updated_at?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "appointments_current_revision_fk";
            columns: ["id", "current_revision"];
            isOneToOne: false;
            referencedRelation: "appointment_revisions";
            referencedColumns: ["appointment_id", "revision"];
          },
          {
            foreignKeyName: "appointments_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "appointments_shop_id_customer_id_fkey";
            columns: ["shop_id", "customer_id"];
            isOneToOne: false;
            referencedRelation: "shop_customers";
            referencedColumns: ["shop_id", "customer_id"];
          },
          {
            foreignKeyName: "appointments_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: false;
            referencedRelation: "shops";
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
      booking_notifications: {
        Row: {
          appointment_id: string;
          created_at: string;
          intent_id: string;
          operation: string;
          recipient_user_id: string;
        };
        Insert: {
          appointment_id: string;
          created_at: string;
          intent_id: string;
          operation: string;
          recipient_user_id: string;
        };
        Update: {
          appointment_id?: string;
          created_at?: string;
          intent_id?: string;
          operation?: string;
          recipient_user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "booking_notifications_appointment_id_fkey";
            columns: ["appointment_id"];
            isOneToOne: false;
            referencedRelation: "appointments";
            referencedColumns: ["id"];
          },
        ];
      };
      customers: {
        Row: {
          created_at: string;
          full_name: string;
          id: string;
          phone: string;
          updated_at: string;
          user_id: string;
          version: number;
        };
        Insert: {
          created_at: string;
          full_name: string;
          id?: string;
          phone: string;
          updated_at: string;
          user_id: string;
          version?: number;
        };
        Update: {
          created_at?: string;
          full_name?: string;
          id?: string;
          phone?: string;
          updated_at?: string;
          user_id?: string;
          version?: number;
        };
        Relationships: [];
      };
      deposit_attempts: {
        Row: {
          amount_usd: number;
          appointment_id: string;
          created_at: string;
          current_receipt_id: string | null;
          deposit_id: string;
          id: string;
          payment_deadline: string;
          payment_instructions: string;
          received_amount_usd: number;
          refund_cutoff_hours: number;
          refundable: boolean;
          review_state: string;
          revision: number;
          settlement: string;
          shop_id: string;
          updated_at: string;
          version: number;
        };
        Insert: {
          amount_usd: number;
          appointment_id: string;
          created_at: string;
          current_receipt_id?: string | null;
          deposit_id: string;
          id?: string;
          payment_deadline: string;
          payment_instructions: string;
          received_amount_usd?: number;
          refund_cutoff_hours: number;
          refundable: boolean;
          review_state: string;
          revision: number;
          settlement?: string;
          shop_id: string;
          updated_at: string;
          version?: number;
        };
        Update: {
          amount_usd?: number;
          appointment_id?: string;
          created_at?: string;
          current_receipt_id?: string | null;
          deposit_id?: string;
          id?: string;
          payment_deadline?: string;
          payment_instructions?: string;
          received_amount_usd?: number;
          refund_cutoff_hours?: number;
          refundable?: boolean;
          review_state?: string;
          revision?: number;
          settlement?: string;
          shop_id?: string;
          updated_at?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "deposit_attempts_appointment_id_shop_id_revision_fkey";
            columns: ["appointment_id", "shop_id", "revision"];
            isOneToOne: false;
            referencedRelation: "appointment_revisions";
            referencedColumns: ["appointment_id", "shop_id", "revision"];
          },
          {
            foreignKeyName: "deposit_attempts_deposit_id_shop_id_appointment_id_fkey";
            columns: ["deposit_id", "shop_id", "appointment_id"];
            isOneToOne: false;
            referencedRelation: "deposit_obligations";
            referencedColumns: ["id", "shop_id", "appointment_id"];
          },
        ];
      };
      deposit_obligations: {
        Row: {
          appointment_id: string;
          created_at: string;
          current_attempt_id: string | null;
          id: string;
          reference: string;
          shop_id: string;
        };
        Insert: {
          appointment_id: string;
          created_at: string;
          current_attempt_id?: string | null;
          id?: string;
          reference: string;
          shop_id: string;
        };
        Update: {
          appointment_id?: string;
          created_at?: string;
          current_attempt_id?: string | null;
          id?: string;
          reference?: string;
          shop_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "deposit_current_attempt_fk";
            columns: ["current_attempt_id", "shop_id", "appointment_id"];
            isOneToOne: false;
            referencedRelation: "deposit_attempts";
            referencedColumns: ["id", "shop_id", "appointment_id"];
          },
          {
            foreignKeyName: "deposit_obligations_appointment_id_shop_id_fkey";
            columns: ["appointment_id", "shop_id"];
            isOneToOne: false;
            referencedRelation: "appointments";
            referencedColumns: ["id", "shop_id"];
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
      platform_customer_blocks: {
        Row: {
          is_blocked: boolean;
          reason: string;
          updated_at: string;
          updated_by: string;
          user_id: string;
          version: number;
        };
        Insert: {
          is_blocked: boolean;
          reason: string;
          updated_at: string;
          updated_by: string;
          user_id: string;
          version: number;
        };
        Update: {
          is_blocked?: boolean;
          reason?: string;
          updated_at?: string;
          updated_by?: string;
          user_id?: string;
          version?: number;
        };
        Relationships: [];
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
      resource_unavailability: {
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
          resource_id: string;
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
          resource_id: string;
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
          resource_id?: string;
          shop_id?: string;
          starts_at?: string;
          timezone?: string;
          updated_at?: string;
          updated_by?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "resource_unavailability_resource_id_shop_id_fkey";
            columns: ["resource_id", "shop_id"];
            isOneToOne: false;
            referencedRelation: "resources";
            referencedColumns: ["id", "shop_id"];
          },
        ];
      };
      resources: {
        Row: {
          archived_at: string | null;
          archived_by: string | null;
          created_at: string;
          created_by: string;
          description: string | null;
          display_order: number;
          id: string;
          is_active: boolean;
          name: string;
          resource_type: string;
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
          description?: string | null;
          display_order: number;
          id: string;
          is_active?: boolean;
          name: string;
          resource_type: string;
          shop_id: string;
          updated_at: string;
          updated_by: string;
          version: number;
        };
        Update: {
          archived_at?: string | null;
          archived_by?: string | null;
          created_at?: string;
          created_by?: string;
          description?: string | null;
          display_order?: number;
          id?: string;
          is_active?: boolean;
          name?: string;
          resource_type?: string;
          shop_id?: string;
          updated_at?: string;
          updated_by?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "resources_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: false;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
        ];
      };
      service_addons: {
        Row: {
          addon_id: string;
          service_id: string;
          shop_id: string;
        };
        Insert: {
          addon_id: string;
          service_id: string;
          shop_id: string;
        };
        Update: {
          addon_id?: string;
          service_id?: string;
          shop_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "service_addons_addon_id_shop_id_fkey";
            columns: ["addon_id", "shop_id"];
            isOneToOne: false;
            referencedRelation: "addons";
            referencedColumns: ["id", "shop_id"];
          },
          {
            foreignKeyName: "service_addons_service_id_shop_id_fkey";
            columns: ["service_id", "shop_id"];
            isOneToOne: false;
            referencedRelation: "service_booking_configuration";
            referencedColumns: ["service_id", "shop_id"];
          },
        ];
      };
      service_booking_configuration: {
        Row: {
          addons_configured: boolean;
          deposit_amount_usd: number | null;
          deposit_applies_to_total: boolean;
          deposit_refund_deadline_hours: number;
          deposit_refundable: boolean;
          is_bookable_online: boolean;
          payment_deadline_hours: number | null;
          payment_instructions: string | null;
          requirements_configured: boolean;
          requires_deposit: boolean;
          service_id: string;
          shop_id: string;
          updated_at: string;
          updated_by: string;
          version: number;
        };
        Insert: {
          addons_configured?: boolean;
          deposit_amount_usd?: number | null;
          deposit_applies_to_total?: boolean;
          deposit_refund_deadline_hours?: number;
          deposit_refundable?: boolean;
          is_bookable_online?: boolean;
          payment_deadline_hours?: number | null;
          payment_instructions?: string | null;
          requirements_configured?: boolean;
          requires_deposit?: boolean;
          service_id: string;
          shop_id: string;
          updated_at: string;
          updated_by: string;
          version: number;
        };
        Update: {
          addons_configured?: boolean;
          deposit_amount_usd?: number | null;
          deposit_applies_to_total?: boolean;
          deposit_refund_deadline_hours?: number;
          deposit_refundable?: boolean;
          is_bookable_online?: boolean;
          payment_deadline_hours?: number | null;
          payment_instructions?: string | null;
          requirements_configured?: boolean;
          requires_deposit?: boolean;
          service_id?: string;
          shop_id?: string;
          updated_at?: string;
          updated_by?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "service_booking_configuration_service_id_shop_id_fkey";
            columns: ["service_id", "shop_id"];
            isOneToOne: true;
            referencedRelation: "services";
            referencedColumns: ["id", "shop_id"];
          },
        ];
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
      service_resource_requirements: {
        Row: {
          quantity: number;
          resource_type: string;
          service_id: string;
          shop_id: string;
        };
        Insert: {
          quantity: number;
          resource_type: string;
          service_id: string;
          shop_id: string;
        };
        Update: {
          quantity?: number;
          resource_type?: string;
          service_id?: string;
          shop_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "service_resource_requirements_service_id_shop_id_fkey";
            columns: ["service_id", "shop_id"];
            isOneToOne: false;
            referencedRelation: "service_booking_configuration";
            referencedColumns: ["service_id", "shop_id"];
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
      shop_booking_publication: {
        Row: {
          is_published: boolean;
          public_description: string | null;
          shop_id: string;
          updated_at: string;
          updated_by: string;
          version: number;
        };
        Insert: {
          is_published?: boolean;
          public_description?: string | null;
          shop_id: string;
          updated_at: string;
          updated_by: string;
          version: number;
        };
        Update: {
          is_published?: boolean;
          public_description?: string | null;
          shop_id?: string;
          updated_at?: string;
          updated_by?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "shop_booking_publication_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: true;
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
      shop_customer_blocks: {
        Row: {
          customer_id: string;
          is_blocked: boolean;
          reason: string;
          shop_id: string;
          updated_at: string;
          updated_by: string;
          user_id: string;
          version: number;
        };
        Insert: {
          customer_id: string;
          is_blocked: boolean;
          reason: string;
          shop_id: string;
          updated_at: string;
          updated_by: string;
          user_id: string;
          version: number;
        };
        Update: {
          customer_id?: string;
          is_blocked?: boolean;
          reason?: string;
          shop_id?: string;
          updated_at?: string;
          updated_by?: string;
          user_id?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "shop_customer_blocks_customer_id_user_id_fkey";
            columns: ["customer_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "shop_customer_blocks_shop_id_customer_id_fkey";
            columns: ["shop_id", "customer_id"];
            isOneToOne: true;
            referencedRelation: "shop_customers";
            referencedColumns: ["shop_id", "customer_id"];
          },
        ];
      };
      shop_customers: {
        Row: {
          created_at: string;
          customer_id: string;
          shop_id: string;
        };
        Insert: {
          created_at: string;
          customer_id: string;
          shop_id: string;
        };
        Update: {
          created_at?: string;
          customer_id?: string;
          shop_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "shop_customers_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "shop_customers_shop_id_fkey";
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
      staff_booking_publication: {
        Row: {
          is_bookable_online: boolean;
          shop_id: string;
          staff_id: string;
          updated_at: string;
          updated_by: string;
          version: number;
        };
        Insert: {
          is_bookable_online?: boolean;
          shop_id: string;
          staff_id: string;
          updated_at: string;
          updated_by: string;
          version: number;
        };
        Update: {
          is_bookable_online?: boolean;
          shop_id?: string;
          staff_id?: string;
          updated_at?: string;
          updated_by?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "staff_booking_publication_staff_id_shop_id_fkey";
            columns: ["staff_id", "shop_id"];
            isOneToOne: true;
            referencedRelation: "staff";
            referencedColumns: ["id", "shop_id"];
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
      appointment_booking_services: { Args: { input: Json }; Returns: Json };
      appointment_reschedule_availability: {
        Args: { input: Json };
        Returns: Json;
      };
      bookable_availability: { Args: { input: Json }; Returns: Json };
      booking_appointment_detail: { Args: { input: Json }; Returns: Json };
      booking_appointment_history: { Args: { input: Json }; Returns: Json };
      booking_appointment_revision: { Args: { input: Json }; Returns: Json };
      booking_appointments: { Args: { input: Json }; Returns: Json };
      booking_command: { Args: { input: Json }; Returns: Json };
      booking_customer_block: { Args: { input: Json }; Returns: Json };
      booking_customer_restriction: { Args: { input: Json }; Returns: Json };
      booking_deposit_attempts: { Args: { input: Json }; Returns: Json };
      booking_notification_claim: {
        Args: { batch_size?: number };
        Returns: Json;
      };
      booking_notification_deliver: {
        Args: { intent_id: string; lease_id: string };
        Returns: boolean;
      };
      booking_receipt_abandon: { Args: { asset_id: string }; Returns: Json };
      booking_receipt_download: { Args: { asset_id: string }; Returns: Json };
      booking_receipt_finalize: {
        Args: { input: Json; verified_claims: Json };
        Returns: Json;
      };
      booking_receipt_orphans: { Args: { batch_size?: number }; Returns: Json };
      booking_receipt_pending: {
        Args: { appointment_id: string };
        Returns: Json;
      };
      booking_receipt_removed: { Args: { asset_id: string }; Returns: boolean };
      booking_receipt_reserve: { Args: { input: Json }; Returns: Json };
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
      customer_booking_notifications: { Args: { input?: Json }; Returns: Json };
      customer_booking_profile: { Args: never; Returns: Json };
      customer_booking_profile_command: {
        Args: { input: Json };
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
      mutate_owner_booking_catalog: { Args: { input: Json }; Returns: Json };
      mutate_owner_staff_schedule: { Args: { input: Json }; Returns: Json };
      onboarding_catalog: { Args: never; Returns: Json };
      owner_booking_catalog: { Args: { input: Json }; Returns: Json };
      owner_booking_settings: { Args: { input: Json }; Returns: Json };
      owner_resource_unavailability: { Args: { input: Json }; Returns: Json };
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
      public_booking_services: { Args: { input: Json }; Returns: Json };
      public_shop_booking_profile: { Args: { input: Json }; Returns: Json };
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
