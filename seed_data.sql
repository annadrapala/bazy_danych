BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS first_name VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_name VARCHAR(100);

TRUNCATE TABLE payments, order_items, recipes, orders, menu_products,
               ingredient, cash_sessions, cash_register_details,
               cash_registers, users RESTART IDENTITY CASCADE;


INSERT INTO users (id, username, password, first_name, last_name, role, is_active, created_at, updated_at)
VALUES
    (1, 'admn01', 'admin123', 'Administrator', 'Systemu', 1, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (2, 'jkow01', 'kierownik123', 'Jan', 'Kowalski', 2, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (3, 'anow01', 'kasa123', 'Anna', 'Nowak', 3, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (4, 'pwis01', 'kasa123', 'Piotr', 'Wiśniewski', 3, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (5, 'kwoj01', 'kasa123', 'Kamil', 'Wójcik', 3, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (6, 'jkow02', 'kasa123', 'Jan', 'Kowalski', 3, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP), -- powtórzone imię i nazwisko
    (7, 'mzie01', 'kasa123', 'Magdalena', 'Zielińska', 3, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);


INSERT INTO cash_registers (id, register_name, is_active, created_at, updated_at)
VALUES
    (1, 'Kasa Główna 01', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (2, 'Kasa Główna 02', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (3, 'Kasa Drive-Thru', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (4, 'Kiosk Samoobsługowy 01', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO cash_register_details (cash_register_id, fiscal_printer_sn, ip_address, created_at, updated_at)
VALUES
    (1, 'FP90-2026-X11', '192.168.1.101', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (2, 'FP90-2026-X12', '192.168.1.102', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (3, 'FP90-2026-DT1', '192.168.1.103', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (4, 'FP90-2026-K01', '192.168.1.104', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO ingredient (id, name, stock_amount, unit, min_threshold, is_available, created_at, updated_at)
VALUES
    (1, 'Bułka maślana klasyczna', 300.000, 'szt', 40.000, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (2, 'Bułka Brioche sezam', 200.000, 'szt', 30.000, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (3, 'Kotlet wołowy 120g', 250.000, 'szt', 40.000, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (4, 'Kotlet drobiowy chrupiący', 180.000, 'szt', 30.000, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (5, 'Kotlet wege (soja/warzywa)', 80.000, 'szt', 15.000, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (6, 'Ser Cheddar', 500.000, 'plaster', 60.000, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (7, 'Boczek wędzony (bekon)', 400.000, 'plaster', 50.000, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (8, 'Sałata lodowa', 25.000, 'kg', 3.000, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (9, 'Pomidor świeży', 20.000, 'kg', 3.000, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (10, 'Ogórek piklowany', 15.000, 'kg', 2.500, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (11, 'Cebula prażona', 10.000, 'kg', 1.500, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (12, 'Sos Klasyczny Burger', 15.000, 'kg', 2.000, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (13, 'Sos Czosnkowy', 15.000, 'kg', 2.000, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (14, 'Sos BBQ Wędzony', 12.000, 'kg', 2.000, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (15, 'Frytki ziemniaczane 9mm', 150.000, 'kg', 25.000, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (16, 'Kawa ziarnista Arabica Espresso', 20.000, 'kg', 3.000, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (17, 'Mleko 3.2%', 60.000, 'l', 10.000, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (18, 'Syrop Cola Post-Mix', 40.000, 'l', 5.000, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (19, 'Syrop Cytrynowy (Sprite/Lemon)', 30.000, 'l', 5.000, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (20, 'Kubek papierowy 0.5l + słomka', 600.000, 'szt', 80.000, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO menu_products (id, name, category, base_price_net, vat_rate, is_available, created_at, updated_at)
VALUES
    (1, 'Cheeseburger Klasyczny', 'Burgery', 18.52, 8.00, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (2, 'Bacon Burger Supreme', 'Burgery', 24.07, 8.00, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (3, 'Crispy Chicken Burger', 'Burgery', 21.30, 8.00, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (4, 'Veggie Green Burger', 'Burgery', 20.37, 8.00, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (5, 'Frytki Małe (120g)', 'Dodatki', 7.41, 8.00, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (6, 'Frytki Duże (200g)', 'Dodatki', 10.19, 8.00, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (7, 'Kawa Caffe Latte', 'Napoje Gorące', 11.11, 8.00, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (8, 'Kawa Espresso Double', 'Napoje Gorące', 8.33, 8.00, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (9, 'Cola 0.5l', 'Napoje Zimne', 7.32, 23.00, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (10, 'Lemoniada Gazowana 0.5l', 'Napoje Zimne', 7.32, 23.00, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO recipes (ingredient_id, product_id, amount, created_at, updated_at) VALUES
    (1, 1, 1.000, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (3, 1, 1.000, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (6, 1, 2.000, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (10, 1, 0.020, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (12, 1, 0.025, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO recipes (ingredient_id, product_id, amount, created_at, updated_at) VALUES
    (2, 2, 1.000, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (3, 2, 1.000, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (6, 2, 2.000, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (7, 2, 3.000, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (8, 2, 0.020, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (14, 2, 0.030, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO recipes (ingredient_id, product_id, amount, created_at, updated_at) VALUES
    (2, 3, 1.000, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (4, 3, 1.000, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (8, 3, 0.025, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (9, 3, 0.030, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (13, 3, 0.025, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO recipes (ingredient_id, product_id, amount, created_at, updated_at) VALUES
    (1, 4, 1.000, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (5, 4, 1.000, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (8, 4, 0.025, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (9, 4, 0.030, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (13, 4, 0.025, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO recipes (ingredient_id, product_id, amount, created_at, updated_at) VALUES
    (15, 5, 0.150, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO recipes (ingredient_id, product_id, amount, created_at, updated_at) VALUES
    (15, 6, 0.250, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- 7. Kawa Caffe Latte (Produkt 7)
INSERT INTO recipes (ingredient_id, product_id, amount, created_at, updated_at) VALUES
    (16, 7, 0.018, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (17, 7, 0.200, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);


INSERT INTO recipes (ingredient_id, product_id, amount, created_at, updated_at) VALUES
    (16, 8, 0.018, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO recipes (ingredient_id, product_id, amount, created_at, updated_at) VALUES
    (18, 9, 0.050, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (20, 9, 1.000, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO recipes (ingredient_id, product_id, amount, created_at, updated_at) VALUES
    (19, 10, 0.050, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (20, 10, 1.000, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

SELECT setval('users_id_seq', (SELECT MAX(id) FROM users));
SELECT setval('cash_registers_id_seq', (SELECT MAX(id) FROM cash_registers));
SELECT setval('ingredient_id_seq', (SELECT MAX(id) FROM ingredient));
SELECT setval('menu_products_id_seq', (SELECT MAX(id) FROM menu_products));
SELECT setval('recipes_id_seq', (SELECT MAX(id) FROM recipes));

COMMIT;