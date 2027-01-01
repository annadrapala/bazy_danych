import { useState, useEffect } from 'react';
import { BarChart3, RefreshCw, AlertTriangle, Calendar } from 'lucide-react';
import { reportsAPI } from '../api';

const groupByDate = (data) => {
  if (!data) return [];
  const rows = Array.isArray(data) ? data : [data];
  if (rows.length === 0) return [];

  const groups = rows.reduce((acc, row) => {
    const key = row.data_raportu || 'Bez daty';
    if (!acc[key]) acc[key] = [];
    acc[key].push(row);
    return acc;
  }, {});

  // Sortowanie dni od najnowszego do najstarszego
  return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a));
};

export default function ReportsPanel() {
  const [daily, setDaily] = useState(null);
  const [vat, setVat] = useState(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const loadReports = async (dateValue = selectedDate) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [dailyRes, vatRes] = await Promise.all([
        reportsAPI.getDaily(dateValue || undefined),
        reportsAPI.getVat(dateValue || undefined),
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
    loadReports(selectedDate);
  }, [selectedDate]);

  const renderGroupedTables = (data, emptyText, type) => {
    const grouped = groupByDate(data);
    if (grouped.length === 0) {
      return <p className="text-sm text-slate-400 py-4">{emptyText}</p>;
    }

    return (
      <div className="space-y-5">
        {grouped.map(([dateKey, rows]) => {
          const columns = Object.keys(rows[0]).filter((col) => col !== 'data_raportu');

          const dayVatSummary =
            type === 'vat'
              ? rows.reduce(
                  (acc, row) => ({
                    gross: acc.gross + Number(row.total_gross ?? 0),
                    net: acc.net + Number(row.total_net ?? 0),
                    tax: acc.tax + Number(row.total_vat ?? 0),
                  }),
                  { gross: 0, net: 0, tax: 0 }
                )
              : null;

          return (
            <div key={dateKey} className="border border-slate-200 rounded-lg overflow-hidden">
              <div className="bg-slate-100 px-4 py-2 border-b border-slate-200 flex items-center justify-between">
                <span className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-amber-600" />
                  Dzień: {dateKey}
                </span>
                <span className="text-xs text-slate-500">
                  Pozycji: {rows.length}
                </span>
              </div>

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

              {type === 'vat' && dayVatSummary && (
                <div className="bg-slate-50 border-t border-slate-200 px-4 py-3 flex flex-wrap items-center justify-end gap-6 text-sm">
                  <div>
                    <span className="text-xs uppercase font-semibold text-slate-500 mr-2">
                      Łączny utarg netto:
                    </span>
                    <span className="font-bold text-slate-800">
                      {dayVatSummary.net.toFixed(2)} zł
                    </span>
                  </div>
                  <div>
                    <span className="text-xs uppercase font-semibold text-slate-500 mr-2">
                      Suma podatku VAT:
                    </span>
                    <span className="font-bold text-amber-600">
                      {dayVatSummary.tax.toFixed(2)} zł
                    </span>
                  </div>
                  <div className="px-3 py-1 bg-emerald-100 border border-emerald-200 rounded-lg">
                    <span className="text-xs uppercase font-semibold text-emerald-800 mr-2">
                      Łączny utarg brutto:
                    </span>
                    <span className="font-extrabold text-emerald-700">
                      {dayVatSummary.gross.toFixed(2)} zł
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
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
            Zestawienie sprzedaży dobowej oraz rozliczenie stawek VAT z podziałem na dni.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:border-amber-500 bg-white"
            />
            {selectedDate && (
              <button
                onClick={() => setSelectedDate('')}
                className="px-3 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer transition"
              >
                Wszystkie dni
              </button>
            )}
          </div>

          <button
            onClick={() => loadReports(selectedDate)}
            disabled={loading}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-medium flex items-center gap-2 cursor-pointer transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Odśwież raporty
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
        <h3 className="text-lg font-bold text-slate-800">Raport dobowy sprzedaży</h3>
        {renderGroupedTables(daily, 'Brak danych dla raportu dobowego.', 'daily')}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
        <h3 className="text-lg font-bold text-slate-800">Raport fiskalny VAT</h3>
        {renderGroupedTables(vat, 'Brak danych dla raportu VAT.', 'vat')}
      </div>
    </div>
  );
}
