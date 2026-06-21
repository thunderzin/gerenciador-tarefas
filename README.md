# ✦ Tarefas

Gerenciador de tarefas pessoal com Matriz de Eisenhower, modo Pomodoro e sugestão de prioridade por IA.

![App Preview](https://gerenciador-tarefas-green.vercel.app/login)

🔗 **[Acessar o app](https://gerenciador-tarefas-green.vercel.app)**

---

## Funcionalidades

- **Autenticação completa** — cadastro e login com JWT, refresh token com rotação e revogação
- **Matriz de Eisenhower** — organize tarefas em 4 quadrantes: Fazer agora, Agendar, Delegar e Eliminar
- **Sugestão por IA** — classifica automaticamente a tarefa no quadrante certo com base no título e descrição (Groq + Llama 3.3)
- **Modo Pomodoro** — timer de foco (25min) e pausa (5min) com som de notificação
- **Notificações** — alertas sonoros com antecedência configurável por tarefa
- **Exportar para calendário** — integração com Google Calendar e Apple/Outlook via `.ics`
- **Design minimalista** — preto e branco, inspirado em Apple e Arc

---

## Stack

**Frontend**
- React + Vite
- Axios com interceptor de refresh token automático
- CSS-in-JS (inline styles)

**Backend**
- Node.js + Express 5
- JWT (access token 15min + refresh token 7 dias com rotação)
- bcrypt, helmet, express-rate-limit, express-validator

**Banco de dados**
- PostgreSQL via Supabase

**IA**
- Groq API (Llama 3.3 70B) para classificação de tarefas

**Deploy**
- Frontend: Vercel
- Backend: Render
- Banco: Supabase

---

## Rodando localmente

**Pré-requisitos:** Node.js 18+, conta no Supabase

**Backend**
```bash
cd backend
npm install
```

Cria um arquivo `.env` em `backend/` com:
```
PORT=3001
JWT_SECRET=seu_secret_aqui
JWT_REFRESH_SECRET=seu_refresh_secret_aqui
DATABASE_URL=sua_url_do_supabase
GROQ_API_KEY=sua_chave_groq
```

```bash
npm run dev
```

**Frontend**
```bash
cd frontend
npm install
npm run dev
```

Acessa `http://localhost:5173`

---

## Banco de dados

```sql
CREATE TABLE users (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE tasks (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  completed BOOLEAN DEFAULT FALSE,
  priority INTEGER DEFAULT 2,
  time VARCHAR(5),
  notify_before INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE refresh_tokens (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  revoked BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW()
);
```

---

## Autor

Feito por [Olavo](https://github.com/thunderzin) — 1º semestre de Sistemas da Informação
