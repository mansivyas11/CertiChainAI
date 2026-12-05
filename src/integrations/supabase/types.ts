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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      ai_gateway_access_state: {
        Row: {
          blocked: boolean
          feature_key: string
          safe_reason: string | null
          status_code: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blocked?: boolean
          feature_key: string
          safe_reason?: string | null
          status_code?: number | null
          updated_at?: string
        }
        Update: {
          blocked?: boolean
          feature_key?: string
          safe_reason?: string | null
          status_code?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      certificates: {
        Row: {
          blockchain_anchored_at: string | null
          blockchain_confirmed_round: number | null
          blockchain_error: string | null
          blockchain_network: string | null
          blockchain_sender: string | null
          blockchain_status: string
          blockchain_tx_id: string | null
          certificate_code: string
          certificate_type: string
          course: string
          created_at: string
          description: string | null
          expiry_date: string | null
          grade: string | null
          hash_algorithm: string
          id: string
          institution_id: string
          issue_date: string
          issued_by: string | null
          pdf_sha256: string | null
          pdf_storage_path: string | null
          revoked_at: string | null
          status: Database["public"]["Enums"]["cert_status"]
          student_id: string
        }
        ComputedFields: never
        Insert: {
          blockchain_anchored_at?: string | null
          blockchain_confirmed_round?: number | null
          blockchain_error?: string | null
          blockchain_network?: string | null
          blockchain_sender?: string | null
          blockchain_status?: string
          blockchain_tx_id?: string | null
          certificate_code?: string
          certificate_type: string
          course: string
          created_at?: string
          description?: string | null
          expiry_date?: string | null
          grade?: string | null
          hash_algorithm?: string
          id?: string
          institution_id: string
          issue_date: string
          issued_by?: string | null
          pdf_sha256?: string | null
          pdf_storage_path?: string | null
          revoked_at?: string | null
          status?: Database["public"]["Enums"]["cert_status"]
          student_id: string
        }
        Update: {
          blockchain_anchored_at?: string | null
          blockchain_confirmed_round?: number | null
          blockchain_error?: string | null
          blockchain_network?: string | null
          blockchain_sender?: string | null
          blockchain_status?: string
          blockchain_tx_id?: string | null
          certificate_code?: string
          certificate_type?: string
          course?: string
          created_at?: string
          description?: string | null
          expiry_date?: string | null
          grade?: string | null
          hash_algorithm?: string
          id?: string
          institution_id?: string
          issue_date?: string
          issued_by?: string | null
          pdf_sha256?: string | null
          pdf_storage_path?: string | null
          revoked_at?: string | null
          status?: Database["public"]["Enums"]["cert_status"]
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "certificates_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "certificates_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      institutions: {
        Row: {
          created_at: string
          id: string
          institution_code: string
          name: string
          official_email: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          institution_code: string
          name: string
          official_email: string
        }
        Update: {
          created_at?: string
          id?: string
          institution_code?: string
          name?: string
          official_email?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
          institution_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string
          id: string
          institution_id?: string | null
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          institution_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          course: string
          created_at: string
          email: string
          enrollment_year: number
          full_name: string
          id: string
          institution_id: string
          profile_id: string | null
          student_code: string
        }
        ComputedFields: never
        Insert: {
          course: string
          created_at?: string
          email: string
          enrollment_year: number
          full_name: string
          id?: string
          institution_id: string
          profile_id?: string | null
          student_code: string
        }
        Update: {
          course?: string
          created_at?: string
          email?: string
          enrollment_year?: number
          full_name?: string
          id?: string
          institution_id?: string
          profile_id?: string | null
          student_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "students_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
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
      verification_logs: {
        Row: {
          certificate_id: string | null
          created_at: string
          id: string
          verification_result: string
        }
        ComputedFields: never
        Insert: {
          certificate_id?: string | null
          created_at?: string
          id?: string
          verification_result: string
        }
        Update: {
          certificate_id?: string | null
          created_at?: string
          id?: string
          verification_result?: string
        }
        Relationships: [
          {
            foreignKeyName: "verification_logs_certificate_id_fkey"
            columns: ["certificate_id"]
            isOneToOne: false
            referencedRelation: "certificates"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      gen_certificate_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_institution_admin_of: { Args: { _inst: string }; Returns: boolean }
      is_my_student: { Args: { _student: string }; Returns: boolean }
      my_institution_id: { Args: Record<PropertyKey, never>; Returns: string }
      verify_certificate_by_hash: { Args: { p_hash: string }; Returns: Json }
      verify_certificate_public: {
        Args: { p_code: string; p_uploaded_hash?: string }
        Returns: Json
      }
    }
    Enums: {
      app_role: "institution_admin" | "student"
      cert_status: "active" | "revoked"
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
      app_role: ["institution_admin", "student"],
      cert_status: ["active", "revoked"],
    },
  },
} as const
