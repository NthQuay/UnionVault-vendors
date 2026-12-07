// Public browser configuration. The publishable key is safe to expose: every table is protected by
// row-level security and all writes go through server-side functions. Never put the service-role key here.
window.PORTAL_CONFIG = {
  supabaseUrl: 'https://hzafdlfprtzfxtyaebmc.supabase.co',
  supabaseKey: 'sb_publishable_hWMFKVxJTRH3UqcC9GN_WA_gJ2GNX5T',
  appUrl: 'https://unionvault.app',
  clickDays: 30,
  // Shown at the bottom of every page. Bump on each deploy (v1.0 -> v1.1 ...) so you can tell which version someone is seeing. Also change the ?v= on the css/js links in index.html to match (a test checks they agree); that is what makes browsers fetch the new files straight away.
  version: 'v1.13'
};
