import { useState } from 'react';
import { LogOut, ShoppingCart, Package, UtensilsCrossed, BarChart3, Users, Lock, User } from 'lucide-react';
import { authAPI } from './api';
import PosPanel from './components/PosPanel';
import WarehousePanel from './components/WarehousePanel';
import MenuPanel from './components/MenuPanel';
import ReportsPanel from './components/ReportsPanel';
import UsersPanel from './components/UsersPanel';
const ROLE_NAMES = {
  1: 'Administrator',
  2: 'Kierownik',
  3: 'Kasjer',
};

export default function App() {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('pos_user');
    return saved ? JSON.parse(saved) : null;
  });

  const [activeTab, setActiveTab] = useState('pos');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await authAPI.login(username, password);
      setUser(res.data);
      localStorage.setItem('pos_user', JSON.stringify(res.data));
      setActiveTab('pos');
    } catch (err) {
      setError(err.response?.data?.detail || 'Błąd połączenia z serwerem backendu.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('pos_user');
    setUsername('');
    setPassword('');
  };

  // ekran logowania
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-amber-500 text-white mb-3">
              <UtensilsCrossed className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">FastFood POS</h1>
            <p className="text-sm text-slate-500 mt-1">Zaloguj się do stanowiska kasowego</p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Login </label>
              <div className="relative">
                <User className="w-5 h-5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="np. anow01"
                  className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Hasło</label>
              <div className="relative">
                <Lock className="w-5 h-5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-white font-semibold rounded-lg transition cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Logowanie...' : 'Zaloguj się'}
            </button>
          </form>

          {/* Szybkie logowanie testowe */}
          <div className="mt-6 pt-5 border-t border-slate-100">
            <p className="text-xs text-slate-400 text-center mb-2">Szybkie wypełnienie (dane z seed_data.sql):</p>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <button
                type="button"
                onClick={() => { setUsername('anow01'); setPassword('kasa123'); }}
                className="py-1.5 px-2 bg-slate-100 hover:bg-slate-200 rounded text-slate-700 font-medium cursor-pointer"
              >
                Kasjer (anow01)
              </button>
              <button
                type="button"
                onClick={() => { setUsername('jkow01'); setPassword('kierownik123'); }}
                className="py-1.5 px-2 bg-slate-100 hover:bg-slate-200 rounded text-slate-700 font-medium cursor-pointer"
              >
                Kierownik (jkow01)
              </button>
              <button
                type="button"
                onClick={() => { setUsername('admn01'); setPassword('admin123'); }}
                className="py-1.5 px-2 bg-slate-100 hover:bg-slate-200 rounded text-slate-700 font-medium cursor-pointer"
              >
                Admin (admn01)
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // panel glowny
  const navItems = [
    { id: 'pos', label: 'Kasa POS', icon: ShoppingCart, roles: [1, 2, 3] },
    { id: 'warehouse', label: 'Magazyn', icon: Package, roles: [1, 2] },
    { id: 'menu', label: 'Menu i Receptury', icon: UtensilsCrossed, roles: [1, 2] },
    { id: 'reports', label: 'Raporty Dobowe', icon: BarChart3, roles: [1, 2] },
    { id: 'users', label: 'Pracownicy', icon: Users, roles: [1] },
  ].filter((item) => item.roles.includes(user.role));

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Górny pasek nawigacji */}
      <header className="bg-slate-900 text-white px-6 py-3 flex items-center justify-between shadow-md">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 font-bold text-lg text-amber-400">
            <UtensilsCrossed className="w-6 h-6" />
            <span>Burger Cwel</span>
          </div>

          <nav className="flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                    isActive
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right text-sm">
            <div className="font-semibold text-white">
              {user.first_name} {user.last_name} ({user.username})
            </div>
            <div className="text-xs text-amber-400">{ROLE_NAMES[user.role]}</div>
          </div>
          <button
            onClick={handleLogout}
            title="Wyloguj"
            className="p-2 rounded-lg bg-slate-800 hover:bg-red-600 text-slate-300 hover:text-white transition cursor-pointer"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Obszar roboczy zakładek */}
      <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
        {activeTab === 'pos' && <PosPanel user={user} />}
       {activeTab === 'warehouse' && <WarehousePanel user={user} />}
       {activeTab === 'menu' && <MenuPanel />}
         {activeTab === 'reports' && <ReportsPanel />}
          {activeTab === 'users' && <UsersPanel />}

      </main>
    </div>
  );
}
