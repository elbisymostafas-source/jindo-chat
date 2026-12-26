
// JiNDO Chat - Supabase Configuration

const SUPABASE_URL = "https://lcerxypbilporcvyxwxn.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_7XnhtdgJ7nm7z1owVCPpAA_tO5QQVtg";

if (
  !SUPABASE_URL.startsWith("https://") ||
  SUPABASE_PUBLISHABLE_KEY.includes("ضع_")
) {
  console.error("يرجى إعداد رابط ومفتاح Supabase.");
} else {
  window.db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
  );

  console.log("JiNDO Chat: Supabase initialized.");
}