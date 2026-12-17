import { createClient } from '@supabase/supabase-js';

window.createSupabaseClient = createClient;
window.dispatchEvent(new Event('supabase-client-ready'));
