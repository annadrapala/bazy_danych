import { useState, useEffect } from 'react';
import {
  Users,
  UserPlus,
  UserX,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { authAPI } from '../api';

const ROLE_LABELS = {
  1: 'Administrator',
  2: 'Kierownik',
  3: 'Kasjer',
};

export default function UsersPanel() {
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({
    username: '',
    password: '',
    first_name: '',
    last_name: '',
    role: 3,
  });
  const [statusMsg, setStatusMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadUsers = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await authAPI.getUsers();
      setUsers(res.data);
    } catch {
      setErrorMsg('Nie udało się pobrać listy pracowników z serwera.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setLoading(true);
    try {
      const res = await authAPI.createUser({
        ...form,
        role: Number(form.role),
      });
      setStatusMsg(
        `Utworzono pracownika: ${form.first_name} ${form.last_name} (${form.username}, ID: #${res.data?.id ?? '?'}).`
      );
      setForm({ username: '', password: '', first_name: '', last_name: '', role: 3 });
      loadUsers();
    } catch (err) {
      const detail = err.response?.data?.detail;
      if (Array.isArray(detail)) {
        setErrorMsg(detail.map((d) => `${d.loc?.slice(1).join('.')}: ${d.msg}`).join(' | '));
      } else {
        setErrorMsg(typeof detail === 'string' ? detail : 'Nie udało się dodać pracownika.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDeactivate = async (userObj) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await authAPI.deactivateUser(userObj.id);
      setStatusMsg(
        `Konto pracownika ${userObj.first_name ?? ''} ${userObj.last_name ?? ''} (#${userObj.id}) zostało zdezaktywowane.`
      );
      loadUsers();
    } catch (err) {
      const detail = err.response?.data?.detail;
      setErrorMsg(typeof detail === 'string' ? detail : 'Nie udało się zdezaktywować konta.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-amber-500" />
            Zarządzanie Pracownikami
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Lista kont pracowników, dodawanie nowych osób oraz dezaktywacja uprawnień.
          </p>
        </div>
        <button
          onClick={loadUsers}
          disabled={loading}
          className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-medium flex items-center gap-2 cursor-pointer transition"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Odśwież
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {statusMsg}
        </div>
      )}

      {/* Tabela pracowników */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-xs">
            <tr>
              <th className="py-3 px-4">ID</th>
              <th className="py-3 px-4">Imię i nazwisko</th>
              <th className="py-3 px-4">Login</th>
              <th className="py-3 px-4">Rola</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Akcja</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 px-4 text-center text-slate-400">
                  Brak pracowników do wyświetlenia.
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 text-slate-400 font-mono">#{u.id}</td>
                  <td className="py-3 px-4 font-semibold text-slate-800">
                    {[u.first_name, u.last_name].filter(Boolean).join(' ') || '-'}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-600">{u.username}</td>
                  <td className="py-3 px-4 text-slate-700">
                    {ROLE_LABELS[u.role] ?? `Rola ${u.role}`}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        u.is_active
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {u.is_active ? 'Aktywny' : 'Nieaktywny'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    {u.is_active ? (
                      <button
                        onClick={() => handleDeactivate(u)}
                        className="inline-flex items-center gap-1 px-3 py-1 bg-slate-100 hover:bg-red-100 text-slate-700 hover:text-red-700 rounded-lg text-xs font-semibold cursor-pointer transition"
                      >
                        <UserX className="w-3.5 h-3.5" />
                        Dezaktywuj
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Formularz dodawania */}
      <form
        onSubmit={handleCreateUser}
        className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4"
      >
        <h3 className="font-bold text-slate-800 flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-emerald-600" />
          Dodaj nowego pracownika
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Imię</label>
            <input
              type="text"
              required
              value={form.first_name}
              onChange={(e) => setForm({ ...form, first_name: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nazwisko</label>
            <input
              type="text"
              required
              value={form.last_name}
              onChange={(e) => setForm({ ...form, last_name: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Login</label>
            <input
              type="text"
              required
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="np. mnow02"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Hasło</label>
            <input
              type="password"
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Rola</label>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:border-amber-500 bg-white"
            >
              <option value={3}>Kasjer (3)</option>
              <option value={2}>Kierownik (2)</option>
              <option value={1}>Administrator (1)</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold rounded-lg text-sm cursor-pointer transition disabled:opacity-50"
        >
          {loading ? 'Zapisywanie...' : 'Utwórz konto pracownika'}
        </button>
      </form>
    </div>
  );
}
