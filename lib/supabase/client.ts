import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";

// 정적 내보내기라 서버가 없습니다. 세션은 브라우저(localStorage)에만 두므로 supabase-js 클라이언트 하나를 공유합니다.
let client: SupabaseClient | undefined;

export function createClient(): SupabaseClient {
  client ??= createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
  return client;
}
