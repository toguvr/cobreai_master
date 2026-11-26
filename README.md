# Cobreai Master

Painel interno do Cobreai para criar empresas e vincular usuários a elas.

- Login com os usuários da tabela `users` do Cobreai (`POST /sessions`).
- Só entra quem tem linha em `master_access` (o `role` do usuário não conta, nem `master`).
- API: rotas `/master/*` do `bemviver_back`.

## Rodando

```bash
cp .env.sample .env.local   # aponte VITE_API para a API
npm install
npm run dev                 # http://localhost:5173
npm run build               # gera dist/
```

## Dando acesso a alguém

Por enquanto, direto no banco:

```sql
INSERT INTO master_access (user_id)
SELECT id FROM users WHERE email = 'pessoa@exemplo.com';
```

## Telas

- **Empresas**: lista com contagem de usuários, filtro por nome e criação (nome + cores).
- **Empresa**: usuários vinculados, troca de papel (Administrador / Visualizador),
  remoção, e adicionar usuário buscando por nome, e-mail ou CPF.

- **Relatório de fechamento** (aba da empresa, ou menu Relatórios): gera o
  relatório mensal de faturamento em .docx.
  - *Modelo fixo*: emissor, logo, contrato, unidade, assinatura e de quais
    hospitais e especialidades saem os números de cada empresa médica (coluna).
  - *Gerar*: competência, NFSe, data, reuniões e textos do mês. Os indicadores
    vêm calculados dos plantões (e podem ser ajustados); os apontamentos são
    sugeridos a partir dos dados.
  - *Histórico*: cada relatório gerado fica salvo com os números da época.

Remover um usuário que também é médico credenciado na empresa tira só o acesso
ao hub; o credenciamento continua.
