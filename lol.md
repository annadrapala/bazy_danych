---

## Dane Startowe (Środowisko Testowe)

Po zasileniu bazy skryptem inicjalizującym (`seed_data.sql`) w systemie dostępne są następujące rekordy bazowe do testowania przepływów w Swagger UI:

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

### Stanowiska kasowe (`cash_registers` & `cash_register_details`)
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

### Przykładowa ścieżka testowa (Swagger UI)

1. **Otwarcie zmiany kasowej (`POST /sessions/open`)** — kasjerka Anna Nowak (`user_id: 3`) na Kasie Głównej 01 (`cash_register_id: 1`):
```json
{
  "cash_register_id": 1,
  "user_id": 3,
  "opening_balance": 200.00
}
```

2. **Rejestracja zamówienia (`POST /orders`)** — 1x Cheeseburger Klasyczny (`20.00 PLN`) + 1x Cola 0.5l (`9.00 PLN`) = `29.00 PLN` brutto:
```json
{
  "session_id": 1,
  "items": [
    { "product_id": 1, "quantity": 1 },
    { "product_id": 9, "quantity": 1 }
  ],
  "payment": {
    "method": "CASH",
    "amount": 29.00,
    "cash_tendered": 50.00
  }
}
```

3. **Zamknięcie zmiany (`POST /sessions/1/close`)** — stan początkowy `200.00 PLN` + utarg gotówkowy `29.00 PLN`:
```json
{
  "closing_balance": 229.00
}
```