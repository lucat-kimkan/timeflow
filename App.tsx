import React, { useState, useEffect, useCallback, useRef } from 'react';
import { User, UserRole, TimeLog, MonthlyReportItem } from './types';
import { storageService } from './services/storageService';
import { generateProductivityReport } from './services/geminiService';
import { ClockIcon, UsersIcon, WalletIcon, LogOutIcon, SparklesIcon, PlusIcon, TrashIcon } from './components/Icons';

// --- Components ---

const Button = ({ children, onClick, variant = 'primary', className = '', disabled = false, isLoading = false }: any) => {
  const baseStyle = "px-4 py-2 rounded-xl font-medium transition-all duration-200 active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed";
  const variants = {
    primary: "bg-indigo-600 text-white hover:bg-indigo-700 shadow-lg shadow-indigo-200",
    secondary: "bg-white text-gray-700 hover:bg-gray-50 border border-gray-200",
    danger: "bg-rose-50 text-rose-600 hover:bg-rose-100",
    ghost: "text-gray-500 hover:text-gray-700 hover:bg-gray-100/50"
  };
  return (
    <button 
      onClick={onClick} 
      disabled={disabled || isLoading}
      className={`${baseStyle} ${variants[variant as keyof typeof variants]} ${className}`}
    >
      {isLoading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> : children}
    </button>
  );
};

const Card = ({ children, className = '' }: any) => (
  <div className={`bg-white rounded-2xl shadow-sm border border-gray-100 p-6 ${className}`}>
    {children}
  </div>
);

const Input = ({ label, ...props }: any) => (
  <div className="mb-4">
    <label className="block text-sm font-medium text-gray-600 mb-1.5">{label}</label>
    <input 
      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
      {...props} 
    />
  </div>
);

// --- Login Screen ---

const LoginScreen = ({ onLogin }: { onLogin: (user: User) => void }) => {
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');
    
    try {
      const users = await storageService.getUsers();
      const user = users.find(u => u.username.toLowerCase() === username.toLowerCase() && u.pin === pin);
      if (user) {
        onLogin(user);
      } else {
        setError('Tên đăng nhập hoặc mã PIN không đúng');
      }
    } catch (err: any) {
      console.error(err);
      setError('Lỗi kết nối máy chủ Supabase. Hãy kiểm tra lại SQL Editor hoặc internet.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-white/95 backdrop-blur shadow-2xl animate-in fade-in zoom-in duration-300">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-indigo-100 rounded-2xl flex items-center justify-center mx-auto mb-4 text-indigo-600 shadow-indigo-200 shadow-lg">
            <ClockIcon className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">TimeFlow Cloud</h1>
          <p className="text-gray-500 mt-1">Hệ thống chấm công trực tuyến</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <Input 
            label="Tên đăng nhập" 
            value={username} 
            onChange={(e: any) => setUsername(e.target.value)} 
            placeholder="Ví dụ: admin"
            autoFocus
          />
          <Input 
            label="Mã PIN" 
            type="password" 
            value={pin} 
            onChange={(e: any) => setPin(e.target.value)} 
            placeholder="Mặc định: 1234"
          />
          
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-100 text-rose-600 rounded-xl text-sm text-center">
              {error}
            </div>
          )}

          <Button type="submit" className="w-full py-3 text-lg mt-2" isLoading={isSubmitting}>
            Đăng nhập ngay
          </Button>
        </form>
        
        <div className="mt-8 pt-6 border-t border-gray-100 text-center text-[10px] uppercase tracking-widest text-gray-400 font-bold">
          <p className="flex items-center justify-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            Cloud Connection Active
          </p>
        </div>
      </Card>
    </div>
  );
};

// --- Employee Dashboard ---

const EmployeeDashboard: React.FC<{ currentUser: User }> = ({ currentUser }) => {
  const [logs, setLogs] = useState<TimeLog[]>([]);
  const [activeSession, setActiveSession] = useState<TimeLog | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);

  const fetchLogs = useCallback(async () => {
    setIsLoading(true);
    try {
      const userLogs = await storageService.getLogs(currentUser.id);
      const active = userLogs.find(l => !l.endTime);
      setLogs(userLogs);
      setActiveSession(active || null);
    } finally {
      setIsLoading(false);
    }
  }, [currentUser.id]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleClockAction = async () => {
    setIsProcessing(true);
    try {
      if (activeSession) {
        const updatedLog = { ...activeSession, endTime: new Date().toISOString() };
        await storageService.saveLog(updatedLog);
      } else {
        const newLog: TimeLog = {
          id: crypto.randomUUID(),
          userId: currentUser.id,
          startTime: new Date().toISOString(),
          endTime: null
        };
        await storageService.saveLog(newLog);
      }
      await fetchLogs();
    } catch (err) {
      alert("Lỗi khi gửi dữ liệu lên Cloud!");
    } finally {
      setIsProcessing(false);
    }
  };

  const getDuration = (start: string, end: string | null) => {
    const s = new Date(start).getTime();
    const e = end ? new Date(end).getTime() : new Date().getTime();
    const diff = e - s;
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    return hours === 0 ? `${minutes} phút` : `${hours}h ${minutes}p`;
  };

  const calculateMoney = (start: string, end: string | null) => {
    if (!end) return 0;
    const hours = (new Date(end).getTime() - new Date(start).getTime()) / (1000 * 60 * 60);
    return Math.round(hours * currentUser.hourlyRate);
  };

  if (isLoading) return <div className="flex items-center justify-center h-64"><div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div></div>;

  return (
    <div className="max-w-md mx-auto space-y-6 animate-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Chào {currentUser.fullName.split(' ').pop()}!</h2>
          <p className="text-gray-500 text-sm">Hôm nay của bạn thế nào?</p>
        </div>
        <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600 border border-indigo-100">
          <ClockIcon className="w-6 h-6" />
        </div>
      </div>

      <div className="bg-white rounded-[2rem] shadow-xl overflow-hidden relative border border-indigo-50">
        <div className={`absolute inset-0 opacity-5 ${activeSession ? 'bg-amber-500' : 'bg-indigo-500'}`}></div>
        <div className="relative p-8 text-center">
          <div className="mb-8">
            <h3 className="text-gray-400 uppercase tracking-[0.2em] text-[10px] font-black mb-4">CA LÀM VIỆC HIỆN TẠI</h3>
            {activeSession ? (
              <div className="animate-in fade-in zoom-in duration-300">
                <p className="text-xs text-gray-400 mb-1">Bắt đầu lúc {new Date(activeSession.startTime).toLocaleTimeString('vi-VN', {hour: '2-digit', minute:'2-digit'})}</p>
                <div className="text-6xl font-black text-indigo-950 tracking-tight">{getDuration(activeSession.startTime, null)}</div>
                <div className="mt-5 inline-flex items-center gap-2 px-4 py-1.5 bg-emerald-50 text-emerald-700 rounded-full text-xs font-bold border border-emerald-100">
                  <span className="relative flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span><span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span></span>
                  SYSTEM ONLINE
                </div>
              </div>
            ) : (
              <div className="animate-in fade-in zoom-in duration-300 py-4">
                <div className="text-6xl font-black text-gray-100 tracking-tight mb-2">OFF</div>
                <p className="text-gray-400 text-sm">Sẵn sàng bắt đầu ca mới</p>
              </div>
            )}
          </div>
          <Button onClick={handleClockAction} isLoading={isProcessing} className={`w-full py-5 rounded-2xl shadow-xl font-bold text-white text-lg transition-transform active:scale-95 ${activeSession ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-200' : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-200'}`}>
            {activeSession ? <><LogOutIcon className="w-6 h-6" /> KẾT THÚC CA</> : <><ClockIcon className="w-6 h-6" /> BẮT ĐẦU CA</>}
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="font-bold text-gray-900 px-2 flex items-center gap-2 text-sm uppercase tracking-widest text-gray-400">Lịch sử gần đây</h3>
        <div className="space-y-3 pb-20">
          {logs.length === 0 && <div className="text-center py-10 text-gray-300 italic text-sm">Chưa có dữ liệu chấm công</div>}
          {logs.map(log => (
            <div key={log.id} className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex justify-between items-center hover:border-indigo-100 transition-all hover:shadow-md">
              <div>
                <span className="font-bold text-gray-900">{new Date(log.startTime).toLocaleDateString('vi-VN', {day: '2-digit', month: '2-digit'})}</span>
                <p className="text-[10px] text-gray-400 font-medium">{new Date(log.startTime).toLocaleTimeString('vi-VN', {hour:'2-digit', minute:'2-digit'})} - {log.endTime ? new Date(log.endTime).toLocaleTimeString('vi-VN', {hour:'2-digit', minute:'2-digit'}) : '...'}</p>
              </div>
              <div className="text-right">
                {log.endTime ? (
                  <p className="font-bold text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-xl text-xs">+{calculateMoney(log.startTime, log.endTime).toLocaleString('vi-VN')}đ</p>
                ) : (
                   <p className="text-[10px] text-amber-600 bg-amber-50 px-3 py-1.5 rounded-xl font-bold uppercase tracking-wider">Đang làm</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// --- Admin Dashboard ---

const AdminDashboard = () => {
  const [tab, setTab] = useState<'users' | 'report'>('report');
  const [users, setUsers] = useState<User[]>([]);
  const [reportData, setReportData] = useState<MonthlyReportItem[]>([]);
  const [aiAnalysis, setAiAnalysis] = useState<string>("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  
  const [newUser, setNewUser] = useState<Partial<User>>({ role: UserRole.EMPLOYEE, hourlyRate: 25000 });

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const allUsers = await storageService.getUsers();
      const allLogs = await storageService.getLogs();
      setUsers(allUsers);

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const report = allUsers
        .filter(u => u.role === UserRole.EMPLOYEE)
        .map(user => {
          const userLogs = allLogs.filter(l => l.userId === user.id && l.endTime);
          const totalMs = userLogs.reduce((acc, log) => acc + (new Date(log.endTime!).getTime() - new Date(log.startTime).getTime()), 0);
          const totalHours = totalMs / (1000 * 60 * 60);

          const todayLogs = userLogs.filter(l => new Date(l.startTime).getTime() >= today.getTime());
          const todayMs = todayLogs.reduce((acc, log) => acc + (new Date(log.endTime!).getTime() - new Date(log.startTime).getTime()), 0);
          const todayHours = todayMs / (1000 * 60 * 60);

          return {
            userId: user.id,
            userName: user.fullName,
            hourlyRate: user.hourlyRate,
            totalHours: parseFloat(totalHours.toFixed(2)),
            todayHours: parseFloat(todayHours.toFixed(2)),
            totalPay: Math.round(totalHours * user.hourlyRate),
            logsCount: userLogs.length
          };
        });
      setReportData(report);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateUser = async () => {
    if (!newUser.username || !newUser.fullName || !newUser.pin) return;
    const user: User = {
      id: crypto.randomUUID(),
      username: newUser.username,
      fullName: newUser.fullName,
      pin: newUser.pin,
      role: newUser.role || UserRole.EMPLOYEE,
      hourlyRate: Number(newUser.hourlyRate) || 0,
      avatarUrl: `https://picsum.photos/200?random=${Math.random()}`
    };
    await storageService.saveUser(user);
    setIsUserModalOpen(false);
    setNewUser({ role: UserRole.EMPLOYEE, hourlyRate: 25000 });
    await loadData();
  };

  const handleDeleteUser = async (id: string) => {
    if (confirm('Xác nhận xóa nhân viên khỏi Database?')) {
      await storageService.deleteUser(id);
      await loadData();
    }
  };

  const runAiAnalysis = async () => {
    setIsAnalyzing(true);
    const logs = await storageService.getLogs();
    const result = await generateProductivityReport(reportData, logs);
    setAiAnalysis(result);
    setIsAnalyzing(false);
  };

  if (isLoading) return <div className="flex items-center justify-center h-96"><div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div></div>;

  return (
    <div className="max-w-5xl mx-auto animate-in slide-in-from-bottom-4 duration-500">
      <div className="flex gap-4 mb-8">
        <button onClick={() => setTab('report')} className={`flex items-center gap-2 px-6 py-3 rounded-2xl font-bold text-sm transition-all ${tab === 'report' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' : 'bg-white text-gray-500 hover:text-gray-700'}`}><WalletIcon className="w-4 h-4" /> BÁO CÁO</button>
        <button onClick={() => setTab('users')} className={`flex items-center gap-2 px-6 py-3 rounded-2xl font-bold text-sm transition-all ${tab === 'users' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' : 'bg-white text-gray-500 hover:text-gray-700'}`}><UsersIcon className="w-4 h-4" /> NHÂN SỰ</button>
      </div>

      {tab === 'report' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="bg-indigo-600 text-white border-none shadow-indigo-200 shadow-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16"></div>
              <p className="opacity-70 text-xs font-bold uppercase tracking-wider mb-2">Tổng quỹ lương</p>
              <h3 className="text-3xl font-black">{reportData.reduce((acc, curr) => acc + curr.totalPay, 0).toLocaleString('vi-VN')}đ</h3>
            </Card>
            <Card className="relative overflow-hidden">
              <p className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-2">Tổng giờ công</p>
              <h3 className="text-3xl font-black text-gray-900">{reportData.reduce((acc, curr) => acc + curr.totalHours, 0).toFixed(1)}h</h3>
            </Card>
            <Card className="border-emerald-100 bg-emerald-50/30">
              <p className="text-emerald-700/50 text-xs font-bold uppercase tracking-wider mb-2">Cloud Status</p>
              <h3 className="text-sm font-bold text-emerald-600 flex items-center gap-2"><span className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-pulse-custom"></span> KẾT NỐI AN TOÀN</h3>
            </Card>
          </div>

          <Card>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
              <h3 className="text-lg font-black text-gray-900 tracking-tight">DANH SÁCH CHI TRẢ</h3>
              <Button variant="secondary" onClick={runAiAnalysis} isLoading={isAnalyzing} className="text-xs py-1.5 border-indigo-100 text-indigo-600 hover:bg-indigo-50"><SparklesIcon className="w-3.5 h-3.5" /> AI INSIGHTS</Button>
            </div>
            {aiAnalysis && <div className="mb-8 p-5 bg-indigo-50/50 border border-indigo-100 rounded-2xl text-indigo-900 text-sm whitespace-pre-line leading-relaxed shadow-inner italic">"{aiAnalysis}"</div>}
            <div className="overflow-x-auto no-scrollbar">
              <table className="w-full text-left min-w-[600px]">
                <thead>
                  <tr className="border-b border-gray-100 text-gray-400 text-[10px] font-black uppercase tracking-widest">
                    <th className="pb-4">Họ tên nhân viên</th>
                    <th className="pb-4 text-right">Lương/h</th>
                    <th className="pb-4 text-right text-indigo-600">Hôm nay</th>
                    <th className="pb-4 text-right">Tổng giờ</th>
                    <th className="pb-4 text-right">Tạm tính</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {reportData.map(item => (
                    <tr key={item.userId} className="group hover:bg-gray-50/50 transition-colors">
                      <td className="py-4 font-bold text-gray-900">{item.userName}</td>
                      <td className="py-4 text-right text-gray-500">{item.hourlyRate.toLocaleString('vi-VN')}đ</td>
                      <td className="py-4 text-right font-black text-indigo-600">{item.todayHours > 0 ? <span className="bg-indigo-50 px-2 py-1 rounded-lg">{item.todayHours}h</span> : "-"}</td>
                      <td className="py-4 text-right font-medium">{item.totalHours}h</td>
                      <td className="py-4 text-right font-black text-emerald-600">{item.totalPay.toLocaleString('vi-VN')}đ</td>
                    </tr>
                  ))}
                  {reportData.length === 0 && <tr><td colSpan={5} className="py-10 text-center text-gray-300 italic">Chưa có dữ liệu báo cáo</td></tr>}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {tab === 'users' && (
        <Card>
          <div className="flex justify-between items-center mb-8"><h3 className="text-lg font-black tracking-tight">QUẢN LÝ ĐỘI NGŨ</h3><Button onClick={() => setIsUserModalOpen(true)} className="text-sm px-5 py-2.5 rounded-2xl"><PlusIcon className="w-4 h-4" /> THÊM NHÂN VIÊN</Button></div>
          <div className="grid gap-4 md:grid-cols-2">
            {users.map(user => (
              <div key={user.id} className="flex items-center justify-between p-5 border border-gray-100 rounded-[1.5rem] bg-white hover:border-indigo-100 hover:shadow-lg hover:shadow-indigo-50 transition-all">
                <div className="flex items-center gap-4">
                  <img src={user.avatarUrl} className="w-12 h-12 rounded-2xl bg-gray-100 object-cover border border-gray-100" />
                  <div>
                    <p className="font-bold text-gray-900">{user.fullName}</p>
                    <p className="text-[10px] text-indigo-500 font-black uppercase tracking-widest">{user.role === UserRole.ADMIN ? 'Administrator' : `Lương: ${user.hourlyRate.toLocaleString()}đ/h`}</p>
                  </div>
                </div>
                {user.role !== UserRole.ADMIN && (
                  <button onClick={() => handleDeleteUser(user.id)} className="text-gray-300 hover:text-rose-500 p-2 transition-colors"><TrashIcon className="w-5 h-5" /></button>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {isUserModalOpen && (
        <div className="fixed inset-0 bg-indigo-950/20 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md animate-in zoom-in duration-300 rounded-[2.5rem] p-8 shadow-2xl">
            <h3 className="text-2xl font-black mb-6 tracking-tight text-gray-900">NHÂN VIÊN MỚI</h3>
            <div className="space-y-4">
              <Input label="Họ và tên" value={newUser.fullName || ''} onChange={(e: any) => setNewUser({...newUser, fullName: e.target.value})} placeholder="Nguyễn Văn A" />
              <div className="grid grid-cols-2 gap-4">
                <Input label="Tên đăng nhập" value={newUser.username || ''} onChange={(e: any) => setNewUser({...newUser, username: e.target.value})} placeholder="nva" />
                <Input label="Mã PIN" value={newUser.pin || ''} onChange={(e: any) => setNewUser({...newUser, pin: e.target.value})} placeholder="1234" />
              </div>
              <Input label="Mức lương mỗi giờ (VNĐ)" type="number" value={newUser.hourlyRate || ''} onChange={(e: any) => setNewUser({...newUser, hourlyRate: Number(e.target.value)})} placeholder="25000" />
            </div>
            <div className="flex gap-4 mt-8">
              <Button variant="ghost" className="flex-1 rounded-2xl" onClick={() => setIsUserModalOpen(false)}>HỦY</Button>
              <Button className="flex-1 rounded-2xl shadow-indigo-100" onClick={handleCreateUser}>LƯU CLOUD</Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};

const App = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  return (
    <div className="min-h-screen bg-[#F8F9FD] font-sans text-gray-900 pb-20 selection:bg-indigo-100 selection:text-indigo-600">
      {!currentUser ? (
        <LoginScreen onLogin={setCurrentUser} />
      ) : (
        <>
          <header className="bg-white/80 backdrop-blur-md border-b border-gray-100 sticky top-0 z-40">
            <div className="max-w-5xl mx-auto px-6 h-18 flex items-center justify-between py-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-200">
                  <ClockIcon className="w-5 h-5" />
                </div>
                <span className="font-black text-xl tracking-tighter text-indigo-900">TIMEFLOW</span>
              </div>
              <div className="flex items-center gap-5">
                <div className="text-right hidden sm:block">
                  <p className="text-sm font-black text-gray-900">{currentUser.fullName}</p>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{currentUser.role === UserRole.ADMIN ? 'Quản trị viên' : 'Nhân sự'}</p>
                </div>
                <button onClick={() => setCurrentUser(null)} className="w-10 h-10 rounded-xl bg-rose-50 text-rose-500 hover:bg-rose-100 flex items-center justify-center transition-colors">
                  <LogOutIcon className="w-5 h-5" />
                </button>
              </div>
            </div>
          </header>
          <main className="p-4 sm:p-8">
            {currentUser.role === UserRole.ADMIN ? <AdminDashboard /> : <EmployeeDashboard currentUser={currentUser} />}
          </main>
        </>
      )}
    </div>
  );
};

export default App;