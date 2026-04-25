-- Security hardening: never persist CVV
ALTER TABLE saved_cards
    DROP COLUMN IF EXISTS cvv;
