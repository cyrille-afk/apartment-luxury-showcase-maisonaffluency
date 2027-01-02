export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      abandoned_carts: {
        Row: {
          buyer_profile: string | null
          created_at: string
          currency: string | null
          email: string | null
          id: string
          item_count: number
          items: NonNullable<Json>
          last_activity_at: string
          last_reminder_at: string | null
          name: string | null
          recovered_at: string | null
          reminder_count: number
          session_id: string
          status: string
          subtotal_cents: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          buyer_profile?: string | null
          created_at?: string
          currency?: string | null
          email?: string | null
          id?: string
          item_count?: number
          items?: NonNullable<Json>
          last_activity_at?: string
          last_reminder_at?: string | null
          name?: string | null
          recovered_at?: string | null
          reminder_count?: number
          session_id: string
          status?: string
          subtotal_cents?: number
          user_id?: string | null
        }
        Update: {
          buyer_profile?: string | null
          created_at?: string
          currency?: string | null
          email?: string | null
          id?: string
          item_count?: number
          items?: NonNullable<Json>
          last_activity_at?: string
          last_reminder_at?: string | null
          name?: string | null
          recovered_at?: string | null
          reminder_count?: number
          session_id?: string
          status?: string
          subtotal_cents?: number
          user_id?: string | null
        }
        Relationships: []
      }
      account_identity_reviews: {
        Row: {
          created_at: string
          decision: string
          duplicate_user_id: string
          email_key: string
          google_verified: boolean
          id: string
          notes: string | null
          password_verified: boolean
          primary_user_id: string
          reviewed_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision: string
          duplicate_user_id: string
          email_key: string
          google_verified?: boolean
          id?: string
          notes?: string | null
          password_verified?: boolean
          primary_user_id: string
          reviewed_by: string
        }
        Update: {
          created_at?: string
          decision?: string
          duplicate_user_id?: string
          email_key?: string
          google_verified?: boolean
          id?: string
          notes?: string | null
          password_verified?: boolean
          primary_user_id?: string
          reviewed_by?: string
        }
        Relationships: []
      }
      acquisition_demo_bookings: {
        Row: {
          audit_status: string
          booking_link: string | null
          created_at: string
          created_by: string | null
          demo_at: string | null
          id: string
          lead_id: string
          notes: string | null
          template_key: string
          trade_id_audit: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audit_status?: string
          booking_link?: string | null
          created_at?: string
          created_by?: string | null
          demo_at?: string | null
          id?: string
          lead_id: string
          notes?: string | null
          template_key: string
          trade_id_audit?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          audit_status?: string
          booking_link?: string | null
          created_at?: string
          created_by?: string | null
          demo_at?: string | null
          id?: string
          lead_id?: string
          notes?: string | null
          template_key?: string
          trade_id_audit?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "acquisition_demo_bookings_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "acquisition_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      acquisition_inbound_events: {
        Row: {
          action: string | null
          created_at: string
          error: string | null
          event_type: string
          from_email: string | null
          id: string
          intent: string | null
          lead_id: string | null
          provider_event_id: string
          provider_message_id: string | null
          subject: string | null
          to_email: string | null
        }
        ComputedFields: never
        Insert: {
          action?: string | null
          created_at?: string
          error?: string | null
          event_type: string
          from_email?: string | null
          id?: string
          intent?: string | null
          lead_id?: string | null
          provider_event_id: string
          provider_message_id?: string | null
          subject?: string | null
          to_email?: string | null
        }
        Update: {
          action?: string | null
          created_at?: string
          error?: string | null
          event_type?: string
          from_email?: string | null
          id?: string
          intent?: string | null
          lead_id?: string | null
          provider_event_id?: string
          provider_message_id?: string | null
          subject?: string | null
          to_email?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "acquisition_inbound_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "acquisition_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      acquisition_leads: {
        Row: {
          activation_token_email: string | null
          activation_token_expires_at: string | null
          activation_token_hash: string | null
          activation_token_used_at: string | null
          aesthetic_profile: string | null
          aesthetic_score: number | null
          business_email: string
          campaign_status: string
          city: string | null
          country: string | null
          created_at: string
          discovery_node: string | null
          email_error: string | null
          email_sent_at: string | null
          enrichment_provider: string | null
          executive_emails: string[]
          founder_name: string | null
          founder_title: string | null
          id: string
          instagram_dm_sent_at: string | null
          instagram_handle: string | null
          instagram_outreach_status: string
          last_ingested_at: string | null
          linkedin_url: string | null
          outbound_recipients: string[]
          portal_activated_at: string | null
          portal_key_sent_at: string | null
          predicted_designer_matches: string[]
          reply_intent: string | null
          reply_received_at: string | null
          reply_sender_email: string | null
          reply_thread_message_id: string | null
          source_index: string | null
          studio_name: string
          tagged_designer: string | null
          verified_at: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          activation_token_email?: string | null
          activation_token_expires_at?: string | null
          activation_token_hash?: string | null
          activation_token_used_at?: string | null
          aesthetic_profile?: string | null
          aesthetic_score?: number | null
          business_email: string
          campaign_status?: string
          city?: string | null
          country?: string | null
          created_at?: string
          discovery_node?: string | null
          email_error?: string | null
          email_sent_at?: string | null
          enrichment_provider?: string | null
          executive_emails?: string[]
          founder_name?: string | null
          founder_title?: string | null
          id?: string
          instagram_dm_sent_at?: string | null
          instagram_handle?: string | null
          instagram_outreach_status?: string
          last_ingested_at?: string | null
          linkedin_url?: string | null
          outbound_recipients?: string[]
          portal_activated_at?: string | null
          portal_key_sent_at?: string | null
          predicted_designer_matches?: string[]
          reply_intent?: string | null
          reply_received_at?: string | null
          reply_sender_email?: string | null
          reply_thread_message_id?: string | null
          source_index?: string | null
          studio_name: string
          tagged_designer?: string | null
          verified_at?: string | null
          website_url?: string | null
        }
        Update: {
          activation_token_email?: string | null
          activation_token_expires_at?: string | null
          activation_token_hash?: string | null
          activation_token_used_at?: string | null
          aesthetic_profile?: string | null
          aesthetic_score?: number | null
          business_email?: string
          campaign_status?: string
          city?: string | null
          country?: string | null
          created_at?: string
          discovery_node?: string | null
          email_error?: string | null
          email_sent_at?: string | null
          enrichment_provider?: string | null
          executive_emails?: string[]
          founder_name?: string | null
          founder_title?: string | null
          id?: string
          instagram_dm_sent_at?: string | null
          instagram_handle?: string | null
          instagram_outreach_status?: string
          last_ingested_at?: string | null
          linkedin_url?: string | null
          outbound_recipients?: string[]
          portal_activated_at?: string | null
          portal_key_sent_at?: string | null
          predicted_designer_matches?: string[]
          reply_intent?: string | null
          reply_received_at?: string | null
          reply_sender_email?: string | null
          reply_thread_message_id?: string | null
          source_index?: string | null
          studio_name?: string
          tagged_designer?: string | null
          verified_at?: string | null
          website_url?: string | null
        }
        Relationships: []
      }
      acquisition_link_clicks: {
        Row: {
          agent_id: string | null
          channel: string
          created_at: string
          hook: string | null
          id: string
          lead_id: string | null
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          channel: string
          created_at?: string
          hook?: string | null
          id?: string
          lead_id?: string | null
        }
        Update: {
          agent_id?: string | null
          channel?: string
          created_at?: string
          hook?: string | null
          id?: string
          lead_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "acquisition_link_clicks_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "acquisition_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      acquisition_outreach_events: {
        Row: {
          agent_id: string | null
          channel: string
          created_at: string
          hook: string | null
          id: string
          lead_id: string | null
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          channel: string
          created_at?: string
          hook?: string | null
          id?: string
          lead_id?: string | null
        }
        Update: {
          agent_id?: string | null
          channel?: string
          created_at?: string
          hook?: string | null
          id?: string
          lead_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "acquisition_outreach_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "acquisition_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      acquisition_test_mode: {
        Row: {
          enabled: boolean
          id: boolean
          redirect_email: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          id?: boolean
          redirect_email?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          enabled?: boolean
          id?: boolean
          redirect_email?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      admin_alert_log: {
        Row: {
          application_id: string | null
          channel: string
          created_at: string
          error: string | null
          event: string
          id: string
          payload: NonNullable<Json>
          provider_message_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          channel: string
          created_at?: string
          error?: string | null
          event: string
          id?: string
          payload?: NonNullable<Json>
          provider_message_id?: string | null
          status?: string
        }
        Update: {
          application_id?: string | null
          channel?: string
          created_at?: string
          error?: string | null
          event?: string
          id?: string
          payload?: NonNullable<Json>
          provider_message_id?: string | null
          status?: string
        }
        Relationships: []
      }
      admin_price_save_attempts: {
        Row: {
          completed_at: string | null
          created_at: string
          error_code: string | null
          field_name: string
          id: string
          new_data: NonNullable<Json>
          old_data: NonNullable<Json>
          product_id: string
          product_name: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_code?: string | null
          field_name: string
          id?: string
          new_data: NonNullable<Json>
          old_data: NonNullable<Json>
          product_id: string
          product_name: string
          status?: string
          user_id?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_code?: string | null
          field_name?: string
          id?: string
          new_data?: NonNullable<Json>
          old_data?: NonNullable<Json>
          product_id?: string
          product_name?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_curated_layouts: {
        Row: {
          brief: NonNullable<Json>
          camera_paths: NonNullable<Json>
          created_at: string
          id: string
          is_shared: boolean
          products: NonNullable<Json>
          project_id: string | null
          scene: NonNullable<Json>
          share_token: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brief?: NonNullable<Json>
          camera_paths?: NonNullable<Json>
          created_at?: string
          id?: string
          is_shared?: boolean
          products?: NonNullable<Json>
          project_id?: string | null
          scene: NonNullable<Json>
          share_token?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          brief?: NonNullable<Json>
          camera_paths?: NonNullable<Json>
          created_at?: string
          id?: string
          is_shared?: boolean
          products?: NonNullable<Json>
          project_id?: string | null
          scene?: NonNullable<Json>
          share_token?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_model_pricing: {
        Row: {
          created_at: string
          currency: string
          effective_from: string
          flat_per_call_usd: number | null
          input_usd_per_mtok: number | null
          model: string
          notes: string | null
          output_usd_per_mtok: number | null
          source: string
          source_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          effective_from?: string
          flat_per_call_usd?: number | null
          input_usd_per_mtok?: number | null
          model: string
          notes?: string | null
          output_usd_per_mtok?: number | null
          source?: string
          source_url?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          effective_from?: string
          flat_per_call_usd?: number | null
          input_usd_per_mtok?: number | null
          model?: string
          notes?: string | null
          output_usd_per_mtok?: number | null
          source?: string
          source_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      ai_render_history: {
        Row: {
          created_at: string
          created_by: string
          id: string
          kind: string
          metadata: NonNullable<Json>
          mode: string
          project_id: string | null
          project_name: string | null
          prompt_note: string | null
          proposal_id: string | null
          quality_tier: string
          request_id: string | null
          result_image_url: string
          source_image_url: string | null
          style_preset: string | null
          style_prompt: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          kind?: string
          metadata?: NonNullable<Json>
          mode: string
          project_id?: string | null
          project_name?: string | null
          prompt_note?: string | null
          proposal_id?: string | null
          quality_tier?: string
          request_id?: string | null
          result_image_url: string
          source_image_url?: string | null
          style_preset?: string | null
          style_prompt?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          kind?: string
          metadata?: NonNullable<Json>
          mode?: string
          project_id?: string | null
          project_name?: string | null
          prompt_note?: string | null
          proposal_id?: string | null
          quality_tier?: string
          request_id?: string | null
          result_image_url?: string
          source_image_url?: string | null
          style_preset?: string | null
          style_prompt?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_render_history_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_render_history_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "viewing_room_proposal_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_render_history_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "axonometric_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_response_cache: {
        Row: {
          completion_tokens: number | null
          created_at: string
          expires_at: string
          feature: string
          hits: number
          id: string
          last_hit_at: string | null
          model: string
          prompt_hash: string
          prompt_tokens: number | null
          response_json: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          completion_tokens?: number | null
          created_at?: string
          expires_at: string
          feature: string
          hits?: number
          id?: string
          last_hit_at?: string | null
          model: string
          prompt_hash: string
          prompt_tokens?: number | null
          response_json: NonNullable<Json>
        }
        Update: {
          completion_tokens?: number | null
          created_at?: string
          expires_at?: string
          feature?: string
          hits?: number
          id?: string
          last_hit_at?: string | null
          model?: string
          prompt_hash?: string
          prompt_tokens?: number | null
          response_json?: NonNullable<Json>
        }
        Relationships: []
      }
      ai_semantic_cache: {
        Row: {
          completion_tokens: number | null
          created_at: string
          embedding: string | null
          expires_at: string
          feature: string
          hits: number
          id: string
          last_hit_at: string | null
          model: string
          prompt: string
          prompt_hash: string
          prompt_tokens: number | null
          response_json: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          completion_tokens?: number | null
          created_at?: string
          embedding?: string | null
          expires_at: string
          feature: string
          hits?: number
          id?: string
          last_hit_at?: string | null
          model: string
          prompt: string
          prompt_hash: string
          prompt_tokens?: number | null
          response_json: NonNullable<Json>
        }
        Update: {
          completion_tokens?: number | null
          created_at?: string
          embedding?: string | null
          expires_at?: string
          feature?: string
          hits?: number
          id?: string
          last_hit_at?: string | null
          model?: string
          prompt?: string
          prompt_hash?: string
          prompt_tokens?: number | null
          response_json?: NonNullable<Json>
        }
        Relationships: []
      }
      ai_usage_events: {
        Row: {
          cached: boolean
          completion_tokens: number
          created_at: string
          error_code: string | null
          estimated_cost_usd: number
          feature: string
          id: string
          latency_ms: number | null
          model: string
          prompt_hash: string | null
          prompt_tokens: number
          status: string
          tier: string | null
          total_tokens: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          cached?: boolean
          completion_tokens?: number
          created_at?: string
          error_code?: string | null
          estimated_cost_usd?: number
          feature: string
          id?: string
          latency_ms?: number | null
          model: string
          prompt_hash?: string | null
          prompt_tokens?: number
          status?: string
          tier?: string | null
          total_tokens?: number
          user_id?: string | null
        }
        Update: {
          cached?: boolean
          completion_tokens?: number
          created_at?: string
          error_code?: string | null
          estimated_cost_usd?: number
          feature?: string
          id?: string
          latency_ms?: number | null
          model?: string
          prompt_hash?: string | null
          prompt_tokens?: number
          status?: string
          tier?: string | null
          total_tokens?: number
          user_id?: string | null
        }
        Relationships: []
      }
      allocation_inquiries: {
        Row: {
          allocation_cap: number | null
          company: string | null
          created_at: string
          designer_name: string | null
          destination_country: string | null
          email: string
          finish_label: string | null
          full_name: string | null
          handled_at: string | null
          handled_by: string | null
          id: string
          intended_use: string | null
          message: string | null
          phone: string | null
          pick_id: string | null
          product_title: string
          requested_quantity: number
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          allocation_cap?: number | null
          company?: string | null
          created_at?: string
          designer_name?: string | null
          destination_country?: string | null
          email: string
          finish_label?: string | null
          full_name?: string | null
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          intended_use?: string | null
          message?: string | null
          phone?: string | null
          pick_id?: string | null
          product_title: string
          requested_quantity: number
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          allocation_cap?: number | null
          company?: string | null
          created_at?: string
          designer_name?: string | null
          destination_country?: string | null
          email?: string
          finish_label?: string | null
          full_name?: string | null
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          intended_use?: string | null
          message?: string | null
          phone?: string | null
          pick_id?: string | null
          product_title?: string
          requested_quantity?: number
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      analytics_rate_limits: {
        Row: {
          bucket_key: string
          hits: number
          window_start: string
        }
        ComputedFields: never
        Insert: {
          bucket_key: string
          hits?: number
          window_start?: string
        }
        Update: {
          bucket_key?: string
          hits?: number
          window_start?: string
        }
        Relationships: []
      }
      auction_benchmarks: {
        Row: {
          auction_house: string
          created_at: string
          currency: string
          designer_name: string
          estimate_high_usd: number | null
          estimate_low_usd: number | null
          id: string
          lot_url: string | null
          piece_title: string
          sale_date: string | null
          sold_price_usd: number | null
        }
        ComputedFields: never
        Insert: {
          auction_house: string
          created_at?: string
          currency?: string
          designer_name: string
          estimate_high_usd?: number | null
          estimate_low_usd?: number | null
          id?: string
          lot_url?: string | null
          piece_title: string
          sale_date?: string | null
          sold_price_usd?: number | null
        }
        Update: {
          auction_house?: string
          created_at?: string
          currency?: string
          designer_name?: string
          estimate_high_usd?: number | null
          estimate_low_usd?: number | null
          id?: string
          lot_url?: string | null
          piece_title?: string
          sale_date?: string | null
          sold_price_usd?: number | null
        }
        Relationships: []
      }
      axonometric_cad_qa: {
        Row: {
          applied_dim_text: string | null
          brand_name: string | null
          created_at: string
          delta_cm: Json | null
          expected_bbox_mm: Json | null
          expected_dim_text: string | null
          id: string
          mode: string
          original_dim_text: string | null
          product_id: string
          product_name: string | null
          status: string
          tolerance_cm: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          applied_dim_text?: string | null
          brand_name?: string | null
          created_at?: string
          delta_cm?: Json | null
          expected_bbox_mm?: Json | null
          expected_dim_text?: string | null
          id?: string
          mode: string
          original_dim_text?: string | null
          product_id: string
          product_name?: string | null
          status: string
          tolerance_cm?: number
          user_id?: string | null
        }
        Update: {
          applied_dim_text?: string | null
          brand_name?: string | null
          created_at?: string
          delta_cm?: Json | null
          expected_bbox_mm?: Json | null
          expected_dim_text?: string | null
          id?: string
          mode?: string
          original_dim_text?: string | null
          product_id?: string
          product_name?: string | null
          status?: string
          tolerance_cm?: number
          user_id?: string | null
        }
        Relationships: []
      }
      axonometric_gallery: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          id: string
          image_url: string
          is_published: boolean
          project_name: string | null
          request_id: string | null
          style_preset: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          image_url: string
          is_published?: boolean
          project_name?: string | null
          request_id?: string | null
          style_preset?: string | null
          title?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          image_url?: string
          is_published?: boolean
          project_name?: string | null
          request_id?: string | null
          style_preset?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "axonometric_gallery_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "axonometric_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      axonometric_requests: {
        Row: {
          admin_notes: string | null
          camera_angles: string | null
          created_at: string
          file_formats: string | null
          id: string
          image_url: string
          lighting_mood: string | null
          linked_favorite_product_ids: Json | null
          notes: string | null
          project_name: string
          render_engine: string | null
          request_type: string
          resolution: string | null
          result_image_url: string | null
          room_type: string | null
          status: Database["public"]["Enums"]["axonometric_request_status"]
          style_direction: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          camera_angles?: string | null
          created_at?: string
          file_formats?: string | null
          id?: string
          image_url: string
          lighting_mood?: string | null
          linked_favorite_product_ids?: Json | null
          notes?: string | null
          project_name?: string
          render_engine?: string | null
          request_type?: string
          resolution?: string | null
          result_image_url?: string | null
          room_type?: string | null
          status?: Database["public"]["Enums"]["axonometric_request_status"]
          style_direction?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          camera_angles?: string | null
          created_at?: string
          file_formats?: string | null
          id?: string
          image_url?: string
          lighting_mood?: string | null
          linked_favorite_product_ids?: Json | null
          notes?: string | null
          project_name?: string
          render_engine?: string | null
          request_type?: string
          resolution?: string | null
          result_image_url?: string | null
          room_type?: string | null
          status?: Database["public"]["Enums"]["axonometric_request_status"]
          style_direction?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      beta_feedback_entries: {
        Row: {
          author_company: string | null
          author_name: string | null
          browser: string | null
          created_at: string
          id: string
          lane: string
          observations: string | null
          os: string | null
          screenshot_path: string | null
          title: string
          user_id: string
          viewport_dims: string | null
          viewport_tag: string | null
        }
        ComputedFields: never
        Insert: {
          author_company?: string | null
          author_name?: string | null
          browser?: string | null
          created_at?: string
          id?: string
          lane: string
          observations?: string | null
          os?: string | null
          screenshot_path?: string | null
          title: string
          user_id?: string
          viewport_dims?: string | null
          viewport_tag?: string | null
        }
        Update: {
          author_company?: string | null
          author_name?: string | null
          browser?: string | null
          created_at?: string
          id?: string
          lane?: string
          observations?: string | null
          os?: string | null
          screenshot_path?: string | null
          title?: string
          user_id?: string
          viewport_dims?: string | null
          viewport_tag?: string | null
        }
        Relationships: []
      }
      beta_members: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      board_guest_sessions: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          invite_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          invite_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          invite_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "board_guest_sessions_invite_id_fkey"
            columns: ["invite_id"]
            isOneToOne: false
            referencedRelation: "board_invites"
            referencedColumns: ["id"]
          },
        ]
      }
      board_invites: {
        Row: {
          accepted_user_id: string | null
          access_code_attempts: number
          access_code_expires_at: string | null
          access_code_hash: string | null
          access_code_sent_at: string | null
          board_id: string
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          last_seen_at: string | null
          role: string
          status: string
          token_hash: string
          view_only: boolean
        }
        ComputedFields: never
        Insert: {
          accepted_user_id?: string | null
          access_code_attempts?: number
          access_code_expires_at?: string | null
          access_code_hash?: string | null
          access_code_sent_at?: string | null
          board_id: string
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by: string
          last_seen_at?: string | null
          role: string
          status?: string
          token_hash: string
          view_only?: boolean
        }
        Update: {
          accepted_user_id?: string | null
          access_code_attempts?: number
          access_code_expires_at?: string | null
          access_code_hash?: string | null
          access_code_sent_at?: string | null
          board_id?: string
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string
          last_seen_at?: string | null
          role?: string
          status?: string
          token_hash?: string
          view_only?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "board_invites_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "client_boards"
            referencedColumns: ["id"]
          },
        ]
      }
      board_item_feedback: {
        Row: {
          board_id: string
          comment: string | null
          created_at: string
          id: string
          invite_id: string | null
          item_id: string
          reaction: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          board_id: string
          comment?: string | null
          created_at?: string
          id?: string
          invite_id?: string | null
          item_id: string
          reaction?: string | null
          user_id?: string | null
        }
        Update: {
          board_id?: string
          comment?: string | null
          created_at?: string
          id?: string
          invite_id?: string | null
          item_id?: string
          reaction?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "board_item_feedback_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "client_boards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "board_item_feedback_invite_id_fkey"
            columns: ["invite_id"]
            isOneToOne: false
            referencedRelation: "board_invites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "board_item_feedback_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "client_board_items"
            referencedColumns: ["id"]
          },
        ]
      }
      board_recommendation_cache: {
        Row: {
          cache_key: string
          created_at: string
          recommendations: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cache_key: string
          created_at?: string
          recommendations?: NonNullable<Json>
          user_id: string
        }
        Update: {
          cache_key?: string
          created_at?: string
          recommendations?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      board_recommendations: {
        Row: {
          board_id: string
          created_at: string
          id: string
          product_id: string
          reason: string
          score: number
        }
        ComputedFields: never
        Insert: {
          board_id: string
          created_at?: string
          id?: string
          product_id: string
          reason?: string
          score?: number
        }
        Update: {
          board_id?: string
          created_at?: string
          id?: string
          product_id?: string
          reason?: string
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "board_recommendations_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "client_boards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "board_recommendations_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "curator_pick_slug_audit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "board_recommendations_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "designer_curator_picks"
            referencedColumns: ["id"]
          },
        ]
      }
      board_visualiser_scenes: {
        Row: {
          board_id: string
          created_at: string
          scene: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          board_id: string
          created_at?: string
          scene: NonNullable<Json>
        }
        Update: {
          board_id?: string
          created_at?: string
          scene?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "board_visualiser_scenes_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: true
            referencedRelation: "client_boards"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_lead_times: {
        Row: {
          brand_name: string
          created_at: string
          default_lead_weeks_max: number | null
          default_lead_weeks_min: number | null
          default_stock_status: string
          id: string
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_name: string
          created_at?: string
          default_lead_weeks_max?: number | null
          default_lead_weeks_min?: number | null
          default_stock_status?: string
          id?: string
          notes?: string | null
          updated_at?: string
        }
        Update: {
          brand_name?: string
          created_at?: string
          default_lead_weeks_max?: number | null
          default_lead_weeks_min?: number | null
          default_stock_status?: string
          id?: string
          notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      brand_thumbnails: {
        Row: {
          brand_name: string
          created_at: string
          id: string
          thumbnail_url: string
        }
        ComputedFields: never
        Insert: {
          brand_name: string
          created_at?: string
          id?: string
          thumbnail_url: string
        }
        Update: {
          brand_name?: string
          created_at?: string
          id?: string
          thumbnail_url?: string
        }
        Relationships: []
      }
      brief_drafts: {
        Row: {
          payload: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          payload: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          payload?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      cad_asset_downloads: {
        Row: {
          cad_asset_id: string
          country: string
          created_at: string
          file_format: string
          id: string
          product_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cad_asset_id: string
          country?: string
          created_at?: string
          file_format: string
          id?: string
          product_id: string
          user_id: string
        }
        Update: {
          cad_asset_id?: string
          country?: string
          created_at?: string
          file_format?: string
          id?: string
          product_id?: string
          user_id?: string
        }
        Relationships: []
      }
      cad_documents: {
        Row: {
          created_at: string
          error: string | null
          file_name: string
          file_path: string
          file_size_bytes: number | null
          format: string
          id: string
          parsed_at: string | null
          parsed_geometry: Json | null
          status: string
          studio_id: string | null
          updated_at: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          file_name: string
          file_path: string
          file_size_bytes?: number | null
          format: string
          id?: string
          parsed_at?: string | null
          parsed_geometry?: Json | null
          status?: string
          studio_id?: string | null
          updated_at?: string
          uploaded_by: string
        }
        Update: {
          created_at?: string
          error?: string | null
          file_name?: string
          file_path?: string
          file_size_bytes?: number | null
          format?: string
          id?: string
          parsed_at?: string | null
          parsed_geometry?: Json | null
          status?: string
          studio_id?: string | null
          updated_at?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "cad_documents_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      cad_fit_edit_audit: {
        Row: {
          batch_id: string | null
          cad_document_id: string | null
          clearance_mm: number | null
          created_at: string
          failed_validation: string | null
          field: string
          id: string
          outcome: string
          product_id: string | null
          reason: string | null
          requested_value: string | null
          resolved_value: string | null
          room_label: string | null
          session_id: string | null
          turns_since_confirm: number | null
          user_id: string
          verdict: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id?: string | null
          cad_document_id?: string | null
          clearance_mm?: number | null
          created_at?: string
          failed_validation?: string | null
          field: string
          id?: string
          outcome: string
          product_id?: string | null
          reason?: string | null
          requested_value?: string | null
          resolved_value?: string | null
          room_label?: string | null
          session_id?: string | null
          turns_since_confirm?: number | null
          user_id: string
          verdict?: string | null
        }
        Update: {
          batch_id?: string | null
          cad_document_id?: string | null
          clearance_mm?: number | null
          created_at?: string
          failed_validation?: string | null
          field?: string
          id?: string
          outcome?: string
          product_id?: string | null
          reason?: string | null
          requested_value?: string | null
          resolved_value?: string | null
          room_label?: string | null
          session_id?: string | null
          turns_since_confirm?: number | null
          user_id?: string
          verdict?: string | null
        }
        Relationships: []
      }
      cad_fit_reports: {
        Row: {
          cad_document_id: string
          created_at: string
          created_by: string
          id: string
          product_bbox_mm: Json | null
          product_id: string
          reasons: Json | null
          room_bbox_mm: Json | null
          room_label: string | null
          variant_label: string | null
          verdict: string
        }
        ComputedFields: never
        Insert: {
          cad_document_id: string
          created_at?: string
          created_by: string
          id?: string
          product_bbox_mm?: Json | null
          product_id: string
          reasons?: Json | null
          room_bbox_mm?: Json | null
          room_label?: string | null
          variant_label?: string | null
          verdict: string
        }
        Update: {
          cad_document_id?: string
          created_at?: string
          created_by?: string
          id?: string
          product_bbox_mm?: Json | null
          product_id?: string
          reasons?: Json | null
          room_bbox_mm?: Json | null
          room_label?: string | null
          variant_label?: string | null
          verdict?: string
        }
        Relationships: [
          {
            foreignKeyName: "cad_fit_reports_cad_document_id_fkey"
            columns: ["cad_document_id"]
            isOneToOne: false
            referencedRelation: "cad_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      catalog_items: {
        Row: {
          base_lead_time_weeks: number
          base_price_sgd: number
          category_role: string
          depth_m: number
          designer: string | null
          glb_url_compressed: string
          glb_url_proxy: string | null
          height_m: number
          id: string
          name: string
          room_type: string[]
          sku: string
          width_m: number
        }
        ComputedFields: never
        Insert: {
          base_lead_time_weeks: number
          base_price_sgd: number
          category_role: string
          depth_m: number
          designer?: string | null
          glb_url_compressed: string
          glb_url_proxy?: string | null
          height_m: number
          id?: string
          name: string
          room_type: string[]
          sku: string
          width_m: number
        }
        Update: {
          base_lead_time_weeks?: number
          base_price_sgd?: number
          category_role?: string
          depth_m?: number
          designer?: string | null
          glb_url_compressed?: string
          glb_url_proxy?: string | null
          height_m?: number
          id?: string
          name?: string
          room_type?: string[]
          sku?: string
          width_m?: number
        }
        Relationships: []
      }
      client_board_comments: {
        Row: {
          author_name: string
          board_id: string
          content: string
          created_at: string
          id: string
          is_client: boolean
          item_id: string | null
        }
        ComputedFields: never
        Insert: {
          author_name?: string
          board_id: string
          content: string
          created_at?: string
          id?: string
          is_client?: boolean
          item_id?: string | null
        }
        Update: {
          author_name?: string
          board_id?: string
          content?: string
          created_at?: string
          id?: string
          is_client?: boolean
          item_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_board_comments_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "client_boards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_board_comments_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "client_board_items"
            referencedColumns: ["id"]
          },
        ]
      }
      client_board_items: {
        Row: {
          added_by: string | null
          approval_status: string
          board_id: string
          created_at: string
          digest_sent_at: string | null
          fabric_label: string | null
          id: string
          notes: string | null
          procurement_quote_id: string | null
          product_id: string
          quantity: number
          saved_via: string
          seen_on_desktop_at: string | null
          sort_order: number
          source_quote_item_id: string | null
          subfolder: string | null
          variant_label: string | null
          wood_label: string | null
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          approval_status?: string
          board_id: string
          created_at?: string
          digest_sent_at?: string | null
          fabric_label?: string | null
          id?: string
          notes?: string | null
          procurement_quote_id?: string | null
          product_id: string
          quantity?: number
          saved_via?: string
          seen_on_desktop_at?: string | null
          sort_order?: number
          source_quote_item_id?: string | null
          subfolder?: string | null
          variant_label?: string | null
          wood_label?: string | null
        }
        Update: {
          added_by?: string | null
          approval_status?: string
          board_id?: string
          created_at?: string
          digest_sent_at?: string | null
          fabric_label?: string | null
          id?: string
          notes?: string | null
          procurement_quote_id?: string | null
          product_id?: string
          quantity?: number
          saved_via?: string
          seen_on_desktop_at?: string | null
          sort_order?: number
          source_quote_item_id?: string | null
          subfolder?: string | null
          variant_label?: string | null
          wood_label?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_board_items_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "client_boards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_board_items_procurement_quote_id_fkey"
            columns: ["procurement_quote_id"]
            isOneToOne: false
            referencedRelation: "trade_quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_board_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "trade_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_board_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "trade_products_public_rrp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_board_items_source_quote_item_id_fkey"
            columns: ["source_quote_item_id"]
            isOneToOne: false
            referencedRelation: "trade_quote_items"
            referencedColumns: ["id"]
          },
        ]
      }
      client_boards: {
        Row: {
          client_email: string | null
          client_id: string | null
          client_name: string
          created_at: string
          hide_maison_branding: boolean
          id: string
          procurement_issued_at: string | null
          project_id: string | null
          share_token: string
          source: string
          status: string
          studio_id: string | null
          studio_logo_url: string | null
          studio_name: string | null
          title: string
          token_expires_at: string | null
          token_rotated_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_email?: string | null
          client_id?: string | null
          client_name?: string
          created_at?: string
          hide_maison_branding?: boolean
          id?: string
          procurement_issued_at?: string | null
          project_id?: string | null
          share_token?: string
          source?: string
          status?: string
          studio_id?: string | null
          studio_logo_url?: string | null
          studio_name?: string | null
          title?: string
          token_expires_at?: string | null
          token_rotated_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          client_email?: string | null
          client_id?: string | null
          client_name?: string
          created_at?: string
          hide_maison_branding?: boolean
          id?: string
          procurement_issued_at?: string | null
          project_id?: string | null
          share_token?: string
          source?: string
          status?: string
          studio_id?: string | null
          studio_logo_url?: string | null
          studio_name?: string | null
          title?: string
          token_expires_at?: string | null
          token_rotated_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_boards_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_boards_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_boards_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      client_contacts: {
        Row: {
          client_id: string
          created_at: string
          email: string | null
          first_name: string
          id: string
          is_primary: boolean
          last_name: string
          notes: string | null
          onboarding_account_id: string | null
          phone: string | null
          role_title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          email?: string | null
          first_name?: string
          id?: string
          is_primary?: boolean
          last_name?: string
          notes?: string | null
          onboarding_account_id?: string | null
          phone?: string | null
          role_title?: string | null
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          email?: string | null
          first_name?: string
          id?: string
          is_primary?: boolean
          last_name?: string
          notes?: string | null
          onboarding_account_id?: string | null
          phone?: string | null
          role_title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_contacts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_contacts_onboarding_account_id_fkey"
            columns: ["onboarding_account_id"]
            isOneToOne: false
            referencedRelation: "trade_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      client_documents: {
        Row: {
          client_id: string
          created_at: string
          created_by: string | null
          doc_type: Database["public"]["Enums"]["client_document_type"]
          expires_at: string | null
          external_url: string | null
          file_name: string | null
          file_size_bytes: number | null
          id: string
          label: string
          mime_type: string | null
          notes: string | null
          signed_at: string | null
          storage_kind: Database["public"]["Enums"]["client_document_storage"]
          storage_path: string | null
          studio_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          created_by?: string | null
          doc_type?: Database["public"]["Enums"]["client_document_type"]
          expires_at?: string | null
          external_url?: string | null
          file_name?: string | null
          file_size_bytes?: number | null
          id?: string
          label: string
          mime_type?: string | null
          notes?: string | null
          signed_at?: string | null
          storage_kind?: Database["public"]["Enums"]["client_document_storage"]
          storage_path?: string | null
          studio_id: string
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          created_by?: string | null
          doc_type?: Database["public"]["Enums"]["client_document_type"]
          expires_at?: string | null
          external_url?: string | null
          file_name?: string | null
          file_size_bytes?: number | null
          id?: string
          label?: string
          mime_type?: string | null
          notes?: string | null
          signed_at?: string | null
          storage_kind?: Database["public"]["Enums"]["client_document_storage"]
          storage_path?: string | null
          studio_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_documents_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_documents_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      client_taste_profiles: {
        Row: {
          cluster_description: string | null
          cluster_label: string
          computed_at: string
          created_at: string
          engagement_score: number | null
          id: string
          raw_signals: Json | null
          style_keywords: string[] | null
          top_brands: string[] | null
          top_categories: string[] | null
          top_designers: string[] | null
          top_materials: string[] | null
          total_favorites: number | null
          total_quotes: number | null
          total_samples: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cluster_description?: string | null
          cluster_label?: string
          computed_at?: string
          created_at?: string
          engagement_score?: number | null
          id?: string
          raw_signals?: Json | null
          style_keywords?: string[] | null
          top_brands?: string[] | null
          top_categories?: string[] | null
          top_designers?: string[] | null
          top_materials?: string[] | null
          total_favorites?: number | null
          total_quotes?: number | null
          total_samples?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          cluster_description?: string | null
          cluster_label?: string
          computed_at?: string
          created_at?: string
          engagement_score?: number | null
          id?: string
          raw_signals?: Json | null
          style_keywords?: string[] | null
          top_brands?: string[] | null
          top_categories?: string[] | null
          top_designers?: string[] | null
          top_materials?: string[] | null
          total_favorites?: number | null
          total_quotes?: number | null
          total_samples?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      clients: {
        Row: {
          assigned_tier: string
          billing_address_line1: string | null
          billing_address_line2: string | null
          billing_city: string | null
          billing_country: string | null
          billing_postal_code: string | null
          billing_region: string | null
          company_registration_number: string | null
          created_at: string
          created_by: string
          default_currency: string | null
          eligible_for_upgrade: boolean
          eligible_tier: string | null
          id: string
          ip_detected_at: string | null
          ip_detected_country: string | null
          ip_detected_currency: string | null
          name: string
          notes: string | null
          onboarding_account_id: string | null
          onboarding_details: Json | null
          onboarding_synced_at: string | null
          rolling_12m_spend_cents: number
          studio_id: string
          tax_id: string | null
          tier_computed_at: string | null
          type: Database["public"]["Enums"]["client_type"]
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_tier?: string
          billing_address_line1?: string | null
          billing_address_line2?: string | null
          billing_city?: string | null
          billing_country?: string | null
          billing_postal_code?: string | null
          billing_region?: string | null
          company_registration_number?: string | null
          created_at?: string
          created_by: string
          default_currency?: string | null
          eligible_for_upgrade?: boolean
          eligible_tier?: string | null
          id?: string
          ip_detected_at?: string | null
          ip_detected_country?: string | null
          ip_detected_currency?: string | null
          name: string
          notes?: string | null
          onboarding_account_id?: string | null
          onboarding_details?: Json | null
          onboarding_synced_at?: string | null
          rolling_12m_spend_cents?: number
          studio_id: string
          tax_id?: string | null
          tier_computed_at?: string | null
          type?: Database["public"]["Enums"]["client_type"]
          updated_at?: string
          website?: string | null
        }
        Update: {
          assigned_tier?: string
          billing_address_line1?: string | null
          billing_address_line2?: string | null
          billing_city?: string | null
          billing_country?: string | null
          billing_postal_code?: string | null
          billing_region?: string | null
          company_registration_number?: string | null
          created_at?: string
          created_by?: string
          default_currency?: string | null
          eligible_for_upgrade?: boolean
          eligible_tier?: string | null
          id?: string
          ip_detected_at?: string | null
          ip_detected_country?: string | null
          ip_detected_currency?: string | null
          name?: string
          notes?: string | null
          onboarding_account_id?: string | null
          onboarding_details?: Json | null
          onboarding_synced_at?: string | null
          rolling_12m_spend_cents?: number
          studio_id?: string
          tax_id?: string | null
          tier_computed_at?: string | null
          type?: Database["public"]["Enums"]["client_type"]
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clients_onboarding_account_id_fkey"
            columns: ["onboarding_account_id"]
            isOneToOne: false
            referencedRelation: "trade_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clients_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      cn_director_briefs: {
        Row: {
          admin_notes: string | null
          aesthetic: string | null
          budget_band: string | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          id: string
          invited_name: string | null
          last_email_sent_at: string | null
          pieces_of_interest: NonNullable<Json>
          project_summary: string | null
          sentiment: string | null
          session_id: string | null
          status: string
          updated_at: string
          user_id: string | null
          viewing_requested_at: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          aesthetic?: string | null
          budget_band?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          invited_name?: string | null
          last_email_sent_at?: string | null
          pieces_of_interest?: NonNullable<Json>
          project_summary?: string | null
          sentiment?: string | null
          session_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          viewing_requested_at?: string | null
        }
        Update: {
          admin_notes?: string | null
          aesthetic?: string | null
          budget_band?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          invited_name?: string | null
          last_email_sent_at?: string | null
          pieces_of_interest?: NonNullable<Json>
          project_summary?: string | null
          sentiment?: string | null
          session_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          viewing_requested_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cn_director_briefs_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "portal_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      collectible_atelier_gallery: {
        Row: {
          caption: string | null
          created_at: string
          id: string
          image_url: string
          position: number
          slug: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          created_at?: string
          id?: string
          image_url: string
          position?: number
          slug: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          caption?: string | null
          created_at?: string
          id?: string
          image_url?: string
          position?: number
          slug?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      collectible_atelier_overrides: {
        Row: {
          created_at: string
          founder: string | null
          hero_image_url: string | null
          instagram_url: string | null
          name: string | null
          slug: string
          specialty: string | null
          updated_at: string
          updated_by: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          founder?: string | null
          hero_image_url?: string | null
          instagram_url?: string | null
          name?: string | null
          slug: string
          specialty?: string | null
          updated_at?: string
          updated_by?: string | null
          website_url?: string | null
        }
        Update: {
          created_at?: string
          founder?: string | null
          hero_image_url?: string | null
          instagram_url?: string | null
          name?: string | null
          slug?: string
          specialty?: string | null
          updated_at?: string
          updated_by?: string | null
          website_url?: string | null
        }
        Relationships: []
      }
      collectible_overrides: {
        Row: {
          slug: string
          trade_only: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          slug: string
          trade_only?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          slug?: string
          trade_only?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      collectible_roster: {
        Row: {
          gated: boolean
          payload: NonNullable<Json>
          roster_key: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          gated?: boolean
          payload: NonNullable<Json>
          roster_key: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          gated?: boolean
          payload?: NonNullable<Json>
          roster_key?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      collector_applications: {
        Row: {
          collecting_interests: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          occupation: string | null
          reference_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          collecting_interests?: string | null
          created_at?: string
          email: string
          full_name: string
          id?: string
          occupation?: string | null
          reference_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          collecting_interests?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          occupation?: string | null
          reference_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      comparator_shortlists: {
        Row: {
          created_at: string
          id: string
          items: NonNullable<Json>
          name: string
          project_id: string | null
          room_slug: string | null
          share_token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          items?: NonNullable<Json>
          name?: string
          project_id?: string | null
          room_slug?: string | null
          share_token?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          items?: NonNullable<Json>
          name?: string
          project_id?: string | null
          room_slug?: string | null
          share_token?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comparator_shortlists_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      comparator_working_drafts: {
        Row: {
          draft: NonNullable<Json>
          draft_key: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          draft?: NonNullable<Json>
          draft_key: string
          updated_at?: string
          user_id: string
        }
        Update: {
          draft?: NonNullable<Json>
          draft_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      competitor_designers: {
        Row: {
          created_at: string
          designer_name: string
          gallery_id: string
          id: string
          is_overlap: boolean
          profile_url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          designer_name: string
          gallery_id: string
          id?: string
          is_overlap?: boolean
          profile_url?: string | null
        }
        Update: {
          created_at?: string
          designer_name?: string
          gallery_id?: string
          id?: string
          is_overlap?: boolean
          profile_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "competitor_designers_gallery_id_fkey"
            columns: ["gallery_id"]
            isOneToOne: false
            referencedRelation: "competitor_galleries"
            referencedColumns: ["id"]
          },
        ]
      }
      competitor_galleries: {
        Row: {
          created_at: string
          description: string | null
          id: string
          last_scraped_at: string | null
          location: string
          logo_url: string | null
          name: string
          region: string
          scrape_status: string
          updated_at: string
          website_url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          last_scraped_at?: string | null
          location?: string
          logo_url?: string | null
          name: string
          region?: string
          scrape_status?: string
          updated_at?: string
          website_url: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          last_scraped_at?: string | null
          location?: string
          logo_url?: string | null
          name?: string
          region?: string
          scrape_status?: string
          updated_at?: string
          website_url?: string
        }
        Relationships: []
      }
      competitor_intel_runs: {
        Row: {
          finished_at: string | null
          highlights: NonNullable<Json>
          id: string
          lease_expires_at: string
          pause_reason: string | null
          started_at: string
          stats: NonNullable<Json>
          status: string
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          finished_at?: string | null
          highlights?: NonNullable<Json>
          id?: string
          lease_expires_at?: string
          pause_reason?: string | null
          started_at?: string
          stats?: NonNullable<Json>
          status?: string
          summary?: string | null
        }
        Update: {
          finished_at?: string | null
          highlights?: NonNullable<Json>
          id?: string
          lease_expires_at?: string
          pause_reason?: string | null
          started_at?: string
          stats?: NonNullable<Json>
          status?: string
          summary?: string | null
        }
        Relationships: []
      }
      competitor_traffic: {
        Row: {
          avg_duration_seconds: number | null
          bounce_rate: number | null
          created_at: string
          gallery_id: string
          id: string
          month: string
          monthly_visits: number | null
          source: string
        }
        ComputedFields: never
        Insert: {
          avg_duration_seconds?: number | null
          bounce_rate?: number | null
          created_at?: string
          gallery_id: string
          id?: string
          month: string
          monthly_visits?: number | null
          source?: string
        }
        Update: {
          avg_duration_seconds?: number | null
          bounce_rate?: number | null
          created_at?: string
          gallery_id?: string
          id?: string
          month?: string
          monthly_visits?: number | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "competitor_traffic_gallery_id_fkey"
            columns: ["gallery_id"]
            isOneToOne: false
            referencedRelation: "competitor_galleries"
            referencedColumns: ["id"]
          },
        ]
      }
      concierge_leads: {
        Row: {
          city: string | null
          country: string | null
          created_at: string
          first_message: string | null
          id: string
          intent: string | null
          name: string | null
          notified_at: string | null
          path: string | null
          qualified_score: number
          referrer: string | null
          session_id: string
          signals: NonNullable<Json>
          surface: string
          updated_at: string
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          country?: string | null
          created_at?: string
          first_message?: string | null
          id?: string
          intent?: string | null
          name?: string | null
          notified_at?: string | null
          path?: string | null
          qualified_score?: number
          referrer?: string | null
          session_id: string
          signals?: NonNullable<Json>
          surface: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          city?: string | null
          country?: string | null
          created_at?: string
          first_message?: string | null
          id?: string
          intent?: string | null
          name?: string | null
          notified_at?: string | null
          path?: string | null
          qualified_score?: number
          referrer?: string | null
          session_id?: string
          signals?: NonNullable<Json>
          surface?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      concierge_rag_traces: {
        Row: {
          context_text: string | null
          created_at: string
          id: string
          match_count: number
          matches: NonNullable<Json>
          query: string
          top_similarity: number | null
          used_in_answer: boolean
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          context_text?: string | null
          created_at?: string
          id?: string
          match_count?: number
          matches?: NonNullable<Json>
          query: string
          top_similarity?: number | null
          used_in_answer?: boolean
          user_id?: string | null
        }
        Update: {
          context_text?: string | null
          created_at?: string
          id?: string
          match_count?: number
          matches?: NonNullable<Json>
          query?: string
          top_similarity?: number | null
          used_in_answer?: boolean
          user_id?: string | null
        }
        Relationships: []
      }
      concierge_rate_limits: {
        Row: {
          count: number
          key: string
          reset_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          key: string
          reset_at: string
          updated_at?: string
        }
        Update: {
          count?: number
          key?: string
          reset_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      concierge_roster_embeddings: {
        Row: {
          created_at: string
          embedding: string
          id: string
          model_version: string
          name: string
          specialty: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          embedding: string
          id?: string
          model_version?: string
          name: string
          specialty?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          embedding?: string
          id?: string
          model_version?: string
          name?: string
          specialty?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      concierge_sessions: {
        Row: {
          created_at: string
          last_active_at: string
          timeline: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          last_active_at?: string
          timeline?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          last_active_at?: string
          timeline?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      concierge_stream_frames: {
        Row: {
          chunk: string
          created_at: string
          seq: number
          stream_id: string
        }
        ComputedFields: never
        Insert: {
          chunk: string
          created_at?: string
          seq: number
          stream_id: string
        }
        Update: {
          chunk?: string
          created_at?: string
          seq?: number
          stream_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "concierge_stream_frames_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "concierge_stream_sessions"
            referencedColumns: ["stream_id"]
          },
        ]
      }
      concierge_stream_sessions: {
        Row: {
          completed_at: string | null
          created_at: string
          request_id: string | null
          status: string
          stream_id: string
          surface: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          request_id?: string | null
          status?: string
          stream_id: string
          surface?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          request_id?: string | null
          status?: string
          stream_id?: string
          surface?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      concierge_threads: {
        Row: {
          created_at: string
          id: string
          last_active_at: string
          project_id: string | null
          timeline: NonNullable<Json>
          title: string
          updated_at: string
          user_id: string
          workspace: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_active_at?: string
          project_id?: string | null
          timeline?: NonNullable<Json>
          title?: string
          updated_at?: string
          user_id: string
          workspace?: boolean
        }
        Update: {
          created_at?: string
          id?: string
          last_active_at?: string
          project_id?: string | null
          timeline?: NonNullable<Json>
          title?: string
          updated_at?: string
          user_id?: string
          workspace?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "concierge_threads_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_audit_log: {
        Row: {
          created_at: string
          decided_at: string
          id: string
          ip_hash: string | null
          method: string
          path: string | null
          policy_version: string
          scope_analytics: boolean
          scope_functional: boolean
          scope_marketing: boolean
          scope_necessary: boolean
          subject_hash: string
          surface: string | null
          user_agent_hash: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at: string
          id?: string
          ip_hash?: string | null
          method: string
          path?: string | null
          policy_version: string
          scope_analytics?: boolean
          scope_functional?: boolean
          scope_marketing?: boolean
          scope_necessary?: boolean
          subject_hash: string
          surface?: string | null
          user_agent_hash?: string | null
        }
        Update: {
          created_at?: string
          decided_at?: string
          id?: string
          ip_hash?: string | null
          method?: string
          path?: string | null
          policy_version?: string
          scope_analytics?: boolean
          scope_functional?: boolean
          scope_marketing?: boolean
          scope_necessary?: boolean
          subject_hash?: string
          surface?: string | null
          user_agent_hash?: string | null
        }
        Relationships: []
      }
      content_audit_log: {
        Row: {
          changed_by: string | null
          created_at: string
          id: string
          new_data: Json | null
          old_data: Json | null
          operation: string
          record_id: string
          table_name: string
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          operation: string
          record_id: string
          table_name: string
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          operation?: string
          record_id?: string
          table_name?: string
        }
        Relationships: []
      }
      cpd_attendance: {
        Row: {
          attended: boolean
          attended_at: string | null
          event_id: string
          id: string
          registered_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attended?: boolean
          attended_at?: string | null
          event_id: string
          id?: string
          registered_at?: string
          user_id: string
        }
        Update: {
          attended?: boolean
          attended_at?: string | null
          event_id?: string
          id?: string
          registered_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cpd_attendance_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "cpd_events"
            referencedColumns: ["id"]
          },
        ]
      }
      cpd_events: {
        Row: {
          brand_name: string | null
          created_at: string
          date: string | null
          description: string | null
          duration_minutes: number | null
          event_type: string
          id: string
          is_published: boolean
          location: string | null
          max_attendees: number | null
          presenter: string | null
          thumbnail_url: string | null
          title: string
          updated_at: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          brand_name?: string | null
          created_at?: string
          date?: string | null
          description?: string | null
          duration_minutes?: number | null
          event_type?: string
          id?: string
          is_published?: boolean
          location?: string | null
          max_attendees?: number | null
          presenter?: string | null
          thumbnail_url?: string | null
          title: string
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          brand_name?: string | null
          created_at?: string
          date?: string | null
          description?: string | null
          duration_minutes?: number | null
          event_type?: string
          id?: string
          is_published?: boolean
          location?: string | null
          max_attendees?: number | null
          presenter?: string | null
          thumbnail_url?: string | null
          title?: string
          updated_at?: string
          video_url?: string | null
        }
        Relationships: []
      }
      cron_http_call_log: {
        Row: {
          created_at: string
          jobname: string
          request_id: number
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          jobname: string
          request_id: number
          url: string
        }
        Update: {
          created_at?: string
          jobname?: string
          request_id?: number
          url?: string
        }
        Relationships: []
      }
      curated_drops: {
        Row: {
          created_at: string
          description: string | null
          featured_products: string[]
          hero_image_url: string | null
          id: string
          is_active: boolean
          sort_order: number
          target_region: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          featured_products?: string[]
          hero_image_url?: string | null
          id?: string
          is_active?: boolean
          sort_order?: number
          target_region?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          featured_products?: string[]
          hero_image_url?: string | null
          id?: string
          is_active?: boolean
          sort_order?: number
          target_region?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      curated_pairing_history: {
        Row: {
          action: string
          actor_email: string | null
          actor_id: string | null
          actor_name: string
          after_values: Json | null
          batch_id: string | null
          before_values: Json | null
          created_at: string
          file_name: string | null
          id: string
          imported_count: number | null
          rule_id: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email?: string | null
          actor_id?: string | null
          actor_name: string
          after_values?: Json | null
          batch_id?: string | null
          before_values?: Json | null
          created_at?: string
          file_name?: string | null
          id?: string
          imported_count?: number | null
          rule_id?: string | null
          source: string
        }
        Update: {
          action?: string
          actor_email?: string | null
          actor_id?: string | null
          actor_name?: string
          after_values?: Json | null
          batch_id?: string | null
          before_values?: Json | null
          created_at?: string
          file_name?: string | null
          id?: string
          imported_count?: number | null
          rule_id?: string | null
          source?: string
        }
        Relationships: []
      }
      curated_pairing_rules: {
        Row: {
          enabled: boolean
          finish_currency: string
          finish_media: NonNullable<Json>
          finish_options: NonNullable<Json>
          id: string
          preferred_pick_id: string | null
          sort_order: number
          source_category: string
          target_category: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          finish_currency?: string
          finish_media?: NonNullable<Json>
          finish_options?: NonNullable<Json>
          id?: string
          preferred_pick_id?: string | null
          sort_order?: number
          source_category: string
          target_category: string
        }
        Update: {
          enabled?: boolean
          finish_currency?: string
          finish_media?: NonNullable<Json>
          finish_options?: NonNullable<Json>
          id?: string
          preferred_pick_id?: string | null
          sort_order?: number
          source_category?: string
          target_category?: string
        }
        Relationships: [
          {
            foreignKeyName: "curated_pairing_rules_preferred_pick_id_fkey"
            columns: ["preferred_pick_id"]
            isOneToOne: false
            referencedRelation: "curator_pick_slug_audit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "curated_pairing_rules_preferred_pick_id_fkey"
            columns: ["preferred_pick_id"]
            isOneToOne: false
            referencedRelation: "designer_curator_picks"
            referencedColumns: ["id"]
          },
        ]
      }
      curation_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          role: string
          route: string | null
          thread_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          id?: string
          role?: string
          route?: string | null
          thread_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          role?: string
          route?: string | null
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "curation_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "curation_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      curation_threads: {
        Row: {
          created_at: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      currency_rates: {
        Row: {
          base_currency: string
          created_at: string
          id: string
          last_updated_at: string
          rate: number
          rate_date: string | null
          source: string
          target_currency: string
        }
        ComputedFields: never
        Insert: {
          base_currency: string
          created_at?: string
          id?: string
          last_updated_at?: string
          rate: number
          rate_date?: string | null
          source?: string
          target_currency: string
        }
        Update: {
          base_currency?: string
          created_at?: string
          id?: string
          last_updated_at?: string
          rate?: number
          rate_date?: string | null
          source?: string
          target_currency?: string
        }
        Relationships: []
      }
      custom_inquiries: {
        Row: {
          company: string | null
          created_at: string
          designer_name: string | null
          email: string
          id: string
          name: string
          page_url: string | null
          product_id: string | null
          product_title: string | null
          requirements: string
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          created_at?: string
          designer_name?: string | null
          email: string
          id?: string
          name: string
          page_url?: string | null
          product_id?: string | null
          product_title?: string | null
          requirements: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          company?: string | null
          created_at?: string
          designer_name?: string | null
          email?: string
          id?: string
          name?: string
          page_url?: string | null
          product_id?: string | null
          product_title?: string | null
          requirements?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      customer_saved_collections: {
        Row: {
          assignments: NonNullable<Json>
          favorites: NonNullable<Json>
          folders: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assignments?: NonNullable<Json>
          favorites?: NonNullable<Json>
          folders?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          assignments?: NonNullable<Json>
          favorites?: NonNullable<Json>
          folders?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_saved_collections_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      data_subject_requests: {
        Row: {
          admin_notes: string | null
          created_at: string
          details: string | null
          due_at: string
          email: string
          erased_tables: Json | null
          export_storage_path: string | null
          fulfilled_at: string | null
          fulfilled_by: string | null
          id: string
          ip_hash: string | null
          request_type: string
          requested_at: string
          status: string
          updated_at: string
          user_id: string | null
          verification_token_hash: string | null
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          created_at?: string
          details?: string | null
          due_at?: string
          email: string
          erased_tables?: Json | null
          export_storage_path?: string | null
          fulfilled_at?: string | null
          fulfilled_by?: string | null
          id?: string
          ip_hash?: string | null
          request_type: string
          requested_at?: string
          status?: string
          updated_at?: string
          user_id?: string | null
          verification_token_hash?: string | null
          verified_at?: string | null
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          details?: string | null
          due_at?: string
          email?: string
          erased_tables?: Json | null
          export_storage_path?: string | null
          fulfilled_at?: string | null
          fulfilled_by?: string | null
          id?: string
          ip_hash?: string | null
          request_type?: string
          requested_at?: string
          status?: string
          updated_at?: string
          user_id?: string | null
          verification_token_hash?: string | null
          verified_at?: string | null
        }
        Relationships: []
      }
      descriptor_taxonomy: {
        Row: {
          category: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          slug: string
          sort_order: number
          synonyms: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
          synonyms?: string[]
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
          synonyms?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      design_note_research_drafts: {
        Row: {
          colour: string | null
          created_at: string
          designer_name: string
          form: string | null
          function: string | null
          id: string
          pick_id: string
          product_title: string
          review_status: string
          reviewer_notes: string | null
          sources: NonNullable<Json>
          texture: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          colour?: string | null
          created_at?: string
          designer_name?: string
          form?: string | null
          function?: string | null
          id?: string
          pick_id: string
          product_title?: string
          review_status?: string
          reviewer_notes?: string | null
          sources?: NonNullable<Json>
          texture?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          colour?: string | null
          created_at?: string
          designer_name?: string
          form?: string | null
          function?: string | null
          id?: string
          pick_id?: string
          product_title?: string
          review_status?: string
          reviewer_notes?: string | null
          sources?: NonNullable<Json>
          texture?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      designer_content_fr: {
        Row: {
          biography: string
          designer_id: string
          notable_works: string
          philosophy: string
          source_hash: string
          specialty: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          biography?: string
          designer_id: string
          notable_works?: string
          philosophy?: string
          source_hash: string
          specialty?: string
          updated_at?: string
        }
        Update: {
          biography?: string
          designer_id?: string
          notable_works?: string
          philosophy?: string
          source_hash?: string
          specialty?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "designer_content_fr_designer_id_fkey"
            columns: ["designer_id"]
            isOneToOne: true
            referencedRelation: "designers"
            referencedColumns: ["id"]
          },
        ]
      }
      designer_content_translations: {
        Row: {
          biography: string | null
          created_at: string
          designer_id: string
          locale: string
          notable_works: string | null
          philosophy: string | null
          source_hash: string
          specialty: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          biography?: string | null
          created_at?: string
          designer_id: string
          locale: string
          notable_works?: string | null
          philosophy?: string | null
          source_hash: string
          specialty?: string | null
          updated_at?: string
        }
        Update: {
          biography?: string | null
          created_at?: string
          designer_id?: string
          locale?: string
          notable_works?: string | null
          philosophy?: string | null
          source_hash?: string
          specialty?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "designer_content_translations_designer_id_fkey"
            columns: ["designer_id"]
            isOneToOne: false
            referencedRelation: "designers"
            referencedColumns: ["id"]
          },
        ]
      }
      designer_curator_picks: {
        Row: {
          allocation_unit_cap: number
          allow_com_col: boolean
          available_stock_units: number | null
          base_axis_label: string | null
          category: string | null
          com_meters: number | null
          crate_specs: NonNullable<Json>
          crated_depth_mm: number | null
          crated_height_mm: number | null
          crated_width_mm: number | null
          created_at: string
          currency: string
          default_ship_mode: string | null
          default_variant_label: string | null
          depth_mm: number | null
          description: string | null
          designer_id: string
          dimensions: string | null
          duty_rate: number | null
          edition: string | null
          edition_number: string | null
          edition_signing: string | null
          embedded_at: string | null
          embedding: string | null
          embedding_source_hash: string | null
          fabric_size_label_a: string | null
          fabric_size_label_b: string | null
          gallery_captions: Json | null
          gallery_images: string[] | null
          height_mm: number | null
          hidden_in_studio: boolean
          hover_image_url: string | null
          hs_code: string | null
          hs_code_rules: NonNullable<Json>
          hs6_code: string | null
          id: string
          image_url: string
          is_allocation_restricted: boolean
          is_contract_grade: boolean
          is_hidden: boolean
          is_upholstered: boolean | null
          lead_time: string | null
          materials: string | null
          materials_description: string | null
          meta_description: string | null
          origin: string | null
          pack_carton_count: number | null
          pack_cbm: number | null
          pack_weight_kg: number | null
          pdf_filename: string | null
          pdf_url: string | null
          pdf_urls: Json | null
          photo_credit: string | null
          pickup_address: string | null
          pickup_country: string | null
          pickup_postcode: string | null
          price_per_sqm_cents: number | null
          price_prefix: string | null
          requires_white_glove: boolean | null
          seat_height_mm: number | null
          size_variants: Json | null
          slug: string | null
          sort_order: number
          style_tags: string[]
          subcategory: string | null
          subtitle: string | null
          tags: string[] | null
          title: string
          top_axis_label: string | null
          trade_only: boolean
          trade_price_cents: number | null
          variant_image_map: Json | null
          variant_placeholder: string | null
          weight_kg: number | null
          width_mm: number | null
          wood_label_override: string | null
        }
        ComputedFields: never
        Insert: {
          allocation_unit_cap?: number
          allow_com_col?: boolean
          available_stock_units?: number | null
          base_axis_label?: string | null
          category?: string | null
          com_meters?: number | null
          crate_specs?: NonNullable<Json>
          crated_depth_mm?: number | null
          crated_height_mm?: number | null
          crated_width_mm?: number | null
          created_at?: string
          currency?: string
          default_ship_mode?: string | null
          default_variant_label?: string | null
          depth_mm?: number | null
          description?: string | null
          designer_id: string
          dimensions?: string | null
          duty_rate?: number | null
          edition?: string | null
          edition_number?: string | null
          edition_signing?: string | null
          embedded_at?: string | null
          embedding?: string | null
          embedding_source_hash?: string | null
          fabric_size_label_a?: string | null
          fabric_size_label_b?: string | null
          gallery_captions?: Json | null
          gallery_images?: string[] | null
          height_mm?: number | null
          hidden_in_studio?: boolean
          hover_image_url?: string | null
          hs_code?: string | null
          hs_code_rules?: NonNullable<Json>
          hs6_code?: string | null
          id?: string
          image_url?: string
          is_allocation_restricted?: boolean
          is_contract_grade?: boolean
          is_hidden?: boolean
          is_upholstered?: boolean | null
          lead_time?: string | null
          materials?: string | null
          materials_description?: string | null
          meta_description?: string | null
          origin?: string | null
          pack_carton_count?: number | null
          pack_cbm?: number | null
          pack_weight_kg?: number | null
          pdf_filename?: string | null
          pdf_url?: string | null
          pdf_urls?: Json | null
          photo_credit?: string | null
          pickup_address?: string | null
          pickup_country?: string | null
          pickup_postcode?: string | null
          price_per_sqm_cents?: number | null
          price_prefix?: string | null
          requires_white_glove?: boolean | null
          seat_height_mm?: number | null
          size_variants?: Json | null
          slug?: string | null
          sort_order?: number
          style_tags?: string[]
          subcategory?: string | null
          subtitle?: string | null
          tags?: string[] | null
          title?: string
          top_axis_label?: string | null
          trade_only?: boolean
          trade_price_cents?: number | null
          variant_image_map?: Json | null
          variant_placeholder?: string | null
          weight_kg?: number | null
          width_mm?: number | null
          wood_label_override?: string | null
        }
        Update: {
          allocation_unit_cap?: number
          allow_com_col?: boolean
          available_stock_units?: number | null
          base_axis_label?: string | null
          category?: string | null
          com_meters?: number | null
          crate_specs?: NonNullable<Json>
          crated_depth_mm?: number | null
          crated_height_mm?: number | null
          crated_width_mm?: number | null
          created_at?: string
          currency?: string
          default_ship_mode?: string | null
          default_variant_label?: string | null
          depth_mm?: number | null
          description?: string | null
          designer_id?: string
          dimensions?: string | null
          duty_rate?: number | null
          edition?: string | null
          edition_number?: string | null
          edition_signing?: string | null
          embedded_at?: string | null
          embedding?: string | null
          embedding_source_hash?: string | null
          fabric_size_label_a?: string | null
          fabric_size_label_b?: string | null
          gallery_captions?: Json | null
          gallery_images?: string[] | null
          height_mm?: number | null
          hidden_in_studio?: boolean
          hover_image_url?: string | null
          hs_code?: string | null
          hs_code_rules?: NonNullable<Json>
          hs6_code?: string | null
          id?: string
          image_url?: string
          is_allocation_restricted?: boolean
          is_contract_grade?: boolean
          is_hidden?: boolean
          is_upholstered?: boolean | null
          lead_time?: string | null
          materials?: string | null
          materials_description?: string | null
          meta_description?: string | null
          origin?: string | null
          pack_carton_count?: number | null
          pack_cbm?: number | null
          pack_weight_kg?: number | null
          pdf_filename?: string | null
          pdf_url?: string | null
          pdf_urls?: Json | null
          photo_credit?: string | null
          pickup_address?: string | null
          pickup_country?: string | null
          pickup_postcode?: string | null
          price_per_sqm_cents?: number | null
          price_prefix?: string | null
          requires_white_glove?: boolean | null
          seat_height_mm?: number | null
          size_variants?: Json | null
          slug?: string | null
          sort_order?: number
          style_tags?: string[]
          subcategory?: string | null
          subtitle?: string | null
          tags?: string[] | null
          title?: string
          top_axis_label?: string | null
          trade_only?: boolean
          trade_price_cents?: number | null
          variant_image_map?: Json | null
          variant_placeholder?: string | null
          weight_kg?: number | null
          width_mm?: number | null
          wood_label_override?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "designer_curator_picks_designer_id_fkey"
            columns: ["designer_id"]
            isOneToOne: false
            referencedRelation: "designers"
            referencedColumns: ["id"]
          },
        ]
      }
      designer_curator_picks_public: {
        Row: {
          allow_com_col: boolean
          base_axis_label: string | null
          category: string | null
          created_at: string | null
          currency: string | null
          default_ship_mode: string | null
          default_variant_label: string | null
          description: string | null
          designer_id: string | null
          dimensions: string | null
          edition: string | null
          edition_number: string | null
          edition_signing: string | null
          gallery_captions: Json | null
          gallery_images: string[] | null
          hover_image_url: string | null
          id: string
          image_url: string | null
          is_hidden: boolean | null
          is_upholstered: boolean | null
          lead_time: string | null
          materials: string | null
          materials_description: string | null
          meta_description: string | null
          origin: string | null
          pdf_filename: string | null
          pdf_url: string | null
          pdf_urls: Json | null
          photo_credit: string | null
          price_prefix: string | null
          size_variants: Json | null
          slug: string | null
          sort_order: number | null
          subcategory: string | null
          subtitle: string | null
          tags: string[] | null
          title: string | null
          top_axis_label: string | null
          variant_image_map: Json | null
          variant_placeholder: string | null
          wood_label_override: string | null
        }
        ComputedFields: never
        Insert: {
          allow_com_col?: boolean
          base_axis_label?: string | null
          category?: string | null
          created_at?: string | null
          currency?: string | null
          default_ship_mode?: string | null
          default_variant_label?: string | null
          description?: string | null
          designer_id?: string | null
          dimensions?: string | null
          edition?: string | null
          edition_number?: string | null
          edition_signing?: string | null
          gallery_captions?: Json | null
          gallery_images?: string[] | null
          hover_image_url?: string | null
          id: string
          image_url?: string | null
          is_hidden?: boolean | null
          is_upholstered?: boolean | null
          lead_time?: string | null
          materials?: string | null
          materials_description?: string | null
          meta_description?: string | null
          origin?: string | null
          pdf_filename?: string | null
          pdf_url?: string | null
          pdf_urls?: Json | null
          photo_credit?: string | null
          price_prefix?: string | null
          size_variants?: Json | null
          slug?: string | null
          sort_order?: number | null
          subcategory?: string | null
          subtitle?: string | null
          tags?: string[] | null
          title?: string | null
          top_axis_label?: string | null
          variant_image_map?: Json | null
          variant_placeholder?: string | null
          wood_label_override?: string | null
        }
        Update: {
          allow_com_col?: boolean
          base_axis_label?: string | null
          category?: string | null
          created_at?: string | null
          currency?: string | null
          default_ship_mode?: string | null
          default_variant_label?: string | null
          description?: string | null
          designer_id?: string | null
          dimensions?: string | null
          edition?: string | null
          edition_number?: string | null
          edition_signing?: string | null
          gallery_captions?: Json | null
          gallery_images?: string[] | null
          hover_image_url?: string | null
          id?: string
          image_url?: string | null
          is_hidden?: boolean | null
          is_upholstered?: boolean | null
          lead_time?: string | null
          materials?: string | null
          materials_description?: string | null
          meta_description?: string | null
          origin?: string | null
          pdf_filename?: string | null
          pdf_url?: string | null
          pdf_urls?: Json | null
          photo_credit?: string | null
          price_prefix?: string | null
          size_variants?: Json | null
          slug?: string | null
          sort_order?: number | null
          subcategory?: string | null
          subtitle?: string | null
          tags?: string[] | null
          title?: string | null
          top_axis_label?: string | null
          variant_image_map?: Json | null
          variant_placeholder?: string | null
          wood_label_override?: string | null
        }
        Relationships: []
      }
      designer_heritage_slides: {
        Row: {
          caption: string | null
          created_at: string
          designer_id: string
          id: string
          image_url: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          created_at?: string
          designer_id: string
          id?: string
          image_url: string
          sort_order?: number
        }
        Update: {
          caption?: string | null
          created_at?: string
          designer_id?: string
          id?: string
          image_url?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "designer_heritage_slides_designer_id_fkey"
            columns: ["designer_id"]
            isOneToOne: false
            referencedRelation: "designers"
            referencedColumns: ["id"]
          },
        ]
      }
      designer_instagram_posts: {
        Row: {
          caption: string | null
          created_at: string
          designer_id: string
          hidden: boolean
          id: string
          image_url: string | null
          post_url: string
          posted_at: string | null
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          created_at?: string
          designer_id: string
          hidden?: boolean
          id?: string
          image_url?: string | null
          post_url: string
          posted_at?: string | null
          sort_order?: number
        }
        Update: {
          caption?: string | null
          created_at?: string
          designer_id?: string
          hidden?: boolean
          id?: string
          image_url?: string | null
          post_url?: string
          posted_at?: string | null
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "designer_instagram_posts_designer_id_fkey"
            columns: ["designer_id"]
            isOneToOne: false
            referencedRelation: "designers"
            referencedColumns: ["id"]
          },
        ]
      }
      designer_payouts: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          commission_rate_pct: number
          created_at: string
          currency: string
          designer_id: string | null
          designer_name: string | null
          designer_net_payout: number
          discount_absorbed_by: string
          gross_amount: number
          id: string
          line_item_id: string | null
          notes: string | null
          order_id: string | null
          paid_at: string | null
          payout_status: string
          platform_fee: number
          stripe_fee_cents: number
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          trade_discount_applied: number
          trade_program_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          commission_rate_pct?: number
          created_at?: string
          currency?: string
          designer_id?: string | null
          designer_name?: string | null
          designer_net_payout?: number
          discount_absorbed_by?: string
          gross_amount?: number
          id?: string
          line_item_id?: string | null
          notes?: string | null
          order_id?: string | null
          paid_at?: string | null
          payout_status?: string
          platform_fee?: number
          stripe_fee_cents?: number
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          trade_discount_applied?: number
          trade_program_id?: string | null
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          commission_rate_pct?: number
          created_at?: string
          currency?: string
          designer_id?: string | null
          designer_name?: string | null
          designer_net_payout?: number
          discount_absorbed_by?: string
          gross_amount?: number
          id?: string
          line_item_id?: string | null
          notes?: string | null
          order_id?: string | null
          paid_at?: string | null
          payout_status?: string
          platform_fee?: number
          stripe_fee_cents?: number
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          trade_discount_applied?: number
          trade_program_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      designer_purchase_orders: {
        Row: {
          ack_token: string
          acknowledged_at: string | null
          acknowledgment_token: string
          created_at: string
          currency: string
          designer_email: string | null
          designer_id: string | null
          designer_name: string | null
          dispatched_at: string | null
          document_path: string | null
          email_error: string | null
          email_status: string
          escalation_count: number
          id: string
          last_escalated_at: string | null
          line_count: number
          order_id: string | null
          po_number: string
          requires_manual_followup: boolean
          stripe_session_id: string | null
          total_purchase_cost_cogs: number
          total_retail_rrp: number
          updated_at: string
          wholesale_contract_tier: string | null
        }
        ComputedFields: never
        Insert: {
          ack_token?: string
          acknowledged_at?: string | null
          acknowledgment_token?: string
          created_at?: string
          currency?: string
          designer_email?: string | null
          designer_id?: string | null
          designer_name?: string | null
          dispatched_at?: string | null
          document_path?: string | null
          email_error?: string | null
          email_status?: string
          escalation_count?: number
          id?: string
          last_escalated_at?: string | null
          line_count?: number
          order_id?: string | null
          po_number: string
          requires_manual_followup?: boolean
          stripe_session_id?: string | null
          total_purchase_cost_cogs?: number
          total_retail_rrp?: number
          updated_at?: string
          wholesale_contract_tier?: string | null
        }
        Update: {
          ack_token?: string
          acknowledged_at?: string | null
          acknowledgment_token?: string
          created_at?: string
          currency?: string
          designer_email?: string | null
          designer_id?: string | null
          designer_name?: string | null
          dispatched_at?: string | null
          document_path?: string | null
          email_error?: string | null
          email_status?: string
          escalation_count?: number
          id?: string
          last_escalated_at?: string | null
          line_count?: number
          order_id?: string | null
          po_number?: string
          requires_manual_followup?: boolean
          stripe_session_id?: string | null
          total_purchase_cost_cogs?: number
          total_retail_rrp?: number
          updated_at?: string
          wholesale_contract_tier?: string | null
        }
        Relationships: []
      }
      designers: {
        Row: {
          additional_founders: string[]
          biography: string
          biography_images: string[] | null
          collab_brands: string[]
          commission_rate_pct: number | null
          country: string | null
          created_at: string
          display_name: string | null
          era: string | null
          facets_updated_at: string | null
          founder: string | null
          fulfillment_email: string | null
          hero_image_position: string | null
          hero_image_url: string | null
          hero_photo_credit: string | null
          id: string
          image_url: string
          instagram_handle: string | null
          instagram_handle_2: string | null
          is_independent: boolean
          is_published: boolean
          links: Json | null
          logo_url: string | null
          max_trade_discount: number | null
          name: string
          new_in_order: number | null
          notable_works: string
          parent_badge_label: string | null
          philosophy: string
          slug: string
          sort_order: number
          source: string
          specialty: string
          subtitle_is_designer: boolean
          trade_discount_absorption: string
          trade_only: boolean
          updated_at: string
          wholesale_contract_tier: string | null
          wholesale_discount_pct: number | null
          wide_hero_image_url: string | null
        }
        ComputedFields: never
        Insert: {
          additional_founders?: string[]
          biography?: string
          biography_images?: string[] | null
          collab_brands?: string[]
          commission_rate_pct?: number | null
          country?: string | null
          created_at?: string
          display_name?: string | null
          era?: string | null
          facets_updated_at?: string | null
          founder?: string | null
          fulfillment_email?: string | null
          hero_image_position?: string | null
          hero_image_url?: string | null
          hero_photo_credit?: string | null
          id?: string
          image_url?: string
          instagram_handle?: string | null
          instagram_handle_2?: string | null
          is_independent?: boolean
          is_published?: boolean
          links?: Json | null
          logo_url?: string | null
          max_trade_discount?: number | null
          name: string
          new_in_order?: number | null
          notable_works?: string
          parent_badge_label?: string | null
          philosophy?: string
          slug: string
          sort_order?: number
          source?: string
          specialty?: string
          subtitle_is_designer?: boolean
          trade_discount_absorption?: string
          trade_only?: boolean
          updated_at?: string
          wholesale_contract_tier?: string | null
          wholesale_discount_pct?: number | null
          wide_hero_image_url?: string | null
        }
        Update: {
          additional_founders?: string[]
          biography?: string
          biography_images?: string[] | null
          collab_brands?: string[]
          commission_rate_pct?: number | null
          country?: string | null
          created_at?: string
          display_name?: string | null
          era?: string | null
          facets_updated_at?: string | null
          founder?: string | null
          fulfillment_email?: string | null
          hero_image_position?: string | null
          hero_image_url?: string | null
          hero_photo_credit?: string | null
          id?: string
          image_url?: string
          instagram_handle?: string | null
          instagram_handle_2?: string | null
          is_independent?: boolean
          is_published?: boolean
          links?: Json | null
          logo_url?: string | null
          max_trade_discount?: number | null
          name?: string
          new_in_order?: number | null
          notable_works?: string
          parent_badge_label?: string | null
          philosophy?: string
          slug?: string
          sort_order?: number
          source?: string
          specialty?: string
          subtitle_is_designer?: boolean
          trade_discount_absorption?: string
          trade_only?: boolean
          updated_at?: string
          wholesale_contract_tier?: string | null
          wholesale_discount_pct?: number | null
          wide_hero_image_url?: string | null
        }
        Relationships: []
      }
      developer_projects: {
        Row: {
          access_expires_at: string | null
          access_revoked_at: string | null
          access_token: string
          client_email: string | null
          created_at: string
          developer_logo_url: string | null
          developer_name: string
          hero_image_url: string | null
          id: string
          invited_emails: string[]
          project_id: string
          short_code: string | null
        }
        ComputedFields: never
        Insert: {
          access_expires_at?: string | null
          access_revoked_at?: string | null
          access_token?: string
          client_email?: string | null
          created_at?: string
          developer_logo_url?: string | null
          developer_name: string
          hero_image_url?: string | null
          id?: string
          invited_emails?: string[]
          project_id: string
          short_code?: string | null
        }
        Update: {
          access_expires_at?: string | null
          access_revoked_at?: string | null
          access_token?: string
          client_email?: string | null
          created_at?: string
          developer_logo_url?: string | null
          developer_name?: string
          hero_image_url?: string | null
          id?: string
          invited_emails?: string[]
          project_id?: string
          short_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "developer_projects_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      developer_render_crop_presets: {
        Row: {
          aspect: string
          center_x: number
          center_y: number
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
          zoom: number
        }
        ComputedFields: never
        Insert: {
          aspect: string
          center_x: number
          center_y: number
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          user_id?: string
          zoom: number
        }
        Update: {
          aspect?: string
          center_x?: number
          center_y?: number
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
          zoom?: number
        }
        Relationships: []
      }
      directory_activity_events: {
        Row: {
          designer_slug: string | null
          environment: string
          id: string
          kind: string
          letter: string | null
          modal_id: string | null
          occurred_at: string
          reason: string | null
          search_details: Json | null
          surface: string
        }
        ComputedFields: never
        Insert: {
          designer_slug?: string | null
          environment: string
          id: string
          kind: string
          letter?: string | null
          modal_id?: string | null
          occurred_at?: string
          reason?: string | null
          search_details?: Json | null
          surface: string
        }
        Update: {
          designer_slug?: string | null
          environment?: string
          id?: string
          kind?: string
          letter?: string | null
          modal_id?: string | null
          occurred_at?: string
          reason?: string | null
          search_details?: Json | null
          surface?: string
        }
        Relationships: []
      }
      document_downloads: {
        Row: {
          country: string
          created_at: string
          document_id: string | null
          document_label: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          country?: string
          created_at?: string
          document_id?: string | null
          document_label?: string
          id?: string
          user_id: string
        }
        Update: {
          country?: string
          created_at?: string
          document_id?: string | null
          document_label?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_downloads_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "trade_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      email_click_log: {
        Row: {
          clicked_at: string
          destination_url: string
          id: string
          ip_hash: string | null
          link_id: string
          recipient_email: string | null
          referer: string | null
          template_name: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          clicked_at?: string
          destination_url: string
          id?: string
          ip_hash?: string | null
          link_id: string
          recipient_email?: string | null
          referer?: string | null
          template_name: string
          user_agent?: string | null
        }
        Update: {
          clicked_at?: string
          destination_url?: string
          id?: string
          ip_hash?: string | null
          link_id?: string
          recipient_email?: string | null
          referer?: string | null
          template_name?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      email_portal_links: {
        Row: {
          click_count: number
          created_at: string
          first_clicked_at: string | null
          last_clicked_at: string | null
          recipient_email: string
          template_name: string
          token: string
        }
        ComputedFields: never
        Insert: {
          click_count?: number
          created_at?: string
          first_clicked_at?: string | null
          last_clicked_at?: string | null
          recipient_email: string
          template_name: string
          token?: string
        }
        Update: {
          click_count?: number
          created_at?: string
          first_clicked_at?: string | null
          last_clicked_at?: string | null
          recipient_email?: string
          template_name?: string
          token?: string
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      fabrics: {
        Row: {
          category: string | null
          created_at: string
          currency: string
          description: string | null
          id: string
          image_url: string | null
          is_active: boolean
          name: string
          price_per_lm_cents: number | null
          sort_order: number
          supplier: string | null
          tier: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          name: string
          price_per_lm_cents?: number | null
          sort_order?: number
          supplier?: string | null
          tier?: string | null
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          name?: string
          price_per_lm_cents?: number | null
          sort_order?: number
          supplier?: string | null
          tier?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      favorite_folder_items: {
        Row: {
          created_at: string
          favorite_id: string
          folder_id: string
          id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          favorite_id: string
          folder_id: string
          id?: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          favorite_id?: string
          folder_id?: string
          id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "favorite_folder_items_favorite_id_fkey"
            columns: ["favorite_id"]
            isOneToOne: false
            referencedRelation: "trade_favorites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorite_folder_items_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "favorite_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      favorite_folders: {
        Row: {
          cover_image_url: string | null
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cover_image_url?: string | null
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cover_image_url?: string | null
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      featured_studios: {
        Row: {
          bio: string | null
          contact_email: string | null
          country: string | null
          created_at: string
          disciplines: string[]
          founded_year: number | null
          gallery_images: string[] | null
          hero_image_url: string | null
          id: string
          instagram_handle: string | null
          is_featured: boolean
          is_published: boolean
          location: string | null
          logo_url: string | null
          name: string
          notable_projects: string | null
          owner_user_id: string | null
          project_types: string[]
          slug: string
          sort_order: number
          tagline: string | null
          team_size: string | null
          updated_at: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          contact_email?: string | null
          country?: string | null
          created_at?: string
          disciplines?: string[]
          founded_year?: number | null
          gallery_images?: string[] | null
          hero_image_url?: string | null
          id?: string
          instagram_handle?: string | null
          is_featured?: boolean
          is_published?: boolean
          location?: string | null
          logo_url?: string | null
          name: string
          notable_projects?: string | null
          owner_user_id?: string | null
          project_types?: string[]
          slug: string
          sort_order?: number
          tagline?: string | null
          team_size?: string | null
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          bio?: string | null
          contact_email?: string | null
          country?: string | null
          created_at?: string
          disciplines?: string[]
          founded_year?: number | null
          gallery_images?: string[] | null
          hero_image_url?: string | null
          id?: string
          instagram_handle?: string | null
          is_featured?: boolean
          is_published?: boolean
          location?: string | null
          logo_url?: string | null
          name?: string
          notable_projects?: string | null
          owner_user_id?: string | null
          project_types?: string[]
          slug?: string
          sort_order?: number
          tagline?: string | null
          team_size?: string | null
          updated_at?: string
          website_url?: string | null
        }
        Relationships: []
      }
      featured_studios_public: {
        Row: {
          bio: string | null
          country: string | null
          created_at: string | null
          disciplines: string[] | null
          founded_year: number | null
          gallery_images: string[] | null
          hero_image_url: string | null
          id: string
          instagram_handle: string | null
          is_featured: boolean | null
          is_published: boolean | null
          location: string | null
          logo_url: string | null
          name: string | null
          notable_projects: string | null
          project_types: string[] | null
          slug: string | null
          sort_order: number | null
          tagline: string | null
          team_size: string | null
          updated_at: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          country?: string | null
          created_at?: string | null
          disciplines?: string[] | null
          founded_year?: number | null
          gallery_images?: string[] | null
          hero_image_url?: string | null
          id: string
          instagram_handle?: string | null
          is_featured?: boolean | null
          is_published?: boolean | null
          location?: string | null
          logo_url?: string | null
          name?: string | null
          notable_projects?: string | null
          project_types?: string[] | null
          slug?: string | null
          sort_order?: number | null
          tagline?: string | null
          team_size?: string | null
          updated_at?: string | null
          website_url?: string | null
        }
        Update: {
          bio?: string | null
          country?: string | null
          created_at?: string | null
          disciplines?: string[] | null
          founded_year?: number | null
          gallery_images?: string[] | null
          hero_image_url?: string | null
          id?: string
          instagram_handle?: string | null
          is_featured?: boolean | null
          is_published?: boolean | null
          location?: string | null
          logo_url?: string | null
          name?: string | null
          notable_projects?: string | null
          project_types?: string[] | null
          slug?: string | null
          sort_order?: number | null
          tagline?: string | null
          team_size?: string | null
          updated_at?: string | null
          website_url?: string | null
        }
        Relationships: []
      }
      felix_usage_events: {
        Row: {
          created_at: string
          id: string
          mode: string
          page_path: string | null
          query: string
          result_count: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mode: string
          page_path?: string | null
          query: string
          result_count?: number
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          mode?: string
          page_path?: string | null
          query?: string
          result_count?: number
          user_id?: string | null
        }
        Relationships: []
      }
      ffe_entitlements: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          id: string
          paid_at: string | null
          status: string
          stripe_session_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string | null
          status?: string
          stripe_session_id?: string | null
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string | null
          status?: string
          stripe_session_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      finish_facet_overrides: {
        Row: {
          color: string | null
          finish: string | null
          finish_key: string
          finish_name: string
          material: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          finish?: string | null
          finish_key: string
          finish_name: string
          material?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          color?: string | null
          finish?: string | null
          finish_key?: string
          finish_name?: string
          material?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      funnel_card_payments: {
        Row: {
          amount_cents: number
          card_id: string
          card_stage: string | null
          created_at: string
          created_by: string | null
          currency: string
          expected_total_cents: number | null
          id: string
          label: string | null
          paid_at: string | null
          payer_email: string | null
          payment_kind: string
          quote_id: string | null
          status: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          card_id: string
          card_stage?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          expected_total_cents?: number | null
          id?: string
          label?: string | null
          paid_at?: string | null
          payer_email?: string | null
          payment_kind?: string
          quote_id?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
        }
        Update: {
          amount_cents?: number
          card_id?: string
          card_stage?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          expected_total_cents?: number | null
          id?: string
          label?: string | null
          paid_at?: string | null
          payer_email?: string | null
          payment_kind?: string
          quote_id?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
        }
        Relationships: []
      }
      funnel_reminder_log: {
        Row: {
          audience: string
          entity_id: string
          entity_type: string
          id: string
          recipient_email: string | null
          reminder_number: number
          resolved_at: string | null
          resolved_reason: string | null
          sent_at: string
          stage: string
          template_name: string | null
        }
        ComputedFields: never
        Insert: {
          audience?: string
          entity_id: string
          entity_type: string
          id?: string
          recipient_email?: string | null
          reminder_number?: number
          resolved_at?: string | null
          resolved_reason?: string | null
          sent_at?: string
          stage: string
          template_name?: string | null
        }
        Update: {
          audience?: string
          entity_id?: string
          entity_type?: string
          id?: string
          recipient_email?: string | null
          reminder_number?: number
          resolved_at?: string | null
          resolved_reason?: string | null
          sent_at?: string
          stage?: string
          template_name?: string | null
        }
        Relationships: []
      }
      funnel_reminder_pauses: {
        Row: {
          entity_id: string
          entity_type: string
          paused: boolean
          reason: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          entity_id: string
          entity_type: string
          paused?: boolean
          reason?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          entity_id?: string
          entity_type?: string
          paused?: boolean
          reason?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      furniture_packages: {
        Row: {
          allow_alternatives: boolean
          created_at: string
          currency: string
          description: string
          id: string
          lead_time_weeks: number | null
          moodboard_id: string
          package_price: number
          residence_layout_id: string
          sort_order: number
          tier_name: string
        }
        ComputedFields: never
        Insert: {
          allow_alternatives?: boolean
          created_at?: string
          currency?: string
          description?: string
          id?: string
          lead_time_weeks?: number | null
          moodboard_id: string
          package_price: number
          residence_layout_id: string
          sort_order?: number
          tier_name: string
        }
        Update: {
          allow_alternatives?: boolean
          created_at?: string
          currency?: string
          description?: string
          id?: string
          lead_time_weeks?: number | null
          moodboard_id?: string
          package_price?: number
          residence_layout_id?: string
          sort_order?: number
          tier_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "furniture_packages_moodboard_id_fkey"
            columns: ["moodboard_id"]
            isOneToOne: false
            referencedRelation: "client_boards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "furniture_packages_residence_layout_id_fkey"
            columns: ["residence_layout_id"]
            isOneToOne: false
            referencedRelation: "residence_layouts"
            referencedColumns: ["id"]
          },
        ]
      }
      gallery_hotspots: {
        Row: {
          created_at: string
          designer_id: string | null
          designer_name: string | null
          dimensions: string | null
          id: string
          image_identifier: string
          link_url: string | null
          mapped_pick_id: string | null
          materials: string | null
          product_image_url: string | null
          product_name: string
          x_percent: number
          y_percent: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          designer_id?: string | null
          designer_name?: string | null
          dimensions?: string | null
          id?: string
          image_identifier: string
          link_url?: string | null
          mapped_pick_id?: string | null
          materials?: string | null
          product_image_url?: string | null
          product_name: string
          x_percent: number
          y_percent: number
        }
        Update: {
          created_at?: string
          designer_id?: string | null
          designer_name?: string | null
          dimensions?: string | null
          id?: string
          image_identifier?: string
          link_url?: string | null
          mapped_pick_id?: string | null
          materials?: string | null
          product_image_url?: string | null
          product_name?: string
          x_percent?: number
          y_percent?: number
        }
        Relationships: [
          {
            foreignKeyName: "gallery_hotspots_designer_id_fkey"
            columns: ["designer_id"]
            isOneToOne: false
            referencedRelation: "designers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gallery_hotspots_mapped_pick_id_fkey"
            columns: ["mapped_pick_id"]
            isOneToOne: false
            referencedRelation: "curator_pick_slug_audit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gallery_hotspots_mapped_pick_id_fkey"
            columns: ["mapped_pick_id"]
            isOneToOne: false
            referencedRelation: "designer_curator_picks"
            referencedColumns: ["id"]
          },
        ]
      }
      guardrail_logs: {
        Row: {
          action: string
          created_at: string
          feature: string
          final_answer: string | null
          id: string
          invalid_names: string[]
          model: string | null
          query: string | null
          raw_answer: string | null
          tier: string | null
          user_id: string | null
          valid_names: string[]
        }
        ComputedFields: never
        Insert: {
          action?: string
          created_at?: string
          feature?: string
          final_answer?: string | null
          id?: string
          invalid_names?: string[]
          model?: string | null
          query?: string | null
          raw_answer?: string | null
          tier?: string | null
          user_id?: string | null
          valid_names?: string[]
        }
        Update: {
          action?: string
          created_at?: string
          feature?: string
          final_answer?: string | null
          id?: string
          invalid_names?: string[]
          model?: string | null
          query?: string | null
          raw_answer?: string | null
          tier?: string | null
          user_id?: string | null
          valid_names?: string[]
        }
        Relationships: []
      }
      guest_inquiries: {
        Row: {
          bridged_brief_id: string | null
          contact_captured_at: string | null
          contact_email: string | null
          contact_whatsapp: string | null
          created_at: string
          guest_key: string
          id: string
          invited_name: string | null
          lang: string
          messages: NonNullable<Json>
          portal_session_hint: string | null
          processed_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          bridged_brief_id?: string | null
          contact_captured_at?: string | null
          contact_email?: string | null
          contact_whatsapp?: string | null
          created_at?: string
          guest_key: string
          id?: string
          invited_name?: string | null
          lang?: string
          messages: NonNullable<Json>
          portal_session_hint?: string | null
          processed_at?: string | null
          status?: string
        }
        Update: {
          bridged_brief_id?: string | null
          contact_captured_at?: string | null
          contact_email?: string | null
          contact_whatsapp?: string | null
          created_at?: string
          guest_key?: string
          id?: string
          invited_name?: string | null
          lang?: string
          messages?: NonNullable<Json>
          portal_session_hint?: string | null
          processed_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_inquiries_bridged_brief_id_fkey"
            columns: ["bridged_brief_id"]
            isOneToOne: false
            referencedRelation: "cn_director_briefs"
            referencedColumns: ["id"]
          },
        ]
      }
      guide_views: {
        Row: {
          created_at: string
          id: string
          slug: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          slug: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          slug?: string
          user_id?: string | null
        }
        Relationships: []
      }
      hotspot_slot_rules: {
        Row: {
          allow_finish_customization: boolean | null
          board_item_id: string | null
          category_role_override: string | null
          depth_m_override: number | null
          furniture_package_id: string | null
          height_m_override: number | null
          id: string
          is_swappable: boolean | null
          max_price_delta_pct: number | null
          pinned_alternative_ids: string[] | null
          project_studio_item_id: string | null
          selection_mode: string | null
          width_m_override: number | null
        }
        ComputedFields: never
        Insert: {
          allow_finish_customization?: boolean | null
          board_item_id?: string | null
          category_role_override?: string | null
          depth_m_override?: number | null
          furniture_package_id?: string | null
          height_m_override?: number | null
          id?: string
          is_swappable?: boolean | null
          max_price_delta_pct?: number | null
          pinned_alternative_ids?: string[] | null
          project_studio_item_id?: string | null
          selection_mode?: string | null
          width_m_override?: number | null
        }
        Update: {
          allow_finish_customization?: boolean | null
          board_item_id?: string | null
          category_role_override?: string | null
          depth_m_override?: number | null
          furniture_package_id?: string | null
          height_m_override?: number | null
          id?: string
          is_swappable?: boolean | null
          max_price_delta_pct?: number | null
          pinned_alternative_ids?: string[] | null
          project_studio_item_id?: string | null
          selection_mode?: string | null
          width_m_override?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "hotspot_slot_rules_board_item_id_fkey"
            columns: ["board_item_id"]
            isOneToOne: false
            referencedRelation: "client_board_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hotspot_slot_rules_furniture_package_id_fkey"
            columns: ["furniture_package_id"]
            isOneToOne: false
            referencedRelation: "furniture_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hotspot_slot_rules_project_studio_item_id_fkey"
            columns: ["project_studio_item_id"]
            isOneToOne: false
            referencedRelation: "project_studio_items"
            referencedColumns: ["id"]
          },
        ]
      }
      ingestion_job_state: {
        Row: {
          created_at: string
          id: boolean
          is_paused: boolean
          last_error: string | null
          last_run_at: string | null
          lease_owner: string | null
          lease_until: string | null
          pause_reason: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: boolean
          is_paused?: boolean
          last_error?: string | null
          last_run_at?: string | null
          lease_owner?: string | null
          lease_until?: string | null
          pause_reason?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: boolean
          is_paused?: boolean
          last_error?: string | null
          last_run_at?: string | null
          lease_owner?: string | null
          lease_until?: string | null
          pause_reason?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      ingestion_queue: {
        Row: {
          attempts: number
          created_at: string
          error_message: string | null
          id: string
          processed_at: string | null
          product_id: string | null
          raw_data: NonNullable<Json>
          source_url: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          error_message?: string | null
          id?: string
          processed_at?: string | null
          product_id?: string | null
          raw_data?: NonNullable<Json>
          source_url: string
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          error_message?: string | null
          id?: string
          processed_at?: string | null
          product_id?: string | null
          raw_data?: NonNullable<Json>
          source_url?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      inquiries: {
        Row: {
          admin_notes: string | null
          assigned_admin_id: string | null
          assigned_at: string | null
          attachment_path: string | null
          company: string | null
          concierge_lead_id: string | null
          created_at: string
          designer_name: string | null
          email: string
          id: string
          ip_address: string | null
          linked_quote_id: string | null
          message: string
          name: string
          phone: string | null
          product_id: string | null
          product_name: string | null
          product_slug: string | null
          selected_finish: string | null
          source: string | null
          status: string
          status_changed_at: string | null
          subject: string | null
          updated_at: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          assigned_admin_id?: string | null
          assigned_at?: string | null
          attachment_path?: string | null
          company?: string | null
          concierge_lead_id?: string | null
          created_at?: string
          designer_name?: string | null
          email: string
          id?: string
          ip_address?: string | null
          linked_quote_id?: string | null
          message: string
          name: string
          phone?: string | null
          product_id?: string | null
          product_name?: string | null
          product_slug?: string | null
          selected_finish?: string | null
          source?: string | null
          status?: string
          status_changed_at?: string | null
          subject?: string | null
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          admin_notes?: string | null
          assigned_admin_id?: string | null
          assigned_at?: string | null
          attachment_path?: string | null
          company?: string | null
          concierge_lead_id?: string | null
          created_at?: string
          designer_name?: string | null
          email?: string
          id?: string
          ip_address?: string | null
          linked_quote_id?: string | null
          message?: string
          name?: string
          phone?: string | null
          product_id?: string | null
          product_name?: string | null
          product_slug?: string | null
          selected_finish?: string | null
          source?: string | null
          status?: string
          status_changed_at?: string | null
          subject?: string | null
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inquiries_concierge_lead_id_fkey"
            columns: ["concierge_lead_id"]
            isOneToOne: true
            referencedRelation: "concierge_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inquiries_linked_quote_fk"
            columns: ["linked_quote_id"]
            isOneToOne: false
            referencedRelation: "trade_quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_tokens: {
        Row: {
          access_token: string
          account_label: string | null
          expires_at: string | null
          provider: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          access_token: string
          account_label?: string | null
          expires_at?: string | null
          provider: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          access_token?: string
          account_label?: string | null
          expires_at?: string | null
          provider?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      internal_job_tokens: {
        Row: {
          created_at: string
          name: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          name: string
          token?: string
        }
        Update: {
          created_at?: string
          name?: string
          token?: string
        }
        Relationships: []
      }
      items: {
        Row: {
          balance_due: number
          brand: string | null
          category: string | null
          client_price: number
          created_at: string
          created_by: string | null
          deposit_paid: boolean
          deposit_required_percent: number
          expected_ready_date: string | null
          id: string
          item_name: string
          markup_percentage: number
          markup_tier: string
          po_id: string | null
          quantity: number
          quote_id: string | null
          required_by_date: string | null
          supplier_cost: number
          thumbnail_url: string | null
        }
        ComputedFields: never
        Insert: {
          balance_due?: number
          brand?: string | null
          category?: string | null
          client_price?: number
          created_at?: string
          created_by?: string | null
          deposit_paid?: boolean
          deposit_required_percent?: number
          expected_ready_date?: string | null
          id?: string
          item_name: string
          markup_percentage?: number
          markup_tier?: string
          po_id?: string | null
          quantity?: number
          quote_id?: string | null
          required_by_date?: string | null
          supplier_cost?: number
          thumbnail_url?: string | null
        }
        Update: {
          balance_due?: number
          brand?: string | null
          category?: string | null
          client_price?: number
          created_at?: string
          created_by?: string | null
          deposit_paid?: boolean
          deposit_required_percent?: number
          expected_ready_date?: string | null
          id?: string
          item_name?: string
          markup_percentage?: number
          markup_tier?: string
          po_id?: string | null
          quantity?: number
          quote_id?: string | null
          required_by_date?: string | null
          supplier_cost?: number
          thumbnail_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "items_po_id_fkey"
            columns: ["po_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "items_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_articles: {
        Row: {
          author: string
          category: Database["public"]["Enums"]["journal_category"]
          content: string
          cover_image_url: string | null
          created_at: string
          excerpt: string
          gallery_images: string[] | null
          id: string
          is_featured: boolean
          is_published: boolean
          pdf_url: string | null
          published_at: string | null
          read_time_minutes: number | null
          slug: string
          tags: string[] | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author?: string
          category?: Database["public"]["Enums"]["journal_category"]
          content?: string
          cover_image_url?: string | null
          created_at?: string
          excerpt?: string
          gallery_images?: string[] | null
          id?: string
          is_featured?: boolean
          is_published?: boolean
          pdf_url?: string | null
          published_at?: string | null
          read_time_minutes?: number | null
          slug: string
          tags?: string[] | null
          title: string
          updated_at?: string
        }
        Update: {
          author?: string
          category?: Database["public"]["Enums"]["journal_category"]
          content?: string
          cover_image_url?: string | null
          created_at?: string
          excerpt?: string
          gallery_images?: string[] | null
          id?: string
          is_featured?: boolean
          is_published?: boolean
          pdf_url?: string | null
          published_at?: string | null
          read_time_minutes?: number | null
          slug?: string
          tags?: string[] | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      journal_content_fr: {
        Row: {
          article_id: string
          content: string
          excerpt: string
          source_hash: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          content?: string
          excerpt?: string
          source_hash: string
          title?: string
          updated_at?: string
        }
        Update: {
          article_id?: string
          content?: string
          excerpt?: string
          source_hash?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_content_fr_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: true
            referencedRelation: "journal_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_content_id: {
        Row: {
          article_id: string
          content: string | null
          excerpt: string | null
          source_hash: string
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          content?: string | null
          excerpt?: string | null
          source_hash: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          article_id?: string
          content?: string | null
          excerpt?: string | null
          source_hash?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_content_id_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: true
            referencedRelation: "journal_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_pipeline: {
        Row: {
          angle: string | null
          article_id: string | null
          author: string
          category: Database["public"]["Enums"]["journal_category"]
          created_at: string
          designer_or_brand: string | null
          id: string
          notes: string | null
          seo_keywords: string | null
          status: Database["public"]["Enums"]["pipeline_status"]
          target_date: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          angle?: string | null
          article_id?: string | null
          author?: string
          category?: Database["public"]["Enums"]["journal_category"]
          created_at?: string
          designer_or_brand?: string | null
          id?: string
          notes?: string | null
          seo_keywords?: string | null
          status?: Database["public"]["Enums"]["pipeline_status"]
          target_date?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          angle?: string | null
          article_id?: string | null
          author?: string
          category?: Database["public"]["Enums"]["journal_category"]
          created_at?: string
          designer_or_brand?: string | null
          id?: string
          notes?: string | null
          seo_keywords?: string | null
          status?: Database["public"]["Enums"]["pipeline_status"]
          target_date?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_pipeline_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "journal_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      magazine_badge_events: {
        Row: {
          country: string | null
          created_at: string
          document_id: string | null
          document_label: string | null
          event_type: string
          id: string
          source: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          created_at?: string
          document_id?: string | null
          document_label?: string | null
          event_type: string
          id?: string
          source?: string
          user_id?: string | null
        }
        Update: {
          country?: string | null
          created_at?: string
          document_id?: string | null
          document_label?: string | null
          event_type?: string
          id?: string
          source?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "magazine_badge_events_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "trade_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      maker_preview_comments: {
        Row: {
          author_email: string
          body: string
          created_at: string
          designer_id: string
          from_staff: boolean
          id: string
          invite_id: string | null
          pick_id: string | null
          resolved_at: string | null
          _maker_preview_comment_json: Json | null
        }
        ComputedFields: "_maker_preview_comment_json"
        Insert: {
          author_email: string
          body: string
          created_at?: string
          designer_id: string
          from_staff?: boolean
          id?: string
          invite_id?: string | null
          pick_id?: string | null
          resolved_at?: string | null
        }
        Update: {
          author_email?: string
          body?: string
          created_at?: string
          designer_id?: string
          from_staff?: boolean
          id?: string
          invite_id?: string | null
          pick_id?: string | null
          resolved_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "maker_preview_comments_designer_id_fkey"
            columns: ["designer_id"]
            isOneToOne: false
            referencedRelation: "designers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maker_preview_comments_invite_id_fkey"
            columns: ["invite_id"]
            isOneToOne: false
            referencedRelation: "maker_preview_invites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maker_preview_comments_pick_id_fkey"
            columns: ["pick_id"]
            isOneToOne: false
            referencedRelation: "curator_pick_slug_audit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maker_preview_comments_pick_id_fkey"
            columns: ["pick_id"]
            isOneToOne: false
            referencedRelation: "designer_curator_picks"
            referencedColumns: ["id"]
          },
        ]
      }
      maker_preview_invites: {
        Row: {
          access_code_attempts: number
          access_code_expires_at: string | null
          access_code_hash: string | null
          access_code_sent_at: string | null
          created_at: string
          designer_id: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          last_seen_at: string | null
          status: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          access_code_attempts?: number
          access_code_expires_at?: string | null
          access_code_hash?: string | null
          access_code_sent_at?: string | null
          created_at?: string
          designer_id: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          last_seen_at?: string | null
          status?: string
          token_hash: string
        }
        Update: {
          access_code_attempts?: number
          access_code_expires_at?: string | null
          access_code_hash?: string | null
          access_code_sent_at?: string | null
          created_at?: string
          designer_id?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          last_seen_at?: string | null
          status?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "maker_preview_invites_designer_id_fkey"
            columns: ["designer_id"]
            isOneToOne: false
            referencedRelation: "designers"
            referencedColumns: ["id"]
          },
        ]
      }
      maker_preview_sessions: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          invite_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          invite_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          invite_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "maker_preview_sessions_invite_id_fkey"
            columns: ["invite_id"]
            isOneToOne: false
            referencedRelation: "maker_preview_invites"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_freight_requests: {
        Row: {
          amount_cents: number | null
          carrier: string | null
          currency: string
          destination_country: string
          id: string
          origin_country: string
          product_name: string
          quantity: number
          quote_id: string
          quote_item_id: string
          recorded_at: string | null
          request_notes: string | null
          requested_at: string
          requested_by: string
          status: string
          supplier_notes: string | null
          supplier_reference: string | null
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          carrier?: string | null
          currency?: string
          destination_country?: string
          id?: string
          origin_country?: string
          product_name: string
          quantity?: number
          quote_id: string
          quote_item_id: string
          recorded_at?: string | null
          request_notes?: string | null
          requested_at?: string
          requested_by: string
          status?: string
          supplier_notes?: string | null
          supplier_reference?: string | null
          valid_until?: string | null
        }
        Update: {
          amount_cents?: number | null
          carrier?: string | null
          currency?: string
          destination_country?: string
          id?: string
          origin_country?: string
          product_name?: string
          quantity?: number
          quote_id?: string
          quote_item_id?: string
          recorded_at?: string | null
          request_notes?: string | null
          requested_at?: string
          requested_by?: string
          status?: string
          supplier_notes?: string | null
          supplier_reference?: string | null
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "manual_freight_requests_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "trade_quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_freight_requests_quote_item_id_fkey"
            columns: ["quote_item_id"]
            isOneToOne: true
            referencedRelation: "trade_quote_items"
            referencedColumns: ["id"]
          },
        ]
      }
      markup_annotations: {
        Row: {
          created_at: string
          id: string
          image_url: string
          pins: NonNullable<Json>
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_url: string
          pins?: NonNullable<Json>
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string
          pins?: NonNullable<Json>
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      material_swatches: {
        Row: {
          application: string | null
          brand_name: string
          category: string
          color_family: string | null
          created_at: string
          finish: string | null
          id: string
          image_url: string | null
          is_active: boolean
          material_type: string | null
          name: string
          notes: string | null
          swatch_code: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          application?: string | null
          brand_name?: string
          category?: string
          color_family?: string | null
          created_at?: string
          finish?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          material_type?: string | null
          name: string
          notes?: string | null
          swatch_code?: string | null
          updated_at?: string
        }
        Update: {
          application?: string | null
          brand_name?: string
          category?: string
          color_family?: string | null
          created_at?: string
          finish?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          material_type?: string | null
          name?: string
          notes?: string | null
          swatch_code?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      material_taxonomy: {
        Row: {
          created_at: string
          description: string | null
          durability_rating: number | null
          family: string
          id: string
          is_active: boolean
          is_contract_grade: boolean
          name: string
          slug: string
          synonyms: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          durability_rating?: number | null
          family: string
          id?: string
          is_active?: boolean
          is_contract_grade?: boolean
          name: string
          slug: string
          synonyms?: string[]
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          durability_rating?: number | null
          family?: string
          id?: string
          is_active?: boolean
          is_contract_grade?: boolean
          name?: string
          slug?: string
          synonyms?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      mcp_click_log: {
        Row: {
          click_type: string
          created_at: string
          designer_slug: string | null
          id: string
          ip_hash: string | null
          pick_id: string | null
          referer: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          click_type: string
          created_at?: string
          designer_slug?: string | null
          id?: string
          ip_hash?: string | null
          pick_id?: string | null
          referer?: string | null
          user_agent?: string | null
        }
        Update: {
          click_type?: string
          created_at?: string
          designer_slug?: string | null
          id?: string
          ip_hash?: string | null
          pick_id?: string | null
          referer?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      mcp_query_log: {
        Row: {
          args: Json | null
          created_at: string
          duration_ms: number | null
          id: string
          is_error: boolean
          result_count: number | null
          tool_name: string
        }
        ComputedFields: never
        Insert: {
          args?: Json | null
          created_at?: string
          duration_ms?: number | null
          id?: string
          is_error?: boolean
          result_count?: number | null
          tool_name: string
        }
        Update: {
          args?: Json | null
          created_at?: string
          duration_ms?: number | null
          id?: string
          is_error?: boolean
          result_count?: number | null
          tool_name?: string
        }
        Relationships: []
      }
      mobile_sync_tokens: {
        Row: {
          created_at: string
          expires_at: string
          token_hash: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          token_hash: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          token_hash?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          link: string | null
          message: string
          metadata: NonNullable<Json>
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          link?: string | null
          message?: string
          metadata?: NonNullable<Json>
          title: string
          type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          link?: string | null
          message?: string
          metadata?: NonNullable<Json>
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      og_rescrape_runs: {
        Row: {
          build_id: string | null
          created_at: string
          current_snapshot_size: number | null
          error: string | null
          forced: boolean
          id: string
          manifest_size: number | null
          previous_snapshot_size: number | null
          rescrape_result: Json | null
          rescraped_count: number
          skipped: boolean
          skipped_reason: string | null
          trigger_source: string
          truncated: boolean
        }
        ComputedFields: never
        Insert: {
          build_id?: string | null
          created_at?: string
          current_snapshot_size?: number | null
          error?: string | null
          forced?: boolean
          id?: string
          manifest_size?: number | null
          previous_snapshot_size?: number | null
          rescrape_result?: Json | null
          rescraped_count?: number
          skipped?: boolean
          skipped_reason?: string | null
          trigger_source?: string
          truncated?: boolean
        }
        Update: {
          build_id?: string | null
          created_at?: string
          current_snapshot_size?: number | null
          error?: string | null
          forced?: boolean
          id?: string
          manifest_size?: number | null
          previous_snapshot_size?: number | null
          rescrape_result?: Json | null
          rescraped_count?: number
          skipped?: boolean
          skipped_reason?: string | null
          trigger_source?: string
          truncated?: boolean
        }
        Relationships: []
      }
      onboarding_flow_config: {
        Row: {
          buttons: NonNullable<Json>
          greeting_template: string
          id: string
          is_enabled: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          buttons?: NonNullable<Json>
          greeting_template?: string
          id?: string
          is_enabled?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          buttons?: NonNullable<Json>
          greeting_template?: string
          id?: string
          is_enabled?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      onboarding_tour_runs: {
        Row: {
          completed_at: string | null
          environment: string
          exit_reason: string | null
          id: string
          last_step: string | null
          last_step_number: number | null
          mode: string
          owner_id: string
          replay: boolean
          started_at: string
          total_steps: number
          tour: string
          updated_at: string
          viewed_steps: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          environment: string
          exit_reason?: string | null
          id: string
          last_step?: string | null
          last_step_number?: number | null
          mode: string
          owner_id: string
          replay?: boolean
          started_at?: string
          total_steps: number
          tour: string
          updated_at?: string
          viewed_steps?: NonNullable<Json>
        }
        Update: {
          completed_at?: string | null
          environment?: string
          exit_reason?: string | null
          id?: string
          last_step?: string | null
          last_step_number?: number | null
          mode?: string
          owner_id?: string
          replay?: boolean
          started_at?: string
          total_steps?: number
          tour?: string
          updated_at?: string
          viewed_steps?: NonNullable<Json>
        }
        Relationships: []
      }
      onboarding_tour_steps: {
        Row: {
          body: string
          created_at: string
          cta_label: string
          icon: string
          id: string
          is_active: boolean
          path: string
          sort_order: number
          step_key: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          cta_label?: string
          icon?: string
          id?: string
          is_active?: boolean
          path: string
          sort_order?: number
          step_key: string
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          cta_label?: string
          icon?: string
          id?: string
          is_active?: boolean
          path?: string
          sort_order?: number
          step_key?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      order_duration_templates: {
        Row: {
          brand_name: string
          category: string
          created_at: string
          customs_days: number
          id: string
          production_weeks: number
          shipping_weeks: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_name: string
          category?: string
          created_at?: string
          customs_days?: number
          id?: string
          production_weeks?: number
          shipping_weeks?: number
          updated_at?: string
        }
        Update: {
          brand_name?: string
          category?: string
          created_at?: string
          customs_days?: number
          id?: string
          production_weeks?: number
          shipping_weeks?: number
          updated_at?: string
        }
        Relationships: []
      }
      order_timeline: {
        Row: {
          actual_delivery_at: string | null
          admin_notes: string | null
          balance_due_at: string | null
          balance_paid_at: string | null
          created_at: string
          customs_cleared_at: string | null
          customs_days: number
          customs_start_at: string | null
          deposit_paid_at: string | null
          estimated_delivery_at: string | null
          id: string
          incoterm: string | null
          kanban_status: string
          production_end_at: string | null
          production_start_at: string | null
          production_weeks: number
          project_id: string | null
          quote_id: string
          ship_to_address1: string | null
          ship_to_address2: string | null
          ship_to_attention: string | null
          ship_to_city: string | null
          ship_to_country: string | null
          ship_to_email: string | null
          ship_to_name: string | null
          ship_to_notes: string | null
          ship_to_phone: string | null
          ship_to_postal_code: string | null
          ship_to_state: string | null
          shipping_end_at: string | null
          shipping_start_at: string | null
          shipping_weeks: number
          studio_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actual_delivery_at?: string | null
          admin_notes?: string | null
          balance_due_at?: string | null
          balance_paid_at?: string | null
          created_at?: string
          customs_cleared_at?: string | null
          customs_days?: number
          customs_start_at?: string | null
          deposit_paid_at?: string | null
          estimated_delivery_at?: string | null
          id?: string
          incoterm?: string | null
          kanban_status?: string
          production_end_at?: string | null
          production_start_at?: string | null
          production_weeks?: number
          project_id?: string | null
          quote_id: string
          ship_to_address1?: string | null
          ship_to_address2?: string | null
          ship_to_attention?: string | null
          ship_to_city?: string | null
          ship_to_country?: string | null
          ship_to_email?: string | null
          ship_to_name?: string | null
          ship_to_notes?: string | null
          ship_to_phone?: string | null
          ship_to_postal_code?: string | null
          ship_to_state?: string | null
          shipping_end_at?: string | null
          shipping_start_at?: string | null
          shipping_weeks?: number
          studio_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          actual_delivery_at?: string | null
          admin_notes?: string | null
          balance_due_at?: string | null
          balance_paid_at?: string | null
          created_at?: string
          customs_cleared_at?: string | null
          customs_days?: number
          customs_start_at?: string | null
          deposit_paid_at?: string | null
          estimated_delivery_at?: string | null
          id?: string
          incoterm?: string | null
          kanban_status?: string
          production_end_at?: string | null
          production_start_at?: string | null
          production_weeks?: number
          project_id?: string | null
          quote_id?: string
          ship_to_address1?: string | null
          ship_to_address2?: string | null
          ship_to_attention?: string | null
          ship_to_city?: string | null
          ship_to_country?: string | null
          ship_to_email?: string | null
          ship_to_name?: string | null
          ship_to_notes?: string | null
          ship_to_phone?: string | null
          ship_to_postal_code?: string | null
          ship_to_state?: string | null
          shipping_end_at?: string | null
          shipping_start_at?: string | null
          shipping_weeks?: number
          studio_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_timeline_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_timeline_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: true
            referencedRelation: "trade_quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_timeline_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      order_timeline_commission: {
        Row: {
          commission_fx_locked_at: string | null
          commission_fx_rate: number | null
          commission_fx_source: string | null
          commission_payout_cents: number | null
          commission_payout_currency: string | null
          commission_statement_sent_at: string | null
          created_at: string
          timeline_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          commission_fx_locked_at?: string | null
          commission_fx_rate?: number | null
          commission_fx_source?: string | null
          commission_payout_cents?: number | null
          commission_payout_currency?: string | null
          commission_statement_sent_at?: string | null
          created_at?: string
          timeline_id: string
          updated_at?: string
        }
        Update: {
          commission_fx_locked_at?: string | null
          commission_fx_rate?: number | null
          commission_fx_source?: string | null
          commission_payout_cents?: number | null
          commission_payout_currency?: string | null
          commission_statement_sent_at?: string | null
          created_at?: string
          timeline_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_timeline_commission_timeline_id_fkey"
            columns: ["timeline_id"]
            isOneToOne: true
            referencedRelation: "order_timeline"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          amount_total: number
          buyer_gst_number: string | null
          buyer_type: string | null
          created_at: string
          currency: string
          customer_email: string | null
          id: string
          product_name: string
          selected_finish: string | null
          status: string
          transaction_id: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_total?: number
          buyer_gst_number?: string | null
          buyer_type?: string | null
          created_at?: string
          currency?: string
          customer_email?: string | null
          id?: string
          product_name: string
          selected_finish?: string | null
          status?: string
          transaction_id: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          amount_total?: number
          buyer_gst_number?: string | null
          buyer_type?: string | null
          created_at?: string
          currency?: string
          customer_email?: string | null
          id?: string
          product_name?: string
          selected_finish?: string | null
          status?: string
          transaction_id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      partnership_inquiries: {
        Row: {
          company: string
          created_at: string
          email: string
          id: string
          message: string
          name: string
          phone: string
          project: string
          source: string
        }
        ComputedFields: never
        Insert: {
          company?: string
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          phone?: string
          project?: string
          source?: string
        }
        Update: {
          company?: string
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          phone?: string
          project?: string
          source?: string
        }
        Relationships: []
      }
      payment_credentials: {
        Row: {
          id: string
          live_mode: boolean
          live_publishable_key: string | null
          live_secret_key: string | null
          live_webhook_secret: string | null
          test_publishable_key: string | null
          test_secret_key: string | null
          test_webhook_secret: string | null
          updated_at: string
          updated_by: string | null
          whatsapp_recipients: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          live_mode?: boolean
          live_publishable_key?: string | null
          live_secret_key?: string | null
          live_webhook_secret?: string | null
          test_publishable_key?: string | null
          test_secret_key?: string | null
          test_webhook_secret?: string | null
          updated_at?: string
          updated_by?: string | null
          whatsapp_recipients?: string | null
        }
        Update: {
          id?: string
          live_mode?: boolean
          live_publishable_key?: string | null
          live_secret_key?: string | null
          live_webhook_secret?: string | null
          test_publishable_key?: string | null
          test_secret_key?: string | null
          test_webhook_secret?: string | null
          updated_at?: string
          updated_by?: string | null
          whatsapp_recipients?: string | null
        }
        Relationships: []
      }
      personal_email_domains: {
        Row: {
          created_at: string
          domain: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          domain: string
        }
        Update: {
          created_at?: string
          domain?: string
        }
        Relationships: []
      }
      portal_invites: {
        Row: {
          campaign_name: string | null
          code: string
          code_type: string
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          invited_company: string | null
          invited_name: string | null
          is_active: boolean
          max_uses: number
          notes: string | null
          updated_at: string
          uses_count: number
        }
        ComputedFields: never
        Insert: {
          campaign_name?: string | null
          code: string
          code_type?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          invited_company?: string | null
          invited_name?: string | null
          is_active?: boolean
          max_uses?: number
          notes?: string | null
          updated_at?: string
          uses_count?: number
        }
        Update: {
          campaign_name?: string | null
          code?: string
          code_type?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          invited_company?: string | null
          invited_name?: string | null
          is_active?: boolean
          max_uses?: number
          notes?: string | null
          updated_at?: string
          uses_count?: number
        }
        Relationships: []
      }
      portal_redemptions: {
        Row: {
          corporate_id: string
          id: string
          invite_id: string
          ip_address: unknown
          redeemed_at: string
          session_id: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          corporate_id: string
          id?: string
          invite_id: string
          ip_address?: unknown
          redeemed_at?: string
          session_id?: string | null
          user_agent?: string | null
        }
        Update: {
          corporate_id?: string
          id?: string
          invite_id?: string
          ip_address?: unknown
          redeemed_at?: string
          session_id?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "portal_redemptions_invite_id_fkey"
            columns: ["invite_id"]
            isOneToOne: false
            referencedRelation: "portal_invites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "portal_redemptions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "portal_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      portal_sessions: {
        Row: {
          brief_capability_expires_at: string | null
          brief_capability_hash: string | null
          corporate_id: string
          created_at: string
          expires_at: string
          id: string
          invite_id: string
          ip_address: unknown
          last_seen_at: string
          revoked_at: string | null
          token: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          brief_capability_expires_at?: string | null
          brief_capability_hash?: string | null
          corporate_id: string
          created_at?: string
          expires_at: string
          id?: string
          invite_id: string
          ip_address?: unknown
          last_seen_at?: string
          revoked_at?: string | null
          token?: string
          user_agent?: string | null
        }
        Update: {
          brief_capability_expires_at?: string | null
          brief_capability_hash?: string | null
          corporate_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          invite_id?: string
          ip_address?: unknown
          last_seen_at?: string
          revoked_at?: string | null
          token?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "portal_sessions_invite_id_fkey"
            columns: ["invite_id"]
            isOneToOne: false
            referencedRelation: "portal_invites"
            referencedColumns: ["id"]
          },
        ]
      }
      presentation_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          presentation_id: string
          slide_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          presentation_id: string
          slide_id?: string | null
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          presentation_id?: string
          slide_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "presentation_comments_presentation_id_fkey"
            columns: ["presentation_id"]
            isOneToOne: false
            referencedRelation: "presentations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presentation_comments_slide_id_fkey"
            columns: ["slide_id"]
            isOneToOne: false
            referencedRelation: "presentation_slides"
            referencedColumns: ["id"]
          },
        ]
      }
      presentation_shares: {
        Row: {
          created_at: string
          id: string
          presentation_id: string
          role: string
          shared_with_email: string
          shared_with_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          presentation_id: string
          role?: string
          shared_with_email: string
          shared_with_user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          presentation_id?: string
          role?: string
          shared_with_email?: string
          shared_with_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "presentation_shares_presentation_id_fkey"
            columns: ["presentation_id"]
            isOneToOne: false
            referencedRelation: "presentations"
            referencedColumns: ["id"]
          },
        ]
      }
      presentation_slides: {
        Row: {
          created_at: string
          description: string | null
          gallery_item_id: string | null
          id: string
          image_url: string
          linked_product_ids: Json | null
          linked_quote_id: string | null
          presentation_id: string
          project_name: string | null
          room_section: string | null
          slide_type: string
          sort_order: number
          style_preset: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          gallery_item_id?: string | null
          id?: string
          image_url: string
          linked_product_ids?: Json | null
          linked_quote_id?: string | null
          presentation_id: string
          project_name?: string | null
          room_section?: string | null
          slide_type?: string
          sort_order?: number
          style_preset?: string | null
          title?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          gallery_item_id?: string | null
          id?: string
          image_url?: string
          linked_product_ids?: Json | null
          linked_quote_id?: string | null
          presentation_id?: string
          project_name?: string | null
          room_section?: string | null
          slide_type?: string
          sort_order?: number
          style_preset?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "presentation_slides_gallery_item_id_fkey"
            columns: ["gallery_item_id"]
            isOneToOne: false
            referencedRelation: "axonometric_gallery"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presentation_slides_presentation_id_fkey"
            columns: ["presentation_id"]
            isOneToOne: false
            referencedRelation: "presentations"
            referencedColumns: ["id"]
          },
        ]
      }
      presentations: {
        Row: {
          client_name: string | null
          cover_style: string
          created_at: string
          created_by: string
          description: string | null
          id: string
          is_published: boolean
          project_name: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_name?: string | null
          cover_style?: string
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          is_published?: boolean
          project_name?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          client_name?: string | null
          cover_style?: string
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          is_published?: boolean
          project_name?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      price_list_content_checks: {
        Row: {
          checked_at: string
          evidence: string
          kind: string
          revision: string
          target_key: string
          verdict: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          evidence: string
          kind: string
          revision: string
          target_key: string
          verdict: string
        }
        Update: {
          checked_at?: string
          evidence?: string
          kind?: string
          revision?: string
          target_key?: string
          verdict?: string
        }
        Relationships: []
      }
      private_client_challenges: {
        Row: {
          attempts: number
          code_hash: string
          consumed_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          ip_hash: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          ip_hash: string
        }
        Update: {
          attempts?: number
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          ip_hash?: string
        }
        Relationships: []
      }
      private_client_recognition_optouts: {
        Row: {
          created_at: string
          email_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_hash: string
        }
        Update: {
          created_at?: string
          email_hash?: string
        }
        Relationships: []
      }
      product_cad_asset_geometry: {
        Row: {
          bbox_mm: Json | null
          cad_asset_id: string
          created_at: string
          error: string | null
          file_format: string
          id: string
          metrics: Json | null
          parsed_at: string | null
          product_id: string
          status: string
          units: string | null
          updated_at: string
          variant_label: string | null
        }
        ComputedFields: never
        Insert: {
          bbox_mm?: Json | null
          cad_asset_id: string
          created_at?: string
          error?: string | null
          file_format: string
          id?: string
          metrics?: Json | null
          parsed_at?: string | null
          product_id: string
          status?: string
          units?: string | null
          updated_at?: string
          variant_label?: string | null
        }
        Update: {
          bbox_mm?: Json | null
          cad_asset_id?: string
          created_at?: string
          error?: string | null
          file_format?: string
          id?: string
          metrics?: Json | null
          parsed_at?: string | null
          product_id?: string
          status?: string
          units?: string | null
          updated_at?: string
          variant_label?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_cad_asset_geometry_cad_asset_id_fkey"
            columns: ["cad_asset_id"]
            isOneToOne: true
            referencedRelation: "trade_product_cad_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      product_description_content_fr: {
        Row: {
          approved: boolean
          created_at: string
          description_fr: string
          id: string
          product_id: string
          source_description: string
          source_hash: string
          source_table: string
          submitted_by: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          created_at?: string
          description_fr: string
          id?: string
          product_id: string
          source_description: string
          source_hash: string
          source_table: string
          submitted_by?: string
        }
        Update: {
          approved?: boolean
          created_at?: string
          description_fr?: string
          id?: string
          product_id?: string
          source_description?: string
          source_hash?: string
          source_table?: string
          submitted_by?: string
        }
        Relationships: []
      }
      product_description_content_id: {
        Row: {
          approved: boolean
          created_at: string
          description_id: string | null
          id: string
          meta_description_id: string | null
          product_id: string
          source_description: string | null
          source_hash: string
          source_meta_description: string | null
          source_meta_hash: string
          source_table: string
          submitted_by: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          created_at?: string
          description_id?: string | null
          id?: string
          meta_description_id?: string | null
          product_id: string
          source_description?: string | null
          source_hash?: string
          source_meta_description?: string | null
          source_meta_hash?: string
          source_table: string
          submitted_by?: string
        }
        Update: {
          approved?: boolean
          created_at?: string
          description_id?: string | null
          id?: string
          meta_description_id?: string | null
          product_id?: string
          source_description?: string | null
          source_hash?: string
          source_meta_description?: string | null
          source_meta_hash?: string
          source_table?: string
          submitted_by?: string
        }
        Relationships: []
      }
      product_description_content_zh: {
        Row: {
          approved: boolean
          created_at: string
          description_zh: string
          id: string
          product_id: string
          source_description: string
          source_hash: string
          source_table: string
          submitted_by: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          created_at?: string
          description_zh: string
          id?: string
          product_id: string
          source_description: string
          source_hash: string
          source_table: string
          submitted_by?: string
        }
        Update: {
          approved?: boolean
          created_at?: string
          description_zh?: string
          id?: string
          product_id?: string
          source_description?: string
          source_hash?: string
          source_table?: string
          submitted_by?: string
        }
        Relationships: []
      }
      product_descriptor_links: {
        Row: {
          created_at: string
          descriptor_id: string
          id: string
          pick_id: string | null
          product_id: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descriptor_id: string
          id?: string
          pick_id?: string | null
          product_id?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          descriptor_id?: string
          id?: string
          pick_id?: string | null
          product_id?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_descriptor_links_descriptor_id_fkey"
            columns: ["descriptor_id"]
            isOneToOne: false
            referencedRelation: "descriptor_taxonomy"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_descriptor_links_pick_id_fkey"
            columns: ["pick_id"]
            isOneToOne: false
            referencedRelation: "curator_pick_slug_audit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_descriptor_links_pick_id_fkey"
            columns: ["pick_id"]
            isOneToOne: false
            referencedRelation: "designer_curator_picks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_descriptor_links_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "trade_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_descriptor_links_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "trade_products_public_rrp"
            referencedColumns: ["id"]
          },
        ]
      }
      product_design_notes: {
        Row: {
          colour: string | null
          form: string | null
          function: string | null
          pick_id: string
          sources: string | null
          texture: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          colour?: string | null
          form?: string | null
          function?: string | null
          pick_id: string
          sources?: string | null
          texture?: string | null
          updated_at?: string
        }
        Update: {
          colour?: string | null
          form?: string | null
          function?: string | null
          pick_id?: string
          sources?: string | null
          texture?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_design_notes_pick_id_fkey"
            columns: ["pick_id"]
            isOneToOne: true
            referencedRelation: "curator_pick_slug_audit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_design_notes_pick_id_fkey"
            columns: ["pick_id"]
            isOneToOne: true
            referencedRelation: "designer_curator_picks"
            referencedColumns: ["id"]
          },
        ]
      }
      product_embeddings: {
        Row: {
          content_chunk: string
          created_at: string
          design_taxonomy: string[] | null
          designer_name: string
          dimensions_json: Json | null
          embedding: string | null
          id: string
          product_id: string
          verbatim_title: string
        }
        ComputedFields: never
        Insert: {
          content_chunk: string
          created_at?: string
          design_taxonomy?: string[] | null
          designer_name: string
          dimensions_json?: Json | null
          embedding?: string | null
          id?: string
          product_id: string
          verbatim_title: string
        }
        Update: {
          content_chunk?: string
          created_at?: string
          design_taxonomy?: string[] | null
          designer_name?: string
          dimensions_json?: Json | null
          embedding?: string | null
          id?: string
          product_id?: string
          verbatim_title?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_embeddings_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "curator_pick_slug_audit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_embeddings_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "designer_curator_picks"
            referencedColumns: ["id"]
          },
        ]
      }
      product_fabric_swatches_public: {
        Row: {
          category: string | null
          created_at: string
          fabric_id: string
          image_indices: number[] | null
          image_url: string | null
          is_active: boolean
          name: string
          pick_id: string
          price_tier_label: string | null
          sort_order: number | null
          supplier: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          fabric_id: string
          image_indices?: number[] | null
          image_url?: string | null
          is_active?: boolean
          name: string
          pick_id: string
          price_tier_label?: string | null
          sort_order?: number | null
          supplier?: string | null
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          fabric_id?: string
          image_indices?: number[] | null
          image_url?: string | null
          is_active?: boolean
          name?: string
          pick_id?: string
          price_tier_label?: string | null
          sort_order?: number | null
          supplier?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      product_fabrics: {
        Row: {
          created_at: string
          fabric_id: string
          id: string
          image_indices: number[] | null
          pick_id: string | null
          price_cents_a: number | null
          price_cents_b: number | null
          price_tier_label: string | null
          product_label: string | null
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fabric_id: string
          id?: string
          image_indices?: number[] | null
          pick_id?: string | null
          price_cents_a?: number | null
          price_cents_b?: number | null
          price_tier_label?: string | null
          product_label?: string | null
          sort_order?: number
        }
        Update: {
          created_at?: string
          fabric_id?: string
          id?: string
          image_indices?: number[] | null
          pick_id?: string | null
          price_cents_a?: number | null
          price_cents_b?: number | null
          price_tier_label?: string | null
          product_label?: string | null
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_fabrics_fabric_id_fkey"
            columns: ["fabric_id"]
            isOneToOne: false
            referencedRelation: "fabrics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_fabrics_fabric_id_fkey"
            columns: ["fabric_id"]
            isOneToOne: false
            referencedRelation: "fabrics_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_fabrics_pick_id_fkey"
            columns: ["pick_id"]
            isOneToOne: false
            referencedRelation: "curator_pick_slug_audit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_fabrics_pick_id_fkey"
            columns: ["pick_id"]
            isOneToOne: false
            referencedRelation: "designer_curator_picks"
            referencedColumns: ["id"]
          },
        ]
      }
      product_image_embeddings: {
        Row: {
          created_at: string
          designer_name: string | null
          embedding: string | null
          image_url: string | null
          pick_id: string
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          designer_name?: string | null
          embedding?: string | null
          image_url?: string | null
          pick_id: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          designer_name?: string | null
          embedding?: string | null
          image_url?: string | null
          pick_id?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      product_image_jobs: {
        Row: {
          attempts: number
          designer_id: string | null
          error: string | null
          image_url: string
          next_attempt_at: string
          pick_id: string
          revision: string
          status: string
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          designer_id?: string | null
          error?: string | null
          image_url: string
          next_attempt_at?: string
          pick_id: string
          revision?: string
          status?: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          attempts?: number
          designer_id?: string | null
          error?: string | null
          image_url?: string
          next_attempt_at?: string
          pick_id?: string
          revision?: string
          status?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_image_jobs_pick_id_fkey"
            columns: ["pick_id"]
            isOneToOne: true
            referencedRelation: "curator_pick_slug_audit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_image_jobs_pick_id_fkey"
            columns: ["pick_id"]
            isOneToOne: true
            referencedRelation: "designer_curator_picks"
            referencedColumns: ["id"]
          },
        ]
      }
      product_image_wakes: {
        Row: {
          expires_at: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          expires_at?: string
          token_hash: string
        }
        Update: {
          expires_at?: string
          token_hash?: string
        }
        Relationships: []
      }
      product_image_worker: {
        Row: {
          callback_url: string | null
          id: boolean
          last_error: string | null
          lease_id: string | null
          lease_until: string | null
          pause_reason: string | null
          pause_status: number | null
          paused: boolean
        }
        ComputedFields: never
        Insert: {
          callback_url?: string | null
          id?: boolean
          last_error?: string | null
          lease_id?: string | null
          lease_until?: string | null
          pause_reason?: string | null
          pause_status?: number | null
          paused?: boolean
        }
        Update: {
          callback_url?: string | null
          id?: boolean
          last_error?: string | null
          lease_id?: string | null
          lease_until?: string | null
          pause_reason?: string | null
          pause_status?: number | null
          paused?: boolean
        }
        Relationships: []
      }
      product_material_links: {
        Row: {
          created_at: string
          id: string
          material_id: string
          pick_id: string | null
          position_note: string | null
          product_id: string | null
          role: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          material_id: string
          pick_id?: string | null
          position_note?: string | null
          product_id?: string | null
          role?: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          material_id?: string
          pick_id?: string | null
          position_note?: string | null
          product_id?: string | null
          role?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_material_links_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "material_taxonomy"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_material_links_pick_id_fkey"
            columns: ["pick_id"]
            isOneToOne: false
            referencedRelation: "curator_pick_slug_audit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_material_links_pick_id_fkey"
            columns: ["pick_id"]
            isOneToOne: false
            referencedRelation: "designer_curator_picks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_material_links_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "trade_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_material_links_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "trade_products_public_rrp"
            referencedColumns: ["id"]
          },
        ]
      }
      product_materials_content_id: {
        Row: {
          approved: boolean
          created_at: string
          id: string
          materials_description_id: string
          product_id: string
          source_hash: string
          source_materials_description: string
          submitted_by: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          created_at?: string
          id?: string
          materials_description_id: string
          product_id: string
          source_hash: string
          source_materials_description: string
          submitted_by?: string
        }
        Update: {
          approved?: boolean
          created_at?: string
          id?: string
          materials_description_id?: string
          product_id?: string
          source_hash?: string
          source_materials_description?: string
          submitted_by?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          business_reg_number: string | null
          catalog_abuse_flagged_at: string | null
          catalog_abuse_strikes: number
          company: string
          concierge_name: string | null
          country: string | null
          created_at: string
          email: string
          first_name: string
          has_accepted_trade_nda: boolean
          has_seen_trade_intro: boolean
          id: string
          ip_detected_at: string | null
          ip_detected_country: string | null
          ip_detected_currency: string | null
          last_name: string
          phone: string
          preferred_currency: string | null
          referred_by_studio_id: string | null
          tax_vat_id: string | null
          trade_id: string | null
          trade_nda_accepted_at: string | null
          trade_status: string | null
          trade_tier: Database["public"]["Enums"]["trade_tier"]
          trade_tier_12mo_spend_cents: number
          trade_tier_computed_at: string | null
          trade_tier_locked_by_admin: boolean
          trade_tier_suggested: Database["public"]["Enums"]["trade_tier"] | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          business_reg_number?: string | null
          catalog_abuse_flagged_at?: string | null
          catalog_abuse_strikes?: number
          company?: string
          concierge_name?: string | null
          country?: string | null
          created_at?: string
          email: string
          first_name?: string
          has_accepted_trade_nda?: boolean
          has_seen_trade_intro?: boolean
          id: string
          ip_detected_at?: string | null
          ip_detected_country?: string | null
          ip_detected_currency?: string | null
          last_name?: string
          phone?: string
          preferred_currency?: string | null
          referred_by_studio_id?: string | null
          tax_vat_id?: string | null
          trade_id?: string | null
          trade_nda_accepted_at?: string | null
          trade_status?: string | null
          trade_tier?: Database["public"]["Enums"]["trade_tier"]
          trade_tier_12mo_spend_cents?: number
          trade_tier_computed_at?: string | null
          trade_tier_locked_by_admin?: boolean
          trade_tier_suggested?:
            | Database["public"]["Enums"]["trade_tier"]
            | null
        }
        Update: {
          avatar_url?: string | null
          business_reg_number?: string | null
          catalog_abuse_flagged_at?: string | null
          catalog_abuse_strikes?: number
          company?: string
          concierge_name?: string | null
          country?: string | null
          created_at?: string
          email?: string
          first_name?: string
          has_accepted_trade_nda?: boolean
          has_seen_trade_intro?: boolean
          id?: string
          ip_detected_at?: string | null
          ip_detected_country?: string | null
          ip_detected_currency?: string | null
          last_name?: string
          phone?: string
          preferred_currency?: string | null
          referred_by_studio_id?: string | null
          tax_vat_id?: string | null
          trade_id?: string | null
          trade_nda_accepted_at?: string | null
          trade_status?: string | null
          trade_tier?: Database["public"]["Enums"]["trade_tier"]
          trade_tier_12mo_spend_cents?: number
          trade_tier_computed_at?: string | null
          trade_tier_locked_by_admin?: boolean
          trade_tier_suggested?:
            | Database["public"]["Enums"]["trade_tier"]
            | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_referred_by_studio_id_fkey"
            columns: ["referred_by_studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      project_layout_snapshots: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          id: string
          name: string
          piece_count: number
          project_key: string
          thumbnail: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data: NonNullable<Json>
          id?: string
          name: string
          piece_count: number
          project_key: string
          thumbnail?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          name?: string
          piece_count?: number
          project_key?: string
          thumbnail?: string | null
          user_id?: string
        }
        Relationships: []
      }
      project_snapshot_comparison_annotations: {
        Row: {
          annotations: NonNullable<Json>
          id: string
          left_snapshot_id: string
          project_key: string
          right_snapshot_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          annotations?: NonNullable<Json>
          id?: string
          left_snapshot_id: string
          project_key: string
          right_snapshot_id: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          annotations?: NonNullable<Json>
          id?: string
          left_snapshot_id?: string
          project_key?: string
          right_snapshot_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_snapshot_comparison_annotations_left_snapshot_id_fkey"
            columns: ["left_snapshot_id"]
            isOneToOne: false
            referencedRelation: "project_layout_snapshots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_snapshot_comparison_annotations_right_snapshot_id_fkey"
            columns: ["right_snapshot_id"]
            isOneToOne: false
            referencedRelation: "project_layout_snapshots"
            referencedColumns: ["id"]
          },
        ]
      }
      project_specification_progress: {
        Row: {
          completed_at: string
          completed_by: string
          project_id: string
          stage: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          completed_by?: string
          project_id: string
          stage: string
        }
        Update: {
          completed_at?: string
          completed_by?: string
          project_id?: string
          stage?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_specification_progress_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_specification_targets: {
        Row: {
          project_id: string
          stage: string
          target_date: string
        }
        ComputedFields: never
        Insert: {
          project_id: string
          stage: string
          target_date: string
        }
        Update: {
          project_id?: string
          stage?: string
          target_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_specification_targets_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_studio_finishes: {
        Row: {
          item_key: string
          project_id: string
          selection: NonNullable<Json>
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          item_key: string
          project_id: string
          selection?: NonNullable<Json>
          updated_at?: string
          updated_by: string
        }
        Update: {
          item_key?: string
          project_id?: string
          selection?: NonNullable<Json>
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_studio_finishes_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_studio_items: {
        Row: {
          board_item_id: string | null
          calculated_lead_time_weeks: number
          calculated_price: number
          catalog_item_id: string | null
          created_at: string | null
          custom_position: Json | null
          custom_rotation_y: number | null
          id: string
          is_anchor: boolean | null
          locked_finishes: NonNullable<Json>
          project_id: string | null
        }
        ComputedFields: never
        Insert: {
          board_item_id?: string | null
          calculated_lead_time_weeks: number
          calculated_price: number
          catalog_item_id?: string | null
          created_at?: string | null
          custom_position?: Json | null
          custom_rotation_y?: number | null
          id?: string
          is_anchor?: boolean | null
          locked_finishes: NonNullable<Json>
          project_id?: string | null
        }
        Update: {
          board_item_id?: string | null
          calculated_lead_time_weeks?: number
          calculated_price?: number
          catalog_item_id?: string | null
          created_at?: string | null
          custom_position?: Json | null
          custom_rotation_y?: number | null
          id?: string
          is_anchor?: boolean | null
          locked_finishes?: NonNullable<Json>
          project_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_studio_items_board_item_id_fkey"
            columns: ["board_item_id"]
            isOneToOne: false
            referencedRelation: "client_board_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_studio_items_catalog_item_id_fkey"
            columns: ["catalog_item_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_studio_items_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_visualiser_layouts: {
        Row: {
          layout: NonNullable<Json>
          project_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          layout?: NonNullable<Json>
          project_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          layout?: NonNullable<Json>
          project_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_visualiser_layouts_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: true
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_workspace_shares: {
        Row: {
          board_id: string
          created_at: string
          presentation: NonNullable<Json>
          project_key: string
          revoked: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          board_id: string
          created_at?: string
          presentation: NonNullable<Json>
          project_key: string
          revoked?: boolean
          user_id?: string
        }
        Update: {
          board_id?: string
          created_at?: string
          presentation?: NonNullable<Json>
          project_key?: string
          revoked?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_workspace_shares_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: true
            referencedRelation: "client_boards"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          ceiling_currency: string | null
          ceiling_ledger_enabled: boolean
          ceiling_tier_label: string | null
          ceiling_trade_discount_pct: number | null
          client_id: string | null
          client_markup_pct: number | null
          client_name: string
          color: string
          cover_image_url: string | null
          created_at: string
          id: string
          location: string
          location_city: string | null
          location_neighborhood: string | null
          name: string
          notes: string | null
          status: string
          studio_id: string | null
          style: string | null
          tags: string[]
          target_ceiling_cents: number | null
          target_completion_date: string | null
          trade_multiplier: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ceiling_currency?: string | null
          ceiling_ledger_enabled?: boolean
          ceiling_tier_label?: string | null
          ceiling_trade_discount_pct?: number | null
          client_id?: string | null
          client_markup_pct?: number | null
          client_name?: string
          color?: string
          cover_image_url?: string | null
          created_at?: string
          id?: string
          location?: string
          location_city?: string | null
          location_neighborhood?: string | null
          name?: string
          notes?: string | null
          status?: string
          studio_id?: string | null
          style?: string | null
          tags?: string[]
          target_ceiling_cents?: number | null
          target_completion_date?: string | null
          trade_multiplier?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          ceiling_currency?: string | null
          ceiling_ledger_enabled?: boolean
          ceiling_tier_label?: string | null
          ceiling_trade_discount_pct?: number | null
          client_id?: string | null
          client_markup_pct?: number | null
          client_name?: string
          color?: string
          cover_image_url?: string | null
          created_at?: string
          id?: string
          location?: string
          location_city?: string | null
          location_neighborhood?: string | null
          name?: string
          notes?: string | null
          status?: string
          studio_id?: string | null
          style?: string | null
          tags?: string[]
          target_ceiling_cents?: number | null
          target_completion_date?: string | null
          trade_multiplier?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      prospect_studios: {
        Row: {
          aesthetic_label: string | null
          aesthetic_summary: string | null
          business_email: string
          claimed_at: string | null
          created_at: string
          email_error: string | null
          email_sent_at: string | null
          email_sent_status: boolean
          enriched_at: string | null
          enrichment_attempts: number
          enrichment_error: string | null
          enrichment_status: string
          founder_name: string | null
          id: string
          lead_source: string
          matched_designers: NonNullable<Json>
          recent_design_keywords: string[]
          studio_name: string
          updated_at: string
          website_summary: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          aesthetic_label?: string | null
          aesthetic_summary?: string | null
          business_email: string
          claimed_at?: string | null
          created_at?: string
          email_error?: string | null
          email_sent_at?: string | null
          email_sent_status?: boolean
          enriched_at?: string | null
          enrichment_attempts?: number
          enrichment_error?: string | null
          enrichment_status?: string
          founder_name?: string | null
          id?: string
          lead_source?: string
          matched_designers?: NonNullable<Json>
          recent_design_keywords?: string[]
          studio_name: string
          updated_at?: string
          website_summary?: string | null
          website_url?: string | null
        }
        Update: {
          aesthetic_label?: string | null
          aesthetic_summary?: string | null
          business_email?: string
          claimed_at?: string | null
          created_at?: string
          email_error?: string | null
          email_sent_at?: string | null
          email_sent_status?: boolean
          enriched_at?: string | null
          enrichment_attempts?: number
          enrichment_error?: string | null
          enrichment_status?: string
          founder_name?: string | null
          id?: string
          lead_source?: string
          matched_designers?: NonNullable<Json>
          recent_design_keywords?: string[]
          studio_name?: string
          updated_at?: string
          website_summary?: string | null
          website_url?: string | null
        }
        Relationships: []
      }
      provenance_certificates: {
        Row: {
          appreciation_notes: string | null
          authenticity_statement: string | null
          certificate_number: string | null
          comparable_references: string | null
          created_at: string
          created_by: string | null
          designer_id: string
          edition_number: string | null
          edition_total: string | null
          estimated_value_range: string | null
          id: string
          is_published: boolean
          piece_title: string
          updated_at: string
          year_created: number | null
        }
        ComputedFields: never
        Insert: {
          appreciation_notes?: string | null
          authenticity_statement?: string | null
          certificate_number?: string | null
          comparable_references?: string | null
          created_at?: string
          created_by?: string | null
          designer_id: string
          edition_number?: string | null
          edition_total?: string | null
          estimated_value_range?: string | null
          id?: string
          is_published?: boolean
          piece_title: string
          updated_at?: string
          year_created?: number | null
        }
        Update: {
          appreciation_notes?: string | null
          authenticity_statement?: string | null
          certificate_number?: string | null
          comparable_references?: string | null
          created_at?: string
          created_by?: string | null
          designer_id?: string
          edition_number?: string | null
          edition_total?: string | null
          estimated_value_range?: string | null
          id?: string
          is_published?: boolean
          piece_title?: string
          updated_at?: string
          year_created?: number | null
        }
        Relationships: []
      }
      provenance_events: {
        Row: {
          certificate_id: string
          created_at: string
          description: string | null
          event_date: string
          event_type: string
          id: string
          location: string | null
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          certificate_id: string
          created_at?: string
          description?: string | null
          event_date: string
          event_type?: string
          id?: string
          location?: string | null
          sort_order?: number
          title: string
        }
        Update: {
          certificate_id?: string
          created_at?: string
          description?: string | null
          event_date?: string
          event_type?: string
          id?: string
          location?: string | null
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "provenance_events_certificate_id_fkey"
            columns: ["certificate_id"]
            isOneToOne: false
            referencedRelation: "provenance_certificates"
            referencedColumns: ["id"]
          },
        ]
      }
      public_download_events: {
        Row: {
          country: string
          created_at: string
          document_id: string | null
          document_label: string
          id: string
          source: string
        }
        ComputedFields: never
        Insert: {
          country?: string
          created_at?: string
          document_id?: string | null
          document_label?: string
          id?: string
          source?: string
        }
        Update: {
          country?: string
          created_at?: string
          document_id?: string | null
          document_label?: string
          id?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_download_events_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "trade_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_orders: {
        Row: {
          approval_date: string | null
          approved_by_manager: boolean
          created_at: string
          created_by: string | null
          due_date: string | null
          id: string
          invoice_status: string
          payment_status: string
          po_number: string | null
          quote_id: string | null
          supplier_id: string | null
          total_amount: number
        }
        ComputedFields: never
        Insert: {
          approval_date?: string | null
          approved_by_manager?: boolean
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          id?: string
          invoice_status?: string
          payment_status?: string
          po_number?: string | null
          quote_id?: string | null
          supplier_id?: string | null
          total_amount?: number
        }
        Update: {
          approval_date?: string | null
          approved_by_manager?: boolean
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          id?: string
          invoice_status?: string
          payment_status?: string
          po_number?: string | null
          quote_id?: string | null
          supplier_id?: string | null
          total_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_orders_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_orders_payable: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          currency: string
          designer_id: string | null
          designer_invoice_reference: string | null
          designer_invoice_status: string
          designer_name: string | null
          followup_flagged_at: string | null
          id: string
          invoice_received_at: string | null
          last_escalated_at: string | null
          line_item_id: string | null
          net_maison_margin: number
          notes: string | null
          order_id: string | null
          paid_at: string | null
          po_number: string | null
          purchase_cost_cogs: number
          purchase_order_id: string | null
          requires_manual_followup: boolean
          retail_discount_applied: number
          retail_rrp: number
          sold_price_gross: number
          stripe_payment_intent_id: string | null
          stripe_processing_fees: number
          stripe_session_id: string | null
          trade_program_id: string | null
          updated_at: string
          wholesale_discount_pct: number
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          currency?: string
          designer_id?: string | null
          designer_invoice_reference?: string | null
          designer_invoice_status?: string
          designer_name?: string | null
          followup_flagged_at?: string | null
          id?: string
          invoice_received_at?: string | null
          last_escalated_at?: string | null
          line_item_id?: string | null
          net_maison_margin?: number
          notes?: string | null
          order_id?: string | null
          paid_at?: string | null
          po_number?: string | null
          purchase_cost_cogs?: number
          purchase_order_id?: string | null
          requires_manual_followup?: boolean
          retail_discount_applied?: number
          retail_rrp?: number
          sold_price_gross?: number
          stripe_payment_intent_id?: string | null
          stripe_processing_fees?: number
          stripe_session_id?: string | null
          trade_program_id?: string | null
          updated_at?: string
          wholesale_discount_pct?: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          currency?: string
          designer_id?: string | null
          designer_invoice_reference?: string | null
          designer_invoice_status?: string
          designer_name?: string | null
          followup_flagged_at?: string | null
          id?: string
          invoice_received_at?: string | null
          last_escalated_at?: string | null
          line_item_id?: string | null
          net_maison_margin?: number
          notes?: string | null
          order_id?: string | null
          paid_at?: string | null
          po_number?: string | null
          purchase_cost_cogs?: number
          purchase_order_id?: string | null
          requires_manual_followup?: boolean
          retail_discount_applied?: number
          retail_rrp?: number
          sold_price_gross?: number
          stripe_payment_intent_id?: string | null
          stripe_processing_fees?: number
          stripe_session_id?: string | null
          trade_program_id?: string | null
          updated_at?: string
          wholesale_discount_pct?: number
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_success_at: string | null
          p256dh: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_success_at?: string | null
          p256dh: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_success_at?: string | null
          p256dh?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      quote_access_challenges: {
        Row: {
          attempts: number
          code_hash: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          share_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          share_id: string
        }
        Update: {
          attempts?: number
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          share_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_access_challenges_share_id_fkey"
            columns: ["share_id"]
            isOneToOne: false
            referencedRelation: "quote_client_shares"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_access_sessions: {
        Row: {
          expires_at: string
          share_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          share_id: string
          token_hash: string
        }
        Update: {
          expires_at?: string
          share_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_access_sessions_share_id_fkey"
            columns: ["share_id"]
            isOneToOne: false
            referencedRelation: "quote_client_shares"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_audit_events: {
        Row: {
          action: string
          actor_id: string
          actor_name: string
          id: string
          occurred_at: string
          quote_id: string
          related_quote_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          actor_name: string
          id?: string
          occurred_at?: string
          quote_id: string
          related_quote_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          actor_name?: string
          id?: string
          occurred_at?: string
          quote_id?: string
          related_quote_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quote_audit_events_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "trade_quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_audit_events_related_quote_id_fkey"
            columns: ["related_quote_id"]
            isOneToOne: false
            referencedRelation: "trade_quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_client_shares: {
        Row: {
          created_at: string
          created_by: string
          expires_at: string
          id: string
          public_slug: string | null
          quote_id: string
          recipient_email: string | null
          revoked_at: string | null
          snapshot: NonNullable<Json>
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          expires_at?: string
          id?: string
          public_slug?: string | null
          quote_id: string
          recipient_email?: string | null
          revoked_at?: string | null
          snapshot: NonNullable<Json>
          token_hash: string
        }
        Update: {
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          public_slug?: string | null
          quote_id?: string
          recipient_email?: string | null
          revoked_at?: string | null
          snapshot?: NonNullable<Json>
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_client_shares_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "trade_quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_email_log: {
        Row: {
          client_id: string | null
          created_at: string
          id: string
          note: string | null
          quote_id: string
          recipient_email: string
          sent_by: string
          sent_by_email: string | null
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          quote_id: string
          recipient_email: string
          sent_by: string
          sent_by_email?: string | null
        }
        Update: {
          client_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          quote_id?: string
          recipient_email?: string
          sent_by?: string
          sent_by_email?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quote_email_log_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "trade_quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_payment_links: {
        Row: {
          amount_cents: number
          created_at: string
          created_by: string | null
          currency: string
          expires_at: string | null
          id: string
          label: string
          paid_at: string | null
          payer_email: string | null
          payer_name: string | null
          quote_id: string
          status: string
          stripe_session_id: string | null
          token: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          created_by?: string | null
          currency: string
          expires_at?: string | null
          id?: string
          label?: string
          paid_at?: string | null
          payer_email?: string | null
          payer_name?: string | null
          quote_id: string
          status?: string
          stripe_session_id?: string | null
          token?: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          expires_at?: string | null
          id?: string
          label?: string
          paid_at?: string | null
          payer_email?: string | null
          payer_name?: string | null
          quote_id?: string
          status?: string
          stripe_session_id?: string | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_payment_links_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "trade_quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      quotes: {
        Row: {
          created_at: string
          created_by: string | null
          file_url: string | null
          id: string
          quote_number: string | null
          status: string
          supplier_id: string | null
          total_amount: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          file_url?: string | null
          id?: string
          quote_number?: string | null
          status?: string
          supplier_id?: string | null
          total_amount?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          file_url?: string | null
          id?: string
          quote_number?: string | null
          status?: string
          supplier_id?: string | null
          total_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "quotes_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      reference_styles: {
        Row: {
          created_at: string
          created_by: string
          id: string
          image_url: string
          mode: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          image_url: string
          mode: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          image_url?: string
          mode?: string
          updated_at?: string
        }
        Relationships: []
      }
      regional_logistics_rules: {
        Row: {
          city: string
          created_at: string
          id: number
          multiplier: number
          neighborhood: string | null
          shipping_tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city: string
          created_at?: string
          id?: number
          multiplier: number
          neighborhood?: string | null
          shipping_tier: string
          updated_at?: string
        }
        Update: {
          city?: string
          created_at?: string
          id?: number
          multiplier?: number
          neighborhood?: string | null
          shipping_tier?: string
          updated_at?: string
        }
        Relationships: []
      }
      regional_logistics_tiers: {
        Row: {
          base_shipping_markup: number
          created_at: string
          delivery_mode: string
          estimated_lead_time: string
          hub_city: string | null
          id: string
          notes: string | null
          region_tier: Database["public"]["Enums"]["region_tier"]
          show_singapore_tax: boolean
          tax_handling_mode: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_shipping_markup?: number
          created_at?: string
          delivery_mode?: string
          estimated_lead_time?: string
          hub_city?: string | null
          id?: string
          notes?: string | null
          region_tier: Database["public"]["Enums"]["region_tier"]
          show_singapore_tax?: boolean
          tax_handling_mode?: string
          updated_at?: string
        }
        Update: {
          base_shipping_markup?: number
          created_at?: string
          delivery_mode?: string
          estimated_lead_time?: string
          hub_city?: string | null
          id?: string
          notes?: string | null
          region_tier?: Database["public"]["Enums"]["region_tier"]
          show_singapore_tax?: boolean
          tax_handling_mode?: string
          updated_at?: string
        }
        Relationships: []
      }
      registration_alert_events: {
        Row: {
          attempts: number
          created_at: string
          email_done: NonNullable<Json>
          event_type: string
          id: string
          last_error: string | null
          lease_until: string | null
          next_attempt_at: string
          source_id: string
          source_table: string
          status: string
          whatsapp_done: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          email_done?: NonNullable<Json>
          event_type: string
          id?: string
          last_error?: string | null
          lease_until?: string | null
          next_attempt_at?: string
          source_id: string
          source_table: string
          status?: string
          whatsapp_done?: NonNullable<Json>
        }
        Update: {
          attempts?: number
          created_at?: string
          email_done?: NonNullable<Json>
          event_type?: string
          id?: string
          last_error?: string | null
          lease_until?: string | null
          next_attempt_at?: string
          source_id?: string
          source_table?: string
          status?: string
          whatsapp_done?: NonNullable<Json>
        }
        Relationships: []
      }
      residence_layouts: {
        Row: {
          created_at: string
          developer_project_id: string
          eye_level_shell_urls: NonNullable<Json>
          floorplan_url: string | null
          id: string
          name: string
          rendered_floorplan_url: string | null
          room_environment_glb: string | null
          specs_label: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          developer_project_id: string
          eye_level_shell_urls?: NonNullable<Json>
          floorplan_url?: string | null
          id?: string
          name: string
          rendered_floorplan_url?: string | null
          room_environment_glb?: string | null
          specs_label?: string | null
        }
        Update: {
          created_at?: string
          developer_project_id?: string
          eye_level_shell_urls?: NonNullable<Json>
          floorplan_url?: string | null
          id?: string
          name?: string
          rendered_floorplan_url?: string | null
          room_environment_glb?: string | null
          specs_label?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "residence_layouts_developer_project_id_fkey"
            columns: ["developer_project_id"]
            isOneToOne: false
            referencedRelation: "developer_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      residence_room_renders: {
        Row: {
          camera_schematic_data: Json | null
          camera_schematic_url: string | null
          created_at: string
          furniture_package_id: string
          gallery_views: NonNullable<Json>
          hotspots: NonNullable<Json>
          id: string
          placement_targets: NonNullable<Json>
          render_url: string | null
          residence_layout_id: string
          room_name: string
          room_type: string
          selection_signature: string
          shell_url: string
          slot_ids: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          camera_schematic_data?: Json | null
          camera_schematic_url?: string | null
          created_at?: string
          furniture_package_id: string
          gallery_views?: NonNullable<Json>
          hotspots?: NonNullable<Json>
          id?: string
          placement_targets?: NonNullable<Json>
          render_url?: string | null
          residence_layout_id: string
          room_name: string
          room_type: string
          selection_signature: string
          shell_url: string
          slot_ids: string[]
          updated_at?: string
        }
        Update: {
          camera_schematic_data?: Json | null
          camera_schematic_url?: string | null
          created_at?: string
          furniture_package_id?: string
          gallery_views?: NonNullable<Json>
          hotspots?: NonNullable<Json>
          id?: string
          placement_targets?: NonNullable<Json>
          render_url?: string | null
          residence_layout_id?: string
          room_name?: string
          room_type?: string
          selection_signature?: string
          shell_url?: string
          slot_ids?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "residence_room_renders_furniture_package_id_residence_layo_fkey"
            columns: ["furniture_package_id", "residence_layout_id"]
            isOneToOne: false
            referencedRelation: "furniture_packages"
            referencedColumns: ["id", "residence_layout_id"]
          },
          {
            foreignKeyName: "residence_room_renders_residence_layout_id_fkey"
            columns: ["residence_layout_id"]
            isOneToOne: false
            referencedRelation: "residence_layouts"
            referencedColumns: ["id"]
          },
        ]
      }
      residence_room_shells: {
        Row: {
          camera_schematic_data: Json | null
          camera_schematic_url: string | null
          id: string
          residence_layout_id: string
          room_name: string
          room_type: string
          shell_url: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          camera_schematic_data?: Json | null
          camera_schematic_url?: string | null
          id?: string
          residence_layout_id: string
          room_name: string
          room_type: string
          shell_url: string
          updated_at?: string
        }
        Update: {
          camera_schematic_data?: Json | null
          camera_schematic_url?: string | null
          id?: string
          residence_layout_id?: string
          room_name?: string
          room_type?: string
          shell_url?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "residence_room_shells_residence_layout_id_fkey"
            columns: ["residence_layout_id"]
            isOneToOne: false
            referencedRelation: "residence_layouts"
            referencedColumns: ["id"]
          },
        ]
      }
      room_planner_projects: {
        Row: {
          created_at: string
          id: string
          name: string
          pixels_per_meter: number
          placed_products: NonNullable<Json>
          plan_image_url: string | null
          rooms: NonNullable<Json>
          updated_at: string
          user_id: string
          wall_height: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name?: string
          pixels_per_meter?: number
          placed_products?: NonNullable<Json>
          plan_image_url?: string | null
          rooms?: NonNullable<Json>
          updated_at?: string
          user_id: string
          wall_height?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          pixels_per_meter?: number
          placed_products?: NonNullable<Json>
          plan_image_url?: string | null
          rooms?: NonNullable<Json>
          updated_at?: string
          user_id?: string
          wall_height?: number
        }
        Relationships: []
      }
      sample_request_audit_log: {
        Row: {
          changed_by: string | null
          created_at: string
          id: string
          new_status: string
          notes: string | null
          old_status: string | null
          request_id: string
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          id?: string
          new_status: string
          notes?: string | null
          old_status?: string | null
          request_id: string
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          id?: string
          new_status?: string
          notes?: string | null
          old_status?: string | null
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sample_request_audit_log_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "trade_sample_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      scrape_configs: {
        Row: {
          brand_name: string
          category: string
          chunk_delay: number
          chunk_size: number
          created_at: string
          created_by: string | null
          extract_prompt: string | null
          id: string
          is_active: boolean
          last_run_at: string | null
          last_run_result: Json | null
          location: string
          schedule_cron: string | null
          updated_at: string
          urls: string[]
        }
        ComputedFields: never
        Insert: {
          brand_name: string
          category?: string
          chunk_delay?: number
          chunk_size?: number
          created_at?: string
          created_by?: string | null
          extract_prompt?: string | null
          id?: string
          is_active?: boolean
          last_run_at?: string | null
          last_run_result?: Json | null
          location?: string
          schedule_cron?: string | null
          updated_at?: string
          urls?: string[]
        }
        Update: {
          brand_name?: string
          category?: string
          chunk_delay?: number
          chunk_size?: number
          created_at?: string
          created_by?: string | null
          extract_prompt?: string | null
          id?: string
          is_active?: boolean
          last_run_at?: string | null
          last_run_result?: Json | null
          location?: string
          schedule_cron?: string | null
          updated_at?: string
          urls?: string[]
        }
        Relationships: []
      }
      scrape_runs: {
        Row: {
          brand_name: string
          category: string
          completed_at: string
          created_at: string
          duration_seconds: number
          error_message: string | null
          errors: number
          id: string
          inserted: number
          started_at: string
          status: string
          total_scraped: number
          total_urls: number
          updated: number
        }
        ComputedFields: never
        Insert: {
          brand_name: string
          category?: string
          completed_at?: string
          created_at?: string
          duration_seconds?: number
          error_message?: string | null
          errors?: number
          id?: string
          inserted?: number
          started_at?: string
          status?: string
          total_scraped?: number
          total_urls?: number
          updated?: number
        }
        Update: {
          brand_name?: string
          category?: string
          completed_at?: string
          created_at?: string
          duration_seconds?: number
          error_message?: string | null
          errors?: number
          id?: string
          inserted?: number
          started_at?: string
          status?: string
          total_scraped?: number
          total_urls?: number
          updated?: number
        }
        Relationships: []
      }
      section_heroes: {
        Row: {
          created_at: string
          gravity: string
          id: string
          image_url: string
          section_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gravity?: string
          id?: string
          image_url: string
          section_key: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          gravity?: string
          id?: string
          image_url?: string
          section_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      security_alert_state: {
        Row: {
          id: string
          last_alerted_at: string | null
          payload: Json | null
        }
        ComputedFields: never
        Insert: {
          id: string
          last_alerted_at?: string | null
          payload?: Json | null
        }
        Update: {
          id?: string
          last_alerted_at?: string | null
          payload?: Json | null
        }
        Relationships: []
      }
      security_audit_events: {
        Row: {
          details: NonNullable<Json>
          event_type: string
          id: string
          ip: string | null
          occurred_at: string
          source: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          details?: NonNullable<Json>
          event_type: string
          id?: string
          ip?: string | null
          occurred_at?: string
          source: string
          user_id?: string | null
        }
        Update: {
          details?: NonNullable<Json>
          event_type?: string
          id?: string
          ip?: string | null
          occurred_at?: string
          source?: string
          user_id?: string | null
        }
        Relationships: []
      }
      shipping_duty_rates: {
        Row: {
          active: boolean
          category: string
          created_at: string
          dest_country: string
          duty_percent: number
          hs_chapter: string
          id: string
          notes: string | null
          updated_at: string
          vat_percent: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string
          created_at?: string
          dest_country: string
          duty_percent?: number
          hs_chapter?: string
          id?: string
          notes?: string | null
          updated_at?: string
          vat_percent?: number
        }
        Update: {
          active?: boolean
          category?: string
          created_at?: string
          dest_country?: string
          duty_percent?: number
          hs_chapter?: string
          id?: string
          notes?: string | null
          updated_at?: string
          vat_percent?: number
        }
        Relationships: []
      }
      shipping_lanes: {
        Row: {
          active: boolean
          carrier_name: string
          created_at: string
          dest_country: string
          dest_zone: string
          id: string
          mode: string
          notes: string | null
          origin_city: string
          origin_country: string
          source: string
          transit_days_max: number
          transit_days_min: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          carrier_name: string
          created_at?: string
          dest_country: string
          dest_zone?: string
          id?: string
          mode: string
          notes?: string | null
          origin_city?: string
          origin_country: string
          source?: string
          transit_days_max?: number
          transit_days_min?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          carrier_name?: string
          created_at?: string
          dest_country?: string
          dest_zone?: string
          id?: string
          mode?: string
          notes?: string | null
          origin_city?: string
          origin_country?: string
          source?: string
          transit_days_max?: number
          transit_days_min?: number
          updated_at?: string
        }
        Relationships: []
      }
      shipping_quotes: {
        Row: {
          computed_breakdown: NonNullable<Json>
          confirmed_at: string | null
          created_at: string
          currency: string
          customs_cents: number
          declared_value_cents: number
          dest_address: string | null
          dest_city: string
          dest_country: string
          dest_zone: string | null
          duty_cents: number
          freight_cents: number
          fuel_cents: number
          handling_cents: number
          id: string
          insurance_cents: number
          last_mile_cents: number
          notes: string | null
          order_timeline_id: string | null
          origin_address: string | null
          origin_city: string
          origin_country: string
          quote_id: string | null
          selected_carrier: string | null
          selected_lane_id: string | null
          selected_mode: string | null
          status: string
          total_cents: number
          total_volume_cbm: number
          total_weight_kg: number
          updated_at: string
          user_id: string
          valid_until: string | null
          vat_cents: number
        }
        ComputedFields: never
        Insert: {
          computed_breakdown?: NonNullable<Json>
          confirmed_at?: string | null
          created_at?: string
          currency?: string
          customs_cents?: number
          declared_value_cents?: number
          dest_address?: string | null
          dest_city?: string
          dest_country?: string
          dest_zone?: string | null
          duty_cents?: number
          freight_cents?: number
          fuel_cents?: number
          handling_cents?: number
          id?: string
          insurance_cents?: number
          last_mile_cents?: number
          notes?: string | null
          order_timeline_id?: string | null
          origin_address?: string | null
          origin_city?: string
          origin_country?: string
          quote_id?: string | null
          selected_carrier?: string | null
          selected_lane_id?: string | null
          selected_mode?: string | null
          status?: string
          total_cents?: number
          total_volume_cbm?: number
          total_weight_kg?: number
          updated_at?: string
          user_id: string
          valid_until?: string | null
          vat_cents?: number
        }
        Update: {
          computed_breakdown?: NonNullable<Json>
          confirmed_at?: string | null
          created_at?: string
          currency?: string
          customs_cents?: number
          declared_value_cents?: number
          dest_address?: string | null
          dest_city?: string
          dest_country?: string
          dest_zone?: string | null
          duty_cents?: number
          freight_cents?: number
          fuel_cents?: number
          handling_cents?: number
          id?: string
          insurance_cents?: number
          last_mile_cents?: number
          notes?: string | null
          order_timeline_id?: string | null
          origin_address?: string | null
          origin_city?: string
          origin_country?: string
          quote_id?: string | null
          selected_carrier?: string | null
          selected_lane_id?: string | null
          selected_mode?: string | null
          status?: string
          total_cents?: number
          total_volume_cbm?: number
          total_weight_kg?: number
          updated_at?: string
          user_id?: string
          valid_until?: string | null
          vat_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "shipping_quotes_order_timeline_id_fkey"
            columns: ["order_timeline_id"]
            isOneToOne: false
            referencedRelation: "order_timeline"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shipping_quotes_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "trade_quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shipping_quotes_selected_lane_id_fkey"
            columns: ["selected_lane_id"]
            isOneToOne: false
            referencedRelation: "shipping_lanes"
            referencedColumns: ["id"]
          },
        ]
      }
      shipping_rate_brackets: {
        Row: {
          base_rate_cents: number
          created_at: string
          currency: string
          id: string
          lane_id: string
          max_volume_cbm: number
          max_weight_kg: number
          min_charge_cents: number
          min_volume_cbm: number
          min_weight_kg: number
          rate_per_cbm_cents: number
          rate_per_kg_cents: number
          source: string
          updated_at: string
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          base_rate_cents?: number
          created_at?: string
          currency?: string
          id?: string
          lane_id: string
          max_volume_cbm?: number
          max_weight_kg?: number
          min_charge_cents?: number
          min_volume_cbm?: number
          min_weight_kg?: number
          rate_per_cbm_cents?: number
          rate_per_kg_cents?: number
          source?: string
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Update: {
          base_rate_cents?: number
          created_at?: string
          currency?: string
          id?: string
          lane_id?: string
          max_volume_cbm?: number
          max_weight_kg?: number
          min_charge_cents?: number
          min_volume_cbm?: number
          min_weight_kg?: number
          rate_per_cbm_cents?: number
          rate_per_kg_cents?: number
          source?: string
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shipping_rate_brackets_lane_id_fkey"
            columns: ["lane_id"]
            isOneToOne: false
            referencedRelation: "shipping_lanes"
            referencedColumns: ["id"]
          },
        ]
      }
      shipping_surcharges: {
        Row: {
          active: boolean
          calc_method: string
          carrier_name: string | null
          created_at: string
          currency: string
          dest_country: string | null
          dest_zone: string | null
          id: string
          lane_id: string | null
          notes: string | null
          scope: string
          surcharge_type: string
          updated_at: string
          value_numeric: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          calc_method: string
          carrier_name?: string | null
          created_at?: string
          currency?: string
          dest_country?: string | null
          dest_zone?: string | null
          id?: string
          lane_id?: string | null
          notes?: string | null
          scope?: string
          surcharge_type: string
          updated_at?: string
          value_numeric?: number
        }
        Update: {
          active?: boolean
          calc_method?: string
          carrier_name?: string | null
          created_at?: string
          currency?: string
          dest_country?: string | null
          dest_zone?: string | null
          id?: string
          lane_id?: string | null
          notes?: string | null
          scope?: string
          surcharge_type?: string
          updated_at?: string
          value_numeric?: number
        }
        Relationships: [
          {
            foreignKeyName: "shipping_surcharges_lane_id_fkey"
            columns: ["lane_id"]
            isOneToOne: false
            referencedRelation: "shipping_lanes"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_order_items: {
        Row: {
          created_at: string
          designer_name: string | null
          designer_slug: string | null
          duty_rate: number | null
          finish_label: string | null
          hs6_code: string | null
          id: string
          image_url: string | null
          lead_time: string | null
          line_total_cents: number
          order_id: string
          origin_country: string | null
          pick_id: string | null
          product_slug: string | null
          quantity: number
          title: string
          unit_price_cents: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          designer_name?: string | null
          designer_slug?: string | null
          duty_rate?: number | null
          finish_label?: string | null
          hs6_code?: string | null
          id?: string
          image_url?: string | null
          lead_time?: string | null
          line_total_cents?: number
          order_id: string
          origin_country?: string | null
          pick_id?: string | null
          product_slug?: string | null
          quantity?: number
          title: string
          unit_price_cents?: number
        }
        Update: {
          created_at?: string
          designer_name?: string | null
          designer_slug?: string | null
          duty_rate?: number | null
          finish_label?: string | null
          hs6_code?: string | null
          id?: string
          image_url?: string | null
          lead_time?: string | null
          line_total_cents?: number
          order_id?: string
          origin_country?: string | null
          pick_id?: string | null
          product_slug?: string | null
          quantity?: number
          title?: string
          unit_price_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "shop_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "shop_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_order_tax_audit: {
        Row: {
          actor_email: string | null
          actor_id: string | null
          actor_kind: string
          after_buyer_tax_id: string | null
          after_tax_cents: number
          after_tax_label: string | null
          after_total_cents: number
          before_buyer_tax_id: string | null
          before_tax_cents: number | null
          before_tax_label: string | null
          before_total_cents: number | null
          buyer_emailed: boolean
          changed_at: string
          id: string
          order_id: string
        }
        ComputedFields: never
        Insert: {
          actor_email?: string | null
          actor_id?: string | null
          actor_kind?: string
          after_buyer_tax_id?: string | null
          after_tax_cents: number
          after_tax_label?: string | null
          after_total_cents: number
          before_buyer_tax_id?: string | null
          before_tax_cents?: number | null
          before_tax_label?: string | null
          before_total_cents?: number | null
          buyer_emailed?: boolean
          changed_at?: string
          id?: string
          order_id: string
        }
        Update: {
          actor_email?: string | null
          actor_id?: string | null
          actor_kind?: string
          after_buyer_tax_id?: string | null
          after_tax_cents?: number
          after_tax_label?: string | null
          after_total_cents?: number
          before_buyer_tax_id?: string | null
          before_tax_cents?: number | null
          before_tax_label?: string | null
          before_total_cents?: number | null
          buyer_emailed?: boolean
          changed_at?: string
          id?: string
          order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_order_tax_audit_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "shop_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_orders: {
        Row: {
          budget_approved_at: string | null
          buyer_registry_country: string | null
          buyer_tax_country: string | null
          buyer_tax_id: string | null
          buyer_tax_id_verification_source: string | null
          buyer_tax_id_verified: boolean
          buyer_type: string | null
          company_name: string | null
          company_registration_number: string | null
          compliance_flagged_at: string | null
          compliance_review_reason: string | null
          compliance_review_status: string | null
          created_at: string
          credit_check_status: string | null
          credit_exposure_eur_cents: number | null
          credit_limit_eur_cents: number | null
          currency: string
          customer_po_number: string | null
          customs_clearance_cents: number
          customs_route: string | null
          customs_statement: string | null
          ddp_handling_cents: number
          deferred_import_cents: number
          delivery_term: string | null
          discount_cents: number
          discount_label: string | null
          discount_pct: number
          email: string | null
          estimated_duty_cents: number
          export_evidence_captured_at: string | null
          export_evidence_declaration_hash: string | null
          export_evidence_tracking_id: string | null
          full_name: string | null
          id: string
          import_clearance_cents: number
          import_duty_cents: number
          import_tax_cents: number
          import_total_cents: number
          marked_paid_by: string | null
          merchant_ioss_number: string | null
          merchant_tax_identifier: string | null
          merchant_tax_registration: string | null
          notes: string | null
          order_ref: string
          paid_at: string | null
          payment_channel: string | null
          payment_confirmation_sent_at: string | null
          payment_method: string
          payment_receipt_path: string | null
          phone: string | null
          po_payment_terms: string | null
          po_review_status: string | null
          proforma_invoice_path: string | null
          region_tier: string | null
          requires_ddp_clearance: boolean
          ship_from_country: string | null
          shipping_address: string | null
          shipping_cents: number
          shipping_country: string | null
          status: string
          stripe_session_id: string | null
          subtotal_cents: number
          tax_cents: number
          tax_label: string | null
          tax_rate: number | null
          tax_statement: string | null
          tax_treatment: string | null
          total_cents: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          budget_approved_at?: string | null
          buyer_registry_country?: string | null
          buyer_tax_country?: string | null
          buyer_tax_id?: string | null
          buyer_tax_id_verification_source?: string | null
          buyer_tax_id_verified?: boolean
          buyer_type?: string | null
          company_name?: string | null
          company_registration_number?: string | null
          compliance_flagged_at?: string | null
          compliance_review_reason?: string | null
          compliance_review_status?: string | null
          created_at?: string
          credit_check_status?: string | null
          credit_exposure_eur_cents?: number | null
          credit_limit_eur_cents?: number | null
          currency?: string
          customer_po_number?: string | null
          customs_clearance_cents?: number
          customs_route?: string | null
          customs_statement?: string | null
          ddp_handling_cents?: number
          deferred_import_cents?: number
          delivery_term?: string | null
          discount_cents?: number
          discount_label?: string | null
          discount_pct?: number
          email?: string | null
          estimated_duty_cents?: number
          export_evidence_captured_at?: string | null
          export_evidence_declaration_hash?: string | null
          export_evidence_tracking_id?: string | null
          full_name?: string | null
          id?: string
          import_clearance_cents?: number
          import_duty_cents?: number
          import_tax_cents?: number
          import_total_cents?: number
          marked_paid_by?: string | null
          merchant_ioss_number?: string | null
          merchant_tax_identifier?: string | null
          merchant_tax_registration?: string | null
          notes?: string | null
          order_ref: string
          paid_at?: string | null
          payment_channel?: string | null
          payment_confirmation_sent_at?: string | null
          payment_method?: string
          payment_receipt_path?: string | null
          phone?: string | null
          po_payment_terms?: string | null
          po_review_status?: string | null
          proforma_invoice_path?: string | null
          region_tier?: string | null
          requires_ddp_clearance?: boolean
          ship_from_country?: string | null
          shipping_address?: string | null
          shipping_cents?: number
          shipping_country?: string | null
          status?: string
          stripe_session_id?: string | null
          subtotal_cents?: number
          tax_cents?: number
          tax_label?: string | null
          tax_rate?: number | null
          tax_statement?: string | null
          tax_treatment?: string | null
          total_cents?: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          budget_approved_at?: string | null
          buyer_registry_country?: string | null
          buyer_tax_country?: string | null
          buyer_tax_id?: string | null
          buyer_tax_id_verification_source?: string | null
          buyer_tax_id_verified?: boolean
          buyer_type?: string | null
          company_name?: string | null
          company_registration_number?: string | null
          compliance_flagged_at?: string | null
          compliance_review_reason?: string | null
          compliance_review_status?: string | null
          created_at?: string
          credit_check_status?: string | null
          credit_exposure_eur_cents?: number | null
          credit_limit_eur_cents?: number | null
          currency?: string
          customer_po_number?: string | null
          customs_clearance_cents?: number
          customs_route?: string | null
          customs_statement?: string | null
          ddp_handling_cents?: number
          deferred_import_cents?: number
          delivery_term?: string | null
          discount_cents?: number
          discount_label?: string | null
          discount_pct?: number
          email?: string | null
          estimated_duty_cents?: number
          export_evidence_captured_at?: string | null
          export_evidence_declaration_hash?: string | null
          export_evidence_tracking_id?: string | null
          full_name?: string | null
          id?: string
          import_clearance_cents?: number
          import_duty_cents?: number
          import_tax_cents?: number
          import_total_cents?: number
          marked_paid_by?: string | null
          merchant_ioss_number?: string | null
          merchant_tax_identifier?: string | null
          merchant_tax_registration?: string | null
          notes?: string | null
          order_ref?: string
          paid_at?: string | null
          payment_channel?: string | null
          payment_confirmation_sent_at?: string | null
          payment_method?: string
          payment_receipt_path?: string | null
          phone?: string | null
          po_payment_terms?: string | null
          po_review_status?: string | null
          proforma_invoice_path?: string | null
          region_tier?: string | null
          requires_ddp_clearance?: boolean
          ship_from_country?: string | null
          shipping_address?: string | null
          shipping_cents?: number
          shipping_country?: string | null
          status?: string
          stripe_session_id?: string | null
          subtotal_cents?: number
          tax_cents?: number
          tax_label?: string | null
          tax_rate?: number | null
          tax_statement?: string | null
          tax_treatment?: string | null
          total_cents?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      sitemap_products: {
        Row: {
          id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          id: string
          updated_at?: string | null
        }
        Update: {
          id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      spec_sheet_catalogue_replacements: {
        Row: {
          replacement_product_id: string
          source_product_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          replacement_product_id: string
          source_product_id: string
          user_id: string
        }
        Update: {
          replacement_product_id?: string
          source_product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "spec_sheet_catalogue_replacements_replacement_product_id_fkey"
            columns: ["replacement_product_id"]
            isOneToOne: false
            referencedRelation: "trade_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spec_sheet_catalogue_replacements_replacement_product_id_fkey"
            columns: ["replacement_product_id"]
            isOneToOne: false
            referencedRelation: "trade_products_public_rrp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spec_sheet_catalogue_replacements_source_product_id_fkey"
            columns: ["source_product_id"]
            isOneToOne: false
            referencedRelation: "trade_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spec_sheet_catalogue_replacements_source_product_id_fkey"
            columns: ["source_product_id"]
            isOneToOne: false
            referencedRelation: "trade_products_public_rrp"
            referencedColumns: ["id"]
          },
        ]
      }
      spec_sheet_item_rooms: {
        Row: {
          quote_item_id: string
          room_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          quote_item_id: string
          room_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          quote_item_id?: string
          room_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "spec_sheet_item_rooms_quote_item_id_fkey"
            columns: ["quote_item_id"]
            isOneToOne: false
            referencedRelation: "trade_quote_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spec_sheet_item_rooms_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "spec_sheet_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      spec_sheet_rooms: {
        Row: {
          budget_cents: number | null
          created_at: string
          currency: string
          id: string
          name: string
          position: number
          project_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          budget_cents?: number | null
          created_at?: string
          currency?: string
          id?: string
          name: string
          position?: number
          project_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          budget_cents?: number | null
          created_at?: string
          currency?: string
          id?: string
          name?: string
          position?: number
          project_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "spec_sheet_rooms_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_delivery_checks: {
        Row: {
          available: boolean
          checked_at: string
          id: number
          missing_live_events: number
        }
        ComputedFields: never
        Insert: {
          available: boolean
          checked_at?: string
          id?: never
          missing_live_events?: number
        }
        Update: {
          available?: boolean
          checked_at?: string
          id?: never
          missing_live_events?: number
        }
        Relationships: []
      }
      studio_aesthetic_dna: {
        Row: {
          aesthetic_label: string | null
          aesthetic_summary: string | null
          analyzed_at: string | null
          attempts: number
          created_at: string
          dominant_tones: string[]
          error: string | null
          historical_affinities: string[]
          id: string
          image_urls: string[]
          materials: string[]
          model: string | null
          predicted_designer_matches: NonNullable<Json>
          raw_analysis: Json | null
          source_url: string | null
          status: string
          trade_account_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aesthetic_label?: string | null
          aesthetic_summary?: string | null
          analyzed_at?: string | null
          attempts?: number
          created_at?: string
          dominant_tones?: string[]
          error?: string | null
          historical_affinities?: string[]
          id?: string
          image_urls?: string[]
          materials?: string[]
          model?: string | null
          predicted_designer_matches?: NonNullable<Json>
          raw_analysis?: Json | null
          source_url?: string | null
          status?: string
          trade_account_id: string
          updated_at?: string
        }
        Update: {
          aesthetic_label?: string | null
          aesthetic_summary?: string | null
          analyzed_at?: string | null
          attempts?: number
          created_at?: string
          dominant_tones?: string[]
          error?: string | null
          historical_affinities?: string[]
          id?: string
          image_urls?: string[]
          materials?: string[]
          model?: string | null
          predicted_designer_matches?: NonNullable<Json>
          raw_analysis?: Json | null
          source_url?: string | null
          status?: string
          trade_account_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "studio_aesthetic_dna_trade_account_id_fkey"
            columns: ["trade_account_id"]
            isOneToOne: true
            referencedRelation: "trade_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      studio_alerts: {
        Row: {
          board_id: string | null
          body: string
          created_at: string
          id: string
          kind: string
          product_id: string | null
          project_name: string | null
          pushed_at: string | null
          read_at: string | null
          title: string
          updated_at: string
          url: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          board_id?: string | null
          body: string
          created_at?: string
          id?: string
          kind?: string
          product_id?: string | null
          project_name?: string | null
          pushed_at?: string | null
          read_at?: string | null
          title: string
          updated_at?: string
          url?: string | null
          user_id: string
        }
        Update: {
          board_id?: string | null
          body?: string
          created_at?: string
          id?: string
          kind?: string
          product_id?: string | null
          project_name?: string | null
          pushed_at?: string | null
          read_at?: string | null
          title?: string
          updated_at?: string
          url?: string | null
          user_id?: string
        }
        Relationships: []
      }
      studio_evidence_runs: {
        Row: {
          error: string | null
          finished_at: string | null
          id: string
          images_cached: number
          images_found: number
          images_reused: number
          outcome: string
          rate_limited_count: number
          reader_failures: NonNullable<Json>
          skipped: NonNullable<Json>
          started_at: string
          studio_name: string | null
          trade_account_id: string
        }
        ComputedFields: never
        Insert: {
          error?: string | null
          finished_at?: string | null
          id?: string
          images_cached?: number
          images_found?: number
          images_reused?: number
          outcome?: string
          rate_limited_count?: number
          reader_failures?: NonNullable<Json>
          skipped?: NonNullable<Json>
          started_at?: string
          studio_name?: string | null
          trade_account_id: string
        }
        Update: {
          error?: string | null
          finished_at?: string | null
          id?: string
          images_cached?: number
          images_found?: number
          images_reused?: number
          outcome?: string
          rate_limited_count?: number
          reader_failures?: NonNullable<Json>
          skipped?: NonNullable<Json>
          started_at?: string
          studio_name?: string | null
          trade_account_id?: string
        }
        Relationships: []
      }
      studio_favorite_pairings: {
        Row: {
          created_at: string
          product_id: string
          reference_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          product_id: string
          reference_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          product_id?: string
          reference_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "studio_favorite_pairings_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "trade_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "studio_favorite_pairings_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "trade_products_public_rrp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "studio_favorite_pairings_reference_id_fkey"
            columns: ["reference_id"]
            isOneToOne: false
            referencedRelation: "trade_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "studio_favorite_pairings_reference_id_fkey"
            columns: ["reference_id"]
            isOneToOne: false
            referencedRelation: "trade_products_public_rrp"
            referencedColumns: ["id"]
          },
        ]
      }
      studio_invite_events: {
        Row: {
          actor_id: string | null
          created_at: string
          email: string
          event: string
          id: string
          invite_id: string
          role: Database["public"]["Enums"]["studio_role"] | null
          studio_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          email: string
          event: string
          id?: string
          invite_id: string
          role?: Database["public"]["Enums"]["studio_role"] | null
          studio_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          email?: string
          event?: string
          id?: string
          invite_id?: string
          role?: Database["public"]["Enums"]["studio_role"] | null
          studio_id?: string
        }
        Relationships: []
      }
      studio_invites: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          role: Database["public"]["Enums"]["studio_role"]
          studio_id: string
          token: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by: string
          role?: Database["public"]["Enums"]["studio_role"]
          studio_id: string
          token?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string
          role?: Database["public"]["Enums"]["studio_role"]
          studio_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "studio_invites_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      studio_lead_events: {
        Row: {
          country: string | null
          created_at: string
          cta_kind: string | null
          event_type: string
          filter_key: string | null
          filter_value: string | null
          id: string
          referrer: string | null
          studio_id: string | null
          user_agent: string | null
          user_id: string | null
          visitor_hash: string | null
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          created_at?: string
          cta_kind?: string | null
          event_type: string
          filter_key?: string | null
          filter_value?: string | null
          id?: string
          referrer?: string | null
          studio_id?: string | null
          user_agent?: string | null
          user_id?: string | null
          visitor_hash?: string | null
        }
        Update: {
          country?: string | null
          created_at?: string
          cta_kind?: string | null
          event_type?: string
          filter_key?: string | null
          filter_value?: string | null
          id?: string
          referrer?: string | null
          studio_id?: string | null
          user_agent?: string | null
          user_id?: string | null
          visitor_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "studio_lead_events_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "featured_studios"
            referencedColumns: ["id"]
          },
        ]
      }
      studio_members: {
        Row: {
          id: string
          invited_by: string | null
          joined_at: string
          role: Database["public"]["Enums"]["studio_role"]
          studio_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          invited_by?: string | null
          joined_at?: string
          role?: Database["public"]["Enums"]["studio_role"]
          studio_id: string
          user_id: string
        }
        Update: {
          id?: string
          invited_by?: string | null
          joined_at?: string
          role?: Database["public"]["Enums"]["studio_role"]
          studio_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "studio_members_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      studio_payout_accounts: {
        Row: {
          account_holder_name: string
          ach_account_number: string | null
          ach_routing_number: string | null
          bank_address: string | null
          bank_name: string | null
          country_code: string
          created_at: string
          created_by: string
          currency: string
          iban: string | null
          id: string
          is_default: boolean
          label: string
          stripe_connect_account_id: string | null
          stripe_connect_status: string
          studio_id: string
          swift_bic: string | null
          tax_form_document_path: string | null
          tax_form_kind: string | null
          tax_form_reference: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_holder_name: string
          ach_account_number?: string | null
          ach_routing_number?: string | null
          bank_address?: string | null
          bank_name?: string | null
          country_code: string
          created_at?: string
          created_by: string
          currency: string
          iban?: string | null
          id?: string
          is_default?: boolean
          label: string
          stripe_connect_account_id?: string | null
          stripe_connect_status?: string
          studio_id: string
          swift_bic?: string | null
          tax_form_document_path?: string | null
          tax_form_kind?: string | null
          tax_form_reference?: string | null
          updated_at?: string
        }
        Update: {
          account_holder_name?: string
          ach_account_number?: string | null
          ach_routing_number?: string | null
          bank_address?: string | null
          bank_name?: string | null
          country_code?: string
          created_at?: string
          created_by?: string
          currency?: string
          iban?: string | null
          id?: string
          is_default?: boolean
          label?: string
          stripe_connect_account_id?: string | null
          stripe_connect_status?: string
          studio_id?: string
          swift_bic?: string | null
          tax_form_document_path?: string | null
          tax_form_kind?: string | null
          tax_form_reference?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "studio_payout_accounts_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      studio_project_overrides: {
        Row: {
          created_at: string
          id: string
          project_id: string
          role: Database["public"]["Enums"]["studio_role"] | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          project_id: string
          role?: Database["public"]["Enums"]["studio_role"] | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          project_id?: string
          role?: Database["public"]["Enums"]["studio_role"] | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "studio_project_overrides_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      studio_push_wakes: {
        Row: {
          expires_at: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          expires_at?: string
          token_hash: string
        }
        Update: {
          expires_at?: string
          token_hash?: string
        }
        Relationships: []
      }
      studio_resale_certificates: {
        Row: {
          certificate_number: string | null
          created_at: string
          document_path: string
          expires_on: string | null
          id: string
          issued_on: string | null
          rejected_reason: string | null
          state_code: string
          studio_id: string
          updated_at: string
          uploaded_by: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          certificate_number?: string | null
          created_at?: string
          document_path: string
          expires_on?: string | null
          id?: string
          issued_on?: string | null
          rejected_reason?: string | null
          state_code: string
          studio_id: string
          updated_at?: string
          uploaded_by: string
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          certificate_number?: string | null
          created_at?: string
          document_path?: string
          expires_on?: string | null
          id?: string
          issued_on?: string | null
          rejected_reason?: string | null
          state_code?: string
          studio_id?: string
          updated_at?: string
          uploaded_by?: string
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "studio_resale_certificates_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      studio_submissions: {
        Row: {
          about: string | null
          contact_name: string
          country: string | null
          created_at: string
          disciplines: string[]
          email: string
          id: string
          instagram: string | null
          location: string | null
          notable_projects: string | null
          phone: string | null
          portfolio_url: string | null
          project_types: string[]
          referrer: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          studio_name: string
          updated_at: string
          user_agent: string | null
          user_id: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          about?: string | null
          contact_name: string
          country?: string | null
          created_at?: string
          disciplines?: string[]
          email: string
          id?: string
          instagram?: string | null
          location?: string | null
          notable_projects?: string | null
          phone?: string | null
          portfolio_url?: string | null
          project_types?: string[]
          referrer?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          studio_name: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string | null
          website?: string | null
        }
        Update: {
          about?: string | null
          contact_name?: string
          country?: string | null
          created_at?: string
          disciplines?: string[]
          email?: string
          id?: string
          instagram?: string | null
          location?: string | null
          notable_projects?: string | null
          phone?: string | null
          portfolio_url?: string | null
          project_types?: string[]
          referrer?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          studio_name?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string | null
          website?: string | null
        }
        Relationships: []
      }
      studios: {
        Row: {
          billing_email: string | null
          created_at: string
          created_by: string
          default_project_markup_percentage: number
          display_name: string | null
          id: string
          logo_url: string | null
          name: string
          pdf_cover_theme: NonNullable<Json>
          pdf_locale: string
          primary_brand_font: string
          slug: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_email?: string | null
          created_at?: string
          created_by: string
          default_project_markup_percentage?: number
          display_name?: string | null
          id?: string
          logo_url?: string | null
          name: string
          pdf_cover_theme?: NonNullable<Json>
          pdf_locale?: string
          primary_brand_font?: string
          slug?: string | null
          updated_at?: string
        }
        Update: {
          billing_email?: string | null
          created_at?: string
          created_by?: string
          default_project_markup_percentage?: number
          display_name?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          pdf_cover_theme?: NonNullable<Json>
          pdf_locale?: string
          primary_brand_font?: string
          slug?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      sub_processor_registry: {
        Row: {
          created_at: string
          data_categories: string
          dpa_countersigned_at: string | null
          dpa_reference: string | null
          dpa_status: Database["public"]["Enums"]["dpa_status"]
          dpa_url: string | null
          entity_country: string
          hosting_regions: string | null
          id: string
          is_active: boolean
          last_reviewed_at: string | null
          notes: string | null
          privacy_url: string | null
          purpose: string
          reviewed_by: string | null
          service: string
          signed_dpa_filename: string | null
          signed_dpa_path: string | null
          signed_dpa_sha256: string | null
          signed_dpa_size_bytes: number | null
          signed_dpa_uploaded_at: string | null
          signed_dpa_uploaded_by: string | null
          sort_order: number
          transfer_mechanism: string | null
          updated_at: string
          vendor_name: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_categories: string
          dpa_countersigned_at?: string | null
          dpa_reference?: string | null
          dpa_status?: Database["public"]["Enums"]["dpa_status"]
          dpa_url?: string | null
          entity_country: string
          hosting_regions?: string | null
          id?: string
          is_active?: boolean
          last_reviewed_at?: string | null
          notes?: string | null
          privacy_url?: string | null
          purpose: string
          reviewed_by?: string | null
          service: string
          signed_dpa_filename?: string | null
          signed_dpa_path?: string | null
          signed_dpa_sha256?: string | null
          signed_dpa_size_bytes?: number | null
          signed_dpa_uploaded_at?: string | null
          signed_dpa_uploaded_by?: string | null
          sort_order?: number
          transfer_mechanism?: string | null
          updated_at?: string
          vendor_name: string
          website?: string | null
        }
        Update: {
          created_at?: string
          data_categories?: string
          dpa_countersigned_at?: string | null
          dpa_reference?: string | null
          dpa_status?: Database["public"]["Enums"]["dpa_status"]
          dpa_url?: string | null
          entity_country?: string
          hosting_regions?: string | null
          id?: string
          is_active?: boolean
          last_reviewed_at?: string | null
          notes?: string | null
          privacy_url?: string | null
          purpose?: string
          reviewed_by?: string | null
          service?: string
          signed_dpa_filename?: string | null
          signed_dpa_path?: string | null
          signed_dpa_sha256?: string | null
          signed_dpa_size_bytes?: number | null
          signed_dpa_uploaded_at?: string | null
          signed_dpa_uploaded_by?: string | null
          sort_order?: number
          transfer_mechanism?: string | null
          updated_at?: string
          vendor_name?: string
          website?: string | null
        }
        Relationships: []
      }
      suppliers: {
        Row: {
          active: boolean
          brand_aliases: string[]
          cc_email: string | null
          contact_email: string
          created_at: string
          id: string
          notes: string | null
          supplier_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          brand_aliases?: string[]
          cc_email?: string | null
          contact_email: string
          created_at?: string
          id?: string
          notes?: string | null
          supplier_name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          brand_aliases?: string[]
          cc_email?: string | null
          contact_email?: string
          created_at?: string
          id?: string
          notes?: string | null
          supplier_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      tour_events: {
        Row: {
          created_at: string
          device_type: string | null
          event_type: string
          id: string
          language: string | null
          page_path: string | null
          platform: string | null
          pwa_standalone: boolean | null
          referrer_host: string | null
          step_id: string | null
          step_index: number | null
          sub_step_id: string | null
          sub_step_label: string | null
          target_path: string | null
          total_steps: number | null
          user_id: string | null
          viewport: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_type?: string | null
          event_type: string
          id?: string
          language?: string | null
          page_path?: string | null
          platform?: string | null
          pwa_standalone?: boolean | null
          referrer_host?: string | null
          step_id?: string | null
          step_index?: number | null
          sub_step_id?: string | null
          sub_step_label?: string | null
          target_path?: string | null
          total_steps?: number | null
          user_id?: string | null
          viewport?: string | null
        }
        Update: {
          created_at?: string
          device_type?: string | null
          event_type?: string
          id?: string
          language?: string | null
          page_path?: string | null
          platform?: string | null
          pwa_standalone?: boolean | null
          referrer_host?: string | null
          step_id?: string | null
          step_index?: number | null
          sub_step_id?: string | null
          sub_step_label?: string | null
          target_path?: string | null
          total_steps?: number | null
          user_id?: string | null
          viewport?: string | null
        }
        Relationships: []
      }
      trade_accounts: {
        Row: {
          admin_notes: string | null
          approved_at: string | null
          business_reg_number: string | null
          city: string | null
          contact_name: string | null
          country: string | null
          created_at: string
          credential_document_path: string | null
          email: string
          id: string
          instagram_handle: string | null
          instagram_retry_after: string | null
          instagram_retry_blocked_source: string | null
          instagram_retry_claimed_at: string | null
          intent: string | null
          job_title: string | null
          legacy_application_id: string | null
          phone_number: string | null
          radar_breakdown: Json | null
          radar_flag: string | null
          radar_score: number | null
          radar_scored_at: string | null
          radar_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          signup_id: string | null
          source: string | null
          status: string
          studio_name: string | null
          tax_vat_id: string | null
          updated_at: string
          user_id: string | null
          website_or_ig: string | null
          _instagram_retry_eligible: boolean | null
        }
        ComputedFields: "_instagram_retry_eligible"
        Insert: {
          admin_notes?: string | null
          approved_at?: string | null
          business_reg_number?: string | null
          city?: string | null
          contact_name?: string | null
          country?: string | null
          created_at?: string
          credential_document_path?: string | null
          email: string
          id?: string
          instagram_handle?: string | null
          instagram_retry_after?: string | null
          instagram_retry_blocked_source?: string | null
          instagram_retry_claimed_at?: string | null
          intent?: string | null
          job_title?: string | null
          legacy_application_id?: string | null
          phone_number?: string | null
          radar_breakdown?: Json | null
          radar_flag?: string | null
          radar_score?: number | null
          radar_scored_at?: string | null
          radar_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          signup_id?: string | null
          source?: string | null
          status?: string
          studio_name?: string | null
          tax_vat_id?: string | null
          updated_at?: string
          user_id?: string | null
          website_or_ig?: string | null
        }
        Update: {
          admin_notes?: string | null
          approved_at?: string | null
          business_reg_number?: string | null
          city?: string | null
          contact_name?: string | null
          country?: string | null
          created_at?: string
          credential_document_path?: string | null
          email?: string
          id?: string
          instagram_handle?: string | null
          instagram_retry_after?: string | null
          instagram_retry_blocked_source?: string | null
          instagram_retry_claimed_at?: string | null
          intent?: string | null
          job_title?: string | null
          legacy_application_id?: string | null
          phone_number?: string | null
          radar_breakdown?: Json | null
          radar_flag?: string | null
          radar_score?: number | null
          radar_scored_at?: string | null
          radar_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          signup_id?: string | null
          source?: string | null
          status?: string
          studio_name?: string | null
          tax_vat_id?: string | null
          updated_at?: string
          user_id?: string | null
          website_or_ig?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trade_accounts_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: true
            referencedRelation: "trade_program_signups"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_applications: {
        Row: {
          ai_confidence: number | null
          ai_result: Json | null
          ai_verified_at: string | null
          approval_email_sent_at: string | null
          certification_details: string | null
          city: string
          company_name: string
          company_website: string | null
          corporate_reg_number: string | null
          country: string
          created_at: string
          credential_deleted_at: string | null
          credential_document_path: string | null
          credential_duplicate_of: string | null
          credential_purge_after: string | null
          credential_sha256: string | null
          document_hash: string | null
          edit_completed_at: string | null
          edit_completed_by_name: string | null
          edit_token_expires_at: string | null
          edit_token_hash: string | null
          fraud_flags: NonNullable<Json>
          id: string
          instagram_handle: string | null
          is_certified_professional: boolean
          job_title: string
          last_flag_alert_fingerprint: string | null
          last_verification_error: string | null
          message: string | null
          next_retry_at: string | null
          region_tier: Database["public"]["Enums"]["region_tier"]
          registry_checked_at: string | null
          registry_verification: Json | null
          registry_verified: boolean
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["trade_application_status"]
          tax_exempt_status: boolean
          tax_vat_id: string | null
          user_id: string
          verification_attempts: number
          verification_checklist_sent_at: string | null
          verification_checklist_sent_by: string | null
          verification_checklist_sent_by_name: string | null
          verification_fingerprint: string | null
          verification_notes: string | null
        }
        ComputedFields: never
        Insert: {
          ai_confidence?: number | null
          ai_result?: Json | null
          ai_verified_at?: string | null
          approval_email_sent_at?: string | null
          certification_details?: string | null
          city?: string
          company_name: string
          company_website?: string | null
          corporate_reg_number?: string | null
          country?: string
          created_at?: string
          credential_deleted_at?: string | null
          credential_document_path?: string | null
          credential_duplicate_of?: string | null
          credential_purge_after?: string | null
          credential_sha256?: string | null
          document_hash?: string | null
          edit_completed_at?: string | null
          edit_completed_by_name?: string | null
          edit_token_expires_at?: string | null
          edit_token_hash?: string | null
          fraud_flags?: NonNullable<Json>
          id?: string
          instagram_handle?: string | null
          is_certified_professional?: boolean
          job_title?: string
          last_flag_alert_fingerprint?: string | null
          last_verification_error?: string | null
          message?: string | null
          next_retry_at?: string | null
          region_tier?: Database["public"]["Enums"]["region_tier"]
          registry_checked_at?: string | null
          registry_verification?: Json | null
          registry_verified?: boolean
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["trade_application_status"]
          tax_exempt_status?: boolean
          tax_vat_id?: string | null
          user_id: string
          verification_attempts?: number
          verification_checklist_sent_at?: string | null
          verification_checklist_sent_by?: string | null
          verification_checklist_sent_by_name?: string | null
          verification_fingerprint?: string | null
          verification_notes?: string | null
        }
        Update: {
          ai_confidence?: number | null
          ai_result?: Json | null
          ai_verified_at?: string | null
          approval_email_sent_at?: string | null
          certification_details?: string | null
          city?: string
          company_name?: string
          company_website?: string | null
          corporate_reg_number?: string | null
          country?: string
          created_at?: string
          credential_deleted_at?: string | null
          credential_document_path?: string | null
          credential_duplicate_of?: string | null
          credential_purge_after?: string | null
          credential_sha256?: string | null
          document_hash?: string | null
          edit_completed_at?: string | null
          edit_completed_by_name?: string | null
          edit_token_expires_at?: string | null
          edit_token_hash?: string | null
          fraud_flags?: NonNullable<Json>
          id?: string
          instagram_handle?: string | null
          is_certified_professional?: boolean
          job_title?: string
          last_flag_alert_fingerprint?: string | null
          last_verification_error?: string | null
          message?: string | null
          next_retry_at?: string | null
          region_tier?: Database["public"]["Enums"]["region_tier"]
          registry_checked_at?: string | null
          registry_verification?: Json | null
          registry_verified?: boolean
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["trade_application_status"]
          tax_exempt_status?: boolean
          tax_vat_id?: string | null
          user_id?: string
          verification_attempts?: number
          verification_checklist_sent_at?: string | null
          verification_checklist_sent_by?: string | null
          verification_checklist_sent_by_name?: string | null
          verification_fingerprint?: string | null
          verification_notes?: string | null
        }
        Relationships: []
      }
      trade_catalog_rate_limits: {
        Row: {
          bucket_key: string
          flagged_at: string | null
          hits: number
          window_start: string
        }
        ComputedFields: never
        Insert: {
          bucket_key: string
          flagged_at?: string | null
          hits?: number
          window_start?: string
        }
        Update: {
          bucket_key?: string
          flagged_at?: string | null
          hits?: number
          window_start?: string
        }
        Relationships: []
      }
      trade_concierge_actions: {
        Row: {
          args: NonNullable<Json>
          conversation_id: string | null
          created_at: string
          id: string
          resulting_resource_id: string | null
          resulting_resource_type: string | null
          status: string
          tool: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          args?: NonNullable<Json>
          conversation_id?: string | null
          created_at?: string
          id?: string
          resulting_resource_id?: string | null
          resulting_resource_type?: string | null
          status?: string
          tool: string
          user_id: string
        }
        Update: {
          args?: NonNullable<Json>
          conversation_id?: string | null
          created_at?: string
          id?: string
          resulting_resource_id?: string | null
          resulting_resource_type?: string | null
          status?: string
          tool?: string
          user_id?: string
        }
        Relationships: []
      }
      trade_concierge_escalations: {
        Row: {
          conversation_excerpt: NonNullable<Json>
          created_at: string
          id: string
          notified_admins: boolean
          notified_email: boolean
          status: string
          trigger_intent: string | null
          trigger_sentiment: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_excerpt?: NonNullable<Json>
          created_at?: string
          id?: string
          notified_admins?: boolean
          notified_email?: boolean
          status?: string
          trigger_intent?: string | null
          trigger_sentiment: string
          updated_at?: string
          user_id: string
        }
        Update: {
          conversation_excerpt?: NonNullable<Json>
          created_at?: string
          id?: string
          notified_admins?: boolean
          notified_email?: boolean
          status?: string
          trigger_intent?: string | null
          trigger_sentiment?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      trade_concierge_usage: {
        Row: {
          completion_tokens: number
          created_at: string
          id: string
          intent: string | null
          message_count: number | null
          model: string
          project_id: string | null
          prompt_tokens: number
          sentiment: string | null
          total_tokens: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          completion_tokens?: number
          created_at?: string
          id?: string
          intent?: string | null
          message_count?: number | null
          model: string
          project_id?: string | null
          prompt_tokens?: number
          sentiment?: string | null
          total_tokens?: number
          user_id?: string | null
        }
        Update: {
          completion_tokens?: number
          created_at?: string
          id?: string
          intent?: string | null
          message_count?: number | null
          model?: string
          project_id?: string | null
          prompt_tokens?: number
          sentiment?: string | null
          total_tokens?: number
          user_id?: string | null
        }
        Relationships: []
      }
      trade_credential_documents: {
        Row: {
          active_content_flags: string[]
          application_id: string | null
          byte_size: number | null
          created_at: string
          deleted_at: string | null
          duplicate_of: string | null
          email_domain: string | null
          id: string
          ip_hash: string | null
          mime_type: string | null
          purge_after: string | null
          quarantined: boolean
          scan_verdict: Json | null
          sha256: string
          storage_path: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          active_content_flags?: string[]
          application_id?: string | null
          byte_size?: number | null
          created_at?: string
          deleted_at?: string | null
          duplicate_of?: string | null
          email_domain?: string | null
          id?: string
          ip_hash?: string | null
          mime_type?: string | null
          purge_after?: string | null
          quarantined?: boolean
          scan_verdict?: Json | null
          sha256: string
          storage_path: string
          user_id?: string | null
        }
        Update: {
          active_content_flags?: string[]
          application_id?: string | null
          byte_size?: number | null
          created_at?: string
          deleted_at?: string | null
          duplicate_of?: string | null
          email_domain?: string | null
          id?: string
          ip_hash?: string | null
          mime_type?: string | null
          purge_after?: string | null
          quarantined?: boolean
          scan_verdict?: Json | null
          sha256?: string
          storage_path?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trade_credential_documents_duplicate_of_fkey"
            columns: ["duplicate_of"]
            isOneToOne: false
            referencedRelation: "trade_credential_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_credit_profiles: {
        Row: {
          approved_credit_limit_eur_cents: number
          created_at: string
          credit_currency: string
          first_order_limit_eur_cents: number
          first_order_settled_at: string | null
          net_terms_enabled: boolean
          outstanding_balance_eur_cents: number
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          settled_order_count: number
          updated_at: string
          user_id: string
          vat_company_name: string | null
          vat_last_checked_at: string | null
          vat_number: string | null
          vat_valid_status: boolean | null
        }
        ComputedFields: never
        Insert: {
          approved_credit_limit_eur_cents?: number
          created_at?: string
          credit_currency?: string
          first_order_limit_eur_cents?: number
          first_order_settled_at?: string | null
          net_terms_enabled?: boolean
          outstanding_balance_eur_cents?: number
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          settled_order_count?: number
          updated_at?: string
          user_id: string
          vat_company_name?: string | null
          vat_last_checked_at?: string | null
          vat_number?: string | null
          vat_valid_status?: boolean | null
        }
        Update: {
          approved_credit_limit_eur_cents?: number
          created_at?: string
          credit_currency?: string
          first_order_limit_eur_cents?: number
          first_order_settled_at?: string | null
          net_terms_enabled?: boolean
          outstanding_balance_eur_cents?: number
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          settled_order_count?: number
          updated_at?: string
          user_id?: string
          vat_company_name?: string | null
          vat_last_checked_at?: string | null
          vat_number?: string | null
          vat_valid_status?: boolean | null
        }
        Relationships: []
      }
      trade_credits: {
        Row: {
          amount_cents: number
          applied_at: string | null
          applied_to_quote_id: string | null
          created_at: string
          currency: string
          id: string
          source: string
          source_ref: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          applied_at?: string | null
          applied_to_quote_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          source: string
          source_ref?: string | null
          status?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          applied_at?: string | null
          applied_to_quote_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          source?: string
          source_ref?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      trade_custom_request_activity: {
        Row: {
          action: string
          actor_id: string | null
          actor_role: string
          changes: NonNullable<Json>
          created_at: string
          id: string
          request_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_role?: string
          changes?: NonNullable<Json>
          created_at?: string
          id?: string
          request_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_role?: string
          changes?: NonNullable<Json>
          created_at?: string
          id?: string
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_custom_request_activity_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "trade_custom_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_custom_requests: {
        Row: {
          admin_notes: string | null
          brand_name: string | null
          budget_notes: string | null
          com_col_fabric: string | null
          com_yardage_meters: number | null
          created_at: string
          dimension_changes: string | null
          finish_notes: string | null
          id: string
          notes: string | null
          product_id: string | null
          product_name: string
          project_id: string | null
          quantity: number
          request_type: string
          status: string
          studio_id: string | null
          target_lead_weeks: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          brand_name?: string | null
          budget_notes?: string | null
          com_col_fabric?: string | null
          com_yardage_meters?: number | null
          created_at?: string
          dimension_changes?: string | null
          finish_notes?: string | null
          id?: string
          notes?: string | null
          product_id?: string | null
          product_name: string
          project_id?: string | null
          quantity?: number
          request_type?: string
          status?: string
          studio_id?: string | null
          target_lead_weeks?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          brand_name?: string | null
          budget_notes?: string | null
          com_col_fabric?: string | null
          com_yardage_meters?: number | null
          created_at?: string
          dimension_changes?: string | null
          finish_notes?: string | null
          id?: string
          notes?: string | null
          product_id?: string | null
          product_name?: string
          project_id?: string | null
          quantity?: number
          request_type?: string
          status?: string
          studio_id?: string | null
          target_lead_weeks?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_custom_requests_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "trade_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_custom_requests_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "trade_products_public_rrp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_custom_requests_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_custom_requests_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_directory_targets: {
        Row: {
          created_at: string
          studio_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          studio_id: string
        }
        Update: {
          created_at?: string
          studio_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_directory_targets_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: true
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_dispatch_preferences: {
        Row: {
          created_at: string
          email: string
          token: string
          unsubscribed_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          token: string
          unsubscribed_at?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          token?: string
          unsubscribed_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      trade_dispatch_queue: {
        Row: {
          completed_at: string | null
          content: NonNullable<Json>
          created_at: string
          created_by: string
          id: string
          include_newsletter: boolean
          pick_id: string | null
          scheduled_for: string
          status: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          content?: NonNullable<Json>
          created_at?: string
          created_by: string
          id?: string
          include_newsletter?: boolean
          pick_id?: string | null
          scheduled_for: string
          status?: string
        }
        Update: {
          completed_at?: string | null
          content?: NonNullable<Json>
          created_at?: string
          created_by?: string
          id?: string
          include_newsletter?: boolean
          pick_id?: string | null
          scheduled_for?: string
          status?: string
        }
        Relationships: []
      }
      trade_dispatch_schedules: {
        Row: {
          content: NonNullable<Json>
          enabled: boolean
          id: string
          include_newsletter: boolean
          pick_id: string | null
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          enabled?: boolean
          id?: string
          include_newsletter?: boolean
          pick_id?: string | null
          updated_at?: string
          updated_by: string
        }
        Update: {
          content?: NonNullable<Json>
          enabled?: boolean
          id?: string
          include_newsletter?: boolean
          pick_id?: string | null
          updated_at?: string
          updated_by?: string
        }
        Relationships: []
      }
      trade_dispatches: {
        Row: {
          attempt_key: string
          completed_at: string | null
          content: NonNullable<Json>
          created_at: string
          designer_name: string
          failed_count: number
          id: string
          include_newsletter: boolean
          issue_label: string
          pick_id: string | null
          product_title: string
          recipient_count: number
          sent_by: string
          sent_count: number
          status: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          attempt_key: string
          completed_at?: string | null
          content?: NonNullable<Json>
          created_at?: string
          designer_name: string
          failed_count?: number
          id?: string
          include_newsletter?: boolean
          issue_label?: string
          pick_id?: string | null
          product_title: string
          recipient_count?: number
          sent_by: string
          sent_count?: number
          status?: string
          subject: string
        }
        Update: {
          attempt_key?: string
          completed_at?: string | null
          content?: NonNullable<Json>
          created_at?: string
          designer_name?: string
          failed_count?: number
          id?: string
          include_newsletter?: boolean
          issue_label?: string
          pick_id?: string | null
          product_title?: string
          recipient_count?: number
          sent_by?: string
          sent_count?: number
          status?: string
          subject?: string
        }
        Relationships: []
      }
      trade_documents: {
        Row: {
          brand_name: string
          cover_image_url: string | null
          created_at: string
          document_type: string
          file_size_bytes: number | null
          file_url: string
          id: string
          is_featured_public: boolean
          legacy_public_url: string | null
          sort_order: number
          storage_path: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          brand_name: string
          cover_image_url?: string | null
          created_at?: string
          document_type?: string
          file_size_bytes?: number | null
          file_url: string
          id?: string
          is_featured_public?: boolean
          legacy_public_url?: string | null
          sort_order?: number
          storage_path?: string | null
          title: string
        }
        Update: {
          brand_name?: string
          cover_image_url?: string | null
          created_at?: string
          document_type?: string
          file_size_bytes?: number | null
          file_url?: string
          id?: string
          is_featured_public?: boolean
          legacy_public_url?: string | null
          sort_order?: number
          storage_path?: string | null
          title?: string
        }
        Relationships: []
      }
      trade_fair_events: {
        Row: {
          brands_exhibiting: string[] | null
          category: string
          city: string | null
          country: string | null
          cover_image_url: string | null
          created_at: string
          description: string | null
          ends_on: string
          id: string
          is_published: boolean
          name: string
          slug: string
          starts_on: string
          updated_at: string
          venue: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          brands_exhibiting?: string[] | null
          category?: string
          city?: string | null
          country?: string | null
          cover_image_url?: string | null
          created_at?: string
          description?: string | null
          ends_on: string
          id?: string
          is_published?: boolean
          name: string
          slug: string
          starts_on: string
          updated_at?: string
          venue?: string | null
          website_url?: string | null
        }
        Update: {
          brands_exhibiting?: string[] | null
          category?: string
          city?: string | null
          country?: string | null
          cover_image_url?: string | null
          created_at?: string
          description?: string | null
          ends_on?: string
          id?: string
          is_published?: boolean
          name?: string
          slug?: string
          starts_on?: string
          updated_at?: string
          venue?: string | null
          website_url?: string | null
        }
        Relationships: []
      }
      trade_favorites: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          product_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          product_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_favorites_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "trade_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_favorites_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "trade_products_public_rrp"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_floor_plan_layouts: {
        Row: {
          created_at: string
          id: string
          layout: NonNullable<Json>
          name: string
          plan_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          layout?: NonNullable<Json>
          name?: string
          plan_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          layout?: NonNullable<Json>
          name?: string
          plan_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_floor_plan_layouts_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "trade_floor_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_floor_plans: {
        Row: {
          brief: NonNullable<Json>
          created_at: string
          id: string
          name: string
          notes: string | null
          plan_image_url: string
          suggestions: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brief?: NonNullable<Json>
          created_at?: string
          id?: string
          name?: string
          notes?: string | null
          plan_image_url: string
          suggestions?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          brief?: NonNullable<Json>
          created_at?: string
          id?: string
          name?: string
          notes?: string | null
          plan_image_url?: string
          suggestions?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      trade_product_cad_assets: {
        Row: {
          created_at: string
          file_format: string
          file_size_bytes: number | null
          file_url: string
          id: string
          is_active: boolean
          product_id: string
          updated_at: string
          uploaded_by: string | null
          variant_label: string | null
          version: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_format: string
          file_size_bytes?: number | null
          file_url: string
          id?: string
          is_active?: boolean
          product_id: string
          updated_at?: string
          uploaded_by?: string | null
          variant_label?: string | null
          version?: string | null
        }
        Update: {
          created_at?: string
          file_format?: string
          file_size_bytes?: number | null
          file_url?: string
          id?: string
          is_active?: boolean
          product_id?: string
          updated_at?: string
          uploaded_by?: string | null
          variant_label?: string | null
          version?: string | null
        }
        Relationships: []
      }
      trade_product_glb_variants: {
        Row: {
          created_at: string
          created_by: string | null
          file_size_bytes: number | null
          glb_url: string
          id: string
          is_default: boolean
          material_roles: NonNullable<Json>
          original_upload_filenames: string[] | null
          original_upload_format: string | null
          product_id: string
          updated_at: string
          variant_label: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          file_size_bytes?: number | null
          glb_url: string
          id?: string
          is_default?: boolean
          material_roles?: NonNullable<Json>
          original_upload_filenames?: string[] | null
          original_upload_format?: string | null
          product_id: string
          updated_at?: string
          variant_label: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          file_size_bytes?: number | null
          glb_url?: string
          id?: string
          is_default?: boolean
          material_roles?: NonNullable<Json>
          original_upload_filenames?: string[] | null
          original_upload_format?: string | null
          product_id?: string
          updated_at?: string
          variant_label?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_product_glb_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "trade_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_product_glb_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "trade_products_public_rrp"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_product_pricing: {
        Row: {
          pick_id: string
          price_per_sqm_cents: number | null
          trade_price_cents: number | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          pick_id: string
          price_per_sqm_cents?: number | null
          trade_price_cents?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          pick_id?: string
          price_per_sqm_cents?: number | null
          trade_price_cents?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trade_product_pricing_pick_id_fkey"
            columns: ["pick_id"]
            isOneToOne: true
            referencedRelation: "curator_pick_slug_audit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_product_pricing_pick_id_fkey"
            columns: ["pick_id"]
            isOneToOne: true
            referencedRelation: "designer_curator_picks"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_products: {
        Row: {
          allocation_unit_cap: number
          asia_lead_time_days: number | null
          available_finishes: string[]
          available_from: string | null
          available_stock_units: number | null
          base_axis_label: string | null
          brand_name: string
          category: string
          crate_specs: NonNullable<Json>
          created_at: string
          currency: string
          default_ship_mode: string | null
          default_variant_label: string | null
          depth_mm: number | null
          description: string | null
          design_style_tokens: string[]
          dimensions: string | null
          dimensions_cubic: Json | null
          duty_rate: number | null
          embedded_at: string | null
          embedding: string | null
          embedding_source_hash: string | null
          fabric_options: string[]
          gallery_images: string[] | null
          glb_url: string | null
          height_mm: number | null
          hs_code: string | null
          hs_code_rules: NonNullable<Json>
          hs6_code: string | null
          id: string
          image_url: string | null
          in_situ_sg: boolean
          is_active: boolean
          is_allocation_restricted: boolean
          is_contract_grade: boolean
          is_hidden: boolean
          is_upholstered: boolean | null
          lead_time: string | null
          lead_time_weeks_max: number | null
          lead_time_weeks_min: number | null
          lead_weeks_max_override: number | null
          lead_weeks_min_override: number | null
          materials: string | null
          materials_description: string | null
          meta_description: string | null
          origin: string | null
          pack_carton_count: number | null
          pack_cbm: number | null
          pack_weight_kg: number | null
          pdf_urls: Json | null
          pickup_address: string | null
          pickup_country: string | null
          pickup_postcode: string | null
          price_per_sqm_cents: number | null
          price_prefix: string | null
          price_unit: string
          product_name: string
          provenance_cn: string | null
          public_rrp_visible: boolean
          rrp_price_cents: number | null
          seat_height_mm: number | null
          size_variants: Json | null
          sku: string | null
          source_pick_id: string | null
          spec_sheet_url: string | null
          stock_status_override: string | null
          style_tags: string[]
          subcategory: string | null
          top_axis_label: string | null
          trade_price_cents: number | null
          updated_at: string
          variant_image_map: Json | null
          variant_placeholder: string | null
          width_mm: number | null
          wood_label_override: string | null
          hotspot_price_sgd: number | null
          hotspot_sync_trade_product: string | null
        }
        ComputedFields: "hotspot_price_sgd" | "hotspot_sync_trade_product"
        Insert: {
          allocation_unit_cap?: number
          asia_lead_time_days?: number | null
          available_finishes?: string[]
          available_from?: string | null
          available_stock_units?: number | null
          base_axis_label?: string | null
          brand_name: string
          category?: string
          crate_specs?: NonNullable<Json>
          created_at?: string
          currency?: string
          default_ship_mode?: string | null
          default_variant_label?: string | null
          depth_mm?: number | null
          description?: string | null
          design_style_tokens?: string[]
          dimensions?: string | null
          dimensions_cubic?: Json | null
          duty_rate?: number | null
          embedded_at?: string | null
          embedding?: string | null
          embedding_source_hash?: string | null
          fabric_options?: string[]
          gallery_images?: string[] | null
          glb_url?: string | null
          height_mm?: number | null
          hs_code?: string | null
          hs_code_rules?: NonNullable<Json>
          hs6_code?: string | null
          id?: string
          image_url?: string | null
          in_situ_sg?: boolean
          is_active?: boolean
          is_allocation_restricted?: boolean
          is_contract_grade?: boolean
          is_hidden?: boolean
          is_upholstered?: boolean | null
          lead_time?: string | null
          lead_time_weeks_max?: number | null
          lead_time_weeks_min?: number | null
          lead_weeks_max_override?: number | null
          lead_weeks_min_override?: number | null
          materials?: string | null
          materials_description?: string | null
          meta_description?: string | null
          origin?: string | null
          pack_carton_count?: number | null
          pack_cbm?: number | null
          pack_weight_kg?: number | null
          pdf_urls?: Json | null
          pickup_address?: string | null
          pickup_country?: string | null
          pickup_postcode?: string | null
          price_per_sqm_cents?: number | null
          price_prefix?: string | null
          price_unit?: string
          product_name: string
          provenance_cn?: string | null
          public_rrp_visible?: boolean
          rrp_price_cents?: number | null
          seat_height_mm?: number | null
          size_variants?: Json | null
          sku?: string | null
          source_pick_id?: string | null
          spec_sheet_url?: string | null
          stock_status_override?: string | null
          style_tags?: string[]
          subcategory?: string | null
          top_axis_label?: string | null
          trade_price_cents?: number | null
          updated_at?: string
          variant_image_map?: Json | null
          variant_placeholder?: string | null
          width_mm?: number | null
          wood_label_override?: string | null
        }
        Update: {
          allocation_unit_cap?: number
          asia_lead_time_days?: number | null
          available_finishes?: string[]
          available_from?: string | null
          available_stock_units?: number | null
          base_axis_label?: string | null
          brand_name?: string
          category?: string
          crate_specs?: NonNullable<Json>
          created_at?: string
          currency?: string
          default_ship_mode?: string | null
          default_variant_label?: string | null
          depth_mm?: number | null
          description?: string | null
          design_style_tokens?: string[]
          dimensions?: string | null
          dimensions_cubic?: Json | null
          duty_rate?: number | null
          embedded_at?: string | null
          embedding?: string | null
          embedding_source_hash?: string | null
          fabric_options?: string[]
          gallery_images?: string[] | null
          glb_url?: string | null
          height_mm?: number | null
          hs_code?: string | null
          hs_code_rules?: NonNullable<Json>
          hs6_code?: string | null
          id?: string
          image_url?: string | null
          in_situ_sg?: boolean
          is_active?: boolean
          is_allocation_restricted?: boolean
          is_contract_grade?: boolean
          is_hidden?: boolean
          is_upholstered?: boolean | null
          lead_time?: string | null
          lead_time_weeks_max?: number | null
          lead_time_weeks_min?: number | null
          lead_weeks_max_override?: number | null
          lead_weeks_min_override?: number | null
          materials?: string | null
          materials_description?: string | null
          meta_description?: string | null
          origin?: string | null
          pack_carton_count?: number | null
          pack_cbm?: number | null
          pack_weight_kg?: number | null
          pdf_urls?: Json | null
          pickup_address?: string | null
          pickup_country?: string | null
          pickup_postcode?: string | null
          price_per_sqm_cents?: number | null
          price_prefix?: string | null
          price_unit?: string
          product_name?: string
          provenance_cn?: string | null
          public_rrp_visible?: boolean
          rrp_price_cents?: number | null
          seat_height_mm?: number | null
          size_variants?: Json | null
          sku?: string | null
          source_pick_id?: string | null
          spec_sheet_url?: string | null
          stock_status_override?: string | null
          style_tags?: string[]
          subcategory?: string | null
          top_axis_label?: string | null
          trade_price_cents?: number | null
          updated_at?: string
          variant_image_map?: Json | null
          variant_placeholder?: string | null
          width_mm?: number | null
          wood_label_override?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trade_products_source_pick_id_fkey"
            columns: ["source_pick_id"]
            isOneToOne: false
            referencedRelation: "curator_pick_slug_audit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_products_source_pick_id_fkey"
            columns: ["source_pick_id"]
            isOneToOne: false
            referencedRelation: "designer_curator_picks"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_profiles: {
        Row: {
          activated_from_lead_id: string | null
          approval_status: string
          created_at: string
          id: string
          tax_exempt_status: boolean
          updated_at: string
          user_id: string
          vat_company_name: string | null
          vat_last_checked_at: string | null
          vat_number: string | null
          vat_valid_status: boolean | null
        }
        ComputedFields: never
        Insert: {
          activated_from_lead_id?: string | null
          approval_status?: string
          created_at?: string
          id?: string
          tax_exempt_status?: boolean
          updated_at?: string
          user_id: string
          vat_company_name?: string | null
          vat_last_checked_at?: string | null
          vat_number?: string | null
          vat_valid_status?: boolean | null
        }
        Update: {
          activated_from_lead_id?: string | null
          approval_status?: string
          created_at?: string
          id?: string
          tax_exempt_status?: boolean
          updated_at?: string
          user_id?: string
          vat_company_name?: string | null
          vat_last_checked_at?: string | null
          vat_number?: string | null
          vat_valid_status?: boolean | null
        }
        Relationships: []
      }
      trade_program_signups: {
        Row: {
          business_reg_number: string | null
          company_name: string | null
          continuation_token_hash: string | null
          created_at: string
          credential_document_path: string | null
          email: string
          id: string
          invite_email_sent_at: string | null
          phone_number: string | null
          portfolio_reference: string | null
          referrer: string | null
          source: string
          step: number
          updated_at: string
          user_agent: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          business_reg_number?: string | null
          company_name?: string | null
          continuation_token_hash?: string | null
          created_at?: string
          credential_document_path?: string | null
          email: string
          id?: string
          invite_email_sent_at?: string | null
          phone_number?: string | null
          portfolio_reference?: string | null
          referrer?: string | null
          source?: string
          step?: number
          updated_at?: string
          user_agent?: string | null
          website_url?: string | null
        }
        Update: {
          business_reg_number?: string | null
          company_name?: string | null
          continuation_token_hash?: string | null
          created_at?: string
          credential_document_path?: string | null
          email?: string
          id?: string
          invite_email_sent_at?: string | null
          phone_number?: string | null
          portfolio_reference?: string | null
          referrer?: string | null
          source?: string
          step?: number
          updated_at?: string
          user_agent?: string | null
          website_url?: string | null
        }
        Relationships: []
      }
      trade_quote_extras: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string | null
          id: string
          label: string
          manual_freight_request_id: string | null
          quantity: number
          quote_id: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          created_at?: string
          currency?: string | null
          id?: string
          label: string
          manual_freight_request_id?: string | null
          quantity?: number
          quote_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string | null
          id?: string
          label?: string
          manual_freight_request_id?: string | null
          quantity?: number
          quote_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_quote_extras_manual_freight_request_id_fkey"
            columns: ["manual_freight_request_id"]
            isOneToOne: true
            referencedRelation: "manual_freight_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_quote_extras_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "trade_quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_quote_items: {
        Row: {
          axonometric_image_url: string | null
          cost_code: string | null
          crating_cents: number | null
          crating_currency: string | null
          created_at: string
          deposit_pct_override: number | null
          expected_ready_override: string | null
          fabric_currency: string | null
          fabric_id: string | null
          fabric_meters: number | null
          fabric_upcharge_cents: number | null
          fabrication_start_date: string | null
          id: string
          image_url: string | null
          internal_notes: string | null
          lead_time_weeks_override: number | null
          notes: string | null
          po_approved_at: string | null
          po_approved_by: string | null
          po_approved_by_name: string | null
          po_balance_due_date: string | null
          po_change_request_note: string | null
          po_deposit_paid_at: string | null
          po_dispatch_email: string | null
          po_dispatched_at: string | null
          po_document_path: string | null
          po_due_date: string | null
          po_fully_paid_at: string | null
          po_number: string | null
          po_payment_status: string
          po_status: string
          product_id: string
          quantity: number
          quote_id: string
          required_by_date: string | null
          room: string | null
          ship_cbm: number | null
          ship_mode: string | null
          ship_origin_country: string | null
          ship_weight_kg: number | null
          supplier_id: string | null
          supplier_invoice_status: string
          supplier_invoice_total_cents: number | null
          unit_price_cents: number | null
          unit_price_currency: string | null
          variant_label: string | null
          wood_fabric_id: string | null
        }
        ComputedFields: never
        Insert: {
          axonometric_image_url?: string | null
          cost_code?: string | null
          crating_cents?: number | null
          crating_currency?: string | null
          created_at?: string
          deposit_pct_override?: number | null
          expected_ready_override?: string | null
          fabric_currency?: string | null
          fabric_id?: string | null
          fabric_meters?: number | null
          fabric_upcharge_cents?: number | null
          fabrication_start_date?: string | null
          id?: string
          image_url?: string | null
          internal_notes?: string | null
          lead_time_weeks_override?: number | null
          notes?: string | null
          po_approved_at?: string | null
          po_approved_by?: string | null
          po_approved_by_name?: string | null
          po_balance_due_date?: string | null
          po_change_request_note?: string | null
          po_deposit_paid_at?: string | null
          po_dispatch_email?: string | null
          po_dispatched_at?: string | null
          po_document_path?: string | null
          po_due_date?: string | null
          po_fully_paid_at?: string | null
          po_number?: string | null
          po_payment_status?: string
          po_status?: string
          product_id: string
          quantity?: number
          quote_id: string
          required_by_date?: string | null
          room?: string | null
          ship_cbm?: number | null
          ship_mode?: string | null
          ship_origin_country?: string | null
          ship_weight_kg?: number | null
          supplier_id?: string | null
          supplier_invoice_status?: string
          supplier_invoice_total_cents?: number | null
          unit_price_cents?: number | null
          unit_price_currency?: string | null
          variant_label?: string | null
          wood_fabric_id?: string | null
        }
        Update: {
          axonometric_image_url?: string | null
          cost_code?: string | null
          crating_cents?: number | null
          crating_currency?: string | null
          created_at?: string
          deposit_pct_override?: number | null
          expected_ready_override?: string | null
          fabric_currency?: string | null
          fabric_id?: string | null
          fabric_meters?: number | null
          fabric_upcharge_cents?: number | null
          fabrication_start_date?: string | null
          id?: string
          image_url?: string | null
          internal_notes?: string | null
          lead_time_weeks_override?: number | null
          notes?: string | null
          po_approved_at?: string | null
          po_approved_by?: string | null
          po_approved_by_name?: string | null
          po_balance_due_date?: string | null
          po_change_request_note?: string | null
          po_deposit_paid_at?: string | null
          po_dispatch_email?: string | null
          po_dispatched_at?: string | null
          po_document_path?: string | null
          po_due_date?: string | null
          po_fully_paid_at?: string | null
          po_number?: string | null
          po_payment_status?: string
          po_status?: string
          product_id?: string
          quantity?: number
          quote_id?: string
          required_by_date?: string | null
          room?: string | null
          ship_cbm?: number | null
          ship_mode?: string | null
          ship_origin_country?: string | null
          ship_weight_kg?: number | null
          supplier_id?: string | null
          supplier_invoice_status?: string
          supplier_invoice_total_cents?: number | null
          unit_price_cents?: number | null
          unit_price_currency?: string | null
          variant_label?: string | null
          wood_fabric_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trade_quote_items_fabric_id_fkey"
            columns: ["fabric_id"]
            isOneToOne: false
            referencedRelation: "fabrics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_quote_items_fabric_id_fkey"
            columns: ["fabric_id"]
            isOneToOne: false
            referencedRelation: "fabrics_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_quote_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "trade_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_quote_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "trade_products_public_rrp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_quote_items_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "trade_quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_quote_items_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_quote_items_wood_fabric_id_fkey"
            columns: ["wood_fabric_id"]
            isOneToOne: false
            referencedRelation: "fabrics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_quote_items_wood_fabric_id_fkey"
            columns: ["wood_fabric_id"]
            isOneToOne: false
            referencedRelation: "fabrics_public"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_quotes: {
        Row: {
          admin_notes: string | null
          billing_mode: Database["public"]["Enums"]["billing_mode"]
          ceiling_currency: string | null
          ceiling_ledger_mode: string
          ceiling_tier_label: string | null
          ceiling_trade_discount_pct: number | null
          client_id: string | null
          client_markup_pct: number | null
          client_name: string | null
          client_pdf_download_token: string
          client_pdf_path: string | null
          client_pdf_updated_at: string | null
          commission_pct: number | null
          confirmed_at: string | null
          created_at: string
          credit_applied_cents: number
          currency: string
          designer_payout_account_id: string | null
          end_client_billing: Json | null
          exchange_rate_at_creation: number | null
          exchange_rate_base_currency: string | null
          exchange_rate_locked_at: string | null
          felix_snapshot: Json | null
          id: string
          incoterm: string | null
          insurance_enabled: boolean
          insurance_notes: string | null
          insurance_rate_bps: number
          insurance_tier: string
          issue_date: string | null
          landed_cost_cbm: number | null
          landed_cost_kg: number | null
          landed_cost_mode: string
          managed_freight_quote_id: string | null
          net_discount_pct: number | null
          notes: string | null
          payer_type: Database["public"]["Enums"]["payer_type"]
          pdf_locale: string | null
          private_discount_enabled: boolean
          procurement_issued_at: string | null
          project_board_id: string | null
          project_id: string | null
          quote_kind: string
          resale_certificate_id: string | null
          responded_at: string | null
          revision_of_quote_id: string | null
          ship_to_address1: string | null
          ship_to_address2: string | null
          ship_to_attention: string | null
          ship_to_city: string | null
          ship_to_country: string | null
          ship_to_email: string | null
          ship_to_name: string | null
          ship_to_notes: string | null
          ship_to_phone: string | null
          ship_to_postal_code: string | null
          ship_to_same_as_bill: boolean
          ship_to_state: string | null
          source_inquiry_id: string | null
          status: string
          studio_id: string | null
          submitted_at: string | null
          target_ceiling_cents: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          billing_mode?: Database["public"]["Enums"]["billing_mode"]
          ceiling_currency?: string | null
          ceiling_ledger_mode?: string
          ceiling_tier_label?: string | null
          ceiling_trade_discount_pct?: number | null
          client_id?: string | null
          client_markup_pct?: number | null
          client_name?: string | null
          client_pdf_download_token?: string
          client_pdf_path?: string | null
          client_pdf_updated_at?: string | null
          commission_pct?: number | null
          confirmed_at?: string | null
          created_at?: string
          credit_applied_cents?: number
          currency?: string
          designer_payout_account_id?: string | null
          end_client_billing?: Json | null
          exchange_rate_at_creation?: number | null
          exchange_rate_base_currency?: string | null
          exchange_rate_locked_at?: string | null
          felix_snapshot?: Json | null
          id?: string
          incoterm?: string | null
          insurance_enabled?: boolean
          insurance_notes?: string | null
          insurance_rate_bps?: number
          insurance_tier?: string
          issue_date?: string | null
          landed_cost_cbm?: number | null
          landed_cost_kg?: number | null
          landed_cost_mode?: string
          managed_freight_quote_id?: string | null
          net_discount_pct?: number | null
          notes?: string | null
          payer_type?: Database["public"]["Enums"]["payer_type"]
          pdf_locale?: string | null
          private_discount_enabled?: boolean
          procurement_issued_at?: string | null
          project_board_id?: string | null
          project_id?: string | null
          quote_kind?: string
          resale_certificate_id?: string | null
          responded_at?: string | null
          revision_of_quote_id?: string | null
          ship_to_address1?: string | null
          ship_to_address2?: string | null
          ship_to_attention?: string | null
          ship_to_city?: string | null
          ship_to_country?: string | null
          ship_to_email?: string | null
          ship_to_name?: string | null
          ship_to_notes?: string | null
          ship_to_phone?: string | null
          ship_to_postal_code?: string | null
          ship_to_same_as_bill?: boolean
          ship_to_state?: string | null
          source_inquiry_id?: string | null
          status?: string
          studio_id?: string | null
          submitted_at?: string | null
          target_ceiling_cents?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          billing_mode?: Database["public"]["Enums"]["billing_mode"]
          ceiling_currency?: string | null
          ceiling_ledger_mode?: string
          ceiling_tier_label?: string | null
          ceiling_trade_discount_pct?: number | null
          client_id?: string | null
          client_markup_pct?: number | null
          client_name?: string | null
          client_pdf_download_token?: string
          client_pdf_path?: string | null
          client_pdf_updated_at?: string | null
          commission_pct?: number | null
          confirmed_at?: string | null
          created_at?: string
          credit_applied_cents?: number
          currency?: string
          designer_payout_account_id?: string | null
          end_client_billing?: Json | null
          exchange_rate_at_creation?: number | null
          exchange_rate_base_currency?: string | null
          exchange_rate_locked_at?: string | null
          felix_snapshot?: Json | null
          id?: string
          incoterm?: string | null
          insurance_enabled?: boolean
          insurance_notes?: string | null
          insurance_rate_bps?: number
          insurance_tier?: string
          issue_date?: string | null
          landed_cost_cbm?: number | null
          landed_cost_kg?: number | null
          landed_cost_mode?: string
          managed_freight_quote_id?: string | null
          net_discount_pct?: number | null
          notes?: string | null
          payer_type?: Database["public"]["Enums"]["payer_type"]
          pdf_locale?: string | null
          private_discount_enabled?: boolean
          procurement_issued_at?: string | null
          project_board_id?: string | null
          project_id?: string | null
          quote_kind?: string
          resale_certificate_id?: string | null
          responded_at?: string | null
          revision_of_quote_id?: string | null
          ship_to_address1?: string | null
          ship_to_address2?: string | null
          ship_to_attention?: string | null
          ship_to_city?: string | null
          ship_to_country?: string | null
          ship_to_email?: string | null
          ship_to_name?: string | null
          ship_to_notes?: string | null
          ship_to_phone?: string | null
          ship_to_postal_code?: string | null
          ship_to_same_as_bill?: boolean
          ship_to_state?: string | null
          source_inquiry_id?: string | null
          status?: string
          studio_id?: string | null
          submitted_at?: string | null
          target_ceiling_cents?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_quotes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_quotes_designer_payout_account_id_fkey"
            columns: ["designer_payout_account_id"]
            isOneToOne: false
            referencedRelation: "studio_payout_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_quotes_managed_freight_quote_id_fkey"
            columns: ["managed_freight_quote_id"]
            isOneToOne: false
            referencedRelation: "shipping_quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_quotes_project_board_id_fkey"
            columns: ["project_board_id"]
            isOneToOne: false
            referencedRelation: "client_boards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_quotes_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_quotes_resale_certificate_id_fkey"
            columns: ["resale_certificate_id"]
            isOneToOne: false
            referencedRelation: "studio_resale_certificates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_quotes_revision_of_quote_id_fkey"
            columns: ["revision_of_quote_id"]
            isOneToOne: false
            referencedRelation: "trade_quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_quotes_source_inquiry_id_fkey"
            columns: ["source_inquiry_id"]
            isOneToOne: false
            referencedRelation: "inquiries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_quotes_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "studios"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_recent_views: {
        Row: {
          brand_name: string | null
          category: string | null
          entity_id: string | null
          entity_label: string | null
          entity_type: string
          id: string
          user_id: string
          viewed_at: string
        }
        ComputedFields: never
        Insert: {
          brand_name?: string | null
          category?: string | null
          entity_id?: string | null
          entity_label?: string | null
          entity_type: string
          id?: string
          user_id: string
          viewed_at?: string
        }
        Update: {
          brand_name?: string | null
          category?: string | null
          entity_id?: string | null
          entity_label?: string | null
          entity_type?: string
          id?: string
          user_id?: string
          viewed_at?: string
        }
        Relationships: []
      }
      trade_sample_requests: {
        Row: {
          admin_notes: string | null
          brand_name: string
          client_name: string
          created_at: string
          id: string
          image_url: string | null
          notes: string | null
          product_id: string | null
          product_name: string
          project_name: string
          return_by: string | null
          shipping_address: string
          shipping_city: string
          shipping_country: string
          status: Database["public"]["Enums"]["sample_request_status"]
          tearsheet_url: string | null
          tracking_number: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          brand_name: string
          client_name?: string
          created_at?: string
          id?: string
          image_url?: string | null
          notes?: string | null
          product_id?: string | null
          product_name: string
          project_name?: string
          return_by?: string | null
          shipping_address?: string
          shipping_city?: string
          shipping_country?: string
          status?: Database["public"]["Enums"]["sample_request_status"]
          tearsheet_url?: string | null
          tracking_number?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          brand_name?: string
          client_name?: string
          created_at?: string
          id?: string
          image_url?: string | null
          notes?: string | null
          product_id?: string | null
          product_name?: string
          project_name?: string
          return_by?: string | null
          shipping_address?: string
          shipping_city?: string
          shipping_country?: string
          status?: Database["public"]["Enums"]["sample_request_status"]
          tearsheet_url?: string | null
          tracking_number?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_sample_requests_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "trade_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_sample_requests_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "trade_products_public_rrp"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_saved_views: {
        Row: {
          config: NonNullable<Json>
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          created_at?: string
          id: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          config?: NonNullable<Json>
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      trade_service_requests: {
        Row: {
          company_name: string
          country: string
          created_at: string
          email: string
          first_name: string
          id: string
          last_name: string
          phone: string
          postal_code: string
          preferred_contact: string
          service_type: string
          status: string
        }
        ComputedFields: never
        Insert: {
          company_name: string
          country: string
          created_at?: string
          email: string
          first_name: string
          id?: string
          last_name: string
          phone: string
          postal_code: string
          preferred_contact: string
          service_type: string
          status?: string
        }
        Update: {
          company_name?: string
          country?: string
          created_at?: string
          email?: string
          first_name?: string
          id?: string
          last_name?: string
          phone?: string
          postal_code?: string
          preferred_contact?: string
          service_type?: string
          status?: string
        }
        Relationships: []
      }
      trade_sidebar_preferences: {
        Row: {
          reordered: boolean
          sidebar_order: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          reordered?: boolean
          sidebar_order?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          reordered?: boolean
          sidebar_order?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      trade_tier_config: {
        Row: {
          discount_pct: number
          label: string
          min_spend_cents: number
          tier: Database["public"]["Enums"]["trade_tier"]
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          discount_pct: number
          label: string
          min_spend_cents?: number
          tier: Database["public"]["Enums"]["trade_tier"]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          discount_pct?: number
          label?: string
          min_spend_cents?: number
          tier?: Database["public"]["Enums"]["trade_tier"]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      trade_upload_attempts: {
        Row: {
          accepted: boolean
          created_at: string
          email_domain: string | null
          id: string
          ip_hash: string | null
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          accepted?: boolean
          created_at?: string
          email_domain?: string | null
          id?: string
          ip_hash?: string | null
          reason?: string | null
        }
        Update: {
          accepted?: boolean
          created_at?: string
          email_domain?: string | null
          id?: string
          ip_hash?: string | null
          reason?: string | null
        }
        Relationships: []
      }
      trade_user_memory: {
        Row: {
          created_at: string
          default_budget_cents: number | null
          default_currency: string | null
          default_deadline: string | null
          last_brief_summary: string | null
          preferred_categories: string[]
          preferred_designers: string[]
          preferred_lead_weeks_max: number | null
          preferred_materials: string[]
          source: string
          studio_style_notes: string | null
          style_tags: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_budget_cents?: number | null
          default_currency?: string | null
          default_deadline?: string | null
          last_brief_summary?: string | null
          preferred_categories?: string[]
          preferred_designers?: string[]
          preferred_lead_weeks_max?: number | null
          preferred_materials?: string[]
          source?: string
          studio_style_notes?: string | null
          style_tags?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          default_budget_cents?: number | null
          default_currency?: string | null
          default_deadline?: string | null
          last_brief_summary?: string | null
          preferred_categories?: string[]
          preferred_designers?: string[]
          preferred_lead_weeks_max?: number | null
          preferred_materials?: string[]
          source?: string
          studio_style_notes?: string | null
          style_tags?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      uptime_monitor_state: {
        Row: {
          alerted: boolean
          consecutive_failures: number
          label: string
          last_checked_at: string | null
          last_duration_ms: number | null
          last_error: string | null
          last_status: number | null
          path: string
        }
        ComputedFields: never
        Insert: {
          alerted?: boolean
          consecutive_failures?: number
          label: string
          last_checked_at?: string | null
          last_duration_ms?: number | null
          last_error?: string | null
          last_status?: number | null
          path: string
        }
        Update: {
          alerted?: boolean
          consecutive_failures?: number
          label?: string
          last_checked_at?: string | null
          last_duration_ms?: number | null
          last_error?: string | null
          last_status?: number | null
          path?: string
        }
        Relationships: []
      }
      user_residence_view_preferences: {
        Row: {
          mobile_view: string
          package_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          mobile_view: string
          package_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          mobile_view?: string
          package_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_saved_camera_paths: {
        Row: {
          created_at: string
          description: string | null
          id: string
          mode: string
          name: string
          nodes: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          mode: string
          name: string
          nodes?: NonNullable<Json>
          user_id?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          mode?: string
          name?: string
          nodes?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      user_walkthrough_preferences: {
        Row: {
          custom_path_id: string | null
          loop: boolean
          preset: string
          speed: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          custom_path_id?: string | null
          loop?: boolean
          preset?: string
          speed?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          custom_path_id?: string | null
          loop?: boolean
          preset?: string
          speed?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      verification_audit_log: {
        Row: {
          actor: string
          actor_user_id: string | null
          application_id: string
          attempt: number | null
          confidence_score: number | null
          created_at: string
          details: NonNullable<Json>
          event: string
          id: string
          outcome: string
          previous_status: string | null
          reasoning: string | null
        }
        ComputedFields: never
        Insert: {
          actor?: string
          actor_user_id?: string | null
          application_id: string
          attempt?: number | null
          confidence_score?: number | null
          created_at?: string
          details?: NonNullable<Json>
          event: string
          id?: string
          outcome?: string
          previous_status?: string | null
          reasoning?: string | null
        }
        Update: {
          actor?: string
          actor_user_id?: string | null
          application_id?: string
          attempt?: number | null
          confidence_score?: number | null
          created_at?: string
          details?: NonNullable<Json>
          event?: string
          id?: string
          outcome?: string
          previous_status?: string | null
          reasoning?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "verification_audit_log_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "trade_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      verification_feedback_loops: {
        Row: {
          admin_decision: string
          admin_notes: string | null
          ai_confidence: number | null
          ai_reasoning: string | null
          application_id: string | null
          created_at: string
          decided_by: string | null
          id: string
          submission: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_decision: string
          admin_notes?: string | null
          ai_confidence?: number | null
          ai_reasoning?: string | null
          application_id?: string | null
          created_at?: string
          decided_by?: string | null
          id?: string
          submission?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          admin_decision?: string
          admin_notes?: string | null
          ai_confidence?: number | null
          ai_reasoning?: string | null
          application_id?: string | null
          created_at?: string
          decided_by?: string | null
          id?: string
          submission?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "verification_feedback_loops_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "trade_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      video_credits: {
        Row: {
          gold_month: string | null
          gold_month_used: number
          updated_at: string
          user_id: string
          video_tokens_balance: number
        }
        ComputedFields: never
        Insert: {
          gold_month?: string | null
          gold_month_used?: number
          updated_at?: string
          user_id: string
          video_tokens_balance?: number
        }
        Update: {
          gold_month?: string | null
          gold_month_used?: number
          updated_at?: string
          user_id?: string
          video_tokens_balance?: number
        }
        Relationships: []
      }
      video_pass_purchases: {
        Row: {
          created_at: string
          credits: number
          stripe_session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits?: number
          stripe_session_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          credits?: number
          stripe_session_id?: string
          user_id?: string
        }
        Relationships: []
      }
      video_render_jobs: {
        Row: {
          cost_usd: number | null
          created_at: string
          credit_source: string | null
          failure: string | null
          id: string
          job_id: string
          quality: string
          refunded_at: string | null
          render_seconds: number | null
          state: string
          updated_at: string
          user_id: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          cost_usd?: number | null
          created_at?: string
          credit_source?: string | null
          failure?: string | null
          id?: string
          job_id: string
          quality?: string
          refunded_at?: string | null
          render_seconds?: number | null
          state?: string
          updated_at?: string
          user_id: string
          video_url?: string | null
        }
        Update: {
          cost_usd?: number | null
          created_at?: string
          credit_source?: string | null
          failure?: string | null
          id?: string
          job_id?: string
          quality?: string
          refunded_at?: string | null
          render_seconds?: number | null
          state?: string
          updated_at?: string
          user_id?: string
          video_url?: string | null
        }
        Relationships: []
      }
      video_watch_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          progress_percent: number | null
          referrer: string | null
          session_id: string
          user_agent: string | null
          video_id: string
          watch_duration_seconds: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          progress_percent?: number | null
          referrer?: string | null
          session_id: string
          user_agent?: string | null
          video_id?: string
          watch_duration_seconds?: number | null
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          progress_percent?: number | null
          referrer?: string | null
          session_id?: string
          user_agent?: string | null
          video_id?: string
          watch_duration_seconds?: number | null
        }
        Relationships: []
      }
      viewing_room_access_codes: {
        Row: {
          attempts: number
          code_hash: string
          developer_project_id: string
          email: string
          expires_at: string
          id: string
          sent_at: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          developer_project_id: string
          email: string
          expires_at: string
          id?: string
          sent_at?: string
          used_at?: string | null
        }
        Update: {
          attempts?: number
          code_hash?: string
          developer_project_id?: string
          email?: string
          expires_at?: string
          id?: string
          sent_at?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "viewing_room_access_codes_developer_project_id_fkey"
            columns: ["developer_project_id"]
            isOneToOne: false
            referencedRelation: "developer_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      viewing_room_invite_activity: {
        Row: {
          actor_id: string
          created_at: string
          developer_project_id: string
          id: string
          kind: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string
          created_at?: string
          developer_project_id: string
          id?: string
          kind: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          developer_project_id?: string
          id?: string
          kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "viewing_room_invite_activity_developer_project_id_fkey"
            columns: ["developer_project_id"]
            isOneToOne: false
            referencedRelation: "developer_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      viewing_room_proposal_requests: {
        Row: {
          axonometric_render_url: string | null
          created_at: string
          id: string
          package_id: string
          request_key: string
          share_token: string
          snapshot: NonNullable<Json>
          visualiser_published_at: string | null
          visualiser_published_by: string | null
          walkthrough_layout_id: string | null
          walkthrough_url: string | null
        }
        ComputedFields: never
        Insert: {
          axonometric_render_url?: string | null
          created_at?: string
          id?: string
          package_id: string
          request_key: string
          share_token?: string
          snapshot: NonNullable<Json>
          visualiser_published_at?: string | null
          visualiser_published_by?: string | null
          walkthrough_layout_id?: string | null
          walkthrough_url?: string | null
        }
        Update: {
          axonometric_render_url?: string | null
          created_at?: string
          id?: string
          package_id?: string
          request_key?: string
          share_token?: string
          snapshot?: NonNullable<Json>
          visualiser_published_at?: string | null
          visualiser_published_by?: string | null
          walkthrough_layout_id?: string | null
          walkthrough_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "viewing_room_proposal_requests_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "furniture_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viewing_room_proposal_requests_walkthrough_layout_id_fkey"
            columns: ["walkthrough_layout_id"]
            isOneToOne: false
            referencedRelation: "ai_curated_layouts"
            referencedColumns: ["id"]
          },
        ]
      }
      viewing_room_slot_alternatives: {
        Row: {
          id: string
          package_id: string
          product_id: string
          retail_price: number
          retail_price_from: boolean
          slot_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          package_id: string
          product_id: string
          retail_price: number
          retail_price_from?: boolean
          slot_id: string
          sort_order?: number
        }
        Update: {
          id?: string
          package_id?: string
          product_id?: string
          retail_price?: number
          retail_price_from?: boolean
          slot_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "viewing_room_slot_alternatives_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "furniture_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viewing_room_slot_alternatives_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "trade_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viewing_room_slot_alternatives_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "trade_products_public_rrp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viewing_room_slot_alternatives_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "client_board_items"
            referencedColumns: ["id"]
          },
        ]
      }
      viewing_room_visualizations: {
        Row: {
          allowance_consumed_at: string | null
          created_at: string
          credential_hash: string
          id: string
          image_url: string | null
          package_id: string
          payload: NonNullable<Json>
          selection_signature: string
          status: string
        }
        ComputedFields: never
        Insert: {
          allowance_consumed_at?: string | null
          created_at?: string
          credential_hash: string
          id?: string
          image_url?: string | null
          package_id: string
          payload: NonNullable<Json>
          selection_signature: string
          status?: string
        }
        Update: {
          allowance_consumed_at?: string | null
          created_at?: string
          credential_hash?: string
          id?: string
          image_url?: string | null
          package_id?: string
          payload?: NonNullable<Json>
          selection_signature?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "viewing_room_visualizations_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "furniture_packages"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_events: {
        Row: {
          ack_ms: number | null
          attempts: number
          created_at: string
          event_id: string
          event_type: string
          id: string
          last_error: string | null
          locked_at: string | null
          max_attempts: number
          next_attempt_at: string
          payload: NonNullable<Json>
          processed_at: string | null
          provider: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ack_ms?: number | null
          attempts?: number
          created_at?: string
          event_id: string
          event_type: string
          id?: string
          last_error?: string | null
          locked_at?: string | null
          max_attempts?: number
          next_attempt_at?: string
          payload?: NonNullable<Json>
          processed_at?: string | null
          provider?: string
          status?: string
          updated_at?: string
        }
        Update: {
          ack_ms?: number | null
          attempts?: number
          created_at?: string
          event_id?: string
          event_type?: string
          id?: string
          last_error?: string | null
          locked_at?: string | null
          max_attempts?: number
          next_attempt_at?: string
          payload?: NonNullable<Json>
          processed_at?: string | null
          provider?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      webhook_worker_health: {
        Row: {
          boot_ok: boolean
          consecutive_failures: number
          last_claimed: number
          last_error: string | null
          last_failed: number
          last_failure_at: string | null
          last_processed: number
          last_start_at: string | null
          last_success_at: string | null
          updated_at: string
          worker: string
        }
        ComputedFields: never
        Insert: {
          boot_ok?: boolean
          consecutive_failures?: number
          last_claimed?: number
          last_error?: string | null
          last_failed?: number
          last_failure_at?: string | null
          last_processed?: number
          last_start_at?: string | null
          last_success_at?: string | null
          updated_at?: string
          worker: string
        }
        Update: {
          boot_ok?: boolean
          consecutive_failures?: number
          last_claimed?: number
          last_error?: string | null
          last_failed?: number
          last_failure_at?: string | null
          last_processed?: number
          last_start_at?: string | null
          last_success_at?: string | null
          updated_at?: string
          worker?: string
        }
        Relationships: []
      }
      website_sms_config: {
        Row: {
          callback_url: string | null
          enabled: boolean
          id: boolean
        }
        ComputedFields: never
        Insert: {
          callback_url?: string | null
          enabled?: boolean
          id?: boolean
        }
        Update: {
          callback_url?: string | null
          enabled?: boolean
          id?: boolean
        }
        Relationships: []
      }
      website_sms_events: {
        Row: {
          created_at: string
          error: string | null
          event_kind: string
          id: string
          incident_id: string
          provider_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          event_kind: string
          id?: string
          incident_id: string
          provider_id?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          error?: string | null
          event_kind?: string
          id?: string
          incident_id?: string
          provider_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "website_sms_events_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "website_status_incidents"
            referencedColumns: ["id"]
          },
        ]
      }
      website_sms_wakes: {
        Row: {
          event_id: string
          expires_at: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          expires_at?: string
          token_hash: string
        }
        Update: {
          event_id?: string
          expires_at?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "website_sms_wakes_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "website_sms_events"
            referencedColumns: ["id"]
          },
        ]
      }
      website_status: {
        Row: {
          available: boolean
          checked_at: string
          path: string
        }
        ComputedFields: never
        Insert: {
          available: boolean
          checked_at: string
          path: string
        }
        Update: {
          available?: boolean
          checked_at?: string
          path?: string
        }
        Relationships: []
      }
      website_status_incidents: {
        Row: {
          id: string
          path: string
          resolved_at: string | null
          started_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          path: string
          resolved_at?: string | null
          started_at: string
        }
        Update: {
          id?: string
          path?: string
          resolved_at?: string | null
          started_at?: string
        }
        Relationships: []
      }
      whatsapp_delivery_events: {
        Row: {
          channel: string
          created_at: string
          error_code: number | null
          error_message: string | null
          from_number: string | null
          id: string
          message_sid: string
          message_status: string | null
          raw: NonNullable<Json>
          to_number: string | null
        }
        ComputedFields: never
        Insert: {
          channel?: string
          created_at?: string
          error_code?: number | null
          error_message?: string | null
          from_number?: string | null
          id?: string
          message_sid: string
          message_status?: string | null
          raw?: NonNullable<Json>
          to_number?: string | null
        }
        Update: {
          channel?: string
          created_at?: string
          error_code?: number | null
          error_message?: string | null
          from_number?: string | null
          id?: string
          message_sid?: string
          message_status?: string | null
          raw?: NonNullable<Json>
          to_number?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      curator_pick_slug_audit: {
        Row: {
          designer_slug: string | null
          id: string | null
          issue: string | null
          slug: string | null
          title: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      designer_brand_names: {
        Row: {
          display_name: string | null
          name: string | null
          slug: string | null
          trade_only: boolean | null
        }
        ComputedFields: never
        Insert: {
          display_name?: string | null
          name?: string | null
          slug?: string | null
          trade_only?: boolean | null
        }
        Update: {
          display_name?: string | null
          name?: string | null
          slug?: string | null
          trade_only?: boolean | null
        }
        Relationships: []
      }
      fabrics_public: {
        Row: {
          category: string | null
          created_at: string | null
          id: string | null
          image_url: string | null
          is_active: boolean | null
          name: string | null
          sort_order: number | null
          supplier: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string | null
          id?: string | null
          image_url?: string | null
          is_active?: boolean | null
          name?: string | null
          sort_order?: number | null
          supplier?: string | null
          updated_at?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string | null
          id?: string | null
          image_url?: string | null
          is_active?: boolean | null
          name?: string | null
          sort_order?: number | null
          supplier?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      trade_products_public_rrp: {
        Row: {
          allocation_unit_cap: number | null
          available_stock_units: number | null
          currency: string | null
          id: string | null
          is_allocation_restricted: boolean | null
          price_prefix: string | null
          price_unit: string | null
          rrp_price_cents: number | null
          rrp_size_variants: Json | null
          source_pick_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "trade_products_source_pick_id_fkey"
            columns: ["source_pick_id"]
            isOneToOne: false
            referencedRelation: "curator_pick_slug_audit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_products_source_pick_id_fkey"
            columns: ["source_pick_id"]
            isOneToOne: false
            referencedRelation: "designer_curator_picks"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      _board_invite_by_token: {
        Args: { _token: string }
        Returns: {
          accepted_user_id: string | null
          access_code_attempts: number
          access_code_expires_at: string | null
          access_code_hash: string | null
          access_code_sent_at: string | null
          board_id: string
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          last_seen_at: string | null
          role: string
          status: string
          token_hash: string
          view_only: boolean
        }
        SetofOptions: {
          from: "*"
          to: "board_invites"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _board_slug: { Args: { _board_id: string }; Returns: string }
      _hotspot_blocked_designer_names: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      _hotspot_designer_public: {
        Args: { _designer_id: string; _designer_name: string }
        Returns: boolean
      }
      _hotspot_mapped_pick_public: {
        Args: { _pick_id: string }
        Returns: boolean
      }
      _hotspot_public_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      _instagram_retry_eligible: {
        Args: {
          a: Omit<
            Database["public"]["Tables"]["trade_accounts"]["Row"],
            Database["public"]["Tables"]["trade_accounts"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      _internal_job_token: { Args: Record<PropertyKey, never>; Returns: string }
      _maker_preview_comment_json: {
        Args: {
          c: Omit<
            Database["public"]["Tables"]["maker_preview_comments"]["Row"],
            Database["public"]["Tables"]["maker_preview_comments"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      _maker_preview_invite: {
        Args: { _token: string }
        Returns: {
          access_code_attempts: number
          access_code_expires_at: string | null
          access_code_hash: string | null
          access_code_sent_at: string | null
          created_at: string
          designer_id: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          last_seen_at: string | null
          status: string
          token_hash: string
        }
        SetofOptions: {
          from: "*"
          to: "maker_preview_invites"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _norm_board_path: { Args: { _p: string }; Returns: string }
      _norm_designer_name: { Args: { txt: string }; Returns: string }
      _room_json_fields: {
        Args: { _keys: string[]; _value: Json }
        Returns: Json
      }
      _shared_board_retail_price: {
        Args: { _base: number; _label: string; _variants: Json }
        Returns: Json
      }
      _viewing_room_axis_colours: {
        Args: { _brand: string; _textile: boolean; _value: string }
        Returns: Json
      }
      _viewing_room_axis_colours_for_pick: {
        Args: {
          _brand: string
          _pick_id: string
          _textile: boolean
          _value: string
        }
        Returns: Json
      }
      _viewing_room_editorial_product: {
        Args: {
          _currency: string
          _item: Json
          _product: string
          _variant: string
        }
        Returns: Json
      }
      _viewing_room_editorial_product_without_axes: {
        Args: {
          _currency: string
          _item: Json
          _product: string
          _variant: string
        }
        Returns: Json
      }
      _viewing_room_editorial_product_without_colourways: {
        Args: {
          _currency: string
          _item: Json
          _product: string
          _variant: string
        }
        Returns: Json
      }
      _viewing_room_editorial_product_without_sizes: {
        Args: {
          _currency: string
          _item: Json
          _product: string
          _variant: string
        }
        Returns: Json
      }
      _viewing_room_effective_product: {
        Args: { _product: string }
        Returns: {
          allocation_unit_cap: number
          asia_lead_time_days: number | null
          available_finishes: string[]
          available_from: string | null
          available_stock_units: number | null
          base_axis_label: string | null
          brand_name: string
          category: string
          crate_specs: NonNullable<Json>
          created_at: string
          currency: string
          default_ship_mode: string | null
          default_variant_label: string | null
          depth_mm: number | null
          description: string | null
          design_style_tokens: string[]
          dimensions: string | null
          dimensions_cubic: Json | null
          duty_rate: number | null
          embedded_at: string | null
          embedding: string | null
          embedding_source_hash: string | null
          fabric_options: string[]
          gallery_images: string[] | null
          glb_url: string | null
          height_mm: number | null
          hs_code: string | null
          hs_code_rules: NonNullable<Json>
          hs6_code: string | null
          id: string
          image_url: string | null
          in_situ_sg: boolean
          is_active: boolean
          is_allocation_restricted: boolean
          is_contract_grade: boolean
          is_hidden: boolean
          is_upholstered: boolean | null
          lead_time: string | null
          lead_time_weeks_max: number | null
          lead_time_weeks_min: number | null
          lead_weeks_max_override: number | null
          lead_weeks_min_override: number | null
          materials: string | null
          materials_description: string | null
          meta_description: string | null
          origin: string | null
          pack_carton_count: number | null
          pack_cbm: number | null
          pack_weight_kg: number | null
          pdf_urls: Json | null
          pickup_address: string | null
          pickup_country: string | null
          pickup_postcode: string | null
          price_per_sqm_cents: number | null
          price_prefix: string | null
          price_unit: string
          product_name: string
          provenance_cn: string | null
          public_rrp_visible: boolean
          rrp_price_cents: number | null
          seat_height_mm: number | null
          size_variants: Json | null
          sku: string | null
          source_pick_id: string | null
          spec_sheet_url: string | null
          stock_status_override: string | null
          style_tags: string[]
          subcategory: string | null
          top_axis_label: string | null
          trade_price_cents: number | null
          updated_at: string
          variant_image_map: Json | null
          variant_placeholder: string | null
          width_mm: number | null
          wood_label_override: string | null
        }
        SetofOptions: {
          from: "*"
          to: "trade_products"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _viewing_room_footprint_alternatives: {
        Args: { _package_id: string; _slot_id: string }
        Returns: Json
      }
      _viewing_room_product_dimensions: {
        Args: {
          _t: Omit<
            Database["public"]["Tables"]["trade_products"]["Row"],
            Database["public"]["Tables"]["trade_products"]["ComputedFields"]
          >
          _variant?: string
        }
        Returns: string
      }
      _viewing_room_proposal_metadata: {
        Args: { _item: Json; _product: string }
        Returns: Json
      }
      _viewing_room_subcategory_matches: {
        Args: { _a: string; _b: string }
        Returns: boolean
      }
      _viewing_room_swatch_matrix: {
        Args: { _currency: string; _product: string }
        Returns: Json
      }
      accept_studio_invite: { Args: { _invite_id: string }; Returns: Json }
      acquire_ingestion_lease: {
        Args: { _minutes?: number; _owner: string }
        Returns: boolean
      }
      add_board_comment_by_token: {
        Args: {
          _author_name?: string
          _board_id: string
          _content: string
          _is_client?: boolean
          _item_id?: string
          _token: string
        }
        Returns: string
      }
      add_gallery_product_to_quote: {
        Args: {
          _brand_name: string
          _category?: string
          _dimensions?: string
          _image_url?: string
          _materials?: string
          _product_name: string
          _quantity?: number
          _quote_id: string
          _user_id: string
          _variant_label?: string
        }
        Returns: string
      }
      add_maker_preview_comment: {
        Args: { _body: string; _pick_id: string; _token: string }
        Returns: Json
      }
      admin_ai_usage_summary: {
        Args: { _from: string; _to: string }
        Returns: Json
      }
      admin_delete_sales_funnel_entry: {
        Args: { _id: string; _source: string }
        Returns: undefined
      }
      admin_directory_activity: {
        Args: { _days?: number; _environment?: string; _surface?: string }
        Returns: Json
      }
      admin_end_viewing_room_access: {
        Args: {
          _action: string
          _developer_id: string
          _expires_at?: string
          _project_id: string
        }
        Returns: undefined
      }
      admin_manage_studio_member: {
        Args: {
          _action: string
          _expected_role: Database["public"]["Enums"]["studio_role"]
          _member_id: string
          _role?: Database["public"]["Enums"]["studio_role"]
          _studio_id: string
        }
        Returns: undefined
      }
      admin_onboarding_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          completed: number
          pending: number
          total_users: number
        }[]
      }
      admin_onboarding_tour_activity: {
        Args: { _days?: number; _environment?: string; _tour?: string }
        Returns: Json
      }
      admin_paid_orders_monthly: {
        Args: { _include_test?: boolean; _months?: number }
        Returns: {
          currency: string
          month: string
          order_count: number
          source: string
          total_cents: number
        }[]
      }
      admin_price_list_audit: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_price_list_content_inventory: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_queue_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_quote_audit_timeline: {
        Args: { _quote_id: string }
        Returns: {
          action: string
          actor_id: string
          actor_name: string
          id: string
          occurred_at: string
          quote_id: string
          related_quote_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "quote_audit_events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      admin_requeue_webhook_event: { Args: { p_id: string }; Returns: Json }
      admin_reset_onboarding_for_user: {
        Args: { _user_id: string }
        Returns: undefined
      }
      admin_revise_quote: {
        Args: { _notes: string; _quote_id: string }
        Returns: string
      }
      admin_revise_quote_with_result: {
        Args: { _notes: string; _quote_id: string }
        Returns: Json
      }
      admin_revoke_studio_invitation: {
        Args: { _invite_id: string; _studio_id: string }
        Returns: undefined
      }
      admin_save_quote_pricing: {
        Args: {
          _cbm: number
          _kg: number
          _lines: Json
          _mode: string
          _notes: string
          _quote_id: string
        }
        Returns: string
      }
      admin_stripe_metrics: { Args: { _days?: number }; Returns: Json }
      admin_studio_details: { Args: { _studio_id: string }; Returns: Json }
      admin_studio_directory: {
        Args: { _offset?: number; _search?: string }
        Returns: Json
      }
      admin_studio_invite_history: {
        Args: { _studio_id: string }
        Returns: {
          actor_name: string
          email: string
          event: string
          invite_id: string
          occurred_at: string
          role: Database["public"]["Enums"]["studio_role"]
        }[]
      }
      append_residence_eye_level_shell: {
        Args: { _layout_id: string; _shell: Json }
        Returns: undefined
      }
      apply_available_credit_to_quote: {
        Args: { _quote_id: string }
        Returns: number
      }
      approve_shared_room: { Args: { _token: string }; Returns: undefined }
      begin_admin_price_save: {
        Args: { _field: string; _id: string; _product_id: string; _value: Json }
        Returns: string
      }
      board_access_request: {
        Args: { _email: string; _slug: string }
        Returns: Json
      }
      board_access_verify: {
        Args: { _code: string; _email: string; _slug: string }
        Returns: string
      }
      board_invitation_email_status: {
        Args: { _board_id: string }
        Returns: {
          email_status: string
          invite_id: string
          updated_at: string
        }[]
      }
      board_issuer_can_manage: {
        Args: { _board: string; _issuer: string }
        Returns: boolean
      }
      board_share_slug: { Args: { _board_id: string }; Returns: string }
      board_slugify: { Args: { _t: string }; Returns: string }
      can_edit_project: {
        Args: { _project_id: string; _user_id: string }
        Returns: boolean
      }
      can_edit_studio: {
        Args: { _studio_id: string; _user_id: string }
        Returns: boolean
      }
      can_manage_board: { Args: { _board_id: string }; Returns: boolean }
      can_view_client_board: {
        Args: { _board_id: string; _user_id: string }
        Returns: boolean
      }
      can_view_project: {
        Args: { _project_id: string; _user_id: string }
        Returns: boolean
      }
      can_view_studio: {
        Args: { _studio_id: string; _user_id: string }
        Returns: boolean
      }
      catalog_material_terms: {
        Args: Record<PropertyKey, never>
        Returns: {
          term: string
        }[]
      }
      change_customer_saved_collection: {
        Args: { _changes: Json }
        Returns: {
          assignments: NonNullable<Json>
          favorites: NonNullable<Json>
          folders: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "customer_saved_collections"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      chinese_product_description_is_public: {
        Args: { p_id: string }
        Returns: boolean
      }
      claim_acquisition_reply: {
        Args: { _lead_id: string; _sender: string; _thread_message_id: string }
        Returns: boolean
      }
      claim_board_invite: { Args: { _token: string }; Returns: Json }
      claim_instagram_verification_retries: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
        }[]
      }
      claim_product_image_worker: {
        Args: { wake_token?: string }
        Returns: string
      }
      claim_prospect_enrichment: {
        Args: { batch_size?: number }
        Returns: {
          aesthetic_label: string | null
          aesthetic_summary: string | null
          business_email: string
          claimed_at: string | null
          created_at: string
          email_error: string | null
          email_sent_at: string | null
          email_sent_status: boolean
          enriched_at: string | null
          enrichment_attempts: number
          enrichment_error: string | null
          enrichment_status: string
          founder_name: string | null
          id: string
          lead_source: string
          matched_designers: NonNullable<Json>
          recent_design_keywords: string[]
          studio_name: string
          updated_at: string
          website_summary: string | null
          website_url: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "prospect_studios"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_registration_alerts: {
        Args: Record<PropertyKey, never>
        Returns: {
          attempts: number
          created_at: string
          email_done: NonNullable<Json>
          event_type: string
          id: string
          last_error: string | null
          lease_until: string | null
          next_attempt_at: string
          source_id: string
          source_table: string
          status: string
          whatsapp_done: NonNullable<Json>
        }[]
        SetofOptions: {
          from: "*"
          to: "registration_alert_events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_trade_dispatch_issue: {
        Args: Record<PropertyKey, never>
        Returns: {
          completed_at: string | null
          content: NonNullable<Json>
          created_at: string
          created_by: string
          id: string
          include_newsletter: boolean
          pick_id: string | null
          scheduled_for: string
          status: string
        }[]
        SetofOptions: {
          from: "*"
          to: "trade_dispatch_queue"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_webhook_events: {
        Args: { batch_size?: number }
        Returns: {
          ack_ms: number | null
          attempts: number
          created_at: string
          event_id: string
          event_type: string
          id: string
          last_error: string | null
          locked_at: string | null
          max_attempts: number
          next_attempt_at: string
          payload: NonNullable<Json>
          processed_at: string | null
          provider: string
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "webhook_events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_website_sms: {
        Args: { wake_token: string }
        Returns: {
          created_at: string
          error: string | null
          event_kind: string
          id: string
          incident_id: string
          provider_id: string | null
          status: string
        }[]
        SetofOptions: {
          from: "*"
          to: "website_sms_events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      client_change_quote_finish: {
        Args: {
          _choice: string
          _line: number
          _session: string
          _slug: string
        }
        Returns: Json
      }
      commit_admin_price_save: { Args: { _id: string }; Returns: Json }
      complete_trade_dispatch_issue: {
        Args: { p_id: string; p_status: string }
        Returns: undefined
      }
      compute_curator_pick_slug: {
        Args: { _subtitle: string; _title: string }
        Returns: string
      }
      concierge_check_rate_limit: {
        Args: { _key: string; _limit: number; _window_seconds: number }
        Returns: {
          allowed: boolean
          retry_in: number
        }[]
      }
      consume_studio_push_wake: {
        Args: { wake_token: string }
        Returns: boolean
      }
      consume_video_credit: {
        Args: { _gold: boolean; _month: string; _user: string }
        Returns: string
      }
      contractor_add_board_item: {
        Args: { _product_id: string; _token: string }
        Returns: string
      }
      country_for_phone: { Args: { p_phone: string }; Returns: string }
      create_board_invite: {
        Args: { _board_id: string; _email: string; _role: string }
        Returns: Json
      }
      create_maker_preview_invite: {
        Args: { _designer_id: string; _email: string }
        Returns: Json
      }
      create_named_quote_share: {
        Args: { _quote_id: string; _slug: string; _snapshot: Json }
        Returns: string
      }
      create_project_board_client_invite: {
        Args: { _board_id: string; _email: string; _project_id: string }
        Returns: Json
      }
      create_project_board_view_invite: {
        Args: { _board_id: string; _email: string; _project_id: string }
        Returns: Json
      }
      create_quote_client_share: {
        Args: { _quote_id: string; _snapshot: Json }
        Returns: string
      }
      create_quote_project_client_invite: {
        Args: {
          _board_id: string
          _email: string
          _project_id: string
          _quote_id: string
        }
        Returns: Json
      }
      create_visualiser_client_board: {
        Args: {
          _client_id: string
          _hide_maison_branding: boolean
          _items: Json
          _project_id: string
          _studio_id: string
          _studio_logo_url: string
          _studio_name: string
          _title: string
        }
        Returns: string
      }
      create_visualiser_room_board: {
        Args: {
          _client_id: string
          _hide_maison_branding: boolean
          _items: Json
          _project_id: string
          _scene: Json
          _studio_id: string
          _studio_logo_url: string
          _studio_name: string
          _title: string
        }
        Returns: string
      }
      create_workspace_share: {
        Args: {
          _floor_plan: string
          _project_key: string
          _snapshot_ids: string[]
          _studio_logo: string
          _studio_name: string
          _title: string
        }
        Returns: string
      }
      currency_for_country: { Args: { p_country: string }; Returns: string }
      current_trade_discount_pct: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      dispatch_product_image_jobs: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      dispatch_registration_alerts: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      dispatch_website_sms: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      effective_product_availability: {
        Args: { _product_id: string }
        Returns: {
          lead_weeks_max: number
          lead_weeks_min: number
          source: string
          stock_status: string
        }[]
      }
      effective_project_role: {
        Args: { _project_id: string; _user_id: string }
        Returns: Database["public"]["Enums"]["studio_role"]
      }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enforce_trade_catalog_rate_limit: {
        Args: {
          _actor: string
          _endpoint: string
          _limit?: number
          _window_seconds?: number
        }
        Returns: Json
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      finish_product_image_job: {
        Args: {
          job_designer: string
          job_embedding: string
          job_pick: string
          job_revision: string
          worker_lease: string
        }
        Returns: boolean
      }
      french_product_description_is_public: {
        Args: { p_id: string }
        Returns: boolean
      }
      generate_viewing_room_short_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_admin_user_ids: {
        Args: Record<PropertyKey, never>
        Returns: {
          user_id: string
        }[]
      }
      get_board_by_token: {
        Args: { _token: string }
        Returns: {
          client_name: string
          hide_maison_branding: boolean
          id: string
          status: string
          studio_logo_url: string
          studio_name: string
          title: string
        }[]
      }
      get_board_client_email: { Args: { _board_id: string }; Returns: string }
      get_board_comments_by_token: {
        Args: { _token: string }
        Returns: {
          author_name: string
          board_id: string
          content: string
          created_at: string
          id: string
          is_client: boolean
          item_id: string
        }[]
      }
      get_board_items_by_token: {
        Args: { _token: string }
        Returns: {
          board_id: string
          created_at: string
          id: string
          notes: string
          product_id: string
          sort_order: number
        }[]
      }
      get_brand_engagement_users: {
        Args: { _brand_name: string; _since: string }
        Returns: {
          board_items: number
          company: string
          email: string
          first_name: string
          last_name: string
          quote_lines: number
          source: string
          user_id: string
        }[]
      }
      get_client_contacts_safe: {
        Args: { _client_id: string }
        Returns: {
          can_edit: boolean
          client_id: string
          created_at: string
          email: string
          first_name: string
          id: string
          is_primary: boolean
          last_name: string
          notes: string
          phone: string
          role_title: string
          updated_at: string
        }[]
      }
      get_cron_jobs_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          jobname: string
          last_duration_ms: number
          last_run_at: string
          last_status: string
          rows_30d: number
          rows_7d: number
          rows_label: string
          schedule: string
        }[]
      }
      get_cron_run_history: {
        Args: { _limit?: number }
        Returns: {
          duration_ms: number
          end_time: string
          http_status_code: number
          jobname: string
          return_message: string
          schedule: string
          start_time: string
          status: string
        }[]
      }
      get_currency_rate: {
        Args: { _base: string; _target: string }
        Returns: number
      }
      get_designer_engagement: {
        Args: { _since: string }
        Returns: {
          board_items: number
          board_users: number
          brand_name: string
          quote_lines: number
          quote_users: number
        }[]
      }
      get_designer_for_upload: {
        Args: { _slug: string }
        Returns: {
          id: string
          name: string
          slug: string
        }[]
      }
      get_developer_viewing_room: { Args: { _token: string }; Returns: Json }
      get_glb_material_roles: { Args: { _glb_url: string }; Returns: Json }
      get_instant_transfer_totals: {
        Args: { _intent: string; _ref: string }
        Returns: {
          buyer_tax_id: string
          currency: string
          discount_cents: number
          shipping_cents: number
          status: string
          subtotal_cents: number
          tax_cents: number
          tax_label: string
          total_cents: number
          updated_at: string
        }[]
      }
      get_my_board_share_token: { Args: { _board_id: string }; Returns: string }
      get_my_pending_invites: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          expires_at: string
          id: string
          invited_by_name: string
          is_accepted: boolean
          is_expired: boolean
          role: Database["public"]["Enums"]["studio_role"]
          studio_id: string
          studio_name: string
        }[]
      }
      get_my_phone: { Args: Record<PropertyKey, never>; Returns: string }
      get_package_hotspot_configuration: {
        Args: { _package_id: string; _project_id: string }
        Returns: Json
      }
      get_recent_scrape_failures: {
        Args: { since_minutes?: number }
        Returns: {
          body: string
          created: string
          id: number
          status_code: number
        }[]
      }
      get_shared_ai_layout: {
        Args: { _token: string }
        Returns: {
          camera_paths: Json
          products: Json
          scene: Json
          title: string
          updated_at: string
        }[]
      }
      get_shared_board: { Args: { _token: string }; Returns: Json }
      get_shared_board_finishes: { Args: { _token: string }; Returns: Json }
      get_shared_board_scene: { Args: { _token: string }; Returns: Json }
      get_shared_quote: { Args: { _token: string }; Returns: Json }
      get_shared_shortlist: {
        Args: { p_token: string }
        Returns: {
          created_at: string
          items: Json
          name: string
        }[]
      }
      get_shared_viewing_room_proposal: {
        Args: { _share_token: string }
        Returns: Json
      }
      get_shared_workspace: { Args: { _token: string }; Returns: Json }
      get_studio_contact_email: {
        Args: { _studio_id: string }
        Returns: string
      }
      get_studio_payout_accounts: {
        Args: { _studio_id: string }
        Returns: {
          account_holder_name: string
          ach_account_number: string
          ach_routing_number: string
          bank_name: string
          country_code: string
          created_at: string
          currency: string
          iban: string
          id: string
          is_default: boolean
          label: string
          stripe_connect_account_id: string
          stripe_connect_status: string
          studio_id: string
          swift_bic: string
          tax_form_document_path: string
          tax_form_kind: string
          tax_form_reference: string
          updated_at: string
        }[]
      }
      get_trade_only_collectible_slugs: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      get_user_studio_ids: { Args: { _user_id: string }; Returns: string[] }
      get_verified_quote: {
        Args: { _session: string; _slug: string }
        Returns: Json
      }
      get_viewing_room_access_status: {
        Args: { _token: string }
        Returns: string
      }
      get_viewing_room_board_summaries: {
        Args: { _project_id: string }
        Returns: Json
      }
      get_viewing_room_choices: {
        Args: { _package_id: string; _token: string }
        Returns: Json
      }
      get_viewing_room_package: {
        Args: { _package_id: string; _token: string }
        Returns: Json
      }
      get_viewing_room_personalization: {
        Args: { _package_id: string; _token: string }
        Returns: Json
      }
      get_viewing_room_product_details: {
        Args: {
          _package_id: string
          _product_id?: string
          _product_name?: string
          _slot_id: string
          _token: string
        }
        Returns: Json
      }
      get_viewing_room_subcategory_alternatives: {
        Args: { _package_id: string; _slot_id: string; _token: string }
        Returns: Json
      }
      grant_video_pass: {
        Args: { _credits: number; _session: string; _user: string }
        Returns: boolean
      }
      guest_inquiry_add_contact: {
        Args: { _email: string; _guest_key: string; _whatsapp: string }
        Returns: boolean
      }
      guest_inquiry_is_serious: {
        Args: { _guest_key: string }
        Returns: boolean
      }
      has_published_provenance: {
        Args: { _designer_id: string; _piece_title: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_studio_role: {
        Args: {
          _min_role: Database["public"]["Enums"]["studio_role"]
          _studio_id: string
          _user_id: string
        }
        Returns: boolean
      }
      has_valid_studio_invite: {
        Args: {
          _role: Database["public"]["Enums"]["studio_role"]
          _studio_id: string
          _user_id: string
        }
        Returns: boolean
      }
      has_verified_access: { Args: { _user_id: string }; Returns: boolean }
      hotspot_category_role: {
        Args: { _category: string; _subcategory: string }
        Returns: string
      }
      hotspot_dimension_values: {
        Args: {
          _depth_mm: number
          _dimensions: string
          _height_mm: number
          _size_variants: Json
          _width_mm: number
        }
        Returns: {
          depth_m: number
          height_m: number
          width_m: number
        }[]
      }
      hotspot_price_sgd: {
        Args: {
          _product: Omit<
            Database["public"]["Tables"]["trade_products"]["Row"],
            Database["public"]["Tables"]["trade_products"]["ComputedFields"]
          >
        }
        Returns: number
      }
      hotspot_sync_trade_product: {
        Args: {
          _product: Omit<
            Database["public"]["Tables"]["trade_products"]["Row"],
            Database["public"]["Tables"]["trade_products"]["ComputedFields"]
          >
        }
        Returns: string
      }
      import_curated_pairing_finishes: {
        Args: { file_name?: string; updates: Json }
        Returns: Json
      }
      indonesian_product_content_is_public: {
        Args: { p_id: string }
        Returns: boolean
      }
      instagram_retry_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      invoke_scrape_products_with_retry: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      is_approved_trade_user: { Args: { _user_id?: string }; Returns: boolean }
      is_client_trade_approved: {
        Args: { _client_id: string }
        Returns: {
          application_status: string
          approved: boolean
          contact_email: string
        }[]
      }
      is_compliance_officer: { Args: { _user_id: string }; Returns: boolean }
      is_personal_email_domain: { Args: { _email: string }; Returns: boolean }
      is_public_sitemap_product: { Args: { _id: string }; Returns: boolean }
      is_studio_owner: {
        Args: { _studio_id: string; _user_id: string }
        Returns: boolean
      }
      link_package_hotspot_catalog: {
        Args: { _package_id: string; _project_id: string }
        Returns: undefined
      }
      link_quote_project_folder: {
        Args: { _board_id: string; _project_id: string; _quote_id: string }
        Returns: undefined
      }
      list_curator_pick_versions: {
        Args: { _designer_id?: string; _pick_id?: string }
        Returns: {
          audit_id: string
          changed_by: string
          created_at: string
          operation: string
          pick_id: string
          snapshot: Json
        }[]
      }
      lock_viewing_room_proposal: {
        Args: {
          _choices: Json
          _package_id: string
          _request_key: string
          _token: string
        }
        Returns: Json
      }
      log_outreach_click: {
        Args: { _agent: string; _channel: string; _hook: string; _lead: string }
        Returns: undefined
      }
      log_price_inspection_ai_usage: {
        Args: {
          p_cache_write_tokens?: number
          p_cached_tokens?: number
          p_error_code?: string
          p_input_tokens: number
          p_latency_ms?: number
          p_output_tokens: number
          p_status?: string
        }
        Returns: undefined
      }
      log_public_download_event: {
        Args: {
          _country?: string
          _document_id?: string
          _document_label?: string
          _source?: string
        }
        Returns: string
      }
      log_unauthorized_access: {
        Args: { _details?: Json; _route: string }
        Returns: undefined
      }
      maker_preview_access_request: {
        Args: { _email: string; _slug: string }
        Returns: Json
      }
      maker_preview_access_verify: {
        Args: { _code: string; _email: string; _slug: string }
        Returns: string
      }
      maker_preview_slug: { Args: { _token: string }; Returns: string }
      maker_preview_view: { Args: { _token: string }; Returns: Json }
      map_country_to_region_tier: {
        Args: { _country: string }
        Returns: Database["public"]["Enums"]["region_tier"]
      }
      master_catalogue_raw_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      match_catalog: {
        Args: { match_count?: number; query_embedding: string }
        Returns: {
          category: string
          currency: string
          default_ship_mode: string
          designer: string
          dimensions: string
          id: string
          lead_time: string
          materials: string
          origin: string
          price_prefix: string
          similarity: number
          source: string
          stock_status: string
          subcategory: string
          title: string
          trade_price_cents: number
        }[]
      }
      match_catalog_filtered: {
        Args: { filter?: Json; match_count?: number; query_embedding: string }
        Returns: {
          category: string
          currency: string
          default_ship_mode: string
          depth_mm: number
          designer: string
          dimensions: string
          height_mm: number
          id: string
          is_contract_grade: boolean
          lead_time: string
          materials: string
          origin: string
          price_prefix: string
          similarity: number
          source: string
          stock_status: string
          structural_fit: number
          subcategory: string
          title: string
          trade_price_cents: number
          width_mm: number
        }[]
      }
      match_product_images: {
        Args: { match_count?: number; query_embedding: string }
        Returns: {
          designer_name: string
          image_url: string
          pick_id: string
          similarity: number
          title: string
        }[]
      }
      match_products: {
        Args: {
          match_count: number
          match_threshold: number
          query_embedding: string
        }
        Returns: {
          content_chunk: string
          design_taxonomy: string[]
          designer_name: string
          dimensions_json: Json
          id: string
          product_id: string
          similarity: number
          verbatim_title: string
        }[]
      }
      match_roster_public: {
        Args: { match_count?: number; query_embedding: string }
        Returns: {
          name: string
          similarity: number
          specialty: string
        }[]
      }
      match_semantic_cache: {
        Args: {
          _feature: string
          _limit?: number
          _model: string
          _query_embedding: string
          _threshold?: number
        }
        Returns: {
          completion_tokens: number
          id: string
          prompt: string
          prompt_tokens: number
          response_json: Json
          similarity: number
        }[]
      }
      match_trade_products: {
        Args: {
          match_count: number
          match_threshold: number
          query_embedding: string
        }
        Returns: {
          brand_name: string
          category: string
          currency: string
          description: string
          designer_country: string
          designer_id: string
          designer_name: string
          designer_slug: string
          dimensions: string
          id: string
          image_url: string
          materials: string
          product_name: string
          similarity: number
          subcategory: string
          trade_price_cents: number
        }[]
      }
      moodboard_capture_lead: {
        Args: { _email: string; _reference?: string }
        Returns: boolean
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      next_designer_po_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      notify_admins_production_render: {
        Args: {
          _engine: string
          _render_title: string
          _requester_name: string
        }
        Returns: undefined
      }
      owns_client_board: {
        Args: { _board_id: string; _user_id: string }
        Returns: boolean
      }
      owns_trade_quote: {
        Args: { _quote_id: string; _user_id: string }
        Returns: boolean
      }
      parse_dimensions_to_mm: {
        Args: { dim_text: string }
        Returns: {
          depth_mm: number
          height_mm: number
          seat_height_mm: number
          width_mm: number
        }[]
      }
      parse_lead_weeks: { Args: { p_text: string }; Returns: number }
      pick_is_publicly_visible: { Args: { _pick_id: string }; Returns: boolean }
      private_client_code_request: {
        Args: { _email: string; _ip_hash: string }
        Returns: Json
      }
      private_client_code_verify: {
        Args: { _code: string; _email: string; _id: string }
        Returns: boolean
      }
      private_client_forget: { Args: { _email: string }; Returns: undefined }
      private_client_has_activity: {
        Args: { _email: string; _exclude_session?: string }
        Returns: boolean
      }
      private_client_is_opted_out: {
        Args: { _email: string }
        Returns: boolean
      }
      private_client_optin: { Args: { _email: string }; Returns: undefined }
      profile_privileged_fields_unchanged: {
        Args: {
          _id: string
          _trade_status: string
          _trade_tier: Database["public"]["Enums"]["trade_tier"]
          _trade_tier_12mo_spend_cents: number
          _trade_tier_computed_at: string
          _trade_tier_locked_by_admin: boolean
          _trade_tier_suggested: Database["public"]["Enums"]["trade_tier"]
        }
        Returns: boolean
      }
      public_catalog_designer_credits: {
        Args: Record<PropertyKey, never>
        Returns: {
          country: string
          display_name: string
          era: string
          founder: string
          id: string
          is_independent: boolean
          is_published: boolean
          name: string
          slug: string
          source: string
          trade_only: boolean
        }[]
      }
      public_collaboration_owner_metadata: {
        Args: { _ids: string[] }
        Returns: {
          id: string
          name: string
          slug: string
        }[]
      }
      public_micmac_gallery_pins: {
        Args: Record<PropertyKey, never>
        Returns: {
          designer_name: string
          dimensions: string
          id: string
          image_identifier: string
          materials: string
          product_image_url: string
          product_name: string
          x_percent: number
          y_percent: number
        }[]
      }
      public_trade_only_designer_credit: {
        Args: { _slug: string }
        Returns: {
          display_name: string
          id: string
          name: string
          slug: string
        }[]
      }
      publish_complete_residence_architecture: {
        Args: {
          _floorplan_url: string
          _layout_id: string
          _room_name: string
          _room_type: string
          _schematic_url: string
          _shell_url: string
        }
        Returns: string
      }
      publish_residence_architecture_with_camera: {
        Args: {
          _camera_schematic_data: Json
          _floorplan_url: string
          _layout_id: string
          _room_name: string
          _room_type: string
          _schematic_url: string
          _shell_url: string
        }
        Returns: string
      }
      published_maker_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      published_maker_names: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      purge_rejected_trade_credentials_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      purge_stale_concierge_streams: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      queue_viewing_room_visualization:
        | {
            Args: {
              _credential_hash: string
              _package_id: string
              _payload: Json
              _selection_signature: string
            }
            Returns: string
          }
        | {
            Args: {
              _bypass_allowance?: boolean
              _credential_hash: string
              _package_id: string
              _payload: Json
              _selection_signature: string
            }
            Returns: string
          }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      realtime_topic_allowed: {
        Args: { _topic: string; _uid: string }
        Returns: boolean
      }
      recompute_client_tier_eligibility: {
        Args: { _client_id?: string }
        Returns: undefined
      }
      recompute_trade_tier_suggestions: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      record_directory_activity: {
        Args: {
          _designer_slug?: string
          _environment: string
          _id: string
          _kind: string
          _letter?: string
          _modal_id?: string
          _reason?: string
          _surface: string
        }
        Returns: undefined
      }
      record_directory_refinement: {
        Args: {
          _details: Json
          _environment: string
          _id: string
          _modal_id: string
          _surface: string
        }
        Returns: undefined
      }
      record_email_portal_click: { Args: { p_ref: string }; Returns: undefined }
      record_onboarding_tour_run: {
        Args: {
          _environment: string
          _id: string
          _kind: string
          _mode: string
          _number?: number
          _reason?: string
          _replay: boolean
          _step?: string
          _total: number
          _tour: string
        }
        Returns: undefined
      }
      record_security_event: {
        Args: {
          _details?: Json
          _event_type: string
          _ip?: string
          _source: string
          _user_id?: string
        }
        Returns: string
      }
      record_webhook_worker_heartbeat: {
        Args: {
          p_boot_ok?: boolean
          p_claimed?: number
          p_error?: string
          p_failed?: number
          p_ok: boolean
          p_processed?: number
          p_worker: string
        }
        Returns: undefined
      }
      redeem_portal_invite: {
        Args: {
          _code: string
          _corporate_id: string
          _ip?: unknown
          _user_agent?: string
        }
        Returns: Json
      }
      refresh_product_fabric_swatches_for_picks: {
        Args: { _pick_ids: string[] }
        Returns: undefined
      }
      refund_video_credit: {
        Args: { _source: string; _user: string }
        Returns: undefined
      }
      release_ingestion_lease: { Args: { _owner: string }; Returns: undefined }
      remap_product_descriptors: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      request_quote_access: {
        Args: { _email: string; _slug: string }
        Returns: Json
      }
      request_viewing_room_email_code: {
        Args: {
          _attempt_key: string
          _developer_project_id: string
          _email: string
        }
        Returns: Json
      }
      resend_expired_project_board_invite: {
        Args: { _board_id: string; _invite_id: string; _project_id: string }
        Returns: Json
      }
      resolve_trade_email: { Args: { p_identifier: string }; Returns: string }
      resolve_viewing_room_short_code: {
        Args: { _allow_ended?: boolean; _attempt_key: string; _code: string }
        Returns: string
      }
      restore_curator_pick_version: {
        Args: { _audit_id: string }
        Returns: string
      }
      revoke_quote_client_shares: {
        Args: { _quote_id: string }
        Returns: number
      }
      revoke_workspace_share: {
        Args: { _board_id: string }
        Returns: undefined
      }
      rotate_board_token: { Args: { _board_id: string }; Returns: string }
      sanitize_biography_citations: { Args: { input: string }; Returns: string }
      save_felix_quote: {
        Args: {
          p_cards: Json
          p_id: string
          p_project_id: string
          p_studio_id: string
        }
        Returns: string
      }
      save_package_hotspot_configuration: {
        Args: { _package_id: string; _project_id: string; _rules: Json }
        Returns: Json
      }
      save_viewing_room_packages: {
        Args: { _layout_id: string; _packages: Json }
        Returns: {
          allow_alternatives: boolean
          created_at: string
          currency: string
          description: string
          id: string
          lead_time_weeks: number | null
          moodboard_id: string
          package_price: number
          residence_layout_id: string
          sort_order: number
          tier_name: string
        }[]
        SetofOptions: {
          from: "*"
          to: "furniture_packages"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      scan_sec_query: { Args: { _sql: string }; Returns: Json[] }
      set_trade_dispatch_preference: {
        Args: { p_subscribed: boolean; p_token: string }
        Returns: Json
      }
      settle_product_image_worker: {
        Args: { worker_lease: string }
        Returns: undefined
      }
      slugify_text: { Args: { input: string }; Returns: string }
      strip_public_variant_prices: { Args: { _variants: Json }; Returns: Json }
      studio_has_resale_cert_for_state: {
        Args: { _state: string; _studio_id: string }
        Returns: boolean
      }
      studio_invitation_list: {
        Args: { _studio_id: string }
        Returns: {
          accepted_at: string
          created_at: string
          email: string
          email_status: string
          expires_at: string
          id: string
          role: Database["public"]["Enums"]["studio_role"]
          status: string
        }[]
      }
      studio_invite_link_status: { Args: { _invite_id: string }; Returns: Json }
      submit_board_feedback: {
        Args: {
          _comment: string
          _item_id: string
          _reaction: string
          _token: string
        }
        Returns: undefined
      }
      swap_visualiser_board_item: {
        Args: {
          _finish_label?: string
          _item_id: string
          _product_id: string
          _project_id: string
        }
        Returns: {
          item_id: string
          product_id: string
          variant_label: string
        }[]
      }
      swap_visualiser_board_item_snapshot: {
        Args: {
          _finish_label?: string
          _item_id: string
          _product_id: string
          _project_id: string
        }
        Returns: Json
      }
      sync_approved_trade_directory: {
        Args: { p_account_id: string }
        Returns: undefined
      }
      sync_quote_project_folder: {
        Args: { _quote_id: string }
        Returns: undefined
      }
      tier_discount_pct: {
        Args: { _tier: Database["public"]["Enums"]["trade_tier"] }
        Returns: number
      }
      tier_rank: { Args: { _tier: string }; Returns: number }
      trade_dispatch_audience: {
        Args: { p_include_newsletter: boolean }
        Returns: {
          email: string
          first_name: string
          token: string
        }[]
      }
      trade_dispatch_preference: { Args: { p_token: string }; Returns: Json }
      trade_emit_delivery_escalation: {
        Args: {
          p_item_id: string
          p_new_expected: string
          p_new_slack: number
          p_old_expected: string
          p_old_slack: number
        }
        Returns: undefined
      }
      trade_expected_ready: {
        Args: {
          p_actual: string
          p_deposit: string
          p_estimated: string
          p_lead_weeks: number
          p_quote_created: string
          p_shipping_weeks: number
        }
        Returns: string
      }
      trade_item_delivery_status: {
        Args: { p_item_id: string }
        Returns: {
          expected: string
          slack: number
        }[]
      }
      trade_product_is_publicly_visible: {
        Args: { _product_id: string }
        Returns: boolean
      }
      trade_slack_days: {
        Args: { p_expected: string; p_required_by: string }
        Returns: number
      }
      undo_visualiser_board_item_swap: {
        Args: {
          _expected_product_id: string
          _item_id: string
          _project_id: string
          _snapshot: Json
        }
        Returns: undefined
      }
      update_item_approval_by_token: {
        Args: { _approval_status: string; _item_id: string; _token: string }
        Returns: undefined
      }
      upsert_admin_directory_client: {
        Args: {
          p_company: string
          p_created_by: string
          p_email: string
          p_first_name: string
          p_last_name: string
          p_notes: string
          p_phone: string
          p_role_title: string
          p_studio_id: string
        }
        Returns: string
      }
      valid_pairing_finish_options: {
        Args: { options: Json }
        Returns: boolean
      }
      validate_portal_session: { Args: { _token: string }; Returns: Json }
      verified_order_email: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      verify_quote_access: {
        Args: { _code: string; _email: string; _slug: string }
        Returns: string
      }
      verify_viewing_room_email_code: {
        Args: {
          _attempt_key: string
          _code: string
          _developer_project_id: string
          _email: string
        }
        Returns: string
      }
      webhook_events_has_work: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      webhook_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      webhook_queue_status: { Args: Record<PropertyKey, never>; Returns: Json }
      webhook_worker_watchdog_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      workspace_safe_scene: { Args: { s: Json }; Returns: Json }
    }
    Enums: {
      app_role:
        | "admin"
        | "trade_user"
        | "super_admin"
        | "collector"
        | "affluency_member"
      axonometric_request_status:
        | "pending"
        | "in_progress"
        | "completed"
        | "cancelled"
      billing_mode: "agent_commission" | "net_buy" | "msrp_only"
      client_document_storage: "link" | "upload"
      client_document_type:
        | "nda"
        | "terms"
        | "counterparty"
        | "kyc"
        | "contract"
        | "other"
      client_type: "company" | "studio" | "individual"
      dpa_status: "pending" | "signed" | "executed"
      journal_category:
        | "designer_interview"
        | "collection_story"
        | "design_trend"
        | "project_showcase"
        | "international_editorial"
      payer_type: "end_client" | "designer_firm"
      pipeline_status:
        | "idea"
        | "planning"
        | "drafting"
        | "review"
        | "ready"
        | "published"
        | "killed"
      region_tier: "ASEAN" | "GCC" | "ROW"
      sample_request_status:
        | "requested"
        | "approved"
        | "shipped"
        | "delivered"
        | "returned"
        | "cancelled"
      studio_role: "owner" | "admin" | "editor" | "viewer"
      trade_application_status:
        | "pending"
        | "approved"
        | "rejected"
        | "flagged"
        | "flagged_for_review"
        | "system_retry"
        | "pending_human_review"
      trade_tier: "standard" | "silver" | "gold" | "platinum"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "admin",
        "trade_user",
        "super_admin",
        "collector",
        "affluency_member",
      ],
      axonometric_request_status: [
        "pending",
        "in_progress",
        "completed",
        "cancelled",
      ],
      billing_mode: ["agent_commission", "net_buy", "msrp_only"],
      client_document_storage: ["link", "upload"],
      client_document_type: [
        "nda",
        "terms",
        "counterparty",
        "kyc",
        "contract",
        "other",
      ],
      client_type: ["company", "studio", "individual"],
      dpa_status: ["pending", "signed", "executed"],
      journal_category: [
        "designer_interview",
        "collection_story",
        "design_trend",
        "project_showcase",
        "international_editorial",
      ],
      payer_type: ["end_client", "designer_firm"],
      pipeline_status: [
        "idea",
        "planning",
        "drafting",
        "review",
        "ready",
        "published",
        "killed",
      ],
      region_tier: ["ASEAN", "GCC", "ROW"],
      sample_request_status: [
        "requested",
        "approved",
        "shipped",
        "delivered",
        "returned",
        "cancelled",
      ],
      studio_role: ["owner", "admin", "editor", "viewer"],
      trade_application_status: [
        "pending",
        "approved",
        "rejected",
        "flagged",
        "flagged_for_review",
        "system_retry",
        "pending_human_review",
      ],
      trade_tier: ["standard", "silver", "gold", "platinum"],
    },
  },
} as const
