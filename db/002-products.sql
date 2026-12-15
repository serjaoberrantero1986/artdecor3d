ALTER TABLE ad_products
 ADD COLUMN id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
 ADD COLUMN revision integer NOT NULL DEFAULT 1 CHECK (revision>0),
 ADD COLUMN category text NOT NULL DEFAULT '',
 ADD COLUMN material text NOT NULL DEFAULT '',
 ADD COLUMN application text NOT NULL DEFAULT '',
 ADD COLUMN thickness_cm numeric(8,2) CHECK(thickness_cm>0),
 ADD COLUMN availability text NOT NULL DEFAULT 'unspecified' CHECK(availability IN ('unspecified','ready','order')),
 ADD COLUMN featured boolean NOT NULL DEFAULT false,
 ADD COLUMN status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','inactive'));

UPDATE ad_products SET material='Gesso',status='active',
 category=CASE WHEN kind='area' THEN 'Placas' ELSE 'Molduras' END,
 application=CASE WHEN kind='area' THEN 'Parede interna' ELSE 'Teto' END
WHERE code IN ('PD01','PR01','MM01','ME01');
