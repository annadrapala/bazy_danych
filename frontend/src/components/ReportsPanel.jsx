import { useState, useEffect } from 'react';
import { BarChart3, RefreshCw, AlertTriangle } from 'lucide-react';
import { reportsAPI } from '../api';

export default function ReportsPanel() {
  const [daily, setDaily] = useState(null);
  const [vat, setVat] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const loadReports = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [dailyRes, vatRes] = await Promise.all([
        reportsAPI.getDaily(),
        reportsAPI.getVat(),
      ]);
      setDaily(dailyRes.data);
      setVat(vatRes.data);
    } catch {
      setErrorMsg('Nie udało się pobrać raportów z serwera.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const renderDataTable = (data, emptyText) => {
    if (!data || (Array.isArray(data) && data.length === 0)) {
      return <p className="text-sm text-slate-400 py-4">{emptyText}</p>;
    }
    const rows = Array.isArray(data) ? data : [data];
    const columns = Object.keys(rows[0]);

    return (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-xs">
            <tr>
              {columns.map((col) => (
                <th key={col} className="py-2.5 px-4">
                  {col.replace(/_/g, ' ')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row, idx) => (
              <tr key={idx} className="hover:bg-slate-50">
                {columns.map((col) => {
                  const val = row[col];
                  return (
                    <td key={col} className="py-2.5 px-4 font-medium text-slate-800">
                      {typeof val === 'number'
                        ? Number.isInteger(val)
                          ? val
                          : val.toFixed(2)
                        : String(val ?? '-')}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-amber-500" />
            Raporty Kasowe i Fiskalne VAT
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Zestawienie sprzedaży dobowej oraz rozliczenie stawek VAT.
          </p>
        </div>
        <button
          onClick={loadReports}
          disabled={loading}
          className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-medium flex items-center gap-2 cursor-pointer transition"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Odśwież raporty
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
        <h3 className="text-lg font-bold text-slate-800">Raport dobowy sprzedaży</h3>
        {renderDataTable(daily, 'Brak danych dla raportu dobowego.')}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
        <h3 className="text-lg font-bold text-slate-800">Raport fiskalny VAT</h3>
        {renderDataTable(vat, 'Brak danych dla raportu VAT.')}
      </div>
    </div>
  );
}
