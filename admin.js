
const sb = window.supabase.createClient(window.LEVITY_SUPABASE_URL, window.LEVITY_SUPABASE_KEY);
const $ = id => document.getElementById(id);
let currentUser = null;
let cachedProducts = [];
let retainedPhotos = [];

function message(id, text, ok=false) {
  const el=$(id); el.textContent=text; el.classList.toggle('success',ok);
}
function money(v){return new Intl.NumberFormat('ru-RU').format(Number(v||0))+' ₽';}

async function checkSession(){
  const {data:{session}} = await sb.auth.getSession();
  if(session){currentUser=session.user; showDashboard();} else showLogin();
}
function showLogin(){$('login-panel').hidden=false;$('dashboard').hidden=true;}
async function showDashboard(){
  $('login-panel').hidden=true;$('dashboard').hidden=false;
  await loadCategories(); await loadProducts();
}
$('login-form').addEventListener('submit',async e=>{
  e.preventDefault(); message('login-message','Входим…');
  const {data,error}=await sb.auth.signInWithPassword({email:$('login-email').value.trim(),password:$('login-password').value});
  if(error){message('login-message','Не удалось войти: '+error.message);return;}
  currentUser=data.user; await showDashboard();
});
$('logout').addEventListener('click',async()=>{await sb.auth.signOut();currentUser=null;showLogin();});
$('refresh-products').addEventListener('click',loadProducts);
$('product-section').addEventListener('change',loadCategories);
$('reset-form').addEventListener('click',resetForm);
$('product-photos').addEventListener('change',()=>{
  const wrap=$('photo-preview');wrap.replaceChildren();
  [...$('product-photos').files].forEach(file=>{
    const img=document.createElement('img');img.alt=file.name;img.src=URL.createObjectURL(file);wrap.appendChild(img);
  });
});
async function loadCategories(){
  const {data,error}=await sb.from('categories').select('id,name').eq('section',$('product-section').value).eq('is_active',true).order('sort_order');
  if(error){message('form-message','Ошибка загрузки категорий: '+error.message);return;}
  const select=$('product-category');select.replaceChildren();
  (data||[]).forEach(cat=>{const o=document.createElement('option');o.value=cat.id;o.textContent=cat.name;select.appendChild(o);});
}
async function loadProducts(){
  $('admin-products').innerHTML='<p class="admin-muted">Загрузка…</p>';
  const {data,error}=await sb.from('products').select('id,name,price,description,materials,size,photos,is_published,category_id,sort_order,created_at,categories(name,section)').order('created_at',{ascending:false});
  if(error){$('admin-products').textContent='Ошибка загрузки: '+error.message;return;}
  cachedProducts=data||[];const wrap=$('admin-products');wrap.replaceChildren();
  if(!cachedProducts.length){const p=document.createElement('p');p.className='admin-muted';p.textContent='Товаров пока нет. Создайте первую карточку.';wrap.appendChild(p);return;}
  cachedProducts.forEach(p=>{
    const row=document.createElement('article');row.className='admin-product';
    if(p.photos&&p.photos[0]){const img=document.createElement('img');img.src=p.photos[0];img.alt='';row.appendChild(img);}
    else{const ph=document.createElement('div');ph.className='admin-product-placeholder';ph.textContent='LEVITY';row.appendChild(ph);}
    const info=document.createElement('div');const h=document.createElement('h3');h.textContent=p.name;
    const desc=document.createElement('p');desc.textContent=money(p.price)+' · '+(p.categories?.name||'Без категории')+' · '+(p.is_published?'Опубликован':'Скрыт');
    info.append(h,desc);row.appendChild(info);
    const actions=document.createElement('div');actions.className='admin-product-actions';
    const edit=document.createElement('button');edit.type='button';edit.textContent='Изменить';edit.addEventListener('click',()=>editProduct(p));
    const del=document.createElement('button');del.type='button';del.textContent='Удалить';del.addEventListener('click',()=>deleteProduct(p));
    actions.append(edit,del);row.appendChild(actions);wrap.appendChild(row);
  });
}
function editProduct(p){
  $('form-title').textContent='Редактировать товар';$('product-id').value=p.id;
  $('product-name').value=p.name;$('product-price').value=p.price;$('product-description').value=p.description||'';
  $('product-materials').value=p.materials||'';$('product-size').value=p.size||'';
  $('product-published').checked=!!p.is_published;retainedPhotos=p.photos||[];
  $('product-section').value=(p.category_id && cachedProducts.find(x=>x.id===p.id)?.categories?.section)||'flowers';
  // Determine section from category lookup to avoid assuming category relation fields.
  loadCategories().then(()=>{$('product-category').value=p.category_id||'';});
  $('product-photos').value='';showRetainedPhotos();
  window.scrollTo({top:0,behavior:'smooth'});
}
function showRetainedPhotos(){
  const wrap=$('photo-preview');wrap.replaceChildren();
  retainedPhotos.forEach(url=>{const img=document.createElement('img');img.src=url;img.alt='Сохранённое фото';wrap.appendChild(img);});
}
function resetForm(){
  $('product-form').reset();$('product-id').value='';$('form-title').textContent='Новый товар';
  retainedPhotos=[];$('photo-preview').replaceChildren();message('form-message','');loadCategories();
}
async function uploadSelectedPhotos(){
  const files=[...$('product-photos').files];const urls=[...retainedPhotos];
  for(const file of files){
    if(file.size>10*1024*1024)throw new Error('Файл '+file.name+' больше 10 МБ.');
    if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('Недопустимый формат файла: '+file.name);
    const safe=file.name.toLowerCase().replace(/[^a-z0-9._-]+/g,'-');
    const path=currentUser.id+'/'+crypto.randomUUID()+'-'+safe;
    const {error}=await sb.storage.from('levity-products').upload(path,file,{contentType:file.type,upsert:false});
    if(error)throw error;
    const {data}=sb.storage.from('levity-products').getPublicUrl(path);urls.push(data.publicUrl);
  }
  return urls;
}
$('product-form').addEventListener('submit',async e=>{
  e.preventDefault();const button=$('save-product');button.disabled=true;message('form-message','Сохраняем товар…');
  try{
    const photos=await uploadSelectedPhotos();
    const payload={name:$('product-name').value.trim(),price:Number($('product-price').value),category_id:$('product-category').value?Number($('product-category').value):null,description:$('product-description').value.trim(),materials:$('product-materials').value.trim(),size:$('product-size').value.trim(),photos,is_published:$('product-published').checked,updated_at:new Date().toISOString()};
    if(!payload.name)throw new Error('Укажите название товара.');
    let result;
    if($('product-id').value) result=await sb.from('products').update(payload).eq('id',$('product-id').value);
    else result=await sb.from('products').insert(payload);
    if(result.error)throw result.error;
    message('form-message','Товар успешно сохранён.',true);resetForm();await loadProducts();
  }catch(err){message('form-message','Ошибка: '+(err.message||'не удалось сохранить товар'));}
  finally{button.disabled=false;}
});
async function deleteProduct(p){
  if(!confirm('Удалить товар «'+p.name+'»?'))return;
  const {error}=await sb.from('products').delete().eq('id',p.id);
  if(error){alert('Не удалось удалить товар: '+error.message);return;}
  // Uploaded objects are deliberately not deleted automatically, so a failed DB action cannot orphan the product.
  await loadProducts();
}
sb.auth.onAuthStateChange((_event,session)=>{if(!session){currentUser=null;showLogin();}});
checkSession();
