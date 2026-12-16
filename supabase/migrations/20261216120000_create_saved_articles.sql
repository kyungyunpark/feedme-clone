-- 저장한 글: 사용자가 계정에 보관한 변환 결과의 저장 시점 사본. 사용자당 같은 URL은 하나만 둡니다.
create table public.saved_articles (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  url text not null,
  -- frontmatter를 포함한 Markdown 전문. 다시 열 때 이 값만으로 화면을 그립니다.
  markdown text not null,
  -- 목록은 전문을 받지 않고 이 컬럼들만 읽습니다.
  title text,
  site text,
  domain text,
  saved_at timestamptz not null default now(),
  primary key (id),
  unique (user_id, url)
);

-- 목록 조회(본인 글을 최근 저장 순으로).
create index saved_articles_user_id_saved_at_idx
on public.saved_articles (user_id, saved_at desc);

alter table public.saved_articles enable row level security;

-- Data API 자동 노출이 미리 주는 권한을 모두 회수하고 필요한 것만 부여합니다.
-- 수정은 허용하지 않습니다. 내용을 바꾸려면 저장을 취소하고 다시 저장합니다.
-- id와 saved_at을 넣을 수 있게 둔 것은 실행 취소가 같은 주소와 같은 목록 위치로 되돌리기 위해서입니다.
revoke all on public.saved_articles from anon, authenticated;
grant select, delete on public.saved_articles to authenticated;
grant insert (id, url, markdown, title, site, domain, saved_at) on public.saved_articles to authenticated;

create policy "Users can view their own saved articles"
on public.saved_articles for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can save articles for themselves"
on public.saved_articles for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "Users can delete their own saved articles"
on public.saved_articles for delete
to authenticated
using ((select auth.uid()) = user_id);
