import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(url && key && !url.includes('TU-PROYECTO'));
export const supabase = isSupabaseConfigured ? createClient(url!, key!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;

export type Vehicle = {
  id: string;
  make: string;
  model: string;
  year: number;
  price: number | null;
  mileage: number | null;
  fuel: string | null;
  transmission: string | null;
  description: string | null;
  location: string | null;
  status: 'available' | 'reserved' | 'sold';
  featured: boolean;
  photos: string[];
  created_at?: string;
};
