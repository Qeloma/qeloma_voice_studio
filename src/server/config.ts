// Server-only config. Nothing here is ever imported from client code —
// see vite.config.ts for why these must stay out of the browser bundle.
export const config = {
  port: Number(process.env.PORT) || 8787,

  geminiApiKey: process.env.GEMINI_API_KEY || '',

  lensBase: (process.env.QELOMA_API_BASE || '').replace(/\/$/, ''),
  lensKey: process.env.QELOMA_API_KEY || '',
  get lensMode(): 'live' | 'mock' {
    return this.lensBase ? 'live' : 'mock';
  },

  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  get supabaseConfigured(): boolean {
    return Boolean(this.supabaseUrl && this.supabaseServiceRoleKey);
  },
};
