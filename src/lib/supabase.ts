import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

const missingEnvVars: string[] = [];

if (!supabaseUrl) {
  missingEnvVars.push("VITE_SUPABASE_URL");
}

if (!supabaseAnonKey) {
  missingEnvVars.push("VITE_SUPABASE_ANON_KEY");
}

if (missingEnvVars.length > 0) {
  throw new Error(
    `Missing required Supabase environment variable(s): ${missingEnvVars.join(", ")}. Check your .env configuration.`
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
