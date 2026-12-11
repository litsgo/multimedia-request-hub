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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      employees: {
        Row: {
          branch: string
          created_at: string
          email: string | null
          employee_id: string
          full_name: string
          id: string
          updated_at: string
        }
        Insert: {
          branch: string
          created_at?: string
          email?: string | null
          employee_id: string
          full_name: string
          id?: string
          updated_at?: string
        }
        Update: {
          branch?: string
          created_at?: string
          email?: string | null
          employee_id?: string
          full_name?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      password_change_requests: {
        Row: {
          employee_id: string
          id: string
          requested_at: string
          requester_email: string
          rejection_reason: string | null
          requester_name: string | null
          resolved_at: string | null
          status: string
        }
        Insert: {
          employee_id: string
          id?: string
          requested_at?: string
          requester_email: string
          rejection_reason?: string | null
          requester_name?: string | null
          resolved_at?: string | null
          status?: string
        }
        Update: {
          employee_id?: string
          id?: string
          requested_at?: string
          requester_email?: string
          rejection_reason?: string | null
          requester_name?: string | null
          resolved_at?: string | null
          status?: string
        }
        Relationships: []
      }
      request_deletion_logs: {
        Row: {
          completed_at: string | null
          completion_message: string | null
          completion_outputs: Json | null
          dimension: string | null
          employee_id: string | null
          notes: string | null
          date_requested: string | null
          deleted_at: string
          deleted_by_email: string | null
          deleted_by_role: string
          id: string
          request_id: string
          requester_email: string | null
          requester_employee_id: string | null
          requester_name: string | null
          status_at_deletion: string | null
          target_completion_date: string | null
          task_description: string | null
          task_id: string | null
          task_type: string | null
        }
        Insert: {
          completed_at?: string | null
          completion_message?: string | null
          completion_outputs?: Json | null
          dimension?: string | null
          employee_id?: string | null
          notes?: string | null
          date_requested?: string | null
          deleted_at?: string
          deleted_by_email?: string | null
          deleted_by_role: string
          id?: string
          request_id: string
          requester_email?: string | null
          requester_employee_id?: string | null
          requester_name?: string | null
          status_at_deletion?: string | null
          target_completion_date?: string | null
          task_description?: string | null
          task_id?: string | null
          task_type?: string | null
        }
        Update: {
          completed_at?: string | null
          completion_message?: string | null
          completion_outputs?: Json | null
          dimension?: string | null
          employee_id?: string | null
          notes?: string | null
          date_requested?: string | null
          deleted_at?: string
          deleted_by_email?: string | null
          deleted_by_role?: string
          id?: string
          request_id?: string
          requester_email?: string | null
          requester_employee_id?: string | null
          requester_name?: string | null
          status_at_deletion?: string | null
          target_completion_date?: string | null
          task_description?: string | null
          task_id?: string | null
          task_type?: string | null
        }
        Relationships: []
      }
      requests: {
        Row: {
          created_at: string
          completed_at: string | null
          completion_message: string | null
          completion_outputs: Json | null
          completion_output_name: string | null
          completion_output_path: string | null
          date_requested: string
          dimension: string | null
          employee_id: string
          facebook_post_image_url: string | null
          id: string
          notes: string | null
          status: Database["public"]["Enums"]["task_status"]
          target_completion_date: string
          task_description: string
          task_id: string
          task_type: Database["public"]["Enums"]["task_type"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          completed_at?: string | null
          completion_message?: string | null
          completion_outputs?: Json | null
          completion_output_name?: string | null
          completion_output_path?: string | null
          date_requested?: string
          dimension?: string | null
          employee_id: string
          facebook_post_image_url?: string | null
          id?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          target_completion_date: string
          task_description: string
          task_id: string
          task_type?: Database["public"]["Enums"]["task_type"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          completed_at?: string | null
          completion_message?: string | null
          completion_outputs?: Json | null
          completion_output_name?: string | null
          completion_output_path?: string | null
          date_requested?: string
          dimension?: string | null
          employee_id?: string
          facebook_post_image_url?: string | null
          id?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          target_completion_date?: string
          task_description?: string
          task_id?: string
          task_type?: Database["public"]["Enums"]["task_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "requests_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      task_status: "pending" | "in_progress" | "completed" | "cancelled"
      task_type:
        | "tarpaulin_design"
        | "video_editing"
        | "poster_layout"
        | "social_media_content"
        | "other"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      task_status: ["pending", "in_progress", "completed", "cancelled"],
      task_type: [
        "tarpaulin_design",
        "video_editing",
        "poster_layout",
        "social_media_content",
        "other",
      ],
    },
  },
} as const
