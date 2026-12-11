/** The list of paintings in the sidebar. */

export function renderGallery(listEl, items, onSelect) {
  listEl.replaceChildren(
    ...items.map((item) => {
      const li = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.id = item.id;
      button.setAttribute('aria-pressed', 'false');

      const title = document.createElement('span');
      title.className = 'item-title';
      title.textContent = item.title;
      const meta = document.createElement('span');
      meta.className = 'item-meta';
      meta.textContent = [item.year, item.collection].filter(Boolean).join(' · ');

      button.append(title, meta);
      li.append(button);
      return li;
    }),
  );

  listEl.onclick = (event) => {
    const button = event.target.closest('button[data-id]');
    if (button) onSelect(button.dataset.id);
  };
}

export function markSelected(listEl, id) {
  for (const button of listEl.querySelectorAll('button[data-id]')) {
    button.setAttribute('aria-pressed', String(button.dataset.id === id));
  }
}
