import { SessionProvider, useSession } from './context/SessionContext';
import { AuthProvider } from './context/AuthContext';
import HomePage from './pages/HomePage';
import RecordingPage from './pages/RecordingPage';
import ReportPage from './pages/ReportPage';
import DashboardPage from './pages/DashboardPage';
import WatchPage from './pages/WatchPage';
import NotificationsPage from './pages/NotificationsPage';
import AssessmentPage from './pages/AssessmentPage';
import BidPage from './pages/BidPage';
import DailyReportPage from './pages/DailyReportPage';
import ButlerPage from './pages/ButlerPage';
import { Languages } from 'lucide-react';

function AppRouter() {
  const { currentPage, language, setLanguage } = useSession();

  const toggleLanguage = () => {
    setLanguage(language === 'zh' ? 'en' : 'zh');
  };

  return (
    <>
      <button
        onClick={toggleLanguage}
        className="fixed bottom-6 left-6 z-[100] bg-accent hover:bg-deepBlue text-white p-3 rounded-full shadow-card flex items-center gap-2 transition-all hover:scale-105 active:scale-95"
        title={language === 'zh' ? 'Switch to English' : '切换为中文'}
      >
        <Languages className="w-5 h-5 text-white/80" />
        <span className="text-sm font-bold w-6 text-center">
          {language === 'zh' ? 'EN' : '中'}
        </span>
      </button>

      {currentPage === 'recording' && <RecordingPage />}
      {currentPage === 'report' && <ReportPage />}
      {currentPage === 'dashboard' && <DashboardPage />}
      {currentPage === 'watch' && <WatchPage />}
      {currentPage === 'home' && <HomePage />}
      {currentPage === 'notifications' && <NotificationsPage />}
      {currentPage === 'assessment' && <AssessmentPage />}
      {currentPage === 'bid' && <BidPage />}
      {currentPage === 'daily' && <DailyReportPage />}
      {currentPage === 'butler' && <ButlerPage />}
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <SessionProvider>
        <AppRouter />
      </SessionProvider>
    </AuthProvider>
  );
}
