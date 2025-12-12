import React, { useState, useEffect, useRef } from 'react';
import { Activity, Server, Terminal, Settings, HardDrive, Cpu, Globe, Shield, LogOut, Search, Folder, Lock, User, Eye, EyeOff, AlertCircle } from 'lucide-react';

// --- AYARLAR ---
// Senin sunucu IP adresin
const API_URL = 'http://localhost:3001'; 
const API_SECRET = 'gizli-sifreniz-buraya';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // Sayfa yenilenince oturum açık kalsın
  useEffect(() => {
    const isAuth = localStorage.getItem('vps_auth');
    if (isAuth === 'true') setIsAuthenticated(true);
  }, []);

  const handleLogin = (status) => {
    setIsAuthenticated(status);
    if (status) localStorage.setItem('vps_auth', 'true');
    else localStorage.removeItem('vps_auth');
  };

  if (!isAuthenticated) {
    return <LoginScreen onLogin={() => handleLogin(true)} />;
  }

  return <MainPanel onLogout={() => handleLogin(false)} />;
}

// --- Giriş Ekranı ---
function LoginScreen({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    // Basit Giriş Kontrolü (admin / admin123)
    setTimeout(() => {
      if (username === 'admin' && password === 'admin123') {
        onLogin();
      } else {
        setError('Hatalı kullanıcı adı veya şifre!');
        setIsLoading(false);
      }
    }, 500);
  };

  return (
    <div className="flex min-h-screen bg-slate-900 items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-800 rounded-2xl shadow-xl border border-slate-700 p-8">
        <div className="flex justify-center mb-6">
           <Server size={48} className="text-blue-500" />
        </div>
        <h2 className="text-2xl font-bold text-center text-white mb-6">VPS Panel Giriş</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input type="text" placeholder="Kullanıcı Adı" value={username} onChange={e=>setUsername(e.target.value)} className="w-full p-3 bg-slate-900 border border-slate-700 rounded text-white focus:border-blue-500 outline-none" />
          <input type="password" placeholder="Şifre" value={password} onChange={e=>setPassword(e.target.value)} className="w-full p-3 bg-slate-900 border border-slate-700 rounded text-white focus:border-blue-500 outline-none" />
          {error && <p className="text-red-400 text-sm bg-red-400/10 p-2 rounded">{error}</p>}
          <button type="submit" className="w-full p-3 bg-blue-600 hover:bg-blue-700 text-white rounded font-bold transition-colors">{isLoading ? 'Giriş Yapılıyor...' : 'Giriş Yap'}</button>
        </form>
        <p className="text-slate-500 text-xs text-center mt-4">Varsayılan: admin / admin123</p>
      </div>
    </div>
  );
}

// --- Ana Panel ---
function MainPanel({ onLogout }) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [stats, setStats] = useState({ cpu: 0, ram: 0, disk: 0, networkUp: 0, networkDown: 0 });
  const [isConnected, setIsConnected] = useState(false); // Bağlantı durumu için state
  
  // Terminal State
  const [termInput, setTermInput] = useState('');
  const [termHistory, setTermHistory] = useState([{ type: 'info', content: 'VPS Web Terminal v1.0 - Bağlantı Kuruldu' }]);
  const termBottomRef = useRef(null);

  // Terminal Scroll Effect
  useEffect(() => {
    termBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [termHistory]);

  // GERÇEK VERİ ÇEKME
  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch(`${API_URL}/api/stats`, {
          headers: { 'Authorization': API_SECRET }
        });
        if(res.ok) {
           const data = await res.json();
           setStats(data);
           setIsConnected(true); // Veri başarılı geldiyse Online yap
        } else {
           setIsConnected(false); // Hata varsa Offline yap
        }
      } catch (err) { 
          console.error("Bağlantı hatası", err); 
          setIsConnected(false); // Bağlantı koptuysa Offline yap
      }
    };
    const interval = setInterval(fetchData, 2000);
    fetchData();
    return () => clearInterval(interval);
  }, []);

  // Terminal Komut İşlemi
  const handleTerminalCommand = async (e) => {
    if (e.key === 'Enter') {
        const cmd = termInput.trim();
        if (!cmd) return;
        
        // Komutu geçmişe ekle
        const newHistory = [...termHistory, { type: 'input', content: `root@vps:~# ${cmd}` }];
        setTermHistory(newHistory);
        setTermInput('');

        // Clear komutu
        if (cmd === 'clear') {
            setTermHistory([]);
            return;
        }

        // Backend'e gönder
        try {
            const res = await fetch(`${API_URL}/api/terminal`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': API_SECRET },
                body: JSON.stringify({ cmd })
            });
            const data = await res.json();
            setTermHistory(prev => [...prev, { type: 'output', content: data.output || 'No output' }]);
        } catch (err) {
            setTermHistory(prev => [...prev, { type: 'error', content: 'Komut sunucuya iletilemedi.' }]);
        }
    }
  };

  return (
    <div className="flex h-screen bg-slate-900 text-slate-100 font-sans overflow-hidden w-full">
      {/* Sidebar */}
      <aside className="w-16 md:w-64 bg-slate-800 border-r border-slate-700 flex flex-col transition-all shrink-0">
        <div className="p-4 font-bold text-blue-400 flex justify-center md:justify-start items-center gap-2 border-b border-slate-700 h-16">
            <Server/> <span className="hidden md:block">VPS Admin</span>
        </div>
        <nav className="flex-1 p-2 space-y-2 mt-4">
           <SidebarBtn icon={<Activity/>} label="Genel Bakış" active={activeTab==='dashboard'} onClick={()=>setActiveTab('dashboard')} />
           <SidebarBtn icon={<Terminal/>} label="Terminal" active={activeTab==='terminal'} onClick={()=>setActiveTab('terminal')} />
        </nav>
        <div className="p-2 border-t border-slate-700">
            <button onClick={onLogout} className="flex items-center gap-3 p-3 w-full rounded hover:bg-red-900/50 text-red-400 justify-center md:justify-start transition-colors">
                <LogOut size={20}/> <span className="hidden md:block">Çıkış</span>
            </button>
        </div>
      </aside>

      {/* İçerik Alanı */}
      <main className="flex-1 overflow-auto bg-slate-900 flex flex-col w-full relative">
        <header className="h-16 bg-slate-800 border-b border-slate-700 flex items-center justify-between px-6 sticky top-0 z-10 w-full">
            <h2 className="font-bold text-lg capitalize">{activeTab}</h2>
            {/* Dinamik Online/Offline Göstergesi */}
            <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-sm border transition-colors duration-300 ${isConnected ? 'text-green-400 bg-green-900/20 border-green-900/50' : 'text-red-400 bg-red-900/20 border-red-900/50'}`}>
                <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></span> 
                {isConnected ? 'Online' : 'Offline'}
            </div>
        </header>

        {/* ORTALAMA İŞLEMİ BURADA YAPILDI (mx-auto ve max-w-7xl) */}
        <div className="p-6 w-full max-w-7xl mx-auto">
            {activeTab === 'dashboard' && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <StatCard title="CPU" value={`%${stats.cpu?.toFixed(1) || 0}`} icon={<Cpu className="text-blue-400" size={24}/>} color="blue" />
                    <StatCard title="RAM" value={`%${stats.ram?.toFixed(1) || 0}`} sub={`${stats.ramUsed || 0}GB / ${stats.ramTotal || 0}GB`} icon={<Activity className="text-purple-400" size={24}/>} color="purple" />
                    <StatCard title="Disk" value={`%${stats.disk?.toFixed(1) || 0}`} sub={`${stats.diskUsed || 0}GB / ${stats.diskTotal || 0}GB`} icon={<HardDrive className="text-orange-400" size={24}/>} color="orange" />
                    <StatCard title="Ağ" value={`↓${stats.networkDown || 0} MB`} sub={`↑${stats.networkUp || 0} MB`} icon={<Globe className="text-green-400" size={24}/>} color="green" />
                </div>
            )}

             {activeTab === 'terminal' && (
                <div className="flex flex-col bg-[#1e1e1e] rounded-xl border border-slate-700 shadow-2xl overflow-hidden font-mono text-sm h-[calc(100vh-180px)] min-h-[500px]">
                    {/* Terminal Header */}
                    <div className="bg-[#2d2d2d] px-4 py-2 flex items-center justify-between border-b border-black/20 select-none">
                         <div className="flex gap-2">
                            <div className="w-3 h-3 rounded-full bg-[#ff5f56]"></div>
                            <div className="w-3 h-3 rounded-full bg-[#ffbd2e]"></div>
                            <div className="w-3 h-3 rounded-full bg-[#27c93f]"></div>
                        </div>
                        <div className="flex items-center gap-2 text-slate-400 text-xs">
                            <Terminal size={12} />
                            <span>root@vps:~</span>
                        </div>
                         <div className="w-14"></div>
                    </div>
                    
                    {/* Terminal Content */}
                    <div className="flex-1 p-4 overflow-y-auto font-mono text-sm space-y-1" onClick={() => document.getElementById('term-input')?.focus()}>
                        {termHistory.map((line, i) => (
                            <div key={i} className="break-all">
                                {line.type === 'info' ? (
                                     <div className="text-cyan-400 font-bold mb-4 border-b border-slate-700 pb-2">{line.content}</div>
                                ) : line.type === 'input' ? (
                                    <div className="text-white mt-3">
                                        <span className="text-green-500 font-bold">root@vps</span>
                                        <span className="text-slate-500">:</span>
                                        <span className="text-blue-500 font-bold">~</span>
                                        <span className="text-slate-500"># </span>
                                        <span>{line.content.replace('root@vps:~# ', '')}</span>
                                    </div>
                                ) : line.type === 'error' ? (
                                    <div className="text-red-400 pl-2 border-l-2 border-red-500 ml-1">{line.content}</div>
                                ) : (
                                    <div className="text-slate-300 whitespace-pre-wrap pl-1">{line.content}</div>
                                )}
                            </div>
                        ))}
                        
                        <div className="flex items-center mt-2 text-white">
                             <span className="text-green-500 font-bold">root@vps</span>
                             <span className="text-slate-500">:</span>
                             <span className="text-blue-500 font-bold">~</span>
                             <span className="text-slate-500"># </span>
                             <input 
                                id="term-input"
                                value={termInput}
                                onChange={e => setTermInput(e.target.value)}
                                onKeyDown={handleTerminalCommand}
                                className="flex-1 bg-transparent border-none outline-none text-white ml-2 font-mono"
                                autoFocus 
                                autoComplete="off"
                                spellCheck="false"
                            />
                        </div>
                        <div ref={termBottomRef}></div>
                    </div>
                </div>
            )}
        </div>
      </main>
    </div>
  );
}

function SidebarBtn({ icon, label, active, onClick }) {
    return (
        <button onClick={onClick} className={`flex items-center gap-3 p-3 w-full rounded-lg transition-all ${active ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/50' : 'text-slate-400 hover:bg-slate-700 hover:text-white'} justify-center md:justify-start`}>
            {icon} <span className="hidden md:block font-medium">{label}</span>
        </button>
    )
}

function StatCard({ title, value, sub, icon, color }) {
    const borders = { blue: 'border-blue-500/20', purple: 'border-purple-500/20', orange: 'border-orange-500/20', green: 'border-green-500/20' };
    return (
        <div className={`bg-slate-800 p-6 rounded-xl border ${borders[color] || 'border-slate-700'} hover:border-slate-500 transition-colors`}>
            <div className="flex justify-between items-start">
                <div><p className="text-slate-400 text-sm font-medium">{title}</p><h3 className="text-3xl font-bold mt-2 text-white">{value}</h3>{sub && <p className="text-xs text-slate-500 mt-1">{sub}</p>}</div>
                <div className="p-3 bg-slate-700/50 rounded-lg">{icon}</div>
            </div>
        </div>
    )
}