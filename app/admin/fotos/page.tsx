'use client';
import {money} from '../../../lib/shop';
import {useEffect,useState,useRef} from 'react';
import {api,useAccount} from '../../account-context';
import type {Media} from '../../../lib/visuals';
import './photos.css';

type Product={price:string|null;visible_price:string|null;code:string;name:string;status:string;published:boolean;revision:number;gallery:Media[]};
async function upload(url:string,file:Blob){
  if(file.size>8388608)throw Error('Cada imagem deve ter até 8 MB.');
  const image=await new Promise<string>((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result).split(',')[1]);
    reader.onerror=()=>reject(Error('Erro de leitura.'));
    reader.readAsDataURL(file);
  });
  return (await api<{src:string}>(url,'POST',{image})).src;
}

function Editor({photo,apply,cancel}:{photo:Media;apply:(file:Blob)=>void;cancel:()=>void}){
  const canvas=useRef<HTMLCanvasElement>(null);
  const [turn,setTurn]=useState(0);
  const [zoom,setZoom]=useState(100);
  const [x,setX]=useState(50),[y,setY]=useState(50);
  const [square,setSquare]=useState(false);
  const [source,setSource]=useState<HTMLImageElement>();
  const [error,setError]=useState('');
  useEffect(()=>{
    const img=new Image();
    img.onload=()=>setSource(img);
    img.onerror=()=>setError('Não foi possível carregar a foto.');
    img.src=photo.src;
  },[photo.src]);
  useEffect(()=>{
    const el=canvas.current;
    if(!el||!source)return;
    const w=source.naturalWidth,h=source.naturalHeight;
    const sw=(square?Math.min(w,h):w)*100/zoom,sh=(square?Math.min(w,h):h)*100/zoom;
    el.width=Math.max(1,Math.round(turn%2?sh:sw));
    el.height=Math.max(1,Math.round(turn%2?sw:sh));
    const ctx=el.getContext('2d')!;
    ctx.translate(el.width/2,el.height/2);
    ctx.rotate(turn*Math.PI/2);
    ctx.drawImage(source,(w-sw)*x/100,(h-sh)*y/100,sw,sh,-sw/2,-sh/2,sw,sh);
  },[source,turn,x,y,zoom,square]);
  return <div className="photo-editor">
    <canvas ref={canvas} aria-label="Prévia do recorte"/>
    <div><button className="secondary" onClick={()=>setTurn((turn+1)%4)}>Girar 90°</button>
    <label><input type="checkbox" checked={square} onChange={e=>setSquare(e.target.checked)}/> Recorte quadrado</label>
    <label>Ampliação {zoom}%<input type="range" min="100" max="300" value={zoom} onChange={e=>setZoom(+e.target.value)}/></label>
    <label>Posição horizontal<input type="range" value={x} onChange={e=>setX(+e.target.value)}/></label>
    <label>Posição vertical<input type="range" value={y} onChange={e=>setY(+e.target.value)}/></label>
    <button className="primary" disabled={!source} onClick={()=>canvas.current?.toBlob(blob=>blob?apply(blob):setError('Erro ao recortar.'),'image/webp',0.96)}>Aplicar edição</button>
    <button className="secondary" onClick={cancel}>Cancelar</button>{error}</div>
  </div>;
}

export default function Photos(){
  const {user,ready}=useAccount();
  if(!ready)return <main className="shell">Verificando acesso…</main>;
  if(user?.role!=='admin')return <main className="shell account-shell">Área exclusiva do administrador. <a href="/conta">Minha conta</a></main>;
  return <Manager/>;
}

function Manager(){
  const [url,setUrl]=useState('');
  const [product,setProduct]=useState<Product>();
  const [photos,setPhotos]=useState<Media[]>([]);
  const [edit,setEdit]=useState(-1);
  const [showPrice,setShowPrice]=useState(false);
  const [busy,setBusy]=useState(false),[dirty,setDirty]=useState(false);
  const [notice,setNotice]=useState('');
  useEffect(()=>{
    const endpoint='/api/admin/gallery?id='+encodeURIComponent(new URLSearchParams(location.search).get('id')??'');
    setUrl(endpoint);
    api<Product>(endpoint).then(p=>{setProduct(p);setPhotos(p.gallery);setShowPrice(!!p.visible_price)}).catch(e=>setNotice(e.message));
  },[]);
  useEffect(()=>{
    if(!dirty&&!busy)return;
    function warn(e:BeforeUnloadEvent){e.preventDefault();e.returnValue=true;}
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[dirty,busy]);
  function update(next:Media[]){
    setPhotos(next);setDirty(true);setNotice('Alterações ainda não salvas.');
  }
  function change(index:number,patch:Partial<Media>){
    update(photos.map((p,i)=>i===index?{...p,...patch}:p));
  }
  function move(from:number,to:number){
    const next=[...photos];const [photo]=next.splice(from,1);next.splice(to,0,photo);update(next);
  }
  async function send(files:Blob[],index=-1){
    if(!files.length||busy||!product)return;
    if(index<0&&photos.length+files.length>12){setNotice('Limite de 12 fotos por produto.');return;}
    setBusy(true);
    try{
      const next=[...photos];
      for(const file of files){
        const src=await upload(url,file);
        if(index>=0)next[index]={...next[index],src};
        else next.push({src,label:'Foto '+(next.length+1),alt:product.name,illustrative:true});
        update([...next]);
      }
      setEdit(-1);
    }catch(e){setNotice((e as Error).message);}finally{setBusy(false);}
  }
  async function save(action:string){
    if(!product||busy)return;
    if(action==='publish'&&!confirm('Publicar cadastro e fotos '+(showPrice?'por '+money(Number(product.price))+' por peça':'sob consulta')+'?'))return;
    if(action==='hide'&&!confirm('Retirar este produto da loja e do Studio? A galeria será salva.'))return;
    setBusy(true);
    try{
      const p=await api<Product>(url,'PUT',{action,showPrice,price:product.price,revision:product.revision,gallery:photos});
      setProduct(p);setPhotos(p.gallery);setShowPrice(!!p.visible_price);setDirty(false);
      setNotice(action==='save'?'Galeria salva. A vitrine não mudou.':action==='publish'?'Produto publicado.':'Produto retirado da loja.');
    }catch(e){setNotice((e as Error).message);}finally{setBusy(false);}
  }
  return <main className="photos">
    <a href="/admin">← Produtos</a>
    <h1>Fotos e publicação</h1>
    {!product?<p>{notice||'Carregando…'}</p>:<>
    <h2>{product.code} · {product.name}</h2>
    <p>{product.published?'Publicado':'Fora da loja'} · {photos.length}/12 fotos · A primeira imagem é a capa. Confira o tipo de cada foto antes de publicar.</p>
    <fieldset disabled={busy}>
      {edit>=0?<Editor photo={photos[edit]} cancel={()=>setEdit(-1)} apply={file=>void send([file],edit)}/>:<>
      <label className="drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void send(Array.from(e.dataTransfer.files))}}>
        <b>Arraste fotos aqui ou selecione os arquivos</b>
        <small>JPEG, PNG ou WebP · até 8 MB e 32 megapixels por foto</small>
        <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={e=>{void send(Array.from(e.target.files??[]));e.target.value=''}}/>
      </label>
      <div className="photo-grid">{photos.map((photo,i)=><article key={photo.src}>
        <img src={photo.src} alt={photo.alt}/>
        <strong>{i===0?'Capa':'Foto '+(i+1)}</strong>
        <label>Título<input maxLength={40} value={photo.label} onChange={e=>change(i,{label:e.target.value})}/></label>
        <label>Descrição da imagem<input maxLength={180} value={photo.alt} onChange={e=>change(i,{alt:e.target.value})}/></label>
        <label>Tipo<select value={photo.illustrative?'digital':'real'} onChange={e=>change(i,{illustrative:e.target.value==='digital'})}>
          <option value="real">Fotografia real</option><option value="digital">Simulação digital</option></select></label>
        <div><button disabled={!i} onClick={()=>move(i,0)}>Usar como capa</button>
        <button aria-label="Mover antes" disabled={!i} onClick={()=>move(i,i-1)}>←</button>
        <button aria-label="Mover depois" disabled={i===photos.length-1} onClick={()=>move(i,i+1)}>→</button></div>
        <div><button onClick={()=>{setEdit(i);window.scrollTo(0,0)}}>Editar</button>
        <label className="replace">Substituir<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{void send(Array.from(e.target.files??[]),i);e.target.value=''}}/></label>
        <button onClick={()=>{if(confirm('Excluir esta foto da galeria?'))update(photos.filter((_,j)=>j!==i))}}>Excluir</button></div>
      </article>)}</div>
      {product.status!=='active'&&<p>Para publicar, altere a situação para Ativo em Editar produto.</p>}
      <p>Preço atual na loja · {product.published&&product.visible_price?money(Number(product.visible_price)):'Sob consulta'}</p>
      {product.price?<label><span><input type="checkbox" checked={showPrice} onChange={e=>{setShowPrice(e.target.checked);setDirty(true)}}/> Exibir preço na loja · {money(Number(product.price))} por peça</span></label>:<p>Use Precificar para definir o valor de venda.</p>}
      <small>A opção de preço só entra em vigor ao publicar. Sem preço, o produto aceita apenas orçamento.</small>
      <div className="photo-actions">
        <button className="secondary" onClick={()=>save('save')}>Salvar galeria</button>
        <button className="primary" disabled={!photos.length||product.status!=='active'} onClick={()=>save('publish')}>Publicar na loja</button>
        {product.published&&<><a href={'/produtos/'+product.code.toLowerCase()} target="_blank" rel="noreferrer">Ver na loja ↗</a><button onClick={()=>save('hide')}>Retirar da loja</button></>}
      </div></>}
    </fieldset>
    <p role="status">{busy?'Processando…':notice}</p></>}
  </main>;
}
