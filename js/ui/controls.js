/**
 * Sliders for every pigment model, generated from each model's `params`.
 * Calls onChange(config) with a fresh config object on every change.
 */

export function renderControls(container, models, config, onChange) {
  let current = structuredClone(config);

  const groups = models.map((model) => {
    const values = current[model.id];
    const fieldset = document.createElement('fieldset');
    fieldset.className = 'control-group';

    const legend = document.createElement('legend');
    const toggle = document.createElement('input');
    toggle.type = 'checkbox';
    toggle.checked = values.enabled !== false;
    toggle.title = `Apply ${model.name}`;
    toggle.addEventListener('change', () => {
      current = { ...current, [model.id]: { ...current[model.id], enabled: toggle.checked } };
      onChange(current);
    });
    const legendLabel = document.createElement('label');
    legendLabel.append(toggle, ` ${model.name}`);
    legend.append(legendLabel);
    fieldset.append(legend);

    for (const spec of model.params) {
      fieldset.append(renderSlider(model, spec, values[spec.key], (value) => {
        current = { ...current, [model.id]: { ...current[model.id], [spec.key]: value } };
        onChange(current);
      }));
    }
    return fieldset;
  });

  container.replaceChildren(...groups);
}

function renderSlider(model, spec, value, onInput) {
  const id = `param-${model.id}-${spec.key}`;
  const wrapper = document.createElement('div');
  wrapper.className = 'control';
  if (spec.help) wrapper.title = spec.help;

  const label = document.createElement('label');
  label.htmlFor = id;
  label.textContent = spec.label;

  const output = document.createElement('output');
  output.htmlFor = id;

  const input = document.createElement('input');
  input.type = 'range';
  input.id = id;
  input.min = spec.min;
  input.max = spec.max;
  input.step = spec.step;
  input.value = value;

  const show = () => { output.textContent = `${formatValue(Number(input.value), spec.step)}${spec.unit ?? ''}`; };
  show();
  input.addEventListener('input', () => {
    show();
    onInput(Number(input.value));
  });

  wrapper.append(label, output, input);
  return wrapper;
}

function formatValue(value, step) {
  const decimals = step >= 1 ? 0 : Math.min(3, String(step).split('.')[1]?.length ?? 2);
  return value.toFixed(decimals);
}
