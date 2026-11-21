/*
  # 每日日报表

  1. 新表
    - `daily_reports`
      - `report_date` (date, unique)  一天一条，用于幂等写入
      - `title` / `body`             日报正文
      - `stats` (jsonb)              当天统计快照（课程数、均分、热门话题等）
      - `created_at` / `updated_at`

  2. 权限
    - 所有人可读（日报是公开内容）
    - 不开放 anon 写入：只有 service_role（云函数 daily-report）能写，绕过 RLS
*/

CREATE TABLE IF NOT EXISTS daily_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_date date NOT NULL UNIQUE,
  title text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  stats jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE daily_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read daily reports" ON daily_reports;
CREATE POLICY "Anyone can read daily reports"
  ON daily_reports FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE INDEX IF NOT EXISTS daily_reports_date_idx
  ON daily_reports (report_date DESC);
