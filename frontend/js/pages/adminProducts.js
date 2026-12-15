import { $, escapeHtml, formatUSD, showToast } from '../utils/dom.js';
import { requireAdmin } from '../auth/auth.js';
import { authService } from '../services/authService.js';
import { productService } from '../services/productService.js';
import { bindProductImage } from '../components/productImage.js';
import { confirmAction } from '../components/confirmAction.js';
import { STORAGE_KEYS } from '../core/constants.js';
import { storage } from '../core/storage.js';

let products = [];
let categories = [];

const fallbackImage = '/assets/images/iced-latte.jpg';
const productRow = product => `
  <tr>
    <td><div class="admin-product-info">
      <img class="admin-product-image" alt="" loading="lazy" data-product-photo="${escapeHtml(product.id)}">
      <div><strong>${escapeHtml(product.name)}</strong>
        <p>${escapeHtml(product.tagline)}</p></div>
    </div></td>
    <td data-label="Category">${escapeHtml(product.categoryName || product.category)}</td>
    <td data-label="Price">${formatUSD(product.basePrice)}</td>
    <td data-label="Availability"><span class="badge ${product.isAvailable === false ? 'badge-secondary' : 'badge-success'}">
      ${product.isAvailable === false ? 'Unavailable' : 'Available'}</span>
      ${product.badge === 'Featured' ? '<span class="badge badge-gold">Featured</span>' : ''}
    </td>
    <td><div class="brand-actions">
      <button class="btn btn-secondary btn-sm" type="button" data-product-action="edit" data-id="${escapeHtml(product.id)}">Edit</button>
      <button class="btn btn-secondary btn-sm" type="button" data-product-action="variants" data-id="${escapeHtml(product.id)}">Options</button>
      <button class="btn btn-secondary btn-sm" type="button" data-product-action="visibility" data-id="${escapeHtml(product.id)}">
        ${product.isAvailable === false ? 'Show on menu' : 'Hide from menu'}
      </button>
      <button class="btn btn-secondary btn-sm" type="button" data-product-action="delete" data-id="${escapeHtml(product.id)}">Delete</button>
    </div></td>
  </tr>`;

const renderProducts = () => {
  const tbody = $('#products-table-tbody');
  const search = $('#search-drinks').value.toLowerCase().trim();
  const category = $('#filter-category').value;
  const availability = $('#filter-availability').value;
  const filtered = products.filter(p => (!category || p.categoryId === category) &&
    (!availability || String(p.isAvailable !== false) === availability) &&
    `${p.name} ${p.tagline}`.toLowerCase().includes(search));
  $('#products-total-count').textContent = `${filtered.length} ${filtered.length === 1 ? 'product' : 'products'}`;
  tbody.innerHTML = filtered.length
    ? filtered.map(productRow).join('')
    : '<tr><td colspan="5">No products match these filters.</td></tr>';
  tbody.querySelectorAll('[data-product-photo]').forEach((img, index) => {
    const product = filtered[index];
    bindProductImage(img, product.fallbackImageUrl || fallbackImage);
    img.src = product.imageUrl;
  });
};

const loadData = async () => {
  const feedback = $('#catalog-admin-feedback');
  const add = $('#btn-add-product');
  feedback.dataset.error = 'false';
  feedback.textContent = 'Loading menu…';
  add.disabled = true;
  try {
    await authService.getToken();
    const [available, unavailable, menuCategories] = await Promise.all([
      productService.getProducts(), productService.getProducts({ available: false }), productService.getCategories(),
    ]);
    products = [...available, ...unavailable];
    categories = menuCategories;
    const filter = $('#filter-category');
    const selected = filter.value;
    filter.innerHTML = '<option value="">All categories</option>' + categories.map(c =>
      `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');
    if (categories.some(c => c.id === selected)) filter.value = selected;
    add.disabled = categories.length === 0;
    renderProducts();
    feedback.textContent = categories.length ? '' : 'A menu category is required before you can add a product.';
  } catch {
    $('#products-total-count').textContent = 'Unavailable';
    feedback.dataset.error = 'true';
    feedback.innerHTML = '<span>Could not load menu data.</span> <button type="button" class="btn btn-secondary btn-sm">Retry</button>';
    $('button', feedback).addEventListener('click', loadData);
  }
};

const openEditor = (title, content) => {
  const dialog = document.createElement('dialog');
  dialog.className = 'brand-dialog';
  dialog.setAttribute('aria-labelledby', 'product-dialog-title');
  dialog.innerHTML = `<h2 id="product-dialog-title">${title}</h2>${content}`;
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  for (const button of dialog.querySelectorAll('[data-close]')) button.addEventListener('click', () => dialog.close());
  dialog.showModal();
  return dialog;
};

const readPhoto = async file => {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8_000_000) {
    throw new Error('Choose a JPG, PNG, or WebP file under 8 MB.');
  }
  const link = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = link;
    await image.decode();
    const scale = Math.min(1, 720 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fffaf3';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const photo = canvas.toDataURL('image/jpeg', .76);
    if (photo.length > 250_000) throw new Error('That image is too detailed. Choose a smaller photo.');
    return photo;
  } finally {
    URL.revokeObjectURL(link);
  }
};

const editorActions = action => `<p class="brand-feedback" data-error="true" role="status" data-editor-feedback></p>
  <div class="brand-actions"><button type="button" class="btn btn-secondary" data-close>Cancel</button>
    <button type="submit" class="btn btn-primary">${action}</button></div>`;

const saveForm = (dialog, submit, success, onSaved) => {
  const form = $('form', dialog);
  const button = $('[type="submit"]', form);
  const feedback = $('[data-editor-feedback]', dialog);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    feedback.textContent = '';
    try {
      await authService.getToken();
      const saved = await submit(form);
      dialog.close();
      showToast(success);
      await loadData();
      if (onSaved) await onSaved(saved);
    } catch (error) {
      feedback.textContent = error.message || 'Could not save your changes.';
    } finally {
      button.disabled = false;
    }
  });
};

const editProduct = product => {
  const dialog = openEditor(product ? 'Edit product' : 'Add product', `<form class="brand-fields">
    <label class="form-label">Product name<input required minlength="2" maxlength="200" name="name" class="form-input"
      value="${escapeHtml(product?.name || '')}" autofocus></label>
    <div class="brand-fields-pair">
      <label class="form-label">Category<select required class="form-input" name="categoryId">${categories.map(c =>
        `<option value="${escapeHtml(c.id)}" ${product?.categoryId === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}</select></label>
      <label class="form-label">Price (USD)<input required min="0" step=".01" name="basePrice" type="number"
        class="form-input" value="${product?.basePrice ?? ''}"></label>
    </div>
    <label class="form-label">Description<textarea class="form-input" name="description" rows="3">${escapeHtml(product?.tagline || '')}</textarea></label>
    <label class="form-label">Photo URL<input class="form-input" type="url" name="imageUrl"
      value="${escapeHtml(/^https?:/i.test(product?.sourceImageUrl || '') ? product.sourceImageUrl : '')}" placeholder="https://…"></label>
    <label class="form-label">Or upload a photo<input class="form-input" type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label>
    <div class="image-preview"><img alt="Product photo preview"><p role="status" data-photo-status></p>
      <button type="button" class="btn btn-secondary btn-sm" data-remove-photo>Remove photo</button></div>
    <div class="brand-fields-pair">
      <label class="brand-checkbox"><input type="checkbox" name="isAvailable" ${product?.isAvailable !== false ? 'checked' : ''}> Available on the menu</label>
      <label class="brand-checkbox"><input type="checkbox" name="isFeatured" ${product?.badge === 'Featured' ? 'checked' : ''}> Featured on the homepage</label>
    </div>
    ${product ? '' : '<p>After saving, add a size or serving option so customers can order this product.</p>'}
    ${editorActions('Save product')}
  </form>`);
  const form = $('form', dialog);
  const status = $('[data-photo-status]', dialog);
  const preview = $('.image-preview img', dialog);
  const fileInput = form.elements.photo;
  const urlInput = form.elements.imageUrl;
  const submitButton = $('[type="submit"]', form);
  let photo = product?.sourceImageUrl || '';
  let previewVersion = 0;
  const updatePreview = message => {
    preview.src = photo || fallbackImage;
    status.textContent = message;
  };
  preview.addEventListener('error', () => {
    if (!photo || preview.src.endsWith(fallbackImage)) return;
    preview.src = fallbackImage;
    status.textContent = 'This photo could not be previewed.';
  });
  updatePreview(photo ? 'Current product photo' : 'Default menu image');
  urlInput.addEventListener('input', () => {
    previewVersion++;
    submitButton.disabled = false;
    fileInput.value = '';
    photo = urlInput.value.trim();
    updatePreview(photo ? 'Photo from URL' : 'Default menu image');
  });
  $('[data-remove-photo]', dialog).addEventListener('click', () => {
    urlInput.value = '';
    urlInput.dispatchEvent(new Event('input'));
  });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if (!file) return;
    const version = ++previewVersion;
    submitButton.disabled = true;
    try {
      const image = await readPhoto(file);
      if (version !== previewVersion) return;
      photo = image;
      urlInput.value = '';
      updatePreview('Photo ready to save');
    } catch (error) {
      if (version === previewVersion) status.textContent = error.message || 'Could not open that image.';
    } finally {
      if (version === previewVersion) submitButton.disabled = false;
    }
  });
  saveForm(dialog, form => {
    const fields = form.elements;
    const data = { name: fields.name.value.trim(), categoryId: fields.categoryId.value,
      basePrice: Number(fields.basePrice.value), description: fields.description.value.trim(),
      imageUrl: photo, isAvailable: fields.isAvailable.checked, isFeatured: fields.isFeatured.checked };
    if (data.name.length < 2) throw new Error('Enter a product name with at least two characters.');
    if (urlInput.value.trim() && !/^https?:\/\//i.test(urlInput.value.trim())) {
      throw new Error('Enter an HTTPS or HTTP photo URL.');
    }
    return product ? productService.updateProduct(product.id, data) : productService.createProduct(data);
  }, 'Product saved', product ? null : saved => editOptions({ id: saved.id, name: saved.name }));
};

const editOptions = async product => {
  try {
    const detail = await productService.getProductById(product.id);
    if (!detail) throw new Error('Product no longer found.');
    const dialog = openEditor('Serving options', `<div class="brand-fields"><p>${escapeHtml(product.name)}</p>
      ${detail.variants.length ? `<ul>${detail.variants.map(v =>
        `<li>${escapeHtml(v.size)} · ${escapeHtml(v.temperature === 'N/A' ? 'Standard serving' : v.temperature)} · ${formatUSD(detail.basePrice + Number(v.price_adjustment))}</li>`).join('')}</ul>` : '<p>No orderable options yet.</p>'}
      <form class="brand-fields">
        <div class="brand-fields-pair">
          <label class="form-label">Size<select name="size" class="form-input"><option>Standard</option><option>Small</option><option>Medium</option><option>Large</option></select></label>
          <label class="form-label">Temperature<select name="temperature" class="form-input"><option value="N/A">None</option><option>Hot</option><option>Iced</option><option>Frappe</option></select></label>
        </div>
        <label class="form-label">Additional price (USD)<input class="form-input" type="number" name="adjustment" min="0" step=".01" value="0" required></label>
        ${editorActions('Add option')}
      </form></div>`);
    saveForm(dialog, form => {
      const { size, temperature, adjustment } = form.elements;
      if (detail.variants.some(v => v.size === size.value && v.temperature === temperature.value)) {
        throw new Error('That serving option already exists.');
      }
      return productService.addVariant(product.id, {
        name: [size.value, temperature.value === 'N/A' ? '' : temperature.value].filter(Boolean).join(' '),
        size: size.value, temperature: temperature.value, priceAdjustment: Number(adjustment.value),
      });
    }, 'Serving option added');
  } catch (error) {
    showToast(error.message || 'Could not open serving options.', 'error');
  }
};

export const initAdminProducts = async () => {
  if (!await requireAdmin()) return;
  $('#search-drinks').addEventListener('input', renderProducts);
  ['#filter-category', '#filter-availability'].forEach(id => $(id).addEventListener('change', renderProducts));
  $('#btn-add-product').addEventListener('click', () => editProduct());
  $('#products-table-tbody').addEventListener('click', async event => {
    const button = event.target.closest('[data-product-action]');
    const product = products.find(p => p.id === button?.dataset.id);
    if (!product) return;
    if (button.dataset.productAction === 'edit') editProduct(product);
    else if (button.dataset.productAction === 'variants') await editOptions(product);
    else if (button.dataset.productAction === 'visibility') {
      const showOnMenu = product.isAvailable === false;
      if (!showOnMenu && !await confirmAction({
        title: 'Hide from menu?',
        message: `Customers will be unable to order ${product.name} while it is hidden.`,
        action: 'Hide from menu',
      })) return;
      button.disabled = true;
      try {
        await authService.getToken();
        if (showOnMenu) await productService.updateProduct(product.id, { isAvailable: true });
        else await productService.archiveProduct(product.id);
        showToast(showOnMenu ? 'Product shown on the menu' : 'Product hidden from the menu');
        await loadData();
      } catch {
        showToast('Could not change menu visibility. Try again.', 'error');
      } finally {
        button.disabled = false;
      }
    } else if (button.dataset.productAction === 'delete') {
      if (!await confirmAction({
        title: 'Delete product?',
        message: `Permanently remove "${product.name}" from the LocalStorage catalog?`,
        action: 'Delete product',
      })) return;
      button.disabled = true;
      try {
        await productService.deleteProduct(product.id);
        showToast('Product deleted');
        await loadData();
      } catch {
        showToast('Could not delete product. Try again.', 'error');
      } finally {
        button.disabled = false;
      }
    }
  });
  storage.subscribe(STORAGE_KEYS.PRODUCTS, loadData);
  await loadData();
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAdminProducts);
else initAdminProducts();
