-- 大肥鱼认知伙伴：画像信号扩展到明确反馈、摩擦、思维偏好，用于提示词召回与后续练习。
-- 仅放宽 CHECK 约束，已有 interest/format/theme/author/level 数据保持不变。
alter table public.butler_profile_signals drop constraint if exists butler_profile_signals_kind_check;
alter table public.butler_profile_signals
  add constraint butler_profile_signals_kind_check
  check (kind in ('interest','format','theme','author','level','feedback','friction','thinking','value'));
