import '@ionic/core/css/ionic.bundle.css';
import { defineCustomElements } from '@ionic/core/loader';
import { createClient } from '@supabase/supabase-js';

window.createSupabaseClient = createClient;
window.dispatchEvent(new Event('supabase-client-ready'));
defineCustomElements(window);
