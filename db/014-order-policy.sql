-- Fundação aditiva M06. Sem backfill, sem alteração de registros existentes.
-- Nesta etapa somente o titular pode escrever: integração e grants em etapa posterior.
CREATE TABLE ad_order_item_costs (
 order_id uuid NOT NULL REFERENCES ad_order_accounts(order_id),
 code text NOT NULL CHECK(length(trim(code))>0),
 quantity integer NOT NULL CHECK(quantity>0),
 price bigint NOT NULL CHECK(price BETWEEN 1 AND 999999999999),
 line_cost bigint NOT NULL CHECK(line_cost BETWEEN 0 AND 999999999999),
 evidence text NOT NULL CHECK(length(trim(evidence)) BETWEEN 1 AND 200),
 actor uuid NOT NULL, responsible text NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(order_id,code)
);
CREATE TABLE ad_order_partial_returns (
 order_id uuid PRIMARY KEY REFERENCES ad_order_accounts(order_id),
 credit bigint NOT NULL CHECK(credit BETWEEN 1 AND 999999999999),
 cost bigint NOT NULL CHECK(cost BETWEEN 0 AND 999999999999),
 restored_cost bigint NOT NULL CHECK(restored_cost BETWEEN 0 AND cost),
 reason text NOT NULL CHECK(length(trim(reason)) BETWEEN 1 AND 200),
 actor uuid NOT NULL, responsible text NOT NULL,
 returned_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE ad_order_partial_lines (
 order_id uuid NOT NULL REFERENCES ad_order_partial_returns(order_id),
 code text NOT NULL,
 quantity integer NOT NULL CHECK(quantity>0),
 condition text NOT NULL CHECK(condition IN ('resale','quarantine','loss')),
 credit bigint NOT NULL CHECK(credit BETWEEN 1 AND 999999999999),
 cost bigint NOT NULL CHECK(cost BETWEEN 0 AND 999999999999),
 PRIMARY KEY(order_id,code),
 FOREIGN KEY(order_id,code) REFERENCES ad_order_item_costs(order_id,code)
);
CREATE TABLE ad_order_term_versions (
 order_id uuid NOT NULL REFERENCES ad_order_accounts(order_id),
 version integer NOT NULL CHECK(version>0),
 balance bigint NOT NULL CHECK(balance BETWEEN 1 AND 999999999999),
 received bigint NOT NULL CHECK(received BETWEEN 0 AND 999999999999),
 installments jsonb NOT NULL CHECK(jsonb_typeof(installments)='array' AND jsonb_array_length(installments) BETWEEN 1 AND 24),
 reason text NOT NULL CHECK(length(trim(reason)) BETWEEN 1 AND 200),
 actor uuid NOT NULL, responsible text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(order_id,version)
);
-- Serializa os dois tipos de devolução pelo pedido, inclusive fora da rota.
CREATE FUNCTION ad_check_return_exclusion() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE original bigint;
BEGIN
 SELECT total INTO original FROM ad_order_accounts WHERE order_id=NEW.order_id FOR UPDATE;
 IF original IS NULL THEN RAISE EXCEPTION 'Conta inexistente' USING ERRCODE='23514'; END IF;
 IF TG_TABLE_NAME='ad_order_returns' THEN
  IF EXISTS(SELECT 1 FROM ad_order_partial_returns WHERE order_id=NEW.order_id) THEN
   RAISE EXCEPTION 'Devolução parcial existente' USING ERRCODE='23514';
  END IF;
 ELSE
  IF EXISTS(SELECT 1 FROM ad_order_returns WHERE order_id=NEW.order_id) THEN
   RAISE EXCEPTION 'Devolução integral existente' USING ERRCODE='23514';
  END IF;
  IF NEW.credit>=original THEN RAISE EXCEPTION 'Crédito não parcial' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER ad_full_return_exclusion BEFORE INSERT ON ad_order_returns
 FOR EACH ROW EXECUTE FUNCTION ad_check_return_exclusion();
CREATE TRIGGER ad_partial_return_exclusion BEFORE INSERT ON ad_order_partial_returns
 FOR EACH ROW EXECUTE FUNCTION ad_check_return_exclusion();
REVOKE ALL ON ad_order_item_costs,ad_order_partial_returns,ad_order_partial_lines,ad_order_term_versions FROM PUBLIC,artdecor_app;

-- A devolução integral legada consulta a existência de devolução parcial.
GRANT SELECT ON ad_order_partial_returns TO artdecor_app;
