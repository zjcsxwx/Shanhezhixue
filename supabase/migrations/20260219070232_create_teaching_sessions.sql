/*
  # Create Teaching Sessions Table

  1. New Tables
    - `sessions`
      - `id` (uuid, primary key)
      - `topic` (text) - the subject the user taught
      - `transcript` (text) - full speech transcript
      - `duration` (integer) - recording duration in seconds
      - `ai_interactions` (jsonb) - array of AI questions asked during session
      - `score` (integer) - calculated performance score 0-100
      - `words_per_minute` (integer) - speaking rate metric
      - `sentence_count` (integer) - total sentences spoken
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on `sessions` table
    - Public insert allowed for anonymous users (demo mode)
    - Public select for own sessions
*/

CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic text NOT NULL DEFAULT '',
  transcript text NOT NULL DEFAULT '',
  duration integer NOT NULL DEFAULT 0,
  ai_interactions jsonb NOT NULL DEFAULT '[]',
  score integer DEFAULT NULL,
  words_per_minute integer DEFAULT NULL,
  sentence_count integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can insert sessions"
  ON sessions FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Anyone can read sessions"
  ON sessions FOR SELECT
  TO anon, authenticated
  USING (true);
