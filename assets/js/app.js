(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const state = { data: [], view: 'cards', status: 'loading', selectedSectors: new Set() };
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
  const escape = value => String(value || '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const compare = (a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base', numeric: true });
  const shortUnit = value => value.replace(/^MEDRADIUS\s+/i, '').replace(/CLINICA/i, 'Clínica').replace(/CONSULTÓRIO/i, 'Consultório').replace(/HOSPITAL/i, 'Hospital').replace(/MANGABEIRAS/i, 'Mangabeiras');
  const units = () => [...new Set(state.data.map(x => x.local).filter(Boolean))].sort(compare);
  function route() {
    const directory = location.hash.startsWith('#diretorio');
    $('homeView').hidden = directory; $('directoryView').hidden = !directory;
    document.querySelectorAll('[data-nav]').forEach(link => link.classList.toggle('active', link.dataset.nav === (directory ? 'diretorio' : 'inicio')));
    if (directory) { const params = new URLSearchParams(location.hash.split('?')[1] || ''); const unit = params.get('unidade'); $('unitFilter').value = unit && units().includes(unit) ? unit : ''; state.selectedSectors.clear(); updateSectors(); render(); }
    window.scrollTo(0, 0);
  }
  function renderUnits() {
    const container = $('unitCards'); container.replaceChildren();
    units().forEach(unit => {
      const count = state.data.filter(item => item.local === unit).length;
      const a = document.createElement('a'); a.className = 'unit-card'; a.href = '#diretorio?unidade=' + encodeURIComponent(unit);
      a.innerHTML = `<span class="unit-label">UNIDADE</span><h3>${escape(shortUnit(unit))}</h3><div class="unit-bottom"><p>${count} ramais</p><span aria-hidden="true">›</span></div>`;
      container.append(a);
    });
    if (!units().length) container.textContent = 'Nenhuma unidade disponível.';
  }
  function updateSectors() {
    const unit = $('unitFilter').value;
    const sectors = [...new Set(state.data.filter(x => !unit || x.local === unit).map(x => x.setor).filter(Boolean))].sort(compare);
    $('sectorFilter').replaceChildren(new Option('Todos os setores', ''));
    sectors.forEach(sector => $('sectorFilter').add(new Option(sector, sector)));
    for (const value of state.selectedSectors) if (!sectors.includes(value)) state.selectedSectors.delete(value);
  }
  function syncDropdown(id) {
    const select = $(id), menu = $(id + 'Menu'), dropdown = $(id + 'Dropdown');
    const selected = select.options[select.selectedIndex];
    const sectorMode = id === 'sectorFilter';
    const previousSearch = sectorMode && dropdown.open ? (menu.querySelector('.unit-dropdown-search')?.value || '') : '';
    const previousScroll = sectorMode && dropdown.open ? menu.scrollTop : 0;
    const chosen = [...state.selectedSectors];
    $(id + 'Selected').textContent = sectorMode ? (chosen.length === 0 ? 'Todos os setores' : chosen.length === 1 ? chosen[0] : chosen.length + ' setores selecionados') : (selected ? selected.textContent : '');
    menu.replaceChildren();
    const options = document.createElement('div'); options.className = 'unit-dropdown-options';
    if (id === 'sectorFilter') {
      const search = document.createElement('input'); search.type = 'search'; search.className = 'unit-dropdown-search'; search.placeholder = 'Pesquisar setor'; search.setAttribute('aria-label', search.placeholder); search.autocomplete = 'off'; search.value = previousSearch;
      const empty = document.createElement('p'); empty.className = 'unit-dropdown-empty'; empty.textContent = 'Nenhuma opção encontrada.'; empty.hidden = true;
      menu.append(search, options, empty);
      search.addEventListener('input', () => { const term = normalize(search.value.trim()); let matches = 0; for (const button of options.children) { const visible = !term || normalize(button.dataset.search).includes(term); button.hidden = !visible; if (visible) matches++; } empty.hidden = matches !== 0; });
    } else menu.append(options);
    for (const option of select.options) {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'unit-option'; button.dataset.search = option.textContent; const isSelected = sectorMode ? (option.value ? state.selectedSectors.has(option.value) : state.selectedSectors.size === 0) : option.value === select.value; button.setAttribute('aria-pressed', String(isSelected));
      const label = document.createElement('span'); label.textContent = option.textContent;
      const check = document.createElement('span'); check.className = 'unit-option-check'; check.setAttribute('aria-hidden', 'true'); check.textContent = isSelected ? '✓' : '';
      button.append(label, check); button.addEventListener('click', event => { if (sectorMode) { event.stopPropagation(); if (!option.value) state.selectedSectors.clear(); else if (state.selectedSectors.has(option.value)) state.selectedSectors.delete(option.value); else state.selectedSectors.add(option.value); render(); dropdown.querySelector('.unit-dropdown-search')?.focus({preventScroll:true}); } else { select.value = option.value; dropdown.open = false; select.dispatchEvent(new Event('change')); dropdown.querySelector('summary').focus(); } }); options.append(button);
    }
    if (sectorMode && previousSearch) { const search = menu.querySelector('.unit-dropdown-search'); search.dispatchEvent(new Event('input')); }
    if (sectorMode && dropdown.open) menu.scrollTop = previousScroll;
  }
  for (const id of ['unitFilter', 'sectorFilter']) {
    const dropdown = $(id + 'Dropdown');
    dropdown.addEventListener('toggle', () => { if (dropdown.open) { for (const other of ['unitFilter', 'sectorFilter']) if (other !== id) $(other + 'Dropdown').open = false; dropdown.querySelector('.unit-dropdown-search')?.focus(); } });
    dropdown.addEventListener('keydown', event => { if (event.key === 'Escape' && dropdown.open) { event.preventDefault(); dropdown.open = false; dropdown.querySelector('summary').focus(); } });
  }
  document.addEventListener('click', event => { for (const id of ['unitFilter', 'sectorFilter']) { const dropdown = $(id + 'Dropdown'); if (!dropdown.contains(event.target)) dropdown.open = false; } });
  function makeDirectoryCard(item) {
    const card = document.createElement('article'); card.className = 'result-card';
        const details = document.createElement('div'); details.className = 'result-details';
        const sectorName = document.createElement('h4'); sectorName.textContent = item.setor || 'Setor não informado';
        details.append(sectorName);
        const pairs = window.RamaisContacts.parse(item.subsetor, item.colaborador);
        if (pairs.some(pair => pair.subsetor || pair.colaborador)) { const list = document.createElement('div'); list.className = 'directory-contact-list'; for (const pair of pairs) { if (!pair.subsetor && !pair.colaborador) continue; const entry = document.createElement('div'); entry.className = 'directory-contact'; const role = document.createElement('span'); role.textContent = pair.subsetor || '—'; const person = document.createElement('span'); person.textContent = pair.colaborador || '—'; entry.append(role,person); list.append(entry); } details.append(list); }
        const action = document.createElement('div'); action.className = 'directory-action';
        const number = document.createElement('div'); number.className = 'result-number'; const caption = document.createElement('small'); caption.textContent = 'Ramal'; const value = document.createElement('strong'); value.textContent = item.ramal || '—'; number.append(caption,value);
        const button = document.createElement('button'); button.className = 'copy-button'; button.type = 'button'; button.textContent = 'Copiar'; button.setAttribute('aria-label', 'Copiar ramal ' + item.ramal + ', ' + (item.setor || 'setor não informado')); button.addEventListener('click', () => copy(item.ramal)); action.append(number,button); card.append(details,action);return card;
  }
  const dialog = $('rangeDialog');
  const start = $('ramalFrom'), end = $('ramalTo');
  let range = { from: '', to: '', order: '' };

  function matchesRange(item, { from, to }) {
    if (!from && !to) return true;
    const number = item.ramal.trim();
    return /^\d+$/.test(number) && (!from || Number(number) >= Number(from)) &&
      (!to || Number(number) <= Number(to));
  }

  function matchingRows(bounds) {
    const query = normalize($('search').value.trim()), unit = $('unitFilter').value;
    return state.data.filter(x => (!unit || x.local === unit) &&
      (!state.selectedSectors.size || state.selectedSectors.has(x.setor)) &&
      matchesRange(x, bounds) && (!query || [x.ramal, x.local, x.setor, x.subsetor, x.colaborador]
        .some(value => normalize(value).includes(query))));
  }

  function setRange(from, to, order = '') {
    range = { from, to, order };
    $('rangeLabel').textContent = from && to ? 'Ramais ' + from + ' a ' + to :
      from ? 'A partir de ' + from : to ? 'Até ' + to : 'Intervalo de ramais';
    if (order) {
      const direction = order === 'asc' ? 'Menor para o maior' : 'Maior para o menor';
      if (!from && !to) $('rangeLabel').textContent = direction;
      else $('rangeLabel').textContent += order === 'asc' ? ' ↑' : ' ↓';
      $('rangeOpen').title = direction;
    } else $('rangeOpen').removeAttribute('title');
    $('rangeOpen').classList.toggle('has-range', Boolean(order));
  }

  function previewRange() {
    const from = start.value.trim(), to = end.value.trim();
    const invalid = !/^\d*$/.test(from) || !/^\d*$/.test(to);
    const error = invalid ? 'Use apenas números.' :
      from && to && Number(from) > Number(to) ? 'O início deve ser menor ou igual ao fim.' : '';
    for (const field of [start, end]) field.setAttribute('aria-invalid', String(Boolean(error)));
    $('rangeApply').disabled = Boolean(error);
    const count = matchingRows({ from, to }).length;
    $('rangeFeedback').textContent = error || (state.status !== 'ready' ? 'Informe um ou os dois limites.' :
      count === 1 ? '1 ramal encontrado' : count + ' ramais encontrados');
  }

  $('rangeOpen').onclick = () => {
    start.value = range.from;
    end.value = range.to;
    $('rangeForm').elements.order.value = range.order || 'asc';
    previewRange();
    dialog.showModal();
  };
  $('rangeForm').oninput = previewRange;
  $('rangeForm').onsubmit = event => {
    event.preventDefault();
    previewRange();
    if ($('rangeApply').disabled) return;
    setRange(start.value.trim(), end.value.trim(), $('rangeForm').elements.order.value);
    dialog.close();
    render();
  };
  $('rangeClear').onclick = () => { setRange('', ''); dialog.close(); render(); };
  $('rangeClose').onclick = () => dialog.close();
  dialog.onclick = event => { if (event.target === dialog) dialog.close(); };

  function render() {
    if (state.status !== 'ready') { $('emptyState').hidden = true; $('errorState').hidden = state.status !== 'error'; return; }
    $('errorState').hidden = true;
    syncDropdown('unitFilter'); syncDropdown('sectorFilter');
    if (dialog.open) previewRange();
    const expandSectors = Boolean($('search').value.trim() || state.selectedSectors.size);
    const expandUnits = Boolean(expandSectors || $('unitFilter').value || range.order);
    const items = matchingRows(range).sort((a,b) => {
      const unitOrder = compare(a.local,b.local);
      if (unitOrder) return unitOrder;
      const numberOrder = compare(a.ramal.trim(), b.ramal.trim());
      if (!range.order) return compare(a.setor,b.setor) || numberOrder;
      return (range.order === 'desc' ? -numberOrder : numberOrder) || compare(a.setor,b.setor);
    });
    $('resultInfo').textContent = `${items.length} ${items.length === 1 ? 'ramal encontrado' : 'ramais encontrados'}`;
    const expanded = new Set([...$('results').querySelectorAll('details[open]')].map(item => item.dataset.group));
    $('results').replaceChildren(); $('emptyState').hidden = items.length !== 0;
    const groups = new Map();
    for (const item of items) { const name = item.local || 'Unidade não informada'; if (!groups.has(name)) groups.set(name, []); groups.get(name).push(item); }
    if (state.view === 'grouped') {
      for (const [name, entries] of groups) {
        const unitGroup = document.createElement('details'); unitGroup.className = 'directory-unit-group'; unitGroup.dataset.group = 'unit:' + name; unitGroup.open = expandUnits || expanded.has(unitGroup.dataset.group);
        const summary = document.createElement('summary'); const label = document.createElement('strong'); label.textContent = shortUnit(name); const count = document.createElement('span'); count.className = 'directory-expand-count'; count.textContent = entries.length + (entries.length === 1 ? ' ramal' : ' ramais'); summary.append(label,count); unitGroup.append(summary);
        if (range.order) {
          const cards = document.createElement('div');
          cards.className = 'directory-cards directory-unit-body';
          for (const item of entries) cards.append(makeDirectoryCard(item));
          unitGroup.append(cards);
          $('results').append(unitGroup);
          continue;
        }
        const body = document.createElement('div'); body.className = 'directory-unit-body'; const sectors = new Map();
        for (const item of entries) { const sectorName = item.setor || 'Setor não informado'; if (!sectors.has(sectorName)) sectors.set(sectorName, []); sectors.get(sectorName).push(item); }
        for (const [sectorName, sectorItems] of sectors) {
          const sectorGroup = document.createElement('details'); sectorGroup.className = 'directory-sector-group'; sectorGroup.dataset.group = 'sector:' + JSON.stringify([name,sectorName]); sectorGroup.open = expandSectors || expanded.has(sectorGroup.dataset.group);
          const sectorSummary = document.createElement('summary'); const sectorLabel = document.createElement('strong'); sectorLabel.textContent = sectorName; const sectorCount = document.createElement('span'); sectorCount.className = 'directory-expand-count'; sectorCount.textContent = sectorItems.length + (sectorItems.length === 1 ? ' ramal' : ' ramais'); sectorSummary.append(sectorLabel,sectorCount); sectorGroup.append(sectorSummary);
          const cards = document.createElement('div'); cards.className = 'directory-cards directory-sector-cards'; for (const item of sectorItems) cards.append(makeDirectoryCard(item)); sectorGroup.append(cards); body.append(sectorGroup);
        }
        unitGroup.append(body); $('results').append(unitGroup);
      }
      return;
    }
    for (const [name, entries] of groups) {
      const group = document.createElement('section'); group.className = 'directory-group';
      const heading = document.createElement('div'); heading.className = 'directory-group-heading';
      const headingText = document.createElement('div'); const label = document.createElement('span'); label.className = 'directory-group-label'; label.textContent = 'UNIDADE';
      const title = document.createElement('h3'); title.textContent = shortUnit(name); headingText.append(label, title);
      const count = document.createElement('span'); count.className = 'directory-group-count'; count.textContent = entries.length + (entries.length === 1 ? ' ramal' : ' ramais'); heading.append(headingText, count); group.append(heading);
      const cards = document.createElement('div'); cards.className = 'directory-cards';
      for (const item of entries) {
        cards.append(makeDirectoryCard(item));
      }
      group.append(cards); $('results').append(group);
    }
  }
  async function copy(value) {
    try {
      if (!navigator.clipboard || !window.isSecureContext) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(String(value)); toast(`Ramal ${value} copiado!`);
    } catch (_) { toast('Não foi possível copiar. Selecione o número manualmente.'); }
  }
  let toastTimer; function toast(message) { $('toast').textContent = message; $('toast').classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3000); }
  function reset() { $('search').value = ''; setRange('', ''); $('unitFilter').value = ''; state.selectedSectors.clear(); updateSectors(); render(); $('search').focus(); }
  async function load() {
    state.status = 'loading'; $('errorState').hidden = true; $('emptyState').hidden = true; $('results').replaceChildren(); $('resultInfo').textContent = 'Carregando diretório...';
    try {
      let data;
      const cfg = window.MEDRADIUS_CONFIG || {};
      if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
        const endpoint = new URL(cfg.supabaseUrl);
        if (endpoint.protocol !== 'https:' || !endpoint.hostname.endsWith('.supabase.co')) throw new Error('Configuração do servidor inválida');
        const response = await fetch(endpoint.origin + '/rest/v1/ramais?select=local,setor,subsetor,ramal,colaborador&limit=10000', { headers: { apikey: cfg.supabaseAnonKey }, cache: 'no-store' });
        if (!response.ok) throw new Error('Falha ao carregar o diretório');
        data = await response.json();
      } else if (location.protocol === 'file:') {
        data = window.RAMAIS_LOCAL;
      } else {
        const response = await fetch('./ramais.json', { cache: 'no-store' });
        if (!response.ok) throw new Error('Falha ao carregar');
        data = await response.json();
      }
      if (!Array.isArray(data)) throw new Error('Formato inválido');
      state.data = data.filter(x => x && typeof x === 'object').map(x => ({ local: String(x.local || ''), setor: String(x.setor || ''), subsetor: String(x.subsetor || ''), ramal: String(x.ramal || ''), colaborador: String(x.colaborador || '') }));
      $('unitFilter').replaceChildren(new Option('Todas as unidades', '')); units().forEach(unit => $('unitFilter').add(new Option(shortUnit(unit), unit)));
      state.status = 'ready'; renderUnits(); updateSectors(); route();
    } catch (error) { state.status = 'error'; $('emptyState').hidden = true; console.error('Não foi possível carregar os ramais:', error); $('resultInfo').textContent = 'Diretório indisponível'; $('unitCards').textContent = 'Não foi possível carregar as unidades.'; $('results').replaceChildren(); $('errorState').hidden = false; }
  }
  function setTheme(dark) { document.body.classList.toggle('dark', dark); document.querySelector('.theme-label').textContent = dark ? 'Claro' : 'Escuro'; $('themeToggle').setAttribute('aria-label', dark ? 'Ativar tema claro' : 'Ativar tema escuro'); try { localStorage.setItem('medradius-theme', dark ? 'dark' : 'light'); } catch (_) {} }
  let savedTheme; try { savedTheme = localStorage.getItem('medradius-theme'); } catch (_) {} setTheme(savedTheme ? savedTheme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches);
  $('themeToggle').addEventListener('click', () => setTheme(!document.body.classList.contains('dark')));

  $('search').addEventListener('input', render); $('unitFilter').addEventListener('change', () => { updateSectors(); render(); }); $('sectorFilter').addEventListener('change', render);
  $('clearFilters').addEventListener('click', reset); $('emptyClear').addEventListener('click', reset); $('retry').addEventListener('click', load);
  ['grouped','cards','list'].forEach(view => $(view + 'Button').addEventListener('click', () => { state.view = view; $('results').classList.toggle('list', view === 'list'); ['grouped','cards','list'].forEach(name => { $(name + 'Button').classList.toggle('active', name === view); $(name + 'Button').setAttribute('aria-pressed', String(name === view)); }); render(); }));
  document.addEventListener('keydown', event => { if (!dialog.open && event.key === '/' && !event.ctrlKey && !event.metaKey && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { event.preventDefault(); if ($('directoryView').hidden) location.hash = '#diretorio'; $('search').focus(); } });
  window.addEventListener('hashchange', route); load();
})();
