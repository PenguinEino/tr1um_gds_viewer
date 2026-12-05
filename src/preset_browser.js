// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 PenguinEino.
import { GDS_PRESETS } from './gds_presets.js';
import { t, setText } from './i18n.js';

const EYE_OPEN =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_CLOSED =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';

// onHide(url, cells) receives every cell currently hidden in that chip.
export function createPresetBrowser(onLoad, onHide) {
  const list = document.getElementById('presetList');
  const search = document.getElementById('presetSearch');
  const empty = document.getElementById('presetEmpty');
  const entries = GDS_PRESETS.map((preset) => {
    const card = document.createElement('article');
    card.className = 'preset-card';
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'preset-open';
    open.setAttribute('aria-label', preset.name);
    const preview = document.createElement('div');
    preview.className = 'preset-preview';
    const image = document.createElement('img');
    image.src = preset.preview;
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    image.referrerPolicy = 'no-referrer';
    preview.append(image);
    image.addEventListener(
      'error',
      () => {
        image.hidden = true;
        const fallback = document.createElement('span');
        setText(fallback, 'Preview unavailable');
        preview.append(fallback);
      },
      { once: true },
    );
    const name = document.createElement('h3');
    name.textContent = preset.name;
    open.append(preview, name);
    open.addEventListener('click', () => onLoad(preset.url));
    card.append(open);
    const members = document.createElement('div');
    members.className = 'preset-members';
    const groups = new Map();
    const focusButtons = [];
    const hideButtons = [];
    for (const member of preset.members) {
      const key = JSON.stringify([member.design, member.cells]);
      if (!groups.has(key)) groups.set(key, { ...member, names: [] });
      groups.get(key).names.push(member.name);
    }
    for (const circuit of [...groups.values(), ...(preset.additionalCircuits ?? [])]) {
      const row = document.createElement('div');
      row.className = 'preset-circuit-row';
      const focus = document.createElement('button');
      focus.type = 'button';
      focus.className = 'preset-circuit-focus';
      focus.setAttribute(
        'aria-label',
        [preset.name, circuit.design, ...(circuit.names ?? [])].join(' · '),
      );
      const heading = document.createElement('span');
      heading.className = 'preset-circuit-name';
      heading.textContent = circuit.design;
      focus.append(heading);
      if (circuit.names?.length) {
        const names = document.createElement('span');
        names.className = 'preset-credit-names';
        names.textContent = circuit.names.join(' · ');
        focus.append(names);
      }
      focus.addEventListener('click', () => onLoad(preset.url, circuit.cells));
      focusButtons.push({ button: focus, cells: circuit.cells });
      const source = document.createElement('a');
      source.className = 'preset-circuit-source';
      source.textContent = '↗';
      source.href = circuit.names?.length ? circuit.url : preset.repository;
      source.target = '_blank';
      source.rel = 'noopener noreferrer';
      source.dataset.i18nAria = 'Circuit source';
      source.setAttribute('aria-label', t('Circuit source'));
      const hide = document.createElement('button');
      hide.type = 'button';
      hide.className = 'preset-circuit-hide';
      const target = { button: hide, cells: circuit.cells, hidden: false };
      hideButtons.push(target);
      setHidden(target, false);
      hide.addEventListener('click', () => {
        setHidden(target, !target.hidden);
        onHide(
          preset.url,
          hideButtons.filter((item) => item.hidden).flatMap((item) => item.cells),
        );
      });
      target.row = row;
      row.append(focus, hide, source);
      members.append(row);
    }
    const footer = document.createElement('div');
    footer.className = 'preset-footer';
    const repo = document.createElement('a');
    repo.href = preset.repository;
    repo.target = '_blank';
    repo.rel = 'noopener noreferrer';
    const icon = document.createElement('img');
    icon.src = 'icons/github.svg';
    icon.alt = '';
    const repoText = document.createElement('span');
    repoText.dataset.i18n = 'Repository';
    repoText.textContent = t('Repository');
    repo.append(icon, repoText);
    footer.append(repo);
    card.append(members, footer);
    list.append(card);
    return {
      preset,
      card,
      open,
      focusButtons,
      hideButtons,
      searchText:
        `${preset.name} ${preset.description} ${preset.members.map((m) => m.name).join(' ')}`.toLocaleLowerCase(),
    };
  });
  function filter() {
    const query = search.value.trim().toLocaleLowerCase();
    list.scrollTop = 0;
    let count = 0;
    for (const entry of entries) {
      entry.card.hidden = !entry.searchText.includes(query);
      if (!entry.card.hidden) count++;
    }
    empty.hidden = count !== 0;
    document.getElementById('presetCount').textContent = String(count);
  }
  function setHidden(target, hidden) {
    target.hidden = hidden;
    target.button.innerHTML = hidden ? EYE_CLOSED : EYE_OPEN;
    target.button.setAttribute('aria-pressed', String(hidden));
    target.button.dataset.i18nAria = hidden ? 'Show circuit' : 'Hide circuit';
    target.button.setAttribute('aria-label', t(target.button.dataset.i18nAria));
    target.button.title = t(target.button.dataset.i18nAria);
    target.row?.classList.toggle('hidden-circuit', hidden);
  }
  search.addEventListener('input', filter);
  filter();
  return {
    setBusy(busy) {
      for (const { open, focusButtons, hideButtons } of entries) {
        open.disabled = busy;
        for (const { button } of [...focusButtons, ...hideButtons]) button.disabled = busy;
      }
      list.setAttribute('aria-busy', String(busy));
    },
    setActive(url, cells = []) {
      for (const { preset, card, open, focusButtons, hideButtons } of entries) {
        const active = preset.url === url;
        if (!active) for (const target of hideButtons) if (target.hidden) setHidden(target, false);
        card.classList.toggle('active', active);
        open.setAttribute('aria-pressed', String(active));
        for (const target of focusButtons) {
          const focused =
            active &&
            cells.length > 0 &&
            target.cells.length === cells.length &&
            target.cells.every((name) => cells.includes(name));
          target.button.classList.toggle('focused', focused);
          target.button.setAttribute('aria-pressed', String(focused));
        }
      }
    },
  };
}
