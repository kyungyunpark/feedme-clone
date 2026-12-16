"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/lib/supabase/client";

type Profile = { email: string | null; display_name: string | null };

// 정적 내보내기라 서버에서 막을 수 없습니다. 접근 제어는 RLS가 맡고, 이 화면은 로그인하지 않았다면 로그인으로 보냅니다.
export function ProfileSettings() {
  const { user, ready } = useAuth();
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (ready && !user) router.replace("/login?next=/settings");
  }, [ready, user, router]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    createClient()
      .from("profiles")
      .select("email, display_name")
      .eq("id", user.id)
      .single()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          setError("프로필을 불러오지 못했습니다.");
          return;
        }
        setProfile(data);
        setDisplayName(data.display_name ?? "");
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!user) return;
    setSaving(true);
    setError(null);
    const { error } = await createClient()
      .from("profiles")
      .update({ display_name: displayName.trim() || null })
      .eq("id", user.id);
    setSaving(false);
    if (error) {
      setError("저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
      return;
    }
    toast.success("저장했습니다.");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>설정</CardTitle>
        <CardDescription>표시 이름을 바꿀 수 있습니다.</CardDescription>
      </CardHeader>
      <CardContent>
        {!profile ? (
          error ? (
            <FieldError>{error}</FieldError>
          ) : (
            <Skeleton className="h-24 w-full" />
          )
        ) : (
          <form onSubmit={onSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="email">이메일</FieldLabel>
                <Input id="email" value={profile.email ?? ""} readOnly />
                <FieldDescription>이메일은 바꿀 수 없습니다.</FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="display-name">표시 이름</FieldLabel>
                <Input
                  id="display-name"
                  value={displayName}
                  maxLength={50}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </Field>
              <FieldError>{error}</FieldError>
              <Button type="submit" disabled={saving}>
                {saving ? "저장하는 중..." : "저장"}
              </Button>
            </FieldGroup>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
