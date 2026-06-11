import { BookOpen, X } from 'lucide-react';
import TeachingRecorder from '../components/TeachingRecorder';
import { useSession } from '../context/SessionContext';

export default function RecordingPage() {
  const { topic, navigate } = useSession();

  return (
    <div className="min-h-screen bg-bgLight text-textDark flex flex-col">
      <header className="flex items-center justify-between px-6 py-4 border-b border-borderSoft flex-shrink-0 bg-white/80 backdrop-blur-md shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-accent/10 flex items-center justify-center">
            <BookOpen className="w-5 h-5 text-accent" />
          </div>
          <span className="font-bold text-white text-lg tracking-tight text-textDark">山河大学</span>
        </div>

        <div className="flex-1 mx-8">
          <p className="text-center text-sm text-textLight">
            正在分享:{' '}
            <span className="text-textDark font-semibold">{topic}</span>
          </p>
        </div>

        <button
          onClick={() => navigate('home')}
          className="flex items-center gap-1.5 text-textLight hover:text-textDark hover:bg-lightPink px-3 py-2 rounded-full transition-all text-sm"
        >
          <X className="w-4 h-4" />
          返回
        </button>
      </header>

      <main className="flex-1 p-6 overflow-hidden">
        <TeachingRecorder topic={topic} />
      </main>
    </div>
  );
}
