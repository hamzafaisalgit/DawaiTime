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
    PostgrestVersion: "17.1"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      alarms: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          item_id: string
          patient_id: string
          time_of_day: string
        }
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          item_id: string
          patient_id: string
          time_of_day: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          item_id?: string
          patient_id?: string
          time_of_day?: string
        }
        Relationships: [
          {
            foreignKeyName: "alarms_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "prescription_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alarms_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      care_recipients: {
        Row: {
          caregiver_id: string
          created_at: string
          id: string
          name: string
          relation: string
        }
        Insert: {
          caregiver_id: string
          created_at?: string
          id?: string
          name: string
          relation?: string
        }
        Update: {
          caregiver_id?: string
          created_at?: string
          id?: string
          name?: string
          relation?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_recipients_caregiver_id_fkey"
            columns: ["caregiver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dose_logs: {
        Row: {
          acted_at: string
          alarm_id: string
          created_at: string
          id: string
          patient_id: string
          scheduled_at: string
          skip_reason: string | null
          status: Database["public"]["Enums"]["dose_status"]
        }
        Insert: {
          acted_at?: string
          alarm_id: string
          created_at?: string
          id?: string
          patient_id: string
          scheduled_at: string
          skip_reason?: string | null
          status: Database["public"]["Enums"]["dose_status"]
        }
        Update: {
          acted_at?: string
          alarm_id?: string
          created_at?: string
          id?: string
          patient_id?: string
          scheduled_at?: string
          skip_reason?: string | null
          status?: Database["public"]["Enums"]["dose_status"]
        }
        Relationships: [
          {
            foreignKeyName: "dose_logs_alarm_id_fkey"
            columns: ["alarm_id"]
            isOneToOne: false
            referencedRelation: "alarms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dose_logs_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      medicines: {
        Row: {
          created_at: string
          demo_price: number
          form: string
          generic_name: string
          id: string
          name: string
          strength: string
        }
        Insert: {
          created_at?: string
          demo_price: number
          form: string
          generic_name: string
          id?: string
          name: string
          strength?: string
        }
        Update: {
          created_at?: string
          demo_price?: number
          form?: string
          generic_name?: string
          id?: string
          name?: string
          strength?: string
        }
        Relationships: []
      }
      pharmacies: {
        Row: {
          accepting_requests: boolean
          address: string
          admin_note: string | null
          created_at: string
          id: string
          is_demo: boolean
          location: unknown
          name: string
          ntn: string | null
          owner_id: string | null
          pharmacist_name: string
          rating: number | null
          status: Database["public"]["Enums"]["pharmacy_status"]
          submitted_at: string | null
        }
        Insert: {
          accepting_requests?: boolean
          address: string
          admin_note?: string | null
          created_at?: string
          id?: string
          is_demo?: boolean
          location?: unknown
          name: string
          ntn?: string | null
          owner_id?: string | null
          pharmacist_name: string
          rating?: number | null
          status?: Database["public"]["Enums"]["pharmacy_status"]
          submitted_at?: string | null
        }
        Update: {
          accepting_requests?: boolean
          address?: string
          admin_note?: string | null
          created_at?: string
          id?: string
          is_demo?: boolean
          location?: unknown
          name?: string
          ntn?: string | null
          owner_id?: string | null
          pharmacist_name?: string
          rating?: number | null
          status?: Database["public"]["Enums"]["pharmacy_status"]
          submitted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pharmacies_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pharmacy_documents: {
        Row: {
          file_path: string
          id: string
          pharmacy_id: string
          type: Database["public"]["Enums"]["doc_type"]
          uploaded_at: string
        }
        Insert: {
          file_path: string
          id?: string
          pharmacy_id: string
          type: Database["public"]["Enums"]["doc_type"]
          uploaded_at?: string
        }
        Update: {
          file_path?: string
          id?: string
          pharmacy_id?: string
          type?: Database["public"]["Enums"]["doc_type"]
          uploaded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pharmacy_documents_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
        ]
      }
      prescription_items: {
        Row: {
          as_needed: boolean
          confidence: number | null
          corrected_by_pharmacist: boolean
          created_at: string
          dose_note: string | null
          duration_days: number | null
          form: string | null
          id: string
          medicine_name: string
          morning: number
          night: number
          noon: number
          prescription_id: string
          strength: string | null
          timing: Database["public"]["Enums"]["meal_timing"]
          total_qty: number | null
        }
        Insert: {
          as_needed?: boolean
          confidence?: number | null
          corrected_by_pharmacist?: boolean
          created_at?: string
          dose_note?: string | null
          duration_days?: number | null
          form?: string | null
          id?: string
          medicine_name: string
          morning?: number
          night?: number
          noon?: number
          prescription_id: string
          strength?: string | null
          timing?: Database["public"]["Enums"]["meal_timing"]
          total_qty?: number | null
        }
        Update: {
          as_needed?: boolean
          confidence?: number | null
          corrected_by_pharmacist?: boolean
          created_at?: string
          dose_note?: string | null
          duration_days?: number | null
          form?: string | null
          id?: string
          medicine_name?: string
          morning?: number
          night?: number
          noon?: number
          prescription_id?: string
          strength?: string | null
          timing?: Database["public"]["Enums"]["meal_timing"]
          total_qty?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "prescription_items_prescription_id_fkey"
            columns: ["prescription_id"]
            isOneToOne: false
            referencedRelation: "prescriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      prescriptions: {
        Row: {
          created_at: string
          doctor_name: string | null
          id: string
          image_path: string | null
          patient_id: string
          recipient_id: string | null
          status: Database["public"]["Enums"]["rx_status"]
          verified_at: string | null
          verified_by_pharmacy_id: string | null
        }
        Insert: {
          created_at?: string
          doctor_name?: string | null
          id?: string
          image_path?: string | null
          patient_id: string
          recipient_id?: string | null
          status?: Database["public"]["Enums"]["rx_status"]
          verified_at?: string | null
          verified_by_pharmacy_id?: string | null
        }
        Update: {
          created_at?: string
          doctor_name?: string | null
          id?: string
          image_path?: string | null
          patient_id?: string
          recipient_id?: string | null
          status?: Database["public"]["Enums"]["rx_status"]
          verified_at?: string | null
          verified_by_pharmacy_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "prescriptions_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "care_recipients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_verified_by_pharmacy_id_fkey"
            columns: ["verified_by_pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          breakfast_time: string
          created_at: string
          dinner_time: string
          full_name: string
          id: string
          lunch_time: string
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          sleep_time: string
        }
        Insert: {
          breakfast_time?: string
          created_at?: string
          dinner_time?: string
          full_name?: string
          id: string
          lunch_time?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          sleep_time?: string
        }
        Update: {
          breakfast_time?: string
          created_at?: string
          dinner_time?: string
          full_name?: string
          id?: string
          lunch_time?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          sleep_time?: string
        }
        Relationships: []
      }
      quotes: {
        Row: {
          created_at: string
          id: string
          lines: Json
          note: string | null
          request_id: string
          total_price: number | null
          verdict: Database["public"]["Enums"]["quote_verdict"]
        }
        Insert: {
          created_at?: string
          id?: string
          lines?: Json
          note?: string | null
          request_id: string
          total_price?: number | null
          verdict: Database["public"]["Enums"]["quote_verdict"]
        }
        Update: {
          created_at?: string
          id?: string
          lines?: Json
          note?: string | null
          request_id?: string
          total_price?: number | null
          verdict?: Database["public"]["Enums"]["quote_verdict"]
        }
        Relationships: [
          {
            foreignKeyName: "quotes_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
        ]
      }
      requests: {
        Row: {
          created_at: string
          distance_km: number | null
          expires_at: string
          id: string
          pharmacy_id: string
          prescription_id: string
          sent_at: string
          status: Database["public"]["Enums"]["request_status"]
        }
        Insert: {
          created_at?: string
          distance_km?: number | null
          expires_at?: string
          id?: string
          pharmacy_id: string
          prescription_id: string
          sent_at?: string
          status?: Database["public"]["Enums"]["request_status"]
        }
        Update: {
          created_at?: string
          distance_km?: number | null
          expires_at?: string
          id?: string
          pharmacy_id?: string
          prescription_id?: string
          sent_at?: string
          status?: Database["public"]["Enums"]["request_status"]
        }
        Relationships: [
          {
            foreignKeyName: "requests_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_prescription_id_fkey"
            columns: ["prescription_id"]
            isOneToOne: false
            referencedRelation: "prescriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      reservation_cancellations: {
        Row: {
          cancelled_at: string
          id: string
          item_count: number
          patient_label: string
          pharmacy_id: string
          pickup_code: string
          qr_token: string
        }
        Insert: {
          cancelled_at?: string
          id?: string
          item_count?: number
          patient_label?: string
          pharmacy_id: string
          pickup_code: string
          qr_token: string
        }
        Update: {
          cancelled_at?: string
          id?: string
          item_count?: number
          patient_label?: string
          pharmacy_id?: string
          pickup_code?: string
          qr_token?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservation_cancellations_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
        ]
      }
      reservations: {
        Row: {
          collected_at: string | null
          created_at: string
          held_until: string
          id: string
          patient_id: string
          pharmacy_id: string
          pickup_code: string
          prescription_id: string
          qr_token: string
          quote_id: string
          status: Database["public"]["Enums"]["reservation_status"]
        }
        Insert: {
          collected_at?: string | null
          created_at?: string
          held_until?: string
          id?: string
          patient_id: string
          pharmacy_id: string
          pickup_code?: string
          prescription_id: string
          qr_token?: string
          quote_id: string
          status?: Database["public"]["Enums"]["reservation_status"]
        }
        Update: {
          collected_at?: string | null
          created_at?: string
          held_until?: string
          id?: string
          patient_id?: string
          pharmacy_id?: string
          pickup_code?: string
          prescription_id?: string
          qr_token?: string
          quote_id?: string
          status?: Database["public"]["Enums"]["reservation_status"]
        }
        Relationships: [
          {
            foreignKeyName: "reservations_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_prescription_id_fkey"
            columns: ["prescription_id"]
            isOneToOne: false
            referencedRelation: "prescriptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: true
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      is_admin: { Args: never; Returns: boolean }
      match_medicine: {
        Args: { q: string }
        Returns: {
          demo_price: number
          form: string
          generic_name: string
          id: string
          name: string
          score: number
          strength: string
        }[]
      }
      my_pharmacy_id: { Args: never; Returns: string }
      nearby_pharmacies: {
        Args: { lat: number; lng: number; radius_km?: number }
        Returns: {
          accepting_requests: boolean
          address: string
          distance_km: number
          id: string
          is_demo: boolean
          latitude: number
          longitude: number
          name: string
          pharmacist_name: string
          rating: number
        }[]
      }
      new_pickup_code: { Args: never; Returns: string }
      patient_can_edit_items: { Args: { rx: string }; Returns: boolean }
      pharmacy_can_see_prescription: { Args: { rx: string }; Returns: boolean }
      request_patient_label: { Args: { request_id: string }; Returns: string }
      resubmit_pharmacy: {
        Args: never
        Returns: {
          accepting_requests: boolean
          address: string
          admin_note: string | null
          created_at: string
          id: string
          is_demo: boolean
          location: unknown
          name: string
          ntn: string | null
          owner_id: string | null
          pharmacist_name: string
          rating: number | null
          status: Database["public"]["Enums"]["pharmacy_status"]
          submitted_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pharmacies"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_pharmacy: {
        Args: never
        Returns: {
          accepting_requests: boolean
          address: string
          admin_note: string | null
          created_at: string
          id: string
          is_demo: boolean
          location: unknown
          name: string
          ntn: string | null
          owner_id: string | null
          pharmacist_name: string
          rating: number | null
          status: Database["public"]["Enums"]["pharmacy_status"]
          submitted_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pharmacies"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      doc_type: "license" | "registration" | "cnic_front" | "cnic_back"
      dose_status: "taken" | "snoozed" | "skipped" | "missed"
      meal_timing:
        | "before_meal"
        | "after_meal"
        | "with_meal"
        | "empty_stomach"
        | "bedtime"
        | "any"
      pharmacy_status: "pending" | "approved" | "info_requested" | "rejected"
      quote_verdict: "verified" | "corrected" | "unreadable"
      request_status: "sent" | "replied" | "expired" | "cancelled"
      reservation_status: "reserved" | "collected" | "expired" | "cancelled"
      rx_status:
        | "scanned"
        | "sent"
        | "verified"
        | "corrected"
        | "unreadable"
        | "reserved"
        | "collected"
        | "active"
      user_role: "patient" | "caregiver" | "pharmacy" | "admin"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      doc_type: ["license", "registration", "cnic_front", "cnic_back"],
      dose_status: ["taken", "snoozed", "skipped", "missed"],
      meal_timing: [
        "before_meal",
        "after_meal",
        "with_meal",
        "empty_stomach",
        "bedtime",
        "any",
      ],
      pharmacy_status: ["pending", "approved", "info_requested", "rejected"],
      quote_verdict: ["verified", "corrected", "unreadable"],
      request_status: ["sent", "replied", "expired", "cancelled"],
      reservation_status: ["reserved", "collected", "expired", "cancelled"],
      rx_status: [
        "scanned",
        "sent",
        "verified",
        "corrected",
        "unreadable",
        "reserved",
        "collected",
        "active",
      ],
      user_role: ["patient", "caregiver", "pharmacy", "admin"],
    },
  },
} as const
