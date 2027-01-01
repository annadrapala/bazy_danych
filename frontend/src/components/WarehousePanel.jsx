import { useState, useEffect } from 'react';
import { Package, AlertTriangle, CheckCircle2, PlusCircle, RefreshCw } from 'lucide-react';
import { warehouseAPI } from '../api';

export default function WarehousePanel({ user }) {
  const [ingredients, setIngredients] = useState([]);
  const [restockAmounts, setRestockAmounts] = useState({});
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [statusMsg, setStatusMsg] = useState(null);

  const loadIngredients = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await warehouseAPI.getIngredients();
      setIngredients(res.data);
    } catch {
      setErrorMsg('Nie udało się pobrać stanów magazynowych z serwera.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadIngredients();
  }, []);

  const handleRestock = async (ingredient) => {
    setErrorMsg(null);
    setStatusMsg(null);
    const rawVal = restockAmounts[ingredient.id];
    const amount = parseFloat(rawVal);

    if (isNaN(amount) || amount <= 0) {
      setErrorMsg(`Podaj poprawną, dodatnią ilość dostawy dla składnika: ${ingredient.name}.`);
      return;
    }

    try {
      await warehouseAPI.restock(ingredient.id, user.id, amount);
      setStatusMsg(
        `Przyjęto dostawę: +${amount} ${ingredient.unit ?? 'szt.'} dla "${ingredient.name}".`
      );
      setRestockAmounts((prev) => ({ ...prev, [ingredient.id]: '' }));
      loadIngredients();
    } catch (err) {
      const detail = err.response?.data?.detail;
      setErrorMsg(typeof detail === 'string' ? detail : 'Błąd podczas przyjmowania dostawy.');
    }
  };

  const lowStockCount = ingredients.filter(
   (i) => i.is_low_stock || Number(i.stock_amount ?? 0) <= Number(i.min_threshold ?? 0)
).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Package className="w-5 h-5 text-amber-500" />
            Magazyn i Dostawy
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Łącznie surowców: <strong>{ingredients.length}</strong>
            {lowStockCount > 0 && (
              <span className="ml-2 text-red-600 font-semibold">
                • Niski stan: {lowStockCount}
              </span>
            )}
          </p>
        </div>
        <button
          onClick={loadIngredients}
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

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-xs">
            <tr>
              <th className="py-3 px-4">ID</th>
              <th className="py-3 px-4">Surowiec</th>
              <th className="py-3 px-4">Stan magazynowy</th>
              <th className="py-3 px-4">Próg ostrzeżenia</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Przyjęcie dostawy</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {ingredients.map((ing) => {
              const currentQty = Number(ing.stock_amount ?? 0);
              const minQty = Number(ing.min_threshold ?? 0);
              const isLow = ing.is_low_stock || currentQty <= minQty;
              return (
                <tr key={ing.id} className={isLow ? 'bg-red-50/40' : 'hover:bg-slate-50'}>
                  <td className="py-3 px-4 text-slate-400 font-mono">#{ing.id}</td>
                  <td className="py-3 px-4 font-semibold text-slate-800">{ing.name}</td>
                  <td className="py-3 px-4 font-bold text-slate-900">
                    {currentQty.toFixed(2)} {ing.unit ?? 'szt.'}
                  </td>
                  <td className="py-3 px-4 text-slate-500">
                    {minQty.toFixed(2)} {ing.unit ?? 'szt.'}
                  </td>
                  <td className="py-3 px-4">
                    {isLow ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700">
                        <AlertTriangle className="w-3 h-3" />
                        Niski stan
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">
                        OK
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-2">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        placeholder="Ilość"
                        value={restockAmounts[ing.id] ?? ''}
                        onChange={(e) =>
                          setRestockAmounts((prev) => ({ ...prev, [ing.id]: e.target.value }))
                        }
                        className="w-24 px-2 py-1 border border-slate-300 rounded-lg text-sm outline-none focus:border-amber-500"
                      />
                      <button
                        onClick={() => handleRestock(ing)}
                        className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold rounded-lg text-xs flex items-center gap-1 cursor-pointer transition"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        Dodaj
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
