-- 사용자 프로필: auth.users 한 명당 한 행. 표시 이름만 수정할 수 있습니다.
create table public.profiles (
  id uuid not null references auth.users (id) on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (id)
);

alter table public.profiles enable row level security;

-- Data API에는 로그인한 사용자만 접근합니다. 수정은 display_name 컬럼만 허용합니다.
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

create policy "Users can view their own profile"
on public.profiles for select
to authenticated
using ((select auth.uid()) = id);

create policy "Users can update their own profile"
on public.profiles for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

-- 수정 시각은 앱이 아니라 DB가 갱신하고, 생성 시각은 고정합니다.
create function public.set_profile_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_profile_updated_at();

-- 가입 시 프로필을 만듭니다. 이메일은 이때 한 번만 복사하고 이후 동기화하지 않습니다.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);
  return new;
end;
$$;

-- security definer 함수는 public 스키마에서 API로 호출될 수 있으므로 실행 권한을 회수합니다.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.set_profile_updated_at() from public, anon, authenticated;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- 이미 가입한 사용자가 있다면 프로필을 채웁니다.
insert into public.profiles (id, email)
select id, email from auth.users
on conflict (id) do nothing;
