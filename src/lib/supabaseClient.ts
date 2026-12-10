import { createClient } from '@supabase/supabase-js'

// Public browser configuration. The publishable key is designed for client use.
// Never place service_role keys or server-side secrets in this file.
export const supabaseUrl = 'https://axednjikcambzbkxyqpp.supabase.co'
export const supabasePublishableKey =
  'sb_publishable_Vysddy5_b0uZ3iKgnkDTIw_X5O1pBEd'

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
})
