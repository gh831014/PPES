import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { PlanningData, INITIAL_DATA, HistoryRecord } from "../types";
import { STORAGE_KEY } from "../constants";

let supabase: SupabaseClient | null = null;

// Initialize Supabase Client
export const initSupabase = (url: string, key: string) => {
  if (!url || !key) return null;
  try {
    supabase = createClient(url, key);
    return supabase;
  } catch (e) {
    console.error("Supabase init error", e);
    return null;
  }
};

export const checkSupabaseConnection = async (): Promise<boolean> => {
  if (!supabase) return false;
  try {
    // Try to read one row to check connection
    const { count, error } = await supabase.from('product_plans').select('*', { count: 'exact', head: true });
    if (error && error.code !== 'PGRST116') {
        console.error("Connection check failed:", error.message);
        return false;
    }
    return true;
  } catch (e) {
    console.error("Connection check exception:", e);
    return false;
  }
};

export const getHistory = async (): Promise<HistoryRecord[]> => {
  if (!supabase) return [];
  try {
    const { data, error } = await supabase
      .from('product_plans')
      .select('id, project_name, updated_at, data')
      .order('updated_at', { ascending: false });
      
    if (error) throw error;
    return data as HistoryRecord[];
  } catch (e) {
    console.error("Fetch history error", e);
    return [];
  }
};

export const saveLocal = (data: PlanningData) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    // If connected, sync to cloud
    if (supabase && data.projectName) {
      saveRemote(data);
    }
  } catch (e) {
    console.error("Local save failed", e);
  }
};

export const loadLocal = (): PlanningData => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : INITIAL_DATA;
  } catch (e) {
    return INITIAL_DATA;
  }
};

// Debounce remote save to prevent spamming
let saveTimeout: any;
const saveRemote = async (data: PlanningData) => {
  if (!supabase) return;
  
  clearTimeout(saveTimeout);
  saveTimeout = setTimeout(async () => {
    try {
      // Upsert based on project name
      const { error } = await supabase
        .from('product_plans')
        .upsert({ 
            project_name: data.projectName, 
            data: data, // This now includes base64 images and cachedReport
            updated_at: new Date().toISOString()
        }, { onConflict: 'project_name' });
        
      if (error) console.error("Remote save error:", error);
    } catch (e) {
      console.error("Remote save exception:", e);
    }
  }, 2000);
};

export const generateSQLSchema = () => {
  return `
-- Create the table for storing product plans
create table if not exists product_plans (
  id bigint primary key generated always as identity,
  project_name text not null unique,
  data jsonb not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable Row Level Security (Optional for public demo keys if needed, but best practice)
alter table product_plans enable row level security;

-- Create a policy that allows anyone to insert/select/update (For Demo Purpose Only)
create policy "Enable all access for all users" on product_plans
for all using (true) with check (true);
`;
};