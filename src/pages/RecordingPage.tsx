import { Brain, X } from 'lucide-react';
import TeachingRecorder from '../components/TeachingRecorder';
import { useSession } from '../context/SessionContext';

export default function RecordingPage() {
  const { topic, navigate } = useSession();

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      <header className="flex items-center justify-between px-6 py-4 border-b border-gray-800/50 flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-teal-500/20 border border-teal-500/40 flex items-center justify-center">
            <Brain className="w-4 h-4 text-teal-400" />
          </div>
          <span className="font-bold text-white text-lg tracking-tight">FeynmanAI</span>
        </div>

        <div className="flex-1 mx-8">
          <p className="text-center text-sm text-gray-400">
            Teaching:{' '}
            <span className="text-white font-semibold">{topic}</span>
          </p>
        </div>

        <button
          onClick={() => navigate('home')}
          className="flex items-center gap-1.5 text-gray-500 hover:text-white transition-colors text-sm"
        >
          <X className="w-4 h-4" />
          Exit
        </button>
      </header>

      <main className="flex-1 p-6 overflow-hidden">
        <TeachingRecorder topic={topic} />
      </main>
    </div>
  );
}
