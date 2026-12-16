-- 프로젝트의 Data API 자동 노출 설정이 새 테이블에 anon/authenticated 권한을 미리 부여합니다.
-- 그 때문에 컬럼 단위 grant만으로는 email 수정이 막히지 않아, 테이블 권한을 모두 회수한 뒤 필요한 권한만 다시 부여합니다.
revoke all on public.profiles from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
