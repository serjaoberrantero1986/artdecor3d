-- Migração aditiva. Aplicar em transação pelo titular, nunca pelo aplicativo.
-- Sem backfill: pedidos históricos precisam de conciliação individual.
CREATE TABLE ad_order_accounts (
 order_id uuid PRIMARY KEY REFERENCES ad_orders(id),
 total bigint NOT NULL CHECK(total BETWEEN 1 AND 999999999999),
 cost bigint CHECK(cost>=0),
 due date,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 actor uuid NOT NULL, responsible text NOT NULL
);
CREATE TABLE ad_order_receipts (
 id uuid PRIMARY KEY,
 order_id uuid NOT NULL REFERENCES ad_orders(id),
 amount bigint NOT NULL CHECK(amount<>0 AND amount BETWEEN -999999999999 AND 999999999999),
 method text NOT NULL CHECK(method IN ('dinheiro','pix','debito','credito')),
 reference text NOT NULL DEFAULT '' CHECK(length(reference)<=120),
 reason text NOT NULL DEFAULT '' CHECK(length(reason)<=200 AND (amount>0 OR length(trim(reason))>0)),
 received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 actor uuid NOT NULL, responsible text NOT NULL
);
CREATE INDEX ad_order_receipts_order ON ad_order_receipts(order_id);
CREATE INDEX ad_order_receipts_date ON ad_order_receipts(received_at);

CREATE TABLE ad_order_returns (
 order_id uuid PRIMARY KEY REFERENCES ad_order_accounts(order_id),
 reason text NOT NULL CHECK(length(trim(reason)) BETWEEN 1 AND 200),
 actor uuid NOT NULL, responsible text NOT NULL,
 returned_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE ad_order_terms (
 order_id uuid PRIMARY KEY REFERENCES ad_orders(id),
 installments jsonb NOT NULL CHECK(jsonb_typeof(installments)='array' AND jsonb_array_length(installments) BETWEEN 1 AND 24),
 actor uuid NOT NULL, responsible text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE ad_order_reconciliation (
 receipt_id uuid PRIMARY KEY REFERENCES ad_order_receipts(id),
 reference text NOT NULL CHECK(length(trim(reference)) BETWEEN 1 AND 120),
 actor uuid NOT NULL, responsible text NOT NULL,
 checked_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- Proteções adicionais no banco para manter o vínculo e o limite de recebimentos.
CREATE FUNCTION ad_check_order_account() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM ad_orders WHERE id=NEW.order_id AND status='completed' AND total_cents=NEW.total) THEN
  RAISE EXCEPTION 'Pedido não concluído ou total divergente' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER ad_order_account_check BEFORE INSERT ON ad_order_accounts
 FOR EACH ROW EXECUTE FUNCTION ad_check_order_account();
CREATE FUNCTION ad_check_order_receipt() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE expected bigint; paid numeric; stage text;
BEGIN
 SELECT total_cents,status INTO expected,stage FROM ad_orders WHERE id=NEW.order_id FOR UPDATE;
 IF expected IS NULL OR (stage='completed' AND NOT EXISTS (SELECT 1 FROM ad_order_accounts WHERE order_id=NEW.order_id)) THEN
  RAISE EXCEPTION 'Pedido inexistente ou legado sem vínculo' USING ERRCODE='23514';
 END IF;
 IF NEW.amount>0 AND (stage NOT IN ('confirmed','preparing','ready','completed') OR EXISTS (SELECT 1 FROM ad_order_returns WHERE order_id=NEW.order_id)) THEN
  RAISE EXCEPTION 'Pedido não admite recebimentos' USING ERRCODE='23514';
 END IF;
 SELECT coalesce(sum(amount),0) INTO paid FROM ad_order_receipts WHERE order_id=NEW.order_id;
 IF paid+NEW.amount>expected OR paid+NEW.amount<0 THEN
  RAISE EXCEPTION 'Movimento acima do saldo' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER ad_order_receipt_check BEFORE INSERT ON ad_order_receipts
 FOR EACH ROW EXECUTE FUNCTION ad_check_order_receipt();

GRANT SELECT,INSERT,UPDATE(due) ON ad_order_accounts TO artdecor_app;
GRANT SELECT,INSERT ON ad_order_receipts,ad_order_returns,ad_order_terms,ad_order_reconciliation TO artdecor_app;
