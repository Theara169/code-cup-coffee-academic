import { escapeHtml } from '../utils/dom.js';

export const confirmAction = ({ title, message, action }) => new Promise(resolve => {
  const dialog = document.createElement('dialog');
  dialog.className = 'brand-dialog';
  dialog.setAttribute('aria-labelledby', 'confirmation-heading');
  dialog.setAttribute('aria-describedby', 'confirmation-details');
  dialog.innerHTML = `<form method="dialog">
    <h2 id="confirmation-heading">${escapeHtml(title)}</h2>
    <p id="confirmation-details">${escapeHtml(message)}</p>
    <div class="brand-actions">
      <button class="btn btn-secondary" value="cancel" autofocus>Cancel</button>
      <button class="btn btn-primary" value="confirm">${escapeHtml(action)}</button>
    </div>
  </form>`;
  dialog.addEventListener('close', () => {
    const confirmed = dialog.returnValue === 'confirm';
    dialog.remove();
    resolve(confirmed);
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
});
