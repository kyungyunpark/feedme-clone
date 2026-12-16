"use client";

import type { User } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState } from "react";

import { createClient } from "@/lib/supabase/client";

type AuthState = {
  user: User | null;
  // 저장된 세션을 읽기 전에는 false. 이 동안에는 로그인 여부를 단정하지 않습니다.
  ready: boolean;
};

const AuthContext = createContext<AuthState>({ user: null, ready: false });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, ready: false });

  useEffect(() => {
    const supabase = createClient();
    // 구독을 걸면 저장된 세션이 INITIAL_SESSION 이벤트로 먼저 들어오고, 이후 로그인·로그아웃·토큰 갱신이 이어집니다.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setState({ user: session?.user ?? null, ready: true });
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return <AuthContext value={state}>{children}</AuthContext>;
}

export function useAuth() {
  return useContext(AuthContext);
}
