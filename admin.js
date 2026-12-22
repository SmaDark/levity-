const sb = window.supabase.createClient(window.LEVITY_SUPABASE_URL, window.LEVITY_SUPABASE_KEY);
const API = 'https://levity-upload-podgornyy-semn-y6pf.onreza.app';
const $ = id => document.getElementById(id);
let currentSession = null;
let catalog = { version: 1, categories: [], products: [] };
const INITIAL_CATALOG = {
  version: 1,
  categories: [
    ['flowers-bouquets','flowers','Букеты'],
    ['flowers-compositions','flowers','Композиции'],
    ['flowers-pots','flowers','Горшочки'],
    ['flowers-interior','flowers','Интерьерные'],
    ['flowers-custom-orders','flowers','Индивидуальные заказы'],

    ['jewelry-earrings','jewelry','Серьги'],
    ['jewelry-necklaces','jewelry','Колье'],
    ['jewelry-bracelets','jewelry','Браслеты'],
    ['jewelry-rings','jewelry','Кольца'],
    ['jewelry-sets','jewelry','Комплекты']
  ].map(([id,section,name],index)=>({
    id,
    section,
    name,
    sort_order:index+1,
    is_active:true
  })),
  products: []
};
let cachedProducts = [];
let retainedPhotos = [];

function message(id, text, ok=false) { const el=$(id); el.textContent=text; el.classList.toggle('success',ok); }
function money(v){return new Intl.NumberFormat('ru-RU').format(Number(v||0))+' ₽';}
async function api(path, options={}) {
  const sessionResult = await sb.auth.getSession();
  const token = sessionResult.data.session?.access_token;
  if (!token) throw new Error('Сессия администратора завершилась. Войдите заново.');
  const headers = { ...(options.headers||{}), Authorization: `Bearer ${token}` };
  if (options.body && !(options.body instanceof FormData)) headers['Content-Type']='application/json';
  const response = await fetch(API+path, {...options, headers});
  const data = await response.json().catch(()=>({}));
  if (!response.ok) { const error = new Error(data.error || `Ошибка сервера (${response.status})`); error.status=response.status; throw error; }
  return data;
}
async function checkSession(){
  const {data:{session}} = await sb.auth.getSession();
  if(session){currentSession=session;showDashboard();} else showLogin();
}
function showLogin(){$('login-panel').hidden=false;$('dashboard').hidden=true;}
async function showDashboard(){
  $('login-panel').hidden=true;$('dashboard').hidden=false;
  try { await loadCatalog(); }
  catch(err) {
    if(err.status===404){
      try {
        message('migration-note','Создаём чистый каталог и категории…');
        await api('/admin/catalog',{method:'PUT',body:JSON.stringify(INITIAL_CATALOG)});
        await loadCatalog();
        message('migration-note','Создан пустой каталог. Категории Flowers и Jewelry готовы к работе.',true);
      } catch(initError) {
        message('migration-note','Не удалось создать каталог: '+initError.message);
      }
      return;
    }
    message('migration-note','Ошибка подключения к серверу: '+err.message);
  }
}
$('login-form').addEventListener('submit',async e=>{
  e.preventDefault(); message('login-message','Входим…');
  const {data,error}=await sb.auth.signInWithPassword({email:$('login-email').value.trim(),password:$('login-password').value});
  if(error){message('login-message','Не удалось войти: '+error.message);return;}
  currentSession=data.session; await showDashboard();
});
$('logout').addEventListener('click',async()=>{await sb.auth.signOut();currentSession=null;showLogin();});
$('refresh-products').addEventListener('click',loadCatalog);
$('product-section').addEventListener('change',loadCategories);
$('reset-form').addEventListener('click',resetForm);
$('product-photos').addEventListener('change',()=>{
  const wrap=$('photo-preview');wrap.replaceChildren();
  [...$('product-photos').files].forEach(file=>{const img=document.createElement('img');img.alt=file.name;img.src=URL.createObjectURL(file);wrap.appendChild(img);});
});
async function loadCatalog(){
  $('admin-products').innerHTML='<p class="admin-muted">Загрузка…</p>';

  catalog=await api('/admin/catalog');
  catalog.categories=Array.isArray(catalog.categories)?catalog.categories:[];
  catalog.products=Array.isArray(catalog.products)?catalog.products:[];

  const desiredCategories=[
    ['flowers-bouquets','flowers','Букеты'],
    ['flowers-compositions','flowers','Композиции'],
    ['flowers-pots','flowers','Горшочки'],
    ['flowers-interior','flowers','Интерьерные'],
    ['flowers-custom-orders','flowers','Индивидуальные заказы'],
    ['jewelry-earrings','jewelry','Серьги'],
    ['jewelry-necklaces','jewelry','Колье'],
    ['jewelry-bracelets','jewelry','Браслеты'],
    ['jewelry-rings','jewelry','Кольца'],
    ['jewelry-sets','jewelry','Комплекты']
  ];

  const desiredIds=new Set(desiredCategories.map(c=>c[0]));

  catalog.categories=catalog.categories.map(c=>({
    ...c,
    is_active:desiredIds.has(String(c.id))?true:false
  }));

  for(const [id,section,name] of desiredCategories){
    const existing=catalog.categories.find(c=>String(c.id)===id);

    if(existing){
      existing.name=name;
      existing.section=section;
      existing.is_active=true;
    }else{
      catalog.categories.push({
        id,section,name,
        sort_order:desiredCategories.findIndex(c=>c[0]===id)+1,
        is_active:true
      });
    }
  }

  await api('/admin/catalog',{
    method:'PUT',
    body:JSON.stringify(catalog)
  });

  cachedProducts=catalog.products.map(p=>({
    ...p,
    categories:catalog.categories.find(c=>String(c.id)===String(p.category_id))||null
  }));

  await loadCategories();
  renderProducts();
  message('migration-note','Категории обновлены. Товары и фотографии сохранены.',true);
}
async function loadCategories(){
  const section=$('product-section').value;
  const data=catalog.categories.filter(c=>c.section===section&&c.is_active!==false).sort((a,b)=>Number(a.sort_order||0)-Number(b.sort_order||0));
  const select=$('product-category');select.replaceChildren();
  data.forEach(cat=>{const o=document.createElement('option');o.value=cat.id;o.textContent=cat.name;select.appendChild(o);});
}
function renderProducts(){
  const wrap=$('admin-products');wrap.replaceChildren();
  if(!cachedProducts.length){const p=document.createElement('p');p.className='admin-muted';p.textContent='Товаров пока нет. Создайте первую карточку.';wrap.appendChild(p);return;}
  cachedProducts.slice().sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||''))).forEach(p=>{
    const row=document.createElement('article');row.className='admin-product';
    if(p.photos&&p.photos[0]){const img=document.createElement('img');img.src=p.photos[0];img.alt='';row.appendChild(img);}else{const ph=document.createElement('div');ph.className='admin-product-placeholder';ph.textContent='LEVITY';row.appendChild(ph);}
    const info=document.createElement('div');const h=document.createElement('h3');h.textContent=p.name;
    const desc=document.createElement('p');desc.textContent=money(p.price)+' · '+(p.categories?.name||'Без категории')+' · '+(p.is_published?'Опубликован':'Скрыт');info.append(h,desc);row.appendChild(info);
    const actions=document.createElement('div');actions.className='admin-product-actions';
    const edit=document.createElement('button');edit.type='button';edit.textContent='Изменить';edit.addEventListener('click',()=>editProduct(p));
    const del=document.createElement('button');del.type='button';del.textContent='Удалить';del.addEventListener('click',()=>deleteProduct(p));
    actions.append(edit,del);row.appendChild(actions);wrap.appendChild(row);
  });
}
function editProduct(p){
  $('form-title').textContent='Редактировать товар';$('product-id').value=p.id;
  $('product-name').value=p.name;$('product-price').value=p.price;$('product-description').value=p.description||'';
  $('product-materials').value=p.materials||'';$('product-size').value=p.size||'';$('product-published').checked=!!p.is_published;
  retainedPhotos=Array.isArray(p.photos)?[...p.photos]:[];
  $('product-section').value=p.categories?.section||'flowers';loadCategories().then(()=>$('product-category').value=p.category_id??'');
  $('product-photos').value='';showRetainedPhotos();window.scrollTo({top:0,behavior:'smooth'});
}
function showRetainedPhotos(){const wrap=$('photo-preview');wrap.replaceChildren();retainedPhotos.forEach(url=>{const img=document.createElement('img');img.src=url;img.alt='Сохранённое фото';wrap.appendChild(img);});}
function resetForm(){
  $('product-form').reset();$('product-id').value='';$('form-title').textContent='Новый товар';retainedPhotos=[];$('photo-preview').replaceChildren();message('form-message','');loadCategories();
}
async function uploadSelectedPhotos(){
  const files=[...$('product-photos').files];const urls=[...retainedPhotos];
  if(!files.length)return urls;
  const form=new FormData();files.forEach(file=>form.append('files',file));
  message('form-message',`Загружаем фотографии: ${files.length}…`);
  const result=await api('/upload',{method:'POST',body:form});
  (result.files||[]).forEach(file=>urls.push(file.url));
  return urls;
}
$('product-form').addEventListener('submit',async e=>{
  e.preventDefault();const button=$('save-product');button.disabled=true;message('form-message','Сохраняем товар…');
  try{
    const photos=await uploadSelectedPhotos();
    const id=$('product-id').value||String(Date.now());
    const old=catalog.products.find(p=>String(p.id)===String(id));
    const payload={id,name:$('product-name').value.trim(),price:Number($('product-price').value),category_id:$('product-category').value||null,description:$('product-description').value.trim(),materials:$('product-materials').value.trim(),size:$('product-size').value.trim(),photos,is_published:$('product-published').checked,sort_order:old?.sort_order??catalog.products.length,created_at:old?.created_at||new Date().toISOString(),updated_at:new Date().toISOString()};
    if(!payload.name)throw new Error('Укажите название товара.');
    if(!payload.category_id)throw new Error('Выберите категорию товара.');
    if(old)catalog.products=catalog.products.map(p=>String(p.id)===String(id)?payload:p);else catalog.products.push(payload);
    await api('/admin/catalog',{method:'PUT',body:JSON.stringify(catalog)});
    message('form-message','Товар успешно сохранён. Публикация на GitHub Pages может занять пару минут.',true);resetForm();await loadCatalog();
  }catch(err){message('form-message','Ошибка: '+(err.message||'не удалось сохранить товар'));}
  finally{button.disabled=false;}
});
async function deleteProduct(p){
  if(!confirm('Удалить товар «'+p.name+'»?'))return;
  try{catalog.products=catalog.products.filter(item=>String(item.id)!==String(p.id));await api('/admin/catalog',{method:'PUT',body:JSON.stringify(catalog)});await loadCatalog();}
  catch(err){alert('Не удалось удалить товар: '+err.message);}
}
sb.auth.onAuthStateChange((_event,session)=>{if(!session){currentSession=null;showLogin();}});
checkSession();
