(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const cfg = window.MEDRADIUS_CONFIG || {};
  const url = String(cfg.supabaseUrl || '').replace(/\/$/, '');
  const key = String(cfg.supabaseAnonKey || '');
  let token = '', rows = [], editing = null, adminView = 'grouped', workstations = new Map();
  const sessionKey = 'medradius-admin-tab-session';
  const idleLimit = 15 * 60 * 1000;
  let sessionData = null, lastStoredActivity = 0;
  function clearSession() { token = ''; sessionData = null; workstations.clear(); const audit = $('auditDialog'); if (audit.open) audit.close(); $('auditList').replaceChildren(); try { sessionStorage.removeItem(sessionKey); } catch (_) {} }
  function storeSession() { if (!sessionData) return; try { sessionStorage.setItem(sessionKey, JSON.stringify(sessionData)); } catch (_) {} }
  function markActivity() { if (!sessionData) return; const now = Date.now(); if (now - sessionData.lastActive >= idleLimit || now >= sessionData.expiresAt) { expireSession(); return; } sessionData.lastActive = now; if (now - lastStoredActivity > 5000) { storeSession(); lastStoredActivity = now; } }
  function expireSession() { if (!sessionData) return; const oldToken = token; clearSession(); rows = []; $('dashboard').hidden = true; $('logout').hidden = true; $('auditButton').hidden = true; $('loginPanel').hidden = false; message('Sua sessão terminou. Entre novamente para continuar.'); if (oldToken) fetch(url + '/auth/v1/logout', {method:'POST', headers:{apikey:key, Authorization:'Bearer ' + oldToken}}).catch(() => {}); }
  ['pointerdown','keydown','input','touchstart'].forEach(event => document.addEventListener(event, markActivity, {passive:true}));
  window.addEventListener('pagehide', () => { if (sessionData) storeSession(); });
  setInterval(() => { if (sessionData && (Date.now() - sessionData.lastActive >= idleLimit || Date.now() >= sessionData.expiresAt)) expireSession(); }, 30000);
  const message = (text, error = false) => { $('message').textContent = text; $('message').hidden = !text; $('message').classList.toggle('error', error); };
  let savedTheme; try { savedTheme = localStorage.getItem('medradius-theme'); } catch (_) {}
  document.body.classList.toggle('dark', savedTheme ? savedTheme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches);
  $('showPassword').addEventListener('click', () => { const visible = $('password').type === 'password'; $('password').type = visible ? 'text' : 'password'; $('showPassword').textContent = visible ? 'Ocultar' : 'Mostrar'; $('showPassword').setAttribute('aria-pressed', String(visible)); $('showPassword').setAttribute('aria-label', visible ? 'Ocultar senha' : 'Mostrar senha'); });
  try { const email = localStorage.getItem('medradius-admin-email'); if (email) { $('email').value = email; $('rememberEmail').checked = true; } } catch (_) {}
  const normalize = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  async function request(path, options = {}, auth = token) {
    const res = await fetch(url + path, { ...options, headers: { apikey: key, ...(auth ? { Authorization: 'Bearer ' + auth } : {}), 'Content-Type': 'application/json', ...options.headers } });
    if (!res.ok) { if (res.status === 401) { clearSession(); $('dashboard').hidden = true; $('logout').hidden = true; $('auditButton').hidden = true; $('loginPanel').hidden = false; } throw new Error('Não foi possível concluir a operação. Confira suas permissões ou entre novamente.'); }
    return res.status === 204 ? null : res.json();
  }
  async function load() { let data, machines; try { [data, machines] = await Promise.all([request('/rest/v1/ramais?select=id,local,setor,subsetor,ramal,colaborador&order=local.asc,setor.asc,ramal.asc'), request('/rest/v1/ramal_workstations?select=ramal_id,valor')]); } catch (_) { throw new Error('Não foi possível carregar os dados administrativos. Verifique a conexão e a instalação da atualização do banco.'); } rows = data; workstations = new Map(machines.map(item => [item.ramal_id, item.valor])); render(); }
  function makeRamalRow(r, showContext = false) {
    const row = document.createElement('div'); row.className = 'admin-row';
          const number = document.createElement('span'); number.className = 'admin-number'; number.textContent = r.ramal;
          const info = document.createElement('div'); info.className = 'admin-row-info'; if (showContext) { const context = document.createElement('div'); context.className = 'admin-row-context'; context.textContent = [r.local, r.setor].filter(Boolean).join(' · '); info.append(context); } const title = document.createElement('strong'); title.textContent = r.setor || 'Ramal'; title.className = 'sr-only'; info.append(title); const list = document.createElement('div'); list.className = 'admin-contact-list'; const labels = document.createElement('div'); labels.className = 'admin-contact admin-contact-heading'; const roleLabel = document.createElement('span'); roleLabel.textContent = 'Subsetor'; const personLabel = document.createElement('span'); personLabel.textContent = 'Colaborador'; const machineLabel = document.createElement('span'); machineLabel.textContent = 'IP / workstation'; labels.append(roleLabel, personLabel, machineLabel); list.append(labels); const pairs = window.RamaisContacts.parse(r.subsetor, r.colaborador); const machines = String(workstations.get(r.id) || '').split(/\s*[/|;]\s*/); for (let i = 0; i < Math.max(pairs.length, machines.length); i++) { const pair = pairs[i] || {}; const machine = machines[i] || ''; if (!pair.subsetor && !pair.colaborador && !machine) continue; const line = document.createElement('div'); line.className = 'admin-contact'; const role = document.createElement('span'); role.textContent = pair.subsetor || '—'; const person = document.createElement('span'); person.textContent = pair.colaborador || '—'; const ip = document.createElement('span'); ip.textContent = machine || '—'; line.append(role, person, ip); list.append(line); } info.append(list);
          const actions = document.createElement('div'); actions.className = 'admin-actions'; const edit = document.createElement('button'); edit.type = 'button'; edit.textContent = 'Editar'; edit.setAttribute('aria-label', `Editar ramal ${r.ramal}, ${title.textContent}`); edit.addEventListener('click', () => open(r));
          const del = document.createElement('button'); del.type = 'button'; del.className = 'delete'; del.textContent = 'Excluir'; del.setAttribute('aria-label', `Excluir ramal ${r.ramal}, ${title.textContent}`); del.addEventListener('click', () => remove(r)); actions.append(edit,del); row.append(number,info,actions);
    return row;
  }
  function render() {
    const q = normalize($('adminSearch').value.trim());
    const expanded = new Set([...$('adminList').querySelectorAll('details[open]')].map(element => element.dataset.group));
    const unit = $('adminUnitFilter').value;
    const filtered = rows.filter(r => (!unit || r.local === unit) && [r.local,r.setor,r.subsetor,r.ramal,r.colaborador,workstations.get(r.id)].some(v => normalize(v).includes(q)));
    $('count').textContent = `${filtered.length} de ${rows.length} ramais`; $('adminList').replaceChildren();
    const opts = [...new Set(rows.map(r => r.local).filter(Boolean))].sort((a,b) => a.localeCompare(b,'pt-BR'));
    $('unitOptions').replaceChildren(...opts.map(value => { const o = document.createElement('option'); o.value = value; return o; }));
    const unitFilter = $('adminUnitFilter'); unitFilter.replaceChildren(new Option('Todas as unidades', ''), ...opts.map(value => new Option(value, value))); unitFilter.value = opts.includes(unit) ? unit : '';
    $('unitSelected').textContent = unitFilter.value || 'Todas as unidades';
    $('unitMenu').replaceChildren();
    const menuOptions = document.createElement('div'); menuOptions.className = 'unit-dropdown-options'; $('unitMenu').append(menuOptions);
    for (const value of ['', ...opts]) {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'unit-option'; button.dataset.search = value || 'Todas as unidades'; button.setAttribute('aria-pressed', String(value === unitFilter.value));
      const label = document.createElement('span'); label.textContent = value || 'Todas as unidades';
      const check = document.createElement('span'); check.className = 'unit-option-check'; check.setAttribute('aria-hidden', 'true'); check.textContent = value === unitFilter.value ? '✓' : '';
      button.append(label, check); button.addEventListener('click', () => { unitFilter.value = value; $('unitDropdown').open = false; render(); $('unitDropdown').querySelector('summary').focus(); }); menuOptions.append(button);
    }
    $('adminList').classList.toggle('view-cards', adminView === 'cards'); $('adminList').classList.toggle('view-list', adminView === 'list');
    $('adminViewHelp').textContent = adminView === 'grouped' ? 'Escolha uma unidade e depois um setor para ver e editar os ramais.' : 'Selecione Editar para alterar um ramal ou Excluir para removê-lo.';
    if (!filtered.length) { const empty = document.createElement('p'); empty.className = 'admin-empty'; empty.textContent = 'Nenhum ramal encontrado. Tente buscar por outro termo.'; $('adminList').append(empty); return; }
    if (adminView !== 'grouped') { for (const r of filtered) $('adminList').append(makeRamalRow(r, true)); return; }
    const groups = new Map();
    for (const r of filtered) { const unit = r.local || 'Unidade não informada'; const sector = r.setor || 'Setor não informado'; if (!groups.has(unit)) groups.set(unit, new Map()); const sectors = groups.get(unit); if (!sectors.has(sector)) sectors.set(sector, []); sectors.get(sector).push(r); }
    const ordered = entries => [...entries].sort((a,b) => a[0].localeCompare(b[0], 'pt-BR', { sensitivity:'base', numeric:true }));
    function heading(label, count) { const summary = document.createElement('summary'); const name = document.createElement('strong'); name.textContent = label; const meta = document.createElement('span'); meta.className = 'group-count'; meta.textContent = `${count} ${count === 1 ? 'ramal' : 'ramais'}`; summary.append(name, meta); return summary; }
    for (const [unit, sectors] of ordered(groups)) {
      const unitKey = 'unit:' + unit; const unitGroup = document.createElement('details'); unitGroup.className = 'unit-group'; unitGroup.dataset.group = unitKey; unitGroup.open = !!q || expanded.has(unitKey);
      const count = [...sectors.values()].reduce((n, list) => n + list.length, 0); unitGroup.append(heading(unit, count));
      const unitBody = document.createElement('div'); unitBody.className = 'unit-group-body';
      for (const [sector, items] of ordered(sectors)) {
        const sectorKey = 'sector:' + JSON.stringify([unit, sector]); const sectorGroup = document.createElement('details'); sectorGroup.className = 'sector-group'; sectorGroup.dataset.group = sectorKey; sectorGroup.open = !!q || expanded.has(sectorKey); sectorGroup.append(heading(sector, items.length));
        const sectorBody = document.createElement('div'); sectorBody.className = 'sector-group-body';
        for (const r of items) {
          sectorBody.append(makeRamalRow(r));
        }
        sectorGroup.append(sectorBody); unitBody.append(sectorGroup);
      }
      unitGroup.append(unitBody); $('adminList').append(unitGroup);
    }
  }
  function addContact(pair = {}) {
    const row = document.createElement('div'); row.className = 'contact-editor-row';
    for (const [field, label, placeholder] of [['subsetor','Subsetor ou função','Ex.: Analista de rede'],['colaborador','Colaborador','Ex.: Nome do colaborador'],['workstation','IP / workstation','Ex.: 192.168.1.10']]) {
      const wrapper = document.createElement('label'); const labelText = document.createElement('span'); labelText.className = 'contact-field-label'; labelText.textContent = label; wrapper.append(labelText); const input = document.createElement('input'); input.type = 'text'; input.dataset.field = field; input.placeholder = placeholder; input.value = pair[field] || ''; wrapper.append(input); row.append(wrapper);
    }
    const removeButton = document.createElement('button'); removeButton.type = 'button'; removeButton.className = 'contact-remove'; removeButton.textContent = '×'; removeButton.title = 'Remover linha'; removeButton.setAttribute('aria-label','Remover esta linha de subsetor e colaborador');
    removeButton.addEventListener('click', () => { if ($('contactRows').children.length === 1) { row.querySelectorAll('input').forEach(input => input.value = ''); } else row.remove(); });
    row.append(removeButton); $('contactRows').append(row);
  }
  function open(r) { $('editorMessage').textContent = ''; editing = r ? r.id : null; $('editorTitle').textContent = r ? 'Editar ramal' : 'Novo ramal'; for (const field of ['local','setor','ramal']) $(field).value = r ? (r[field] || '') : ''; $('contactRows').replaceChildren(); const pairs = window.RamaisContacts.parse(r?.subsetor, r?.colaborador); const machines = String(r ? workstations.get(r.id) || '' : '').split(/\s*[/|;]\s*/); for (let i = 0; i < Math.max(pairs.length, machines.length); i++) addContact({...pairs[i], workstation: machines[i] || ''}); $('editor').showModal(); }
  $('addContact').addEventListener('click', () => addContact());
  document.addEventListener('click', event => { if (!$('unitDropdown').contains(event.target)) $('unitDropdown').open = false; });
  $('unitDropdown').addEventListener('keydown', event => { if (event.key === 'Escape' && $('unitDropdown').open) { event.preventDefault(); $('unitDropdown').open = false; $('unitDropdown').querySelector('summary').focus(); } });
  async function remove(r) { if (!confirm(`Excluir o ramal ${r.ramal} de ${r.setor}?`)) return; try { const deleted = await request('/rest/v1/ramais?id=eq.'+encodeURIComponent(r.id), {method:'DELETE',headers:{Prefer:'return=representation'}}); if (!deleted || deleted.length !== 1) throw new Error('A exclusão não foi autorizada.'); await load(); message('Ramal excluído.'); } catch(e) { message(e.message,true); } }
  function showDashboard() { $('loginPanel').hidden=true; $('dashboard').hidden=false; $('logout').hidden=false; $('auditButton').hidden=false; message(''); $('dashboardTitle').focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: 'instant' }); }
  $('loginForm').addEventListener('submit', async e => { e.preventDefault(); message('Entrando...'); try { const session = await request('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email:$('email').value.trim(),password:$('password').value})},''); token=session.access_token; const admin = await request('/rest/v1/admin_users?select=user_id&user_id=eq.'+encodeURIComponent(session.user.id)); if (!admin.length) { token=''; throw new Error('Esta conta não possui permissão de administrador.'); } try { if ($('rememberEmail').checked) localStorage.setItem('medradius-admin-email', $('email').value.trim()); else localStorage.removeItem('medradius-admin-email'); } catch (_) {} $('password').value=''; await load(); sessionData = {accessToken:token, userId:session.user.id, expiresAt:Date.now() + (Number(session.expires_in) || 3600) * 1000, lastActive:Date.now()}; storeSession(); showDashboard(); } catch(e) { clearSession(); $('password').value=''; message(e.message,true); } });
  $('editorForm').addEventListener('submit', async event => {
    event.preventDefault(); $('editorMessage').textContent = '';
    const data = {}; for (const field of ['local','setor','ramal']) data[field] = $(field).value.trim();
    const pairs = [...$('contactRows').children].map(row => ({ subsetor:row.querySelector('[data-field="subsetor"]').value.trim(), colaborador:row.querySelector('[data-field="colaborador"]').value.trim(), workstation:row.querySelector('[data-field="workstation"]').value.trim() }));
    if (pairs.some(pair => Object.values(pair).some(value => /[/|;]/.test(value)))) { $('editorMessage').textContent = 'Use uma linha por pessoa e não use /, | ou ; nos campos.'; return; }
    Object.assign(data, window.RamaisContacts.serialize(pairs));
    while (pairs.length > 1 && !pairs[pairs.length-1].subsetor && !pairs[pairs.length-1].colaborador && !pairs[pairs.length-1].workstation) pairs.pop();
    const machineValue = pairs.some(pair => pair.workstation) ? pairs.map(pair => pair.workstation).join(' / ') : '';
    if (!data.local || !data.setor || !data.ramal) { $('editorMessage').textContent = 'Preencha os campos obrigatórios.'; return; }
    if (data.subsetor.length > 200 || data.colaborador.length > 250 || machineValue.length > 2000) { $('editorMessage').textContent = 'O conjunto de informações excede o limite permitido.'; return; }
    try {
      const saved = await request('/rest/v1/rpc/admin_salvar_ramal', {method:'POST', body:JSON.stringify({p_id:editing,p_local:data.local,p_setor:data.setor,p_subsetor:data.subsetor,p_ramal:data.ramal,p_colaborador:data.colaborador,p_workstations:machineValue})});
      if (!saved) throw new Error('A alteração não foi autorizada.');
      $('editor').close(); await load(); message('Ramal salvo com sucesso.');
    } catch (_) { $('editorMessage').textContent = 'Não foi possível salvar. Confira a conexão e se a atualização do banco foi instalada.'; }
  });
  let auditOffset = 0;
  async function fetchAudit(reset = false) {
    if (reset) { auditOffset = 0; $('auditList').replaceChildren(); }
    $('auditStatus').textContent = 'Carregando histórico...'; $('auditMore').hidden = true;
    try {
      const entries = await request('/rest/v1/ramais_auditoria?select=id,ocorrido_em,acao,origem,ramal_id,usuario_id,ip_origem,antes,depois&order=ocorrido_em.desc,id.desc&limit=51&offset=' + auditOffset);
      const page = entries.slice(0,50); const labels = {local:'Unidade',setor:'Setor',subsetor:'Subsetor',ramal:'Ramal',colaborador:'Colaborador',valor:'IP / workstation'};
      for (const item of page) {
        const article = document.createElement('article'); article.className='audit-entry'; const top=document.createElement('div'); top.className='audit-entry-top';
        const title=document.createElement('strong'); const record=item.depois||item.antes||{}; const action={INSERT:'Adicionado',UPDATE:'Alterado',DELETE:'Excluído'}[item.acao]||item.acao; title.textContent=action + (item.origem==='ramal_workstations' ? ' · IP / workstation' : ' · ramal') + (record.ramal ? ' ' + record.ramal : '');
        if (item.origem === 'ramal_workstations') { const match = rows.find(row => row.id === item.ramal_id); title.textContent += match ? ' · ramal ' + match.ramal : ' · registro ' + item.ramal_id; }
        const time=document.createElement('time'); time.dateTime=item.ocorrido_em; time.textContent=new Intl.DateTimeFormat('pt-BR',{dateStyle:'full',timeStyle:'medium',timeZone:'America/Sao_Paulo'}).format(new Date(item.ocorrido_em)); top.append(title,time); article.append(top);
        const meta=document.createElement('p'); meta.className='audit-meta'; meta.textContent='Usuário: ' + (item.usuario_id || 'operação técnica') + ' · IP de origem: ' + (item.ip_origem || 'não disponível'); article.append(meta);
        const changes=document.createElement('div'); changes.className='audit-changes';
        for(const [field,label] of Object.entries(labels)) { const before=item.antes?.[field] ?? '', after=item.depois?.[field] ?? ''; if (String(before)===String(after)) continue; const line=document.createElement('p'); const name=document.createElement('strong'); name.textContent=label+': '; const text=document.createElement('span'); text.textContent=item.acao==='INSERT' ? (after||'—') : item.acao==='DELETE' ? (before||'—') : (before||'—')+' → '+(after||'—'); line.append(name,text); changes.append(line); }
        if(changes.children.length) article.append(changes); $('auditList').append(article);
      }
      auditOffset += page.length; $('auditMore').hidden = entries.length <= 50; $('auditStatus').textContent = auditOffset ? '' : 'Nenhuma alteração registrada ainda.';
    } catch (_) { $('auditStatus').textContent = 'Não foi possível carregar o histórico. Verifique a atualização do banco e a conexão.'; }
  }
  $('auditButton').addEventListener('click', () => { $('auditDialog').showModal(); fetchAudit(true); });
  $('auditClose').addEventListener('click', () => $('auditDialog').close()); $('auditDone').addEventListener('click', () => $('auditDialog').close()); $('auditMore').addEventListener('click', () => fetchAudit());
  $('exportButton').addEventListener('click', async () => {
    const button = $('exportButton'); button.disabled = true; message('Preparando o arquivo...');
    try {
      await load();
      const data = rows.map(({local, setor, subsetor, ramal, colaborador}) => ({local, setor, subsetor, ramal, colaborador}));
      const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
      const objectUrl = URL.createObjectURL(blob); const link = document.createElement('a');
      link.href = objectUrl; link.download = 'ramais-atualizados.json'; document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      message('Arquivo gerado com os ramais do banco. Ele não inclui workstations.');
    } catch (e) { message('Não foi possível gerar o arquivo. Confira a conexão e tente novamente.', true); }
    finally { button.disabled = false; }
  });
  $('newButton').addEventListener('click',()=>open(null)); $('closeEditor').addEventListener('click',()=>$('editor').close()); $('cancelEditor').addEventListener('click',()=>$('editor').close()); $('adminSearch').addEventListener('input',render); $('adminUnitFilter').addEventListener('change',render); document.querySelectorAll('[data-admin-view]').forEach(button => button.addEventListener('click', () => { adminView = button.dataset.adminView; document.querySelectorAll('[data-admin-view]').forEach(item => item.setAttribute('aria-pressed', String(item === button))); render(); })); $('logout').addEventListener('click',async()=>{ const old=token; clearSession(); try { await request('/auth/v1/logout',{method:'POST'},old); } catch(_) {} rows=[]; $('dashboard').hidden=true; $('logout').hidden=true; $('auditButton').hidden=true; $('loginPanel').hidden=false; message('Sessão encerrada.'); });
  async function restoreSession() {
    let stored; try { stored = JSON.parse(sessionStorage.getItem(sessionKey) || 'null'); } catch (_) { stored = null; }
    if (!stored || typeof stored.accessToken !== 'string' || typeof stored.userId !== 'string' || !Number.isFinite(stored.expiresAt) || !Number.isFinite(stored.lastActive) || Date.now() >= stored.expiresAt || Date.now() - stored.lastActive >= idleLimit) { clearSession(); $('loginPanel').hidden = false; return; }
    token = stored.accessToken; sessionData = stored;
    try {
      const access = await request('/rest/v1/admin_users?select=user_id&user_id=eq.' + encodeURIComponent(stored.userId));
      if (!access.some(user => user.user_id === stored.userId)) throw new Error('Acesso de administrador não autorizado.');
      await load(); markActivity(); if (sessionData) showDashboard();
    } catch (_) { clearSession(); $('loginPanel').hidden = false; message('Não foi possível restaurar a sessão. Entre novamente.', true); }
  }
  try { const parsed = new URL(url); if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.supabase.co') || !key) throw Error(); restoreSession(); } catch (_) { $('setup').hidden=false; }
})();
