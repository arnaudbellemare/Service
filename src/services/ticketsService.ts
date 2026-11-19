import type { RealtimeChannel } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import type {
  Ticket,
  TicketComment,
  TicketInsert,
  TicketStatus,
  TicketUpdate
} from "../types/supabase";

export interface CreateTicketPayload
  extends Pick<
    TicketInsert,
    "title" | "customer_name" | "customer_email" | "description" | "priority" | "due_date"
  > {
  assigned_to?: string | null;
}

export interface TicketFilters {
  status?: TicketStatus;
  assignedTo?: string;
  search?: string;
}

const demoTickets: Ticket[] = [
  {
    id: "SC1447-51",
    title: "Service Call - Camera #6",
    description: [
      "CLIENT:SDC Enticy",
      "ADRESSE:1160 Mackay",
      "VILLE:Montreal",
      "CODE_POSTAL:H3G0G8",
      "DATE_DEBUT:-",
      "DATE_FIN:-",
      "CONTACT:Arnaud Bellemare",
      "PHONE:5147771731",
      "INSTRUCTIONS:5480 - Pilier de béton dans l'entrée.",
      "Camera #6",
      "Elle qui donne sur le garage #2 ne fonctionne plus.",
      "En même temps vérifier tout les systèmes soit a jour et updater les codes des applications."
    ].join("\n"),
    status: "new",
    priority: "high",
    customer_name: "SDC Enticy",
    customer_email: "contact@enticy.com",
    due_date: null,
    created_by: null,
    assigned_to: null,
    created_at: "2026-02-25T17:01:00-05:00",
    updated_at: "2026-02-25T17:22:00-05:00"
  },
  {
    id: "demo-1",
    title: "Repair lobby intercom",
    description: "Main panel drops audio after 10 seconds.",
    status: "in_progress",
    priority: "high",
    customer_name: "Enticy Condo Board",
    customer_email: "board@enticy.com",
    due_date: null,
    created_by: null,
    assigned_to: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: "demo-2",
    title: "Elevator annual inspection",
    description: "Coordinate vendor and resident notices.",
    status: "new",
    priority: "medium",
    customer_name: "Building Operations",
    customer_email: "ops@building.com",
    due_date: null,
    created_by: null,
    assigned_to: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }
];

const demoComments: TicketComment[] = [];

export async function listTickets(filters: TicketFilters = {}): Promise<Ticket[]> {
  if (!isSupabaseConfigured) {
    let result = [...demoTickets];
    if (filters.status) {
      result = result.filter((ticket) => ticket.status === filters.status);
    }
    if (filters.search) {
      const needle = filters.search.toLowerCase();
      result = result.filter(
        (ticket) =>
          ticket.title.toLowerCase().includes(needle) ||
          ticket.customer_name.toLowerCase().includes(needle)
      );
    }
    return result;
  }

  let query = supabase.from("tickets").select("*").order("created_at", {
    ascending: false
  });

  if (filters.status) {
    query = query.eq("status", filters.status);
  }
  if (filters.assignedTo) {
    query = query.eq("assigned_to", filters.assignedTo);
  }
  if (filters.search) {
    query = query.or(
      `title.ilike.%${filters.search}%,customer_name.ilike.%${filters.search}%`
    );
  }

  const { data, error } = await query;
  if (error) {
    throw error;
  }
  return (data ?? []) as Ticket[];
}

export async function getTicketById(ticketId: string): Promise<Ticket | null> {
  if (!isSupabaseConfigured) {
    return demoTickets.find((ticket) => ticket.id === ticketId) ?? null;
  }

  const { data, error } = await supabase
    .from("tickets")
    .select("*")
    .eq("id", ticketId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data as Ticket | null;
}

export async function createTicket(payload: CreateTicketPayload): Promise<Ticket> {
  if (!isSupabaseConfigured) {
    const demoTicket: Ticket = {
      id: `demo-${crypto.randomUUID()}`,
      title: payload.title,
      customer_name: payload.customer_name,
      customer_email: payload.customer_email ?? null,
      description: payload.description ?? null,
      priority: payload.priority ?? "medium",
      due_date: payload.due_date ?? null,
      status: "new",
      created_by: null,
      assigned_to: payload.assigned_to ?? null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    demoTickets.unshift(demoTicket);
    return demoTicket;
  }

  const insertPayload: TicketInsert = {
    title: payload.title,
    customer_name: payload.customer_name,
    customer_email: payload.customer_email ?? null,
    description: payload.description ?? null,
    priority: payload.priority ?? "medium",
    due_date: payload.due_date ?? null,
    status: "new",
    assigned_to: payload.assigned_to ?? null
  };

  const { data, error } = await supabase
    .from("tickets")
    .insert(insertPayload)
    .select("*")
    .single();
  if (error) {
    throw error;
  }
  return data as Ticket;
}

export async function updateTicket(
  ticketId: string,
  patch: TicketUpdate
): Promise<Ticket> {
  if (!isSupabaseConfigured) {
    const index = demoTickets.findIndex((ticket) => ticket.id === ticketId);
    if (index < 0) {
      throw new Error("Ticket not found");
    }
    const updated: Ticket = {
      ...demoTickets[index],
      ...patch,
      updated_at: new Date().toISOString()
    };
    demoTickets[index] = updated;
    return updated;
  }

  const { data, error } = await supabase
    .from("tickets")
    .update({
      ...patch,
      updated_at: new Date().toISOString()
    })
    .eq("id", ticketId)
    .select("*")
    .single();
  if (error) {
    throw error;
  }
  return data as Ticket;
}

export async function listTicketComments(ticketId: string): Promise<TicketComment[]> {
  if (!isSupabaseConfigured) {
    return demoComments.filter((comment) => comment.ticket_id === ticketId);
  }

  const { data, error } = await supabase
    .from("ticket_comments")
    .select("*")
    .eq("ticket_id", ticketId)
    .order("created_at", { ascending: true });
  if (error) {
    throw error;
  }
  return (data ?? []) as TicketComment[];
}

export async function addTicketComment(
  ticketId: string,
  body: string
): Promise<TicketComment> {
  if (!isSupabaseConfigured) {
    const comment: TicketComment = {
      id: `demo-comment-${crypto.randomUUID()}`,
      ticket_id: ticketId,
      author_id: null,
      body,
      created_at: new Date().toISOString()
    };
    demoComments.push(comment);
    return comment;
  }

  const { data: authData } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from("ticket_comments")
    .insert({
      ticket_id: ticketId,
      body,
      author_id: authData.user?.id ?? null
    })
    .select("*")
    .single();
  if (error) {
    throw error;
  }
  return data as TicketComment;
}

export function subscribeToTickets(
  onChange: (ticket: Ticket) => void
): RealtimeChannel {
  if (!isSupabaseConfigured) {
    const noopChannel = {
      unsubscribe: () => Promise.resolve("ok")
    } as unknown as RealtimeChannel;
    return noopChannel;
  }

  return supabase
    .channel("tickets-feed")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "tickets" },
      (payload) => {
        const next = payload.new as Ticket;
        onChange(next);
      }
    )
    .subscribe();
}

export function unsubscribeFromTickets(channel: RealtimeChannel): void {
  if (!isSupabaseConfigured) {
    void channel.unsubscribe();
    return;
  }
  void supabase.removeChannel(channel);
}
