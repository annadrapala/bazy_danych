import { useState, useEffect, useMemo } from 'react';
import {
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  CreditCard,
  Banknote,
  Smartphone,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Unlock,
} from 'lucide-react';
import { menuAPI, sessionAPI, orderAPI } from '../api';
const getVatPercent = (product) => {
  const raw = Number(product.vat_rate ?? 8);
  return raw > 0 && raw < 1 ? raw * 100 : raw;
};

const getNetPrice = (product) => Number(product.base_price_net ?? 0);

const getGrossPrice = (product) => {
  const net = getNetPrice(product);
  const vatRate = getVatPercent(product) / 100;
  return net * (1 + vatRate);
};

export default function PosPanel({ user }) {
  const [menu, setMenu] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('Wszystkie');
  const [cart, setCart] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('CARD');
  const [cashReceived, setCashReceived] = useState('');

//stan zmiany kasowej
  const [session, setSession] = useState(() => {
    const saved = localStorage.getItem(`pos_session_${user.id}`);
    return saved ? JSON.parse(saved) : null;
  });
  const [cashRegisterId, setCashRegisterId] = useState(1);
  const [openingBalance, setOpeningBalance] = useState('200.00');
  const [closingBalance, setClosingBalance] = useState('');

// paragon, inf zwrotna
  const [statusMsg, setStatusMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [lastOrder, setLastOrder] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadMenu = async () => {
    try {
      const res = await menuAPI.getAll();
      setMenu(res.data.filter((item) => item.is_available !== false));
    } catch {
      setErrorMsg('Nie udało się pobrać menu z serwera.');
    }
  };

  useEffect(() => {
    loadMenu();
  }, []);

 const categories = useMemo(() => {
    const unique = new Set(menu.map((m) => m.category || 'Inne'));
    return ['Wszystkie', ...Array.from(unique)];
  }, [menu]);

  const filteredMenu = useMemo(() => {
    if (selectedCategory === 'Wszystkie') return menu;
    return menu.filter((m) => (m.category || 'Inne') === selectedCategory);
  }, [menu, selectedCategory]);

  // koszyk
  const addToCart = (product) => {
    setErrorMsg(null);
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateQuantity = (productId, delta) => {
    setCart((prev) =>
      prev
        .map((i) => (i.product.id === productId ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  };

const totalNetto = useMemo(
    () => cart.reduce((sum, item) => sum + getNetPrice(item.product) * item.quantity, 0),
    [cart]
  );

  const totalBrutto = useMemo(
  () =>
    Number(
      cart
        .reduce((sum, item) => sum + getGrossPrice(item.product) * item.quantity, 0)
        .toFixed(2)
    ),
  [cart]
);

const totalVat = Number((totalBrutto - totalNetto).toFixed(2));

const cashNum = Number(parseFloat(cashReceived || '0').toFixed(2));
const changeAmount =
  paymentMethod === 'CASH' && !isNaN(cashNum)
    ? Number((cashNum - totalBrutto).toFixed(2))
    : 0;
const isCashInsufficient =
  paymentMethod === 'CASH' && (cashReceived === '' || isNaN(cashNum) || cashNum < totalBrutto);

  // zmiana kasowa
  const handleOpenSession = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    const val = parseFloat(openingBalance);
    if (isNaN(val) || val < 0) {
      setErrorMsg('Stan początkowy kasy musi być liczbą nieujemną.');
      return;
    }
    try {
      const res = await sessionAPI.open(Number(cashRegisterId), user.id, val);
      setSession(res.data);
      localStorage.setItem(`pos_session_${user.id}`, JSON.stringify(res.data));
      setStatusMsg(`Otwarto zmianę kasową #${res.data.id} (kasa ${cashRegisterId}).`);
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || 'Nie udało się otworzyć zmiany kasowej.');
    }
  };

  const handleCloseSession = async () => {
    if (!session) return;
    const val = parseFloat(closingBalance);
    if (isNaN(val) || val < 0) {
      setErrorMsg('Podaj poprawny stan końcowy gotówki w szufladzie.');
      return;
    }
    try {
      const res = await sessionAPI.close(session.id, val);
      const expected = Number(res.data?.expected_cash ?? 0);
const diff = Number(res.data?.difference ?? 0);
      setStatusMsg(
  `Zamknięto zmianę #${session.id}. Oczekiwane saldo: ${expected.toFixed(2)} zł, różnica: ${diff.toFixed(2)} zł.`
);
      setSession(null);
      setClosingBalance('');
      localStorage.removeItem(`pos_session_${user.id}`);
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || 'Błąd podczas zamykania zmiany.');
    }
  };

  // skladanie zamowienia
  const handleSubmitOrder = async () => {
    if (!session) {
      setErrorMsg('Zmiana kasowa nieotwarta - Otwórz zmianę kasową.');
      return;
    }
    if (cart.length === 0) return;
    if (isCashInsufficient) {
      setErrorMsg('Wręczona kwota gotówki jest mniejsza niż wartość zamówienia.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const payload = {
        session_id: session.id,
        items: cart.map((i) => ({
          product_id: i.product.id,
          quantity: i.quantity,
        })),
        payment: {
          method: paymentMethod,
          amount: Number(totalBrutto.toFixed(2)),
          cash_tendered: paymentMethod === 'CASH' ? Number(cashNum.toFixed(2)) : Number(totalBrutto.toFixed(2)),
        },
      };

      const res = await orderAPI.create(payload);
      setLastOrder({
        orderNumber: res.data.pickup_number ?? res.data.id,
        total: totalBrutto,
        change: paymentMethod === 'CASH' ? changeAmount : 0,
        method: paymentMethod,
      });
      setCart([]);
      setCashReceived('');
      loadMenu();
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || 'Błąd podczas zatwierdzania zamówienia.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Pasek statusu zmiany kasowej */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
        {!session ? (
          <form onSubmit={handleOpenSession} className="flex flex-wrap items-center gap-3 w-full">
            <div className="flex items-center gap-2 text-amber-700 font-semibold text-sm mr-2">
              <Lock className="w-4 h-4" />
              Brak otwartej zmiany kasowej
            </div>
            <div className="flex items-center gap-2 text-sm">
              <label className="text-slate-600">Kasa ID:</label>
              <input
                type="number"
                min="1"
                value={cashRegisterId}
                onChange={(e) => setCashRegisterId(e.target.value)}
                className="w-16 px-2 py-1.5 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div className="flex items-center gap-2 text-sm">
              <label className="text-slate-600">Stan początkowy (zł):</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
                className="w-28 px-2 py-1.5 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <button
              type="submit"
              className="ml-auto px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg text-sm cursor-pointer transition"
            >
              Otwórz zmianę
            </button>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 w-full">
            <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
              <Unlock className="w-4 h-4" />
              Zmiana aktywna #{session.id} (Kasa #{session.cash_register_id ?? cashRegisterId})
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="Gotówka w kasie (zł)"
                value={closingBalance}
                onChange={(e) => setClosingBalance(e.target.value)}
                className="w-44 px-3 py-1.5 border border-slate-300 rounded-lg text-sm"
              />
              <button
                onClick={handleCloseSession}
                className="px-4 py-1.5 bg-slate-800 hover:bg-red-600 text-white font-medium rounded-lg text-sm cursor-pointer transition"
              >
                Zamknij zmianę
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Komunikaty */}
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
      {lastOrder && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-amber-700">
              Zamówienie przyjęte
            </div>
            <div className="text-2xl font-extrabold text-slate-900">
              Numer zamówienia: <span className="text-amber-600">#{lastOrder.orderNumber}</span>
            </div>
            <div className="text-sm text-slate-700">
              Kwota: <strong>{lastOrder.total.toFixed(2)} zł</strong> ({lastOrder.method})
              {lastOrder.method === 'CASH' && (
                <>
                  {' '}
                  • Reszta do wydania: <strong>{lastOrder.change.toFixed(2)} zł</strong>
                </>
              )}
            </div>
          </div>
          <button
            onClick={() => setLastOrder(null)}
            className="text-xs font-medium text-amber-800 underline cursor-pointer"
          >
            Zamknij
          </button>
        </div>
      )}

      {/* Główna siatka POS: lewo = menu, prawo = koszyk */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Menu */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {filteredMenu.map((product) => (
              <button
                key={product.id}
                onClick={() => addToCart(product)}
                className="bg-white border border-slate-200 hover:border-amber-500 hover:shadow-md rounded-xl p-4 text-left transition flex flex-col justify-between min-h-[120px] cursor-pointer active:scale-[0.98]"
              >
                <div>
                 <span className="text-[11px] font-medium text-slate-400 uppercase">
  {product.category || 'Inne'}
</span>
                  <h3 className="font-bold text-slate-800 mt-1 leading-tight">{product.name}</h3>
                </div>
                <div className="flex items-end justify-between mt-3">
                  <span className="text-lg font-extrabold text-amber-600">
                     {getGrossPrice(product).toFixed(2)} zł
                  </span>
                  <span className="text-xs text-slate-400">VAT {getVatPercent(product)}%</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Koszyk */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col h-fit sticky top-4">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-bold text-slate-800 flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-amber-500" />
              Koszyk zamówienia
            </h2>
            {cart.length > 0 && (
              <button
                onClick={() => setCart([])}
                className="text-xs text-red-600 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Wyczyść
              </button>
            )}
          </div>

          <div className="p-4 space-y-3 max-h-80 overflow-y-auto">
            {cart.length === 0 ? (
              <p className="text-center text-sm text-slate-400 py-8">
                Kliknij produkt po lewej stronie, aby dodać go do koszyka.
              </p>
            ) : (
              cart.map(({ product, quantity }) => (
                <div
                  key={product.id}
                  className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 last:border-0"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-slate-800 truncate">
                      {product.name}
                    </div>
                    <div className="text-xs text-slate-500">
                       {getGrossPrice(product).toFixed(2)} zł × {quantity} ={' '}
                        <strong>{(getGrossPrice(product) * quantity).toFixed(2)} zł</strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => updateQuantity(product.id, -1)}
                      className="w-7 h-7 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center text-sm font-bold">{quantity}</span>
                    <button
                      onClick={() => updateQuantity(product.id, 1)}
                      className="w-7 h-7 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Podsumowanie i płatność */}
          <div className="p-4 border-t border-slate-100 bg-slate-50 rounded-b-xl space-y-4">
            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-slate-500">
                <span>Netto</span>
                <span>{totalNetto.toFixed(2)} zł</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>VAT</span>
                <span>{totalVat.toFixed(2)} zł</span>
              </div>
              <div className="flex justify-between text-lg font-extrabold text-slate-900 pt-1 border-t border-slate-200">
                <span>Do zapłaty</span>
                <span>{totalBrutto.toFixed(2)} zł</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'CASH', label: 'Gotówka', icon: Banknote },
                { id: 'CARD', label: 'Karta', icon: CreditCard },
                { id: 'BLIK', label: 'BLIK', icon: Smartphone },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPaymentMethod(id)}
                  className={`py-2 rounded-lg text-xs font-semibold flex flex-col items-center gap-1 border transition cursor-pointer ${
                    paymentMethod === id
                      ? 'bg-amber-500 text-slate-950 border-amber-500'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </button>
              ))}
            </div>

            {paymentMethod === 'CASH' && (
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-600">
                  Otrzymana gotówka (zł)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                  placeholder={totalBrutto > 0 ? totalBrutto.toFixed(2) : '0.00'}
                  className={`w-full px-3 py-2 border rounded-lg text-sm outline-none ${
                    cashReceived && isCashInsufficient
                      ? 'border-red-400 bg-red-50'
                      : 'border-slate-300 bg-white'
                  }`}
                />
                {cashReceived && !isNaN(cashNum) && (
                  <div
                    className={`text-xs font-semibold ${
                      isCashInsufficient ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {isCashInsufficient
                      ? `Brakuje ${(totalBrutto - cashNum).toFixed(2)} zł`
                      : `Reszta do wydania: ${changeAmount.toFixed(2)} zł`}
                  </div>
                )}
              </div>
            )}

            <button
              onClick={handleSubmitOrder}
              disabled={loading || !session || cart.length === 0 || isCashInsufficient}
              className="w-full py-3 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {loading ? 'Przetwarzanie...' : 'Zatwierdź i wydaj paragon'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
