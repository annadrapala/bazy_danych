import { useState, useEffect } from 'react';
import {
  UtensilsCrossed,
  Save,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { menuAPI, warehouseAPI } from '../api';

const getVatPercent = (product) => {
  const raw = Number(product.vat_rate ?? 8);
  return raw > 0 && raw < 1 ? raw * 100 : raw;
};

function IngredientSearchSelect({ ingredients, value, onChange }) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const selectedIng = ingredients.find((i) => i.id === Number(value));
  const filtered = ingredients.filter((ing) =>
    ing.name.toLowerCase().includes(query.toLowerCase())
  );

  const handleSelect = (ing) => {
    onChange(ing.id);
    setQuery('');
    setIsOpen(false);
  };

  return (
    <div className="relative flex-1 min-w-[200px]">
      <input
        type="text"
        value={
          isOpen
            ? query
            : selectedIng
            ? `${selectedIng.name} (stan: ${Number(selectedIng.stock_amount ?? 0).toFixed(2)} ${selectedIng.unit})`
            : ''
        }
        onFocus={() => {
          setQuery('');
          setIsOpen(true);
        }}
        onBlur={() => {
          setTimeout(() => setIsOpen(false), 150);
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          setIsOpen(true);
        }}
        placeholder="Wyszukaj składnik..."
        className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white outline-none focus:border-amber-500"
      />

      {isOpen && (
        <ul className="absolute z-50 left-0 right-0 bottom-full mb-1 max-h-48 overflow-y-auto bg-white border border-slate-200 rounded-lg shadow-lg divide-y divide-slate-100 text-sm">
          {filtered.length === 0 ? (
            <li className="px-3 py-2 text-slate-400 text-xs">
              Brak pasujących składników
            </li>
          ) : (
            filtered.map((ing) => (
              <li
                key={ing.id}
                onMouseDown={() => handleSelect(ing)}
                className={`px-3 py-2 cursor-pointer flex items-center justify-between hover:bg-amber-50 ${
                  ing.id === Number(value) ? 'bg-amber-50/70 font-semibold' : ''
                }`}
              >
                <span className="text-slate-800">{ing.name}</span>
                <span className="text-xs text-slate-400">
                  {Number(ing.stock_amount ?? 0).toFixed(2)} {ing.unit}
                </span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

export default function MenuPanel() {
  const [menu, setMenu] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [editingPrices, setEditingPrices] = useState({});

  // Modal dodawania nowego produktu
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newProduct, setNewProduct] = useState({
    name: '',
    category: '',
    base_price_net: '',
    vat_rate: 8,
  });
  const [recipes, setRecipes] = useState([]);

  // Modal edycji receptury istniejącego produktu
  const [editingRecipeProduct, setEditingRecipeProduct] = useState(null);
  const [editRecipes, setEditRecipes] = useState([]);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [statusMsg, setStatusMsg] = useState(null);

  const loadData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [menuRes, ingRes] = await Promise.all([
        menuAPI.getAll(),
        warehouseAPI.getIngredients(),
      ]);
      setMenu(menuRes.data);
      setIngredients(ingRes.data);
      const prices = {};
      menuRes.data.forEach((p) => {
        prices[p.id] = Number(p.base_price_net ?? 0).toFixed(2);
      });
      setEditingPrices(prices);
    } catch {
      setErrorMsg('Nie udało się pobrać listy produktów lub składników z serwera.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const closeCreateModal = () => {
    setIsModalOpen(false);
    setNewProduct({ name: '', category: '', base_price_net: '', vat_rate: 8 });
    setRecipes([]);
  };

  // --- TWORZENIE NOWEGO PRODUKTU ---
  const addRecipeRow = () => {
    if (ingredients.length === 0) return;
    setRecipes((prev) => [
      ...prev,
      { ingredient_id: ingredients[0].id, amount: '1' },
    ]);
  };

  const updateRecipeRow = (index, field, value) => {
    setRecipes((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  };

  const removeRecipeRow = (index) => {
    setRecipes((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    const net = parseFloat(newProduct.base_price_net);
    if (!newProduct.name.trim() || !newProduct.category.trim() || isNaN(net) || net <= 0) {
      setErrorMsg('Uzupełnij nazwę, kategorię i poprawną cenę netto (> 0).');
      return;
    }

    const formattedRecipes = recipes.map((r) => ({
      ingredient_id: Number(r.ingredient_id),
      amount: parseFloat(r.amount),
    }));

    if (formattedRecipes.some((r) => isNaN(r.amount) || r.amount <= 0)) {
      setErrorMsg('Każdy składnik w recepturze musi mieć ilość większą od 0.');
      return;
    }

    try {
      await menuAPI.create({
        name: newProduct.name.trim(),
        category: newProduct.category.trim(),
        base_price_net: net,
        vat_rate: Number(newProduct.vat_rate),
        recipes: formattedRecipes,
      });
      setStatusMsg(
        `Dodano produkt "${newProduct.name.trim()}" z recepturą (${formattedRecipes.length} składn.).`
      );
      closeCreateModal();
      loadData();
    } catch (err) {
      const detail = err.response?.data?.detail;
      if (Array.isArray(detail)) {
        setErrorMsg(detail.map((d) => `${d.loc?.slice(1).join('.')}: ${d.msg}`).join(' | '));
      } else {
        setErrorMsg(
          typeof detail === 'string'
            ? detail
            : 'Nie udało się dodać produktu do menu (sprawdź schemat w /docs).'
        );
      }
    }
  };

  // --- EDYCJA RECEPTURY ISTNIEJĄCEGO PRODUKTU ---
  const openEditRecipeModal = async (product) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setEditingRecipeProduct(product);
    try {
      const res = await menuAPI.getRecipes(product.id);
      setEditRecipes(
        res.data.map((r) => ({
          ingredient_id: r.ingredient_id,
          amount: String(r.amount),
        }))
      );
    } catch {
      setErrorMsg('Nie udało się pobrać receptury produktu.');
      setEditingRecipeProduct(null);
    }
  };

  const handleSaveRecipes = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const formatted = editRecipes.map((r) => ({
      ingredient_id: Number(r.ingredient_id),
      amount: parseFloat(r.amount),
    }));

    if (formatted.some((r) => isNaN(r.amount) || r.amount <= 0)) {
      setErrorMsg('Każdy składnik musi mieć ilość większą od 0.');
      return;
    }

    try {
      await menuAPI.updateRecipes(editingRecipeProduct.id, formatted);
      setStatusMsg(`Zaktualizowano recepturę dla "${editingRecipeProduct.name}".`);
      setEditingRecipeProduct(null);
      setEditRecipes([]);
    } catch (err) {
      const detail = err.response?.data?.detail;
      if (Array.isArray(detail)) {
        setErrorMsg(detail.map((d) => `${d.loc?.slice(1).join('.')}: ${d.msg}`).join(' | '));
      } else {
        setErrorMsg(typeof detail === 'string' ? detail : 'Błąd zapisu receptury.');
      }
    }
  };

  // --- EDYCJA CENY I DOSTĘPNOŚCI ---
  const handleSavePrice = async (product) => {
    setErrorMsg(null);
    setStatusMsg(null);
    const newNet = parseFloat(editingPrices[product.id]);
    if (isNaN(newNet) || newNet <= 0) {
      setErrorMsg('Cena netto musi być liczbą większą od 0.');
      return;
    }

    try {
      await menuAPI.update(product.id, { base_price_net: newNet });
      setStatusMsg(`Zaktualizowano cenę netto dla "${product.name}" na ${newNet.toFixed(2)} zł.`);
      loadData();
    } catch (err) {
      const detail = err.response?.data?.detail;
      setErrorMsg(typeof detail === 'string' ? detail : 'Nie udało się zaktualizować produktu.');
    }
  };

  const handleToggleAvailability = async (product) => {
    setErrorMsg(null);
    setStatusMsg(null);
    const nextState = !(product.is_available !== false);
    try {
      await menuAPI.update(product.id, { is_available: nextState });
      setStatusMsg(
        `Produkt "${product.name}" jest teraz ${nextState ? 'dostępny' : 'wycofany z kasy'}.`
      );
      loadData();
    } catch (err) {
      const detail = err.response?.data?.detail;
      setErrorMsg(typeof detail === 'string' ? detail : 'Błąd zmiany dostępności.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <UtensilsCrossed className="w-5 h-5 text-amber-500" />
            Zarządzanie Menu i Recepturami
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Dodawanie produktów wraz z recepturą (BOM), edycja cen netto oraz dostępności na kasie POS.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setErrorMsg(null);
              setIsModalOpen(true);
            }}
            className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-lg text-sm font-semibold flex items-center gap-2 cursor-pointer transition"
          >
            <Plus className="w-4 h-4" />
            Dodaj produkt
          </button>
          <button
            onClick={loadData}
            disabled={loading}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-medium flex items-center gap-2 cursor-pointer transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Odśwież
          </button>
        </div>
      </div>

      {errorMsg && !isModalOpen && !editingRecipeProduct && (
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

      {/* Tabela produktów */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-xs">
            <tr>
              <th className="py-3 px-4">ID</th>
              <th className="py-3 px-4">Produkt</th>
              <th className="py-3 px-4">Kategoria</th>
              <th className="py-3 px-4">VAT</th>
              <th className="py-3 px-4">Cena netto (zł)</th>
              <th className="py-3 px-4">Cena brutto (zł)</th>
              <th className="py-3 px-4">Akcje</th>
              <th className="py-3 px-4">Dostępność</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {menu.map((product) => {
              const vat = getVatPercent(product);
              const netVal = parseFloat(editingPrices[product.id] ?? product.base_price_net ?? 0);
              const grossVal = isNaN(netVal) ? 0 : netVal * (1 + vat / 100);
              const available = product.is_available !== false;

              return (
                <tr key={product.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 text-slate-400 font-mono">#{product.id}</td>
                  <td className="py-3 px-4 font-semibold text-slate-800">{product.name}</td>
                  <td className="py-3 px-4 text-slate-500">{product.category || 'Inne'}</td>
                  <td className="py-3 px-4 text-slate-600">{vat}%</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={editingPrices[product.id] ?? ''}
                        onChange={(e) =>
                          setEditingPrices((prev) => ({ ...prev, [product.id]: e.target.value }))
                        }
                        className="w-24 px-2 py-1 border border-slate-300 rounded-lg text-sm outline-none focus:border-amber-500"
                      />
                      <button
                        onClick={() => handleSavePrice(product)}
                        title="Zapisz cenę netto"
                        className="p-1.5 bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-white rounded-lg cursor-pointer transition"
                      >
                        <Save className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-bold text-amber-600">{grossVal.toFixed(2)} zł</td>
                  <td className="py-3 px-4">
                    <button
                      onClick={() => openEditRecipeModal(product)}
                      className="px-3 py-1 bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-800 rounded-lg text-xs font-semibold cursor-pointer transition"
                    >
                      Edytuj
                    </button>
                  </td>
                  <td className="py-3 px-4">
                    <button
                      onClick={() => handleToggleAvailability(product)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition ${
                        available
                          ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                          : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                      }`}
                    >
                      {available ? 'Dostępny' : 'Wycofany'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Modal 1: Dodawanie nowego produktu */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={closeCreateModal}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Nowy produkt w menu</h3>
              <button
                type="button"
                onClick={closeCreateModal}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleCreateProduct}
              className="p-6 space-y-5 max-h-[80vh] overflow-y-auto"
            >
              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Nazwa produktu
                  </label>
                  <input
                    type="text"
                    required
                    value={newProduct.name}
                    onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                    placeholder="np. Burger Classic"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Kategoria
                  </label>
                  <input
                    type="text"
                    required
                    value={newProduct.category}
                    onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
                    placeholder="np. Burgery"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Cena netto (zł)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={newProduct.base_price_net}
                    onChange={(e) =>
                      setNewProduct({ ...newProduct, base_price_net: e.target.value })
                    }
                    placeholder="18.00"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Stawka VAT (%)
                  </label>
                  <select
                    value={newProduct.vat_rate}
                    onChange={(e) => setNewProduct({ ...newProduct, vat_rate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:border-amber-500 bg-white"
                  >
                    <option value={8}>8%</option>
                    <option value={23}>23%</option>
                    <option value={5}>5%</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Receptura / Składniki z magazynu ({recipes.length})
                  </span>
                  <button
                    type="button"
                    onClick={addRecipeRow}
                    disabled={ingredients.length === 0}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer transition disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Dodaj składnik
                  </button>
                </div>

                {recipes.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Brak przypisanych składników (kliknij „Dodaj składnik”, aby zdefiniować recepturę).
                  </p>
                ) : (
                  <div className="space-y-2">
                    {recipes.map((row, idx) => {
                      const selectedIng = ingredients.find(
                        (i) => i.id === Number(row.ingredient_id)
                      );
                      return (
                        <div key={idx} className="flex flex-wrap items-center gap-2">
                          <IngredientSearchSelect
                            ingredients={ingredients}
                            value={row.ingredient_id}
                            onChange={(id) => updateRecipeRow(idx, 'ingredient_id', id)}
                          />
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              step="0.01"
                              min="0.01"
                              required
                              value={row.amount}
                              onChange={(e) => updateRecipeRow(idx, 'amount', e.target.value)}
                              className="w-24 px-2 py-1.5 border border-slate-300 rounded-lg text-sm outline-none focus:border-amber-500"
                            />
                            <span className="text-xs text-slate-500 w-10">
                              {selectedIng?.unit ?? 'szt.'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeRecipeRow(idx)}
                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer transition"
                            title="Usuń składnik"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeCreateModal}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-lg text-sm cursor-pointer transition"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold rounded-lg text-sm cursor-pointer transition"
                >
                  Zapisz produkt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Edycja receptury istniejącego produktu */}
      {editingRecipeProduct && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setEditingRecipeProduct(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Receptura: {editingRecipeProduct.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingRecipeProduct(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRecipes} className="p-6 space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Składniki ({editRecipes.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (ingredients.length === 0) return;
                    setEditRecipes((prev) => [
                      ...prev,
                      { ingredient_id: ingredients[0].id, amount: '1' },
                    ]);
                  }}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Dodaj składnik
                </button>
              </div>

              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {editRecipes.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Brak przypisanych składników.
                  </p>
                ) : (
                  editRecipes.map((row, idx) => {
                    const selectedIng = ingredients.find(
                      (i) => i.id === Number(row.ingredient_id)
                    );
                    return (
                      <div key={idx} className="flex flex-wrap items-center gap-2">
                        <IngredientSearchSelect
                          ingredients={ingredients}
                          value={row.ingredient_id}
                          onChange={(id) =>
                            setEditRecipes((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, ingredient_id: id } : r))
                            )
                          }
                        />
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            required
                            value={row.amount}
                            onChange={(e) =>
                              setEditRecipes((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, amount: e.target.value } : r))
                              )
                            }
                            className="w-24 px-2 py-1.5 border border-slate-300 rounded-lg text-sm outline-none focus:border-amber-500"
                          />
                          <span className="text-xs text-slate-500 w-10">
                            {selectedIng?.unit ?? 'szt.'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setEditRecipes((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingRecipeProduct(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-lg text-sm cursor-pointer transition"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold rounded-lg text-sm cursor-pointer transition"
                >
                  Zapisz recepturę
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
