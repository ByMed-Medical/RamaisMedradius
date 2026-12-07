(() => {
  'use strict';
  const trigger = document.querySelector('[data-help-open]');
  if (!trigger) return;
  const admin = Boolean(document.getElementById('loginPanel'));
  const panel = document.createElement('section');
  panel.className = 'help-guide'; panel.hidden = true;
  panel.setAttribute('role','dialog'); panel.setAttribute('aria-labelledby','helpTitle'); panel.setAttribute('aria-describedby','helpDescription');
  panel.innerHTML = '<div class="help-guide-top"><span class="help-guide-kicker">GUIA DO SITE</span><button type="button" class="help-close" aria-label="Fechar ajuda">×</button></div><div class="help-progress" aria-live="polite"></div><h2 id="helpTitle"></h2><p id="helpDescription"></p><div class="help-guide-note"></div><button type="button" class="help-open-admin" hidden>Abrir Administração</button><div class="help-guide-actions"><button type="button" class="help-prev">‹ <span>Anterior</span></button><button type="button" class="help-next"><span>Próximo</span> <b aria-hidden="true">›</b></button></div>';
  document.body.append(panel);
  const $ = selector => panel.querySelector(selector);
  let steps = [], index = 0, highlighted = null, timer = null;
  function publicSteps() { return [
    {title:'Bem-vindo ao diretório', text:'Neste guia, você vai conhecer as funções do site. Use os botões abaixo para avançar ou voltar.', target:'.hero', route:'#inicio'},
    {title:'Escolha uma unidade', text:'Na tela inicial, clique em uma unidade para ver os ramais daquele local. Você também pode acessar o diretório completo.', target:'#unitCards', route:'#inicio'},
    {title:'Abra o diretório', text:'Aqui ficam todos os ramais, organizados por unidade. Escolha um contato para consultar seus dados.', target:'.directory-heading', route:'#diretorio'},
    {title:'Pesquise rapidamente', text:'Digite um número, setor, unidade ou nome de colaborador. A lista é atualizada enquanto você escreve.', target:'.search-box', route:'#diretorio'},
    {title:'Filtre os resultados', text:'Escolha uma unidade e, se desejar, um setor. Use “Limpar filtros” para voltar a ver todos os ramais.', target:'.filter-row', route:'#diretorio'},
    {title:'Escolha como visualizar', text:'Alterne entre Por unidade, Cartões e Lista para consultar os resultados da forma que preferir.', target:'.view-switch', fallback:'.results-heading', route:'#diretorio'},
    {title:'Consulte e copie', text:'Cada cartão mostra o setor, os colaboradores e o número. Clique em “Copiar” para copiar o ramal.', target:'.directory-group', fallback:'#results', route:'#diretorio'},
    {title:'Tema claro ou escuro', text:'Alterne o tema pelo botão no cabeçalho. Sua escolha fica salva neste dispositivo.', target:'#themeToggle'},
    {title:'Administração', text:'A área de administração exige uma conta autorizada. Clique em “Abrir Administração” para conhecer a entrada ou avance para concluir o guia.', target:'nav a[href="admin/index.html"]', openAdmin:true},
    {title:'Tudo pronto!', text:'Ao concluir, você voltará para a tela inicial. Sempre que precisar, clique em Ajuda para abrir este guia novamente.', target:'[data-help-open]', route:'#inicio'}
  ]; }
  function adminSteps() {
    if (!document.getElementById('dashboard').hidden) return [
      {title:'Administração dos ramais', text:'Aqui você mantém o diretório atualizado. Cada alteração salva passa a fazer parte do banco de dados.', target:'.dashboard-banner'},
      {title:'Adicionar um ramal', text:'Clique em “Adicionar ramal”. Preencha unidade, setor e número. Se houver pessoas compartilhando o ramal, adicione uma linha para cada uma.', target:'#newButton'},
      {title:'Encontre um cadastro', text:'Busque por número, unidade, setor ou colaborador. Você também pode abrir as unidades e setores da lista.', target:'.admin-search'},
      {title:'Escolha a visualização', text:'Filtre por unidade e escolha entre a organização por unidade, cartões ou lista. Em todas elas, é possível editar e excluir os ramais.', target:'.admin-view-toolbar'},
      {title:'Edite ou exclua', text:'Abra uma unidade e um setor. Em cada ramal, use “Editar” para alterar os dados ou “Excluir” para remover o cadastro.', target:'#adminList'},
      {title:'Subsetores e colaboradores', text:'Na edição, cada linha reúne uma função ou subsetor e seu colaborador. Use “Adicionar linha” ou o botão de remover para organizar as pessoas.', target:'#adminList'},
      {title:'Baixe uma cópia', text:'“Baixar JSON atualizado” gera um arquivo com os dados atuais do diretório. Essa cópia não inclui informações de workstation.', target:'#exportButton'},
      {title:'Saia ao terminar', text:'Clique em “Sair da conta” para encerrar a sessão administrativa, principalmente em computadores compartilhados.', target:'#logout'}
    ];
    if (!document.getElementById('loginPanel').hidden) return [
      {title:'Acesso administrativo', text:'Esta área é destinada às pessoas autorizadas a atualizar os ramais.', target:'#loginPanel'},
      {title:'Entre com sua conta', text:'Informe o e-mail e a senha do administrador. A opção “Lembrar meu e-mail” guarda somente o e-mail neste dispositivo.', target:'#loginForm'},
      {title:'Conheça o painel', text:'Depois de entrar, clique em Ajuda novamente para conhecer as opções de cadastro, edição e exportação.', target:'[data-help-open]'},
      {title:'Tudo pronto!', text:'Conclua o guia para voltar à tela inicial do diretório.', target:'[data-help-open]'}
    ];
    return [{title:'Configuração necessária',text:'A administração precisa estar conectada ao banco para permitir o acesso.',target:'#setup'}];
  }
  function clearHighlight(){ if(highlighted) highlighted.classList.remove('help-highlight'); highlighted = null; }
  function show() {
    clearTimeout(timer); clearHighlight(); const step = steps[index];
    if (step.route && location.hash !== step.route) location.hash = step.route;
    $('.help-progress').textContent = `Passo ${index + 1} de ${steps.length}`; $('#helpTitle').textContent = step.title; $('#helpDescription').textContent = step.text;
    $('.help-open-admin').hidden = !step.openAdmin;
    $('.help-prev').disabled = index === 0; $('.help-next span').textContent = index === steps.length - 1 ? 'Concluir' : 'Próximo';
    $('.help-guide-note').textContent = '';
    timer = setTimeout(() => {
      let target = document.querySelector(step.target);
      if (!target || target.getClientRects().length === 0) target = step.fallback ? document.querySelector(step.fallback) : null;
      if (!target || target.getClientRects().length === 0) { $('.help-guide-note').textContent = 'O item não está disponível nesta tela no momento.'; return; }
      highlighted = target; target.classList.add('help-highlight');
      if (target.closest('.topbar')) window.scrollTo({top:0, behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
      else target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',block:'center'});
    }, 120);
  }
  function close() { clearTimeout(timer); clearHighlight(); panel.hidden = true; trigger.focus(); }
  function start() { steps = admin ? adminSteps() : publicSteps(); index = 0; panel.hidden = false; show(); $('.help-close').focus(); }
  trigger.addEventListener('click', start);
  $('.help-open-admin').addEventListener('click', () => { try { sessionStorage.setItem('medradius-help-from-home', '1'); } catch (_) {} location.href = document.querySelector('nav a[href="admin/index.html"]').href; });
  let cameFromHome = false; if (admin) { try { cameFromHome = sessionStorage.getItem('medradius-help-from-home') === '1'; sessionStorage.removeItem('medradius-help-from-home'); } catch (_) {} if (cameFromHome) start(); }
  $('.help-close').addEventListener('click',close); $('.help-prev').addEventListener('click',() => { if(index > 0){ index--; show(); }}); $('.help-next').addEventListener('click',() => { if(index === steps.length - 1) { close(); if (!admin) { location.hash = '#inicio'; window.scrollTo({top:0,behavior:'auto'}); } else if (cameFromHome) { location.href = '../index.html#inicio'; } } else { index++; show(); }});
  document.addEventListener('keydown', event => { if (panel.hidden) return; if(event.key === 'Escape') { event.preventDefault(); close(); } });
})();
