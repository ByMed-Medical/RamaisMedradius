'use strict';
window.createRamalRange = function (matchingRows, render, ready = () => true) {
  const $ = id => document.getElementById(id);
  document.body.insertAdjacentHTML('beforeend', `<dialog id="rangeDialog" aria-labelledby="rangeTitle">
    <form id="rangeForm" novalidate>
      <header><h2 id="rangeTitle">Intervalo de ramais</h2>
        <button type="button" id="rangeClose" aria-label="Fechar sem aplicar"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      </header>
      <div class="range-fields">
        <label>De<input id="ramalFrom" inputmode="numeric" maxlength="15" placeholder="Ex.: 100" autocomplete="off" aria-describedby="rangeFeedback" autofocus></label>
        <label>Até<input id="ramalTo" inputmode="numeric" maxlength="15" placeholder="Ex.: 200" autocomplete="off" aria-describedby="rangeFeedback"></label>
      </div>
      <fieldset class="range-order">
        <legend>Ordem dos ramais</legend>
        <label><input type="checkbox" name="order" value="asc"> Menor para o maior</label>
        <label><input type="checkbox" name="order" value="desc"> Maior para o menor</label>
      </fieldset>
      <p id="rangeFeedback" role="status"></p>
      <div class="range-actions"><button type="button" id="rangeClear">Limpar intervalo</button><button id="rangeApply" type="submit">Aplicar</button></div>
    </form>
  </dialog>`);
  const dialog = $('rangeDialog');
  const start = $('ramalFrom'), end = $('ramalTo');
  let range = { from: '', to: '', order: '' };
  const orders = [...dialog.querySelectorAll('input[name="order"]')];
  for (const option of orders) {
    option.onchange = () => {
      if (option.checked) {
        for (const other of orders) if (other !== option) other.checked = false;
      }
    };
  }

  function matchesRange(item, { from, to }) {
    if (!from && !to) return true;
    const number = String(item.ramal ?? '').trim();
    return /^\d+$/.test(number) && (!from || Number(number) >= Number(from)) &&
      (!to || Number(number) <= Number(to));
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
    $('rangeOpen').classList.toggle('has-range', Boolean(from || to || order));
  }

  function previewRange() {
    const from = start.value.trim(), to = end.value.trim();
    const invalid = !/^\d*$/.test(from) || !/^\d*$/.test(to);
    const error = invalid ? 'Use apenas números.' :
      from && to && Number(from) > Number(to) ? 'O início deve ser menor ou igual ao fim.' : '';
    for (const field of [start, end]) field.setAttribute('aria-invalid', String(Boolean(error)));
    $('rangeApply').disabled = Boolean(error);
    const count = matchingRows({ from, to }).length;
    $('rangeFeedback').textContent = error || (!ready() ? 'Informe um ou os dois limites.' :
      count === 1 ? '1 ramal encontrado' : count + ' ramais encontrados');
  }

  $('rangeOpen').onclick = () => {
    start.value = range.from;
    end.value = range.to;
    for (const option of orders) option.checked = option.value === range.order;
    previewRange();
    dialog.showModal();
  };
  $('rangeForm').oninput = previewRange;
  $('rangeForm').onsubmit = event => {
    event.preventDefault();
    previewRange();
    if ($('rangeApply').disabled) return;
    setRange(start.value.trim(), end.value.trim(), orders.find(option => option.checked)?.value);
    dialog.close();
    render();
  };
  $('rangeClear').onclick = () => { setRange('', ''); dialog.close(); render(); };
  $('rangeClose').onclick = () => dialog.close();
  dialog.onclick = event => { if (event.target === dialog) dialog.close(); };


  return {
    dialog, matchesRange, previewRange,
    get value() { return range; },
    clear() { if (dialog.open) dialog.close(); setRange('', ''); }
  };
};
