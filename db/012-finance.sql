CREATE TABLE ad_finance (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 source text NOT NULL CHECK(source IN ('manual','sale','purchase','refund','credit')),
 sale uuid REFERENCES ad_pos_sales ON DELETE CASCADE,
 purchase uuid REFERENCES ad_purchases ON DELETE CASCADE,
 UNIQUE(source,sale), UNIQUE(source,purchase),
 description text NOT NULL, category text NOT NULL,
 amount bigint NOT NULL CHECK(amount<>0),
 cost bigint CHECK(cost>=0),
 due date, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 created_by uuid NOT NULL, responsible text NOT NULL,
 paid_at timestamptz, method text, paid_by uuid, paid_name text,
 voided_at timestamptz, voided_by uuid,
 CHECK(paid_at IS NULL OR (method IS NOT NULL AND paid_by IS NOT NULL AND voided_at IS NULL))
);
CREATE INDEX ad_finance_date ON ad_finance(paid_at);
CREATE TABLE ad_drawers (
 id uuid PRIMARY KEY, opened_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 opening bigint NOT NULL CHECK(opening>=0), opened_by uuid NOT NULL, opener text NOT NULL,
 closed_at timestamptz, expected bigint, counted bigint CHECK(counted>=0),
 closed_by uuid, closer text, note text
);
CREATE UNIQUE INDEX ad_one_drawer ON ad_drawers((true)) WHERE closed_at IS NULL;

-- Vendas já recebidas têm registro de pagamento. Estornos anteriores não comprovam devolução.
INSERT INTO ad_finance(source,sale,description,category,amount,created_at,created_by,responsible,paid_at,method,paid_by,paid_name)
 SELECT 'sale',id,'PDV #'||left(id::text,8),'Vendas',total,created_at,actor,responsible,created_at,payment,actor,responsible FROM ad_pos_sales;
INSERT INTO ad_finance(source,sale,description,category,amount,created_at,created_by,responsible)
 SELECT 'refund',id,'Reembolso PDV #'||left(id::text,8),'Reembolsos',-total,cancelled_at,cancelled_by,cancelled_name
 FROM ad_pos_sales WHERE cancelled_at IS NOT NULL;
