import { useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { useSession } from '../context/SessionContext';

interface BidItem {
  id: string;
  title: string;
  currentWinner: string;
  currentScore: number;
  participants: number;
  deadline: string;
  status: 'ongoing' | 'ended';
  thumbnail?: string;
}

const mockBids: BidItem[] = [
  {
    id: '1',
    title: '人工智能入门课程',
    currentWinner: '张明教授',
    currentScore: 92,
    participants: 12,
    deadline: '2024-12-31',
    status: 'ongoing',
  },
  {
    id: '2',
    title: '创新创业实战分享',
    currentWinner: '李华导师',
    currentScore: 88,
    participants: 8,
    deadline: '2024-12-25',
    status: 'ongoing',
  },
  {
    id: '3',
    title: '红色文化传承讲座',
    currentWinner: '王老师',
    currentScore: 95,
    participants: 5,
    deadline: '2024-12-20',
    status: 'ended',
  },
  {
    id: '4',
    title: '跨文化沟通技巧',
    currentWinner: '陈教授',
    currentScore: 85,
    participants: 15,
    deadline: '2025-01-15',
    status: 'ongoing',
  },
];

export default function BidPage() {
  const { navigate } = useSession();
  const [activeTab, setActiveTab] = useState<'ongoing' | 'history'>('ongoing');
  const [selectedBid, setSelectedBid] = useState<BidItem | null>(null);

  const filteredBids = mockBids.filter(bid => 
    activeTab === 'ongoing' ? bid.status === 'ongoing' : bid.status === 'ended'
  );

  const handleParticipate = (bid: BidItem) => {
    setSelectedBid(bid);
  };

  const handleCloseModal = () => {
    setSelectedBid(null);
  };

  return (
    <div className="min-h-screen bg-bgLight text-textDark flex flex-col font-sans">
      <header className="px-4 md:px-8 py-4 border-b border-borderSoft flex items-center justify-between bg-white/80 sticky top-0 z-20 backdrop-blur-md shadow-sm">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('home')} className="p-2 -ml-2 text-textLight hover:text-textDark transition-colors rounded-full hover:bg-softBlue">
            <ArrowLeft className="w-5 h-5 md:w-6 md:h-6" />
          </button>
          <h1 className="font-bold text-lg md:text-xl">课程竞标</h1>
        </div>
      </header>

      <div className="max-w-4xl mx-auto w-full p-4 md:p-8">
        <div className="grid grid-cols-2 gap-4 mb-8">
          <button
            onClick={() => setActiveTab('ongoing')}
            className={`p-4 rounded-xl font-medium transition-all ${
              activeTab === 'ongoing'
                ? 'bg-accent text-white shadow-soft'
                : 'bg-white border border-borderSoft text-textDark hover:border-accent/50'
            }`}
          >
            进行中
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`p-4 rounded-xl font-medium transition-all ${
              activeTab === 'history'
                ? 'bg-accent text-white shadow-soft'
                : 'bg-white border border-borderSoft text-textDark hover:border-accent/50'
            }`}
          >
            已结束
          </button>
        </div>

        <div className="space-y-4">
          {filteredBids.map(bid => (
            <div
              key={bid.id}
              className="bg-white rounded-2xl border border-borderSoft p-4 md:p-6 shadow-soft hover:shadow-card transition-all duration-300"
            >
              <div className="flex items-start gap-4">
                <div className="w-20 h-20 md:w-24 md:h-24 rounded-xl bg-softBlue flex items-center justify-center flex-shrink-0">
                  <span className="text-2xl font-bold text-accent">课</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="font-bold text-textDark text-lg mb-2">{bid.title}</h3>
                      <div className="flex items-center gap-4 text-sm text-textLight">
                        <span>{bid.participants} 人参与</span>
                        <span className="text-yellow-600 font-medium">{bid.currentScore} 分</span>
                      </div>
                    </div>
                    <span className={`text-xs px-3 py-1 rounded-full font-medium flex-shrink-0 ${
                      bid.status === 'ongoing'
                        ? 'bg-green-100 text-green-600'
                        : 'bg-gray-100 text-gray-500'
                    }`}>
                      {bid.status === 'ongoing' ? '竞标中' : '已结束'}
                    </span>
                  </div>
                  
                  <div className="mt-3 flex items-center justify-between">
                    <div className="text-sm">
                      <span className="text-textLight">当前领先：</span>
                      <span className="font-medium text-textDark">{bid.currentWinner}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-textLight text-xs">截止：{bid.deadline}</span>
                      {bid.status === 'ongoing' ? (
                        <button
                          onClick={() => handleParticipate(bid)}
                          className="bg-accent hover:bg-deepBlue text-white px-4 py-2 rounded-lg text-sm font-medium transition-all shadow-soft"
                        >
                          参与竞标
                        </button>
                      ) : (
                        <button
                          onClick={() => navigate('watch')}
                          className="bg-softBlue text-accent px-4 py-2 rounded-lg text-sm font-medium transition-all"
                        >
                          观看课程
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-8 bg-white rounded-2xl border border-borderSoft p-6 shadow-soft">
          <h3 className="font-bold text-textDark mb-4">竞标规则说明</h3>
          <div className="space-y-3 text-sm text-textLight">
            <div className="flex gap-3">
              <span className="w-6 h-6 rounded-full bg-accent/10 text-accent flex items-center justify-center flex-shrink-0 font-bold text-xs">1</span>
              <span>原有视频作为"初始竞标标的"，其他用户可重新录制同一主题参与竞标</span>
            </div>
            <div className="flex gap-3">
              <span className="w-6 h-6 rounded-full bg-accent/10 text-accent flex items-center justify-center flex-shrink-0 font-bold text-xs">2</span>
              <span>评分系统将对视频内容进行多维度评估，包括讲解质量、内容深度、表达能力等</span>
            </div>
            <div className="flex gap-3">
              <span className="w-6 h-6 rounded-full bg-accent/10 text-accent flex items-center justify-center flex-shrink-0 font-bold text-xs">3</span>
              <span>管理员将对高评分视频进行人工审核，最终确定胜出者</span>
            </div>
            <div className="flex gap-3">
              <span className="w-6 h-6 rounded-full bg-accent/10 text-accent flex items-center justify-center flex-shrink-0 font-bold text-xs">4</span>
              <span>创作绩效按照竞标排名分成，排名越靠前获得的绩效奖励越高</span>
            </div>
          </div>
        </div>
      </div>

      {selectedBid && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-card relative overflow-hidden">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-xl text-textDark">参与竞标</h3>
                <button
                  onClick={handleCloseModal}
                  className="text-textLight hover:text-textDark transition-colors"
                >
                  <ChevronRight className="w-6 h-6 rotate-90" />
                </button>
              </div>

              <div className="bg-softBlue rounded-xl p-4 mb-4">
                <p className="text-accent font-medium mb-1">竞标主题</p>
                <p className="text-textDark font-bold">{selectedBid.title}</p>
              </div>

              <div className="space-y-3 mb-6">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-textLight">当前最高分</span>
                  <span className="font-bold text-accent">{selectedBid.currentScore} 分</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-textLight">当前领先者</span>
                  <span className="font-medium text-textDark">{selectedBid.currentWinner}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-textLight">截止时间</span>
                  <span className="font-medium text-textDark">{selectedBid.deadline}</span>
                </div>
              </div>

              <div className="space-y-3 mb-6">
                <label className="text-sm font-medium text-textDark">视频标题</label>
                <input
                  type="text"
                  placeholder="请输入您的视频标题"
                  className="w-full bg-bgLight border border-borderSoft text-textDark px-4 py-3 rounded-xl focus:outline-none focus:border-accent/50 transition-colors"
                />
              </div>

              <button
                onClick={() => {
                  handleCloseModal();
                  navigate('recording');
                }}
                className="w-full bg-accent hover:bg-deepBlue text-white font-bold py-3 rounded-xl transition-all shadow-soft"
              >
                开始录制
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}