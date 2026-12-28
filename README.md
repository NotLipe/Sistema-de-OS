# Sistema de OS

Clientes, aparelhos e ordens de serviço, com status, histórico e busca, e fluxo de caixa.
React + Vite na tela, Supabase no banco e no login.

## Ver funcionando sem configurar nada

    npm install
    npm run demo

Usa dados de exemplo salvos só no navegador, sem login.

## Colocar no ar

1. Crie um projeto no Supabase. Em **SQL Editor**, rode os arquivos de `supabase/migrations/` um por vez, na ordem dos números.
2. Em **Authentication**, desligue o cadastro de novos usuários (*Allow new users to sign up*). **Não pule este passo:** com o cadastro aberto, alguém poderia se registrar com um e-mail liberado que ainda não tem conta.
3. Para cada pessoa da loja, crie o usuário em **Authentication > Users** e libere o e-mail no SQL Editor (sempre em minúsculas):

       insert into public.allowed_emails (email) values ('pessoa@exemplo.com');

   Para tirar o acesso: `delete from public.allowed_emails where email = 'pessoa@exemplo.com';`
4. Copie `.env.example` para `.env.local` e preencha com a URL e a chave **publishable**. Teste com `npm run dev`.
5. No Cloudflare, em **Workers & Pages**, crie um Worker a partir do repositório, com o nome `sistema-de-os` (o mesmo de `wrangler.jsonc`). Build: `npm run build`. Deploy: `npx wrangler deploy`. Coloque as duas variáveis em **Settings > Build > Build variables and secrets**, não nas variáveis comuns, e monte de novo.

## Testes

`npm test` roda o SQL num Postgres local e confere as regras de acesso.

## Onde fica cada coisa

- `src/data/`: única parte que fala com o banco. As telas só usam a interface `Data`, em `types.ts`.
- `src/pages/`: as telas.
- `src/label.ts` e `worker/`: leitura da etiqueta ICE Q. O navegador não consegue abrir o relatório direto, então o Worker abre.
- `supabase/migrations/`: o banco. Mudança nova = arquivo novo.
