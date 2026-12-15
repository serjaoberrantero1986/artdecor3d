ALTER TABLE ad_products
 ADD COLUMN gallery jsonb NOT NULL DEFAULT '[]',
 ADD COLUMN storefront jsonb,
 ADD COLUMN published boolean NOT NULL DEFAULT false;

CREATE TABLE ad_photos(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 product_id uuid NOT NULL REFERENCES ad_products(id) ON DELETE CASCADE,
 content bytea NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ad_photos_product ON ad_photos(product_id);

-- Referências aos originais aprovados, sem regravar os arquivos.
UPDATE ad_products p SET gallery=(
 SELECT jsonb_agg(jsonb_build_object(
 'src','/images/premium/'||lower(p.code)||'/'||f||'.webp',
 'alt',label||' · '||p.name,'label',label,'illustrative',i<=3) ORDER BY i)
 FROM (VALUES (1,'catalogo','Catálogo'),(2,'ambiente','Em ambiente'),(3,'detalhe','Textura'),
 (4,'real-1','Foto real 1'),(5,'real-2','Foto real 2'),(6,'real-3','Foto real 3')) t(i,f,label)
) WHERE code IN ('PD01','PR01','MM01','ME01');

CREATE FUNCTION ad_public_product(p ad_products) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT jsonb_build_object('id',p.code,'name',p.name,'type',p.kind,'width',p.width_cm,
 'height',p.height_cm,'material',p.material,'category',p.category,'application',p.application,
 'description',p.description,'media',p.gallery,'featured',p.featured,'image',p.gallery->0->>'src')
$$;
UPDATE ad_products p SET storefront=ad_public_product(p),published=true
 WHERE jsonb_array_length(gallery)>0 AND status='active';
