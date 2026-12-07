# Diretório de ramais MedRadius

## Administração com autenticação

A área `/admin/` está preparada para Supabase Auth e PostgreSQL com Row Level Security. A configuração é necessária antes de funcionar; não existe senha padrão. O diretório de ramais (incluindo nomes de colaboradores) será acessível para leitura por qualquer pessoa que consiga acessar a API. Use controle de acesso à hospedagem ou à rede caso essas informações sejam internas. As workstations não são importadas para o banco nem incluídas no JSON desta versão. O histórico antigo do repositório pode conter informações internas e deve ser revisado.

1. Crie um projeto Supabase destinado à organização. Revise as condições e a política de dados antes de enviar os registros.
2. No SQL Editor, execute `admin/schema.sql` uma vez, em um projeto novo. Em seguida, execute `admin/carga-inicial.sql` uma vez para importar os registros de referência, sem workstations. A segunda execução duplicaria os dados.
3. Na área Authentication, desative inscrições públicas e crie os usuários administradores individualmente. Consulte o UUID de cada usuário no painel e conceda acesso pelo SQL Editor, substituindo o exemplo pelo UUID real:

   `insert into public.admin_users (user_id) values ('UUID-DO-USUARIO');`

   Para remover acesso: `delete from public.admin_users where user_id = 'UUID-DO-USUARIO';`. Apenas operadores com acesso privilegiado ao banco podem administrar essa lista.
4. Em `assets/js/config.js`, preencha `supabaseUrl` com a URL HTTPS do projeto (por exemplo, `https://projeto.supabase.co`) e `supabaseAnonKey` com a chave pública **publishable** do projeto. Nunca use `service_role`, chave secreta ou senha nesse arquivo. Publique os arquivos atualizados junto com o site.
5. Acesse `/admin/`, entre com um usuário autorizado e verifique inclusão, edição e exclusão. Teste também que uma conta autenticada sem permissão e um visitante anônimo não conseguem alterar os dados diretamente pela API. Ative MFA e as políticas de senha e acesso adequadas na organização antes de usar em produção.

As alterações são gravadas no banco e aparecem no diretório depois de recarregar a página. A sessão administrativa fica disponível na mesma aba e é encerrada ao sair, fechar a aba, expirar ou após inatividade na administração. O administrador gerencia os campos públicos, não workstations. Confira os limites de linhas da API do Supabase se o diretório crescer.

## Sem configuração de servidor

O site continua lendo `ramais.json` por servidor ou a cópia `assets/js/ramais-local.js` ao abrir `index.html` diretamente. Nesse modo a administração fica desativada. Após alterar `ramais.json`, execute `node scripts/atualizar-ramais-local.cjs` para atualizar a cópia local. Para recriar a carga inicial SQL antes da primeira importação, execute `node scripts/gerar-carga-admin.cjs`.


## Organização dos arquivos

- `index.html`: página inicial do site.
- `admin/`: página administrativa e arquivos SQL de configuração.
- `assets/css/` e `assets/js/`: estilos, funções e configuração do site.
- `assets/`: logos.
- `scripts/`: utilitários de manutenção.
- `ramais.json`: cópia de referência sem workstations; o site configurado consulta o Supabase.
