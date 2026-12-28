
// JiNDO Chat - Supabase Configuration

const SUPABASE_URL = "https://lcerxypbilporcvyxwxn.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_7XnhtdgJ7nm7z1owVCPpAA_tO5QQVtg";
const METERED_TURN_API_KEY = "8af00e52220b85a8d6e137521612e641ddfa";
if (
  !SUPABASE_URL.startsWith("https://") ||
  SUPABASE_PUBLISHABLE_KEY.includes("ضع_") ||
  METERED_TURN_API_KEY.includes("ضع_")
) {
  console.error("يرجى إعداد رابط ومفتاح Supabase.");
} else {
  window.db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: window.localStorage
      }
    }
  );

  console.log("JiNDO Chat: Supabase initialized.");
}