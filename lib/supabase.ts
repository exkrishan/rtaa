import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl) {
  throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL in environment');
}
if (!supabaseServiceRoleKey) {
  throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY in environment');
}

// Custom fetch with better error handling for Node.js and corporate proxies
const customFetch: typeof fetch = async (input, init) => {
  try {
    // For development: bypass SSL verification for corporate proxies
    // In Node.js 20+, we need to handle self-signed certificates
    const https = await import('https');
    const agent = new https.Agent({
      rejectUnauthorized: false, // Accept self-signed certificates
    });

    const response = await fetch(input, {
      ...init,
      // @ts-ignore - agent is valid for Node.js fetch
      agent,
      // @ts-ignore - keepalive may not be in types but is valid
      keepalive: false,
    });
    return response;
  } catch (error) {
    console.error('Supabase fetch error:', error);
    throw error;
  }
};

export const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: { persistSession: false },
  global: {
    headers: { 'x-rt-agent-assist': 'rtaa-demo' },
    fetch: customFetch,
  },
});


