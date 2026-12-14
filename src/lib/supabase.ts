import { createClient } from "@supabase/supabase-js";

const FALLBACK_URL = "https://grcayroeyqsmoahaagbh.supabase.co";
const FALLBACK_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdyY2F5cm9leXFzbW9haGFhZ2JoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA5MTU4NDAsImV4cCI6MjA5NjQ5MTg0MH0.Y-oSER8qz7Fltwo6x8kjVMFiSny-birKzs8S7fhR6hU";

function sanitizarUrl(raw?: string): string {
  const limpo = String(raw ?? "").trim().split(/\s+/)[0] || "";
  return /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(limpo) ? limpo : FALLBACK_URL;
}

function sanitizarAnonKey(raw?: string): string {
  // Se a variável de build tiver texto extra colado após espaço (ex.: outra env), usa só o primeiro token JWT válido
  const primeiroToken = String(raw ?? "").trim().split(/\s+/)[0] || "";
  return /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(primeiroToken)
    ? primeiroToken
    : FALLBACK_ANON_KEY;
}

const supabaseUrl = sanitizarUrl(import.meta.env.VITE_SUPABASE_URL);
const supabaseAnonKey = sanitizarAnonKey(import.meta.env.VITE_SUPABASE_ANON_KEY);

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
