const menuButton = document.querySelector('.menu-button');
const navigation = document.querySelector('.navigation');
if (menuButton && navigation) {
  menuButton.addEventListener('click', () => {
    const open = navigation.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.textContent = open ? '×' : '☰';
  });
  navigation.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    navigation.classList.remove('open');
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.textContent = '☰';
  }));
}
document.querySelectorAll('#year').forEach(el => el.textContent = new Date().getFullYear());

// Public pages read a static JSON catalogue from GitHub, never from Supabase.
window.LEVITY_CATALOG_URL = 'https://raw.githubusercontent.com/smadark/levity-/main/catalog.json';
window.loadLevityCatalog = async function () {
  const response = await fetch(`${window.LEVITY_CATALOG_URL}?v=${Date.now()}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Catalog request failed (${response.status})`);
  return response.json();
};

(async function loadCatalog() {
  const root = document.querySelector('[data-catalog-section]');
  if (!root) return;
  const section = root.dataset.catalogSection;
  const grid = document.getElementById('product-grid');
  const categoryBar = document.getElementById('catalog-categories');
  const status = document.getElementById('catalog-status');
  try {
    const catalog = await window.loadLevityCatalog();
    const categories = (catalog.categories || []).filter(c => c.section === section && c.is_active !== false).sort((a,b) => Number(a.sort_order||0)-Number(b.sort_order||0));
    const categoryIds = new Set(categories.map(c => String(c.id)));
   const visibleProducts = (catalog.products || []).filter(p => p.is_published === true && p.category_id && categoryIds.has(String(p.category_id)));
    if (categoryBar) {
      categoryBar.replaceChildren();
      categories.forEach(cat => {
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'catalog-filter'; btn.textContent = cat.name;
        btn.addEventListener('click', () => {
          categoryBar.querySelectorAll('button').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          render(visibleProducts.filter(p => String(p.category_id) === String(cat.id)));
        });
        categoryBar.appendChild(btn);
      });
      const all = document.createElement('button');
      all.type = 'button'; all.className = 'catalog-filter active'; all.textContent = 'Все работы';
      all.addEventListener('click', () => {
        categoryBar.querySelectorAll('button').forEach(b => b.classList.remove('active'));
        all.classList.add('active'); render(visibleProducts);
      });
      categoryBar.prepend(all);
    }
    function render(items) {
      grid.replaceChildren();
      if (!items.length) {
        const empty = document.createElement('p'); empty.className = 'catalog-empty';
        empty.textContent = 'Пока здесь нет опубликованных работ. Новые изделия скоро появятся.';
        grid.appendChild(empty); return;
      }
      items.forEach(product => {
        const link = document.createElement('a'); link.className = 'live-product-link'; link.href = `product.html?id=${encodeURIComponent(product.id)}&section=${encodeURIComponent(section)}`; link.setAttribute('aria-label', `Подробнее: ${product.name}`);
        const card = document.createElement('article'); card.className = 'live-product-card';
        const imgWrap = document.createElement('div'); imgWrap.className = 'live-product-image';
        if (product.photos && product.photos[0]) {
          const img = document.createElement('img'); img.src = product.photos[0]; img.alt = product.name; img.loading = 'lazy'; imgWrap.appendChild(img);
        } else {
          const placeholder = document.createElement('span'); placeholder.textContent = section === 'flowers' ? 'FLOWERS' : 'JEWELRY'; imgWrap.appendChild(placeholder);
        }
        const title = document.createElement('h3'); title.textContent = product.name;
        const price = document.createElement('p'); price.className = 'live-product-price';
        price.textContent = new Intl.NumberFormat('ru-RU').format(Number(product.price || 0)) + ' ₽';
        const description = document.createElement('p'); description.className = 'live-product-description'; description.textContent = product.description || '';
        card.append(imgWrap, title, price);
        if (description.textContent) card.appendChild(description);
        link.appendChild(card); grid.appendChild(link);
      });
    }
    render(visibleProducts);
    if (status) status.textContent = visibleProducts.length ? '' : 'Каталог пока наполняется. Скоро здесь появятся новые работы.';
  } catch (err) {
    console.error('LEVITY catalog:', err);
    if (status) status.textContent = 'Не удалось загрузить каталог. Попробуйте обновить страницу позже.';
  }
})();
