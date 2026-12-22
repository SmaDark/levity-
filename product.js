(async function loadProductDetails() {
  const status = document.getElementById('product-status');
  const content = document.getElementById('product-content');
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  const sectionHint = params.get('section') === 'jewelry' ? 'jewelry' : 'flowers';
  const money = value => new Intl.NumberFormat('ru-RU').format(Number(value || 0)) + ' ₽';

  function showError(text) {
    status.textContent = text;
    status.hidden = false;
  }
  function addSpec(label, value) {
    if (!value) return;
    const term = document.createElement('dt');
    const description = document.createElement('dd');
    term.textContent = label;
    description.textContent = value;
    document.getElementById('product-specs').append(term, description);
  }

  if (!id) {
    showError('Не удалось определить изделие. Вернитесь в каталог и выберите товар ещё раз.');
    return;
  }
  if (!window.supabase || !window.LEVITY_SUPABASE_URL || !window.LEVITY_SUPABASE_KEY) {
    showError('Не удалось подключиться к каталогу. Попробуйте обновить страницу.');
    return;
  }

  try {
    const client = window.supabase.createClient(window.LEVITY_SUPABASE_URL, window.LEVITY_SUPABASE_KEY);
    const { data: product, error } = await client
      .from('products')
      .select('id,name,price,description,materials,size,photos')
      .eq('id', id)
      .eq('is_published', true)
      .maybeSingle();
    if (error) throw error;
    if (!product) {
      showError('Это изделие не найдено или больше не опубликовано.');
      return;
    }

    // The catalog link already passes the section in the URL. Avoid a nested
    // categories() join here so the detail page does not depend on PostgREST
    // relationship metadata being available for this public request.
    const section = sectionHint;
    const sectionName = section === 'jewelry' ? 'JEWELRY' : 'FLOWERS';
    document.title = `${product.name} — LEVITY`;
    document.getElementById('product-back').href = section === 'jewelry' ? 'jewelry.html' : 'flowers.html';
    document.getElementById('product-back').textContent = '← Вернуться в каталог';
    document.getElementById('product-eyebrow').textContent = `LEVITY · ${sectionName}`;
    document.getElementById('product-name').textContent = product.name || 'Изделие LEVITY';
    document.getElementById('product-price').textContent = money(product.price);

    const description = document.getElementById('product-description');
    description.textContent = product.description || '';
    description.hidden = !product.description;
    addSpec('Материалы', product.materials);
    addSpec('Размер', product.size);

    const photos = Array.isArray(product.photos) ? product.photos.filter(url => typeof url === 'string' && /^https:\/\//i.test(url)) : [];
    const main = document.getElementById('product-main-image');
    const thumbs = document.getElementById('product-thumbnails');
    if (photos.length) {
      const mainImg = document.createElement('img');
      mainImg.src = photos[0];
      mainImg.alt = product.name || 'Изделие LEVITY';
      mainImg.loading = 'eager';
      main.appendChild(mainImg);
      photos.forEach((url, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'product-thumb' + (index === 0 ? ' active' : '');
        button.setAttribute('aria-label', `Показать фотографию ${index + 1}`);
        const image = document.createElement('img');
        image.src = url;
        image.alt = '';
        image.loading = 'lazy';
        button.appendChild(image);
        button.addEventListener('click', () => {
          mainImg.src = url;
          thumbs.querySelectorAll('button').forEach(item => item.classList.remove('active'));
          button.classList.add('active');
        });
        thumbs.appendChild(button);
      });
    } else {
      const placeholder = document.createElement('span');
      placeholder.textContent = sectionName;
      main.appendChild(placeholder);
      main.classList.add('is-placeholder');
    }

    const order = document.getElementById('product-order');
    const orderText = `Здравствуйте! Меня интересует изделие LEVITY: ${product.name}.`;
    order.href = `https://wa.me/79098060330?text=${encodeURIComponent(orderText)}`;
    order.target = '_blank';
    order.rel = 'noopener';

    status.hidden = true;
    content.hidden = false;
  } catch (error) {
    console.error('LEVITY product details:', error);
    showError('Не удалось загрузить изделие. Проверьте подключение и попробуйте ещё раз.');
  }
})();
