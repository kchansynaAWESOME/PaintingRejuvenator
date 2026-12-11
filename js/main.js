/**
 * App entry point: loads the painting list, wires the UI together and keeps
 * the current selection and settings.
 *
 *   gallery / upload --> image/loader --> processing/client --(worker)--> restoration/pipeline
 *                                                                          |
 *   ui/controls (settings) --------------------------------------------------+
 *                                                                          v
 *                                                                   ui/compare (canvases)
 */

import { createTestSwatch } from './image/testSwatch.js';
import { imageToImageData, loadImage, loadImageFromFile, loadMask } from './image/loader.js';
import { RestorationClient } from './processing/client.js';
import { MODELS, buildConfig } from './restoration/registry.js';
import { CompareView } from './ui/compare.js';
import { renderControls } from './ui/controls.js';
import { markSelected, renderGallery } from './ui/gallery.js';

const TEST_SWATCH = {
  id: 'test-swatch',
  title: 'Test colour chart',
  generated: true,
  notes:
    'Generated swatches. The top row should brighten into fresh chrome yellows; the bottom row should barely change.',
  presets: {},
};

const $ = (selector) => document.querySelector(selector);

const ui = {
  gallery: $('#gallery'),
  controls: $('#controls'),
  reset: $('#reset-button'),
  fileInput: $('#file-input'),
  dropzone: $('#dropzone'),
  title: $('#viewer-title'),
  meta: $('#viewer-meta'),
  notes: $('#viewer-notes'),
  status: $('#status'),
};

const state = {
  items: [],
  item: null,
  config: null,
  notice: '', // e.g. "image not found", kept while the fallback is shown
  generation: 0, // bumps on every image change so stale results are dropped
};

const client = new RestorationClient();
const compare = new CompareView($('#compare'));

init();

async function init() {
  const paintings = await fetchPaintings();
  state.items = [...paintings, TEST_SWATCH];
  renderGallery(ui.gallery, state.items, (id) => selectItem(state.items.find((i) => i.id === id)));

  for (const radio of document.querySelectorAll('input[name="view-mode"]')) {
    radio.addEventListener('change', () => compare.setMode(radio.value));
  }
  ui.reset.addEventListener('click', () => {
    if (state.item) applyConfig(buildConfig(state.item.presets), { rerenderControls: true });
  });
  wireUpload();

  await selectItem(state.items[0]);
}

async function fetchPaintings() {
  try {
    const response = await fetch('data/paintings.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()).paintings ?? [];
  } catch (err) {
    console.warn('Could not load data/paintings.json', err);
    return [];
  }
}

function wireUpload() {
  ui.fileInput.addEventListener('change', () => {
    const file = ui.fileInput.files?.[0];
    if (file) selectUpload(file);
    ui.fileInput.value = '';
  });
  ui.dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    ui.dropzone.classList.add('dragging');
  });
  ui.dropzone.addEventListener('dragleave', () => ui.dropzone.classList.remove('dragging'));
  ui.dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    ui.dropzone.classList.remove('dragging');
    const file = e.dataTransfer?.files?.[0];
    if (file) selectUpload(file);
  });
}

function selectUpload(file) {
  return selectItem({
    id: 'upload',
    title: file.name,
    artist: 'Your image',
    file,
    notes:
      'Your own image, run through the same chrome-yellow model. Other yellows did not age like this, so treat it as a filter, not a restoration.',
    presets: {},
  });
}

/** @param {string} [notice] a message that stays visible while this item is shown */
async function selectItem(item, notice = '') {
  if (!item) return;
  const generation = ++state.generation;
  state.notice = notice;
  markSelected(ui.gallery, item.id);
  setStatus(`Loading ${item.title}…`);

  let imageData;
  let mask = null;
  try {
    imageData = await loadItemPixels(item);
    if (item.mask) {
      mask = await loadMask(item.mask, imageData.width, imageData.height).catch((err) => {
        console.warn(`Mask ignored: ${err.message}`);
        return null;
      });
    }
  } catch (err) {
    if (generation !== state.generation) return;
    console.warn(err);
    if (item.image) {
      await selectItem(
        TEST_SWATCH,
        `Image not found: ${item.image} (see images/paintings/README.md). Showing the test chart instead.`,
      );
    } else {
      setStatus(err.message);
    }
    return;
  }
  if (generation !== state.generation) return;

  state.item = item;
  showDetails(item);
  compare.setBefore(imageData);
  client.setImage(imageData, mask);
  applyConfig(buildConfig(item.presets), { rerenderControls: true });
}

async function loadItemPixels(item) {
  if (item.generated) return createTestSwatch();
  if (item.file) return imageToImageData(await loadImageFromFile(item.file));
  return imageToImageData(await loadImage(item.image));
}

function applyConfig(config, { rerenderControls = false } = {}) {
  state.config = config;
  if (rerenderControls) renderControls(ui.controls, MODELS, config, (next) => applyConfig(next));
  restore();
}

async function restore() {
  const generation = state.generation;
  const started = performance.now();
  setStatus('Restoring…');
  try {
    const result = await client.process(state.config, { outputWeights: true });
    if (!result || generation !== state.generation) return; // superseded
    if (!compare.setAfter(result.pixels)) return;
    compare.setWeights(result.weights);
    setStatus(`Restored in ${Math.round(performance.now() - started)} ms.`);
  } catch (err) {
    console.error(err);
    setStatus(`Restoration failed: ${err.message}`);
  }
}

function showDetails(item) {
  ui.title.textContent = item.title;
  ui.meta.textContent = [item.artist, item.year, item.collection].filter(Boolean).join(' · ');
  if (item.source) {
    const link = document.createElement('a');
    link.href = item.source;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = 'photo source';
    ui.meta.append(' · ', link);
  }
  ui.notes.textContent = item.notes ?? '';
}

function setStatus(message) {
  ui.status.textContent = [state.notice, message].filter(Boolean).join(' ');
}
