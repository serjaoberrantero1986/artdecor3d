ALTER TABLE ad_stock_events DROP CONSTRAINT ad_stock_events_action_check;
ALTER TABLE ad_stock_events ADD CONSTRAINT ad_stock_events_action_check
 CHECK(action IN ('compra','estorno','inventário','mínimo','produção','consumo','pedido','venda PDV','cancelamento PDV'));

CREATE TABLE ad_pos_sales (
 id uuid PRIMARY KEY,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 actor uuid NOT NULL,
 responsible text NOT NULL,
 channel text NOT NULL CHECK(channel IN ('loja','whatsapp')),
 payment text NOT NULL CHECK(payment IN ('dinheiro','pix','debito','credito')),
 customer jsonb,
 items jsonb NOT NULL CHECK(jsonb_array_length(items)>0),
 rate integer NOT NULL CHECK(rate BETWEEN 0 AND 9999),
 subtotal bigint NOT NULL,
 total bigint NOT NULL CHECK(total>0 AND total<=subtotal),
 received bigint NOT NULL CHECK(received>=total AND (payment='dinheiro' OR received=total)),
 request_hash text NOT NULL,
 cancelled_at timestamptz,
 cancelled_by uuid,
 cancelled_name text,
 reason text,
 CHECK ((cancelled_at IS NULL AND cancelled_by IS NULL AND cancelled_name IS NULL AND reason IS NULL)
   OR (cancelled_at IS NOT NULL AND cancelled_by IS NOT NULL AND cancelled_name IS NOT NULL AND reason IS NOT NULL))
);
CREATE INDEX ad_pos_date ON ad_pos_sales(created_at DESC,id);
