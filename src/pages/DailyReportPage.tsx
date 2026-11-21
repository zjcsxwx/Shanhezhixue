import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, Flame, Loader2, Sparkles } from 'lucide-react';
import { useSession } from '../context/SessionContext';
import { supabase } from '../lib/supabase';

interface DailyReport {
  id: string;
  report_date: string;
  title: string;
  body: string;
  stats: {
    count?: number;
    avgScore?: number | null;
    totalMinutes?: number;
    aiQuestions?: number;
    avgWpm?: number | null;
    topTopics?: { topic: string; count: number }[];
  } | null;
  created_at: string;
}

export default function DailyReportPage() {
  const { navigate, language } = useSession();
  const [reports, setReports] = useState<DailyReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data, error: err } = await supabase
        .from('daily_reports')
        .select('*')
        .order('report_date', { ascending: false })
        .limit(30);
      if (cancelled) return;
      if (err) setError(err.message);
      else setReports((data ?? []) as DailyReport[]);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const zh = language === 'zh';

  return (
    <div className="min-h-screen bg-bgLight text-textDark pb-20">
      <header className="flex items-center justify-between px-4 md:px-8 py-4 border-b border-borderSoft sticky top-0 bg-white/80 backdrop-blur-md z-10 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-accent/10 border border-accent/30 flex items-center justify-center">
            <CalendarDays className="w-4 h-4 text-accent" />
          </div>
          <span className="font-bold text-textDark md:text-lg tracking-tight hidden sm:block">
            {zh ? '山河智学' : 'Shanhe Zhixue'}
          </span>
        </div>
        <span className="text-sm font-bold text-accent bg-lightPink px-3 py-1 rounded-full">
          {zh ? '管理员日报' : 'Daily Report'}
        </span>
        <button onClick={() => navigate('home')} className="text-textLight hover:text-textDark text-sm font-medium">
          {zh ? '返回大厅' : 'Home'}
        </button>
      </header>

      <main className="max-w-3xl mx-auto px-4 md:px-6 py-6 md:py-10">
        <button
          onClick={() => navigate('home')}
          className="flex items-center gap-2 text-accent hover:text-accent/80 mb-6 transition-colors font-medium text-sm md:text-base"
        >
          <ArrowLeft className="w-4 h-4 md:w-5 md:h-5" /> {zh ? '返回大厅' : 'Back to Home'}
        </button>

        <div className="mb-8">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-accent" />
            {zh ? '每天一篇，站里昨天发生了什么' : 'What happened yesterday'}
          </h1>
          <p className="text-textLight text-sm md:text-base mt-2">
            {zh
              ? '由站长大肥鱼写，按前一天的课堂数据生成。只写数据里有的东西。'
              : 'Written by the site admin from the previous day’s class data.'}
          </p>
        </div>

        {loading && (
          <div className="flex items-center justify-center py-16 text-textLight">
            <Loader2 className="w-5 h-5 animate-spin mr-2" /> {zh ? '读取中…' : 'Loading…'}
          </div>
        )}

        {!loading && error && (
          <div className="bg-white border border-borderSoft rounded-2xl p-6 text-sm text-textLight shadow-sm">
            {zh ? '日报读取失败：' : 'Failed to load reports: '}
            {error}
          </div>
        )}

        {!loading && !error && reports.length === 0 && (
          <div className="bg-white border border-borderSoft rounded-2xl p-8 text-center shadow-sm">
            <p className="font-bold mb-1">{zh ? '还没有日报' : 'No reports yet'}</p>
            <p className="text-textLight text-sm">
              {zh ? '第一篇会在第二天早上自动生成。' : 'The first one is generated the next morning.'}
            </p>
          </div>
        )}

        <div className="space-y-4">
          {reports.map((r) => (
            <article key={r.id} className="bg-white border border-borderSoft rounded-2xl p-5 md:p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="font-bold text-lg md:text-xl">{r.title || r.report_date}</h2>
                <span className="text-xs font-bold text-accent bg-lightPink px-2.5 py-1 rounded-full">{r.report_date}</span>
              </div>

              <div className="flex flex-wrap gap-2 mb-4">
                <span className="text-xs px-2.5 py-1 rounded-full bg-bgLight border border-borderSoft">
                  {zh ? '课堂' : 'Classes'} {r.stats?.count ?? 0}
                </span>
                <span className="text-xs px-2.5 py-1 rounded-full bg-bgLight border border-borderSoft">
                  {zh ? '平均分' : 'Avg'} {r.stats?.avgScore ?? '—'}
                </span>
                <span className="text-xs px-2.5 py-1 rounded-full bg-bgLight border border-borderSoft">
                  {zh ? '时长' : 'Minutes'} {r.stats?.totalMinutes ?? 0}
                </span>
                <span className="text-xs px-2.5 py-1 rounded-full bg-bgLight border border-borderSoft">
                  {zh ? 'AI 提问' : 'AI asks'} {r.stats?.aiQuestions ?? 0}
                </span>
                {r.stats?.topTopics?.[0] && (
                  <span className="text-xs px-2.5 py-1 rounded-full bg-lightPink text-accent font-medium flex items-center gap-1">
                    <Flame className="w-3 h-3" />
                    {r.stats.topTopics[0].topic}
                  </span>
                )}
              </div>

              <p className="whitespace-pre-wrap leading-relaxed text-[15px] md:text-base text-textDark/90">{r.body}</p>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}
