# Fast Food POS System - Backend API

Backendowy system klasy Point of Sale (POS) przeznaczony do obsługi lokalu gastronomicznego typu Fast Food. Aplikacja realizuje zarządzanie zmianami kasowymi, rejestrację sprzedaży, rozchod magazynowy oraz generowanie raportów dobowych.

---

## Stos Technologiczny

* **Język programowania:** Python 3.14
* **Framework:** FastAPI
* **Baza danych:** PostgreSQL

---

## Architektura i Założenia

Model składa się z **10 tabel** zaprojektowanych z myślą o spójności finansowej i magazynowej:

1. **Separacja odpowiedzialności finansowej:** Zamówienia (`orders`) są powiazane bezpośrednio z aktywną sesją kasową (`cash_sessions`), a nie bezpośrednio z kontem użytkownika (`users`). Pozwala to rozliczyć gotówkę na konkretnym stanowisku w ramach jednej zmiany.
2. **Relacja 1:1 dla sprzętu fiskalnego:** Tabela `cash_registers` przechowuje dane logiczne stanowiska, natomiast tabela `cash_register_details` izoluje parametry techniczne (numer seryjny drukarki fiskalnej, adres IP).
3. **Snapshoty cenowe:** Tabela `order_items` utrwala historyczną cenę jednostkową netto (`unit_price_net`) oraz stawkę podatku (`vat_rate`) z momentu sprzedaży. Późniejsze zmiany cen w menu nie modyfikują historycznych paragonów ani raportów
4. **Transakcyjność i rozchód:** Rejestracja zamówienia (`POST /orders`) odbywa się w pojedynczej transakcji. System wylicza zapotrzebowanie na surowce na podstawie receptur (`recipes`), zakłada blokady na wiersze w tabeku `ingredient` (`SELECT ... FOR UPDATE`) i pomniejsza stany magazynowe. Brak któregokolwiek skłądnika skutkuje natychmiastowym wycofaniem całej transakcji (`ROLLBACK`).
5. **System ról pracowniczych:** Uprawnienia użytkowników (`users.role`) zapisywane są jako wartości całkowite:
    * '1' - Administrator
    * '2' - Kierownik
    * '3' - Kasjer

---
## Struktura projektu

```text
├── bazy_danych/
│   └── app/
│       ├── __init__.py
│       ├── database.py
│       ├── models.py
│       ├── schemas.py
│       ├── crud.py
│       └── main.py
├── .env
├── seed_data.sql
├── requirements.txt
└── README.md
```
---

## Instalacja i Uruchomienie

### 1. Wymagania wstępne
- Zainstalowany **Python 3.14**
- Uruchomiony **PostgreSQL** z utworzoną pustą bazą danych o nazwie `pos_system`

### 2. Utworzenie i aktywacja środowiska wirtualnego
W terminalu w głównym katalogu projektu (`bazy_danych`):

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

### 3. Instalacja zależności
```bash
pip install -r requirements.txt
```

### 4. Konfiguracja połączenia z bazą danych
W głównym folderze projektu utwórz plik `.env` i wpisz w nim adres połączenia ze swoją bazą PostgreSQL:

```env
DATABASE_URL=postgresql://postgres:twoje_haslo@localhost:5432/pos_system
```

### 5. Uruchomienie aplikacji
```bash
uvicorn app.main:app --reload
```
Przy pierwszm uruchomieniu aplikacja automatycznie utworzy w bazie wszystkie 10 tabel.

Dokumentacja interaktywna (Swagger) do testowania zapytsań dostępna jest w przeglądarce pod adresem:
`[http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)`

---

## Główne punkty końcowe API
| Kategoria | Metoda | Endpoint | Opis działania |
| :--- | :--- | :--- | :--- |
| **Pracownicy** | `POST` | `/auth/login` | Uwierzytelnia pracownika na podstawie loginu i hasła oraz weryfikuje status aktywności konta. |
| **Pracownicy** | `POST` | `/users` | Tworzy nowe konto pracownika z przypisaną rolą (`1` - Admin, `2` - Kierownik, `3` - Kasjer). |
| **Pracownicy** | `PATCH` | `/users/{user_id}/deactivate` | Deaktywuje konto pracownika bez fizycznego usuwania rekordu z bazy danych. |
| **Kasa** | `POST` | `/sessions/open` | Otwiera zmianę kasową dla wskazanego kasjera i stanowiska (blokuje otwarcie drugiej sesji na tej samej kasie). |
| **Kasa** | `POST` | `/sessions/{session_id}/close` | Zamyka aktywną sesję kasową i zapisuje końcowy stan gotówki w szufladzie. |
| **Menu** | `GET` | `/menu` | Pobiera listę aktywnych produktów z cenami netto i stawkami VAT. |
| **Menu** | `POST` | `/menu` | Dodaje nową pozycję do menu wraz z powiązanymi składnikami receptury (BOM). |
| **Menu** | `PATCH` | `/menu/{product_id}` | Aktualizuje cenę netto lub dostępność wybranego produktu w menu. |
| **Magazyn** | `GET` | `/ingredients` | Zwraca stany magazynowe wszystkich surowców wraz z flagą ostrzegawczą `is_low_stock` poniżej progu minimalnego. |
| **Magazyn** | `PATCH` | `/ingredients/{ingredient_id}/restock` | Przyjmuje dostawę surowca (operacja ograniczona wyłącznie dla Administratora lub Kierownika). |
| **Sprzedaż** | `POST` | `/orders` | Rejestruje zamówienie, nadaje numer dobowy (1–99), rozlicza płatność i atomowo zdejmuje surowce z magazynu (`FOR UPDATE`). |
| **Raporty** | `GET` | `/reports/daily` | Generuje raport dobowy zamkniętych sesji z podziałem na metody płatności (`CASH`, `CARD`, `BLIK`) oraz kalkulacją manka/superaty. |
| **Raporty** | `GET` | `/reports/vat` | Generuje dobowy raport fiskalny sprzedaży w rozbiciu na stawki podatku VAT (netto, kwota VAT, brutto). |
---

## Dane Startowe (Testowe)

Po zasileniu bazy skryptem inicjalizującym (`seed_data.sql`) w systemie dostępne są następujące rekordy bazowe do testowania:

### Konta pracowników (`users`)
Standard loginu: `[pierwsza litera imienia][3 litery nazwiska][numer]`.

| ID | Login (`username`) | Hasło | Imię i nazwisko | Rola (`role`) |
| :--- | :--- | :--- | :--- | :--- |
| `1` | `admn01` | `admin123` | Administrator Systemu | `1` (Administrator) |
| `2` | `jkow01` | `kierownik123` | Jan Kowalski | `2` (Kierownik) |
| `3` | `anow01` | `kasa123` | Anna Nowak | `3` (Kasjer) |
| `4` | `pwis01` | `kasa123` | Piotr Wiśniewski | `3` (Kasjer) |
| `5` | `kwoj01` | `kasa123` | Kamil Wójcik | `3` (Kasjer) |
| `6` | `jkow02` | `kasa123` | Jan Kowalski | `3` (Kasjer) |
| `7` | `mzie01` | `kasa123` | Magdalena Zielińska | `3` (Kasjer) |

### Stanowiska kasowe (`cash_registers & cash_register_details`)
| ID | Nazwa stanowiska | Numer seryjny drukarki fiskalnej | Adres IP |
| :--- | :--- | :--- | :--- |
| `1` | Kasa Główna 01 | `FP90-2026-X11` | `192.168.1.101` |
| `2` | Kasa Główna 02 | `FP90-2026-X12` | `192.168.1.102` |
| `3` | Kasa Drive-Thru | `FP90-2026-DT1` | `192.168.1.103` |
| `4` | Kiosk Samoobsługowy 01 | `FP90-2026-K01` | `192.168.1.104` |

### Pozycje w menu (`menu_products`)
| ID | Nazwa produktu | Kategoria | Cena netto | Stawka VAT | Cena brutto |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `1` | Cheeseburger Klasyczny | Burgery | `18.52 PLN` | `8%` | `20.00 PLN` |
| `2` | Bacon Burger Supreme | Burgery | `24.07 PLN` | `8%` | `26.00 PLN` |
| `3` | Crispy Chicken Burger | Burgery | `21.30 PLN` | `8%` | `23.00 PLN` |
| `4` | Veggie Green Burger | Burgery | `20.37 PLN` | `8%` | `22.00 PLN` |
| `5` | Frytki Małe (120g) | Dodatki | `7.41 PLN` | `8%` | `8.00 PLN` |
| `6` | Frytki Duże (200g) | Dodatki | `10.19 PLN` | `8%` | `11.01 PLN` |
| `7` | Kawa Caffe Latte | Napoje Gorące | `11.11 PLN` | `8%` | `12.00 PLN` |
| `8` | Kawa Espresso Double | Napoje Gorące | `8.33 PLN` | `8%` | `9.00 PLN` |
| `9` | Cola 0.5l | Napoje Zimne | `7.32 PLN` | `23%` | `9.00 PLN` |
| `10` | Lemoniada Gazowana 0.5l | Napoje Zimne | `7.32 PLN` | `23%` | `9.00 PLN` |

### Przykładowe zapytania (Swagger)

1. **Otwarcie zmiany kasowej (`POST /sessions/open`)** - kasjerka Anna Nowak (`user_id: 3`) na Kasie Głównej 01 (`cash_register_id: 1`):
```json
{
  "cash_register_id": 1,
  "user_id": 3,
  "opening_balance": 200.00
}
```
2. **Rejestracja zamówienia (`POST /orders`)** - 1x Cheeseburger Klasyczny + 1x Cola 0.5l:
```json
{
  "session_id": 1,
  "items": [
    { "product_id": 1, "quantity": 1 },
    { "product_id": 9, "quantity": 1 }
  ],
  "payment": {
    "method": "CASH",
    "amount": 29.01,
    "cash_tendered": 50.00
  }
}
```
3. **Zamknięcie zmiany (`POST /sessions/1/close`)** - stan początkowy `200.00 PLN` + utarg gotówkowy `29.00 PLN` :
```json
{
  "closing_balance": 229.01
}
```

4. **Przyjęcie dostawy na magazyn (`PATCH /ingredients/1/restock`)** - operacja dostępna wyłącznie dla Kierownika (`user_id: 2`) lub Administratora (`user_id: 1`):
```json
{
  "manager_user_id": 2,
  "added_amount": 50.000
}
```