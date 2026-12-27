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

-- Validação diferida: cabeçalho e linhas devem fechar na mesma transação.
CREATE FUNCTION ad_check_partial_totals() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE h ad_order_partial_returns%ROWTYPE; a ad_order_accounts%ROWTYPE;
DECLARE credit_sum numeric; cost_sum numeric; restored_sum numeric;
BEGIN
 SELECT * INTO h FROM ad_order_partial_returns WHERE order_id=NEW.order_id;
 SELECT * INTO a FROM ad_order_accounts WHERE order_id=NEW.order_id;
 IF NOT FOUND OR a.cost IS NULL OR
   (SELECT coalesce(sum(price::numeric*quantity),0) FROM ad_order_item_costs WHERE order_id=NEW.order_id)<>a.total OR
   (SELECT coalesce(sum(line_cost),0) FROM ad_order_item_costs WHERE order_id=NEW.order_id)<>a.cost THEN
   RAISE EXCEPTION 'Custos históricos incompletos' USING ERRCODE='23514';
 END IF;
 IF EXISTS(SELECT 1 FROM ad_order_partial_lines l JOIN ad_order_item_costs i USING(order_id,code)
   WHERE l.order_id=NEW.order_id AND (l.quantity>i.quantity OR l.credit<>i.price::numeric*l.quantity OR
   l.cost<>round(i.line_cost::numeric*l.quantity/i.quantity))) THEN
   RAISE EXCEPTION 'Linha de devolução divergente' USING ERRCODE='23514';
 END IF;
 SELECT coalesce(sum(credit),0),coalesce(sum(cost),0),coalesce(sum(cost) FILTER(WHERE condition='resale'),0)
 INTO credit_sum,cost_sum,restored_sum FROM ad_order_partial_lines WHERE order_id=NEW.order_id;
 IF h.credit<>credit_sum OR h.cost<>cost_sum OR h.restored_cost<>restored_sum THEN
   RAISE EXCEPTION 'Totais de devolução divergentes' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END;
$$;
CREATE CONSTRAINT TRIGGER ad_partial_header_totals AFTER INSERT ON ad_order_partial_returns
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION ad_check_partial_totals();
CREATE CONSTRAINT TRIGGER ad_partial_line_totals AFTER INSERT ON ad_order_partial_lines
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION ad_check_partial_totals();

-- Snapshot de conclusão: somente inserção e leitura, sem alteração posterior.
GRANT SELECT,INSERT ON ad_order_item_costs TO artdecor_app;
CREATE FUNCTION ad_check_item_snapshot() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM ad_orders o CROSS JOIN LATERAL jsonb_array_elements(o.items) i
 WHERE o.id=NEW.order_id AND o.status='completed' AND i->>'code'=NEW.code
 AND (i->>'quantity')::integer=NEW.quantity AND (i->>'price')::bigint=NEW.price) THEN
 RAISE EXCEPTION 'Snapshot divergente do pedido' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER ad_item_snapshot_check BEFORE INSERT ON ad_order_item_costs
 FOR EACH ROW EXECUTE FUNCTION ad_check_item_snapshot();
