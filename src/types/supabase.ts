export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          role: "admin" | "agent" | "client";
          phone: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string | null;
          role?: "admin" | "agent" | "client";
          phone?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          full_name?: string | null;
          role?: "admin" | "agent" | "client";
          phone?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      tickets: {
        Row: {
          id: string;
          title: string;
          description: string | null;
          status: "new" | "in_progress" | "blocked" | "resolved";
          priority: "low" | "medium" | "high" | "critical";
          customer_name: string;
          customer_email: string | null;
          due_date: string | null;
          created_by: string | null;
          assigned_to: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          description?: string | null;
          status?: "new" | "in_progress" | "blocked" | "resolved";
          priority?: "low" | "medium" | "high" | "critical";
          customer_name: string;
          customer_email?: string | null;
          due_date?: string | null;
          created_by?: string | null;
          assigned_to?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          description?: string | null;
          status?: "new" | "in_progress" | "blocked" | "resolved";
          priority?: "low" | "medium" | "high" | "critical";
          customer_name?: string;
          customer_email?: string | null;
          due_date?: string | null;
          created_by?: string | null;
          assigned_to?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      ticket_comments: {
        Row: {
          id: string;
          ticket_id: string;
          author_id: string | null;
          body: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          ticket_id: string;
          author_id?: string | null;
          body: string;
          created_at?: string;
        };
        Update: {
          body?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ticket_comments_ticket_id_fkey";
            columns: ["ticket_id"];
            referencedRelation: "tickets";
            referencedColumns: ["id"];
          }
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      ticket_status: "new" | "in_progress" | "blocked" | "resolved";
      ticket_priority: "low" | "medium" | "high" | "critical";
      user_role: "admin" | "agent" | "client";
    };
    CompositeTypes: Record<string, never>;
  };
}

type PublicSchema = Database["public"];

export type Tables<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Row"];

export type Inserts<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Insert"];

export type Updates<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Update"];

export type Ticket = Tables<"tickets">;
export type TicketInsert = Inserts<"tickets">;
export type TicketUpdate = Updates<"tickets">;
export type TicketComment = Tables<"ticket_comments">;
export type UserProfile = Tables<"profiles">;
export type TicketStatus = PublicSchema["Enums"]["ticket_status"];
export type TicketPriority = PublicSchema["Enums"]["ticket_priority"];
