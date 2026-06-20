import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';

const Register = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await api.post('/auth/register', { name, email, password });
      const { user, accessToken, refreshToken } = response.data;
      login(user, accessToken, refreshToken);
      navigate('/tasks');
    } catch (err) {
      setError(err.response?.data?.error || 'Erro ao cadastrar');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={s.page}>
      {/* Lado esquerdo — visual */}
      <div style={s.left}>
        <div style={s.leftContent}>
          <div style={s.brand}>✦ tarefas</div>
          <h2 style={s.leftTitle}>Comece a organizar sua vida hoje.</h2>
          <p style={s.leftSub}>Crie sua conta em segundos.</p>
        </div>
        <div style={s.blob1} />
        <div style={s.blob2} />
      </div>

      {/* Lado direito — formulário */}
      <div style={s.right}>
        <div style={s.card}>
          <h1 style={s.title}>Criar conta</h1>
          <p style={s.subtitle}>Preencha os dados para começar</p>

          {error && (
            <div style={s.errorBox}>
              <span>⚠ {error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={s.form}>
            <div style={s.fieldGroup}>
              <label style={s.label}>Nome</label>
              <input
                style={s.input}
                type="text"
                placeholder="Seu nome"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div style={s.fieldGroup}>
              <label style={s.label}>Email</label>
              <input
                style={s.input}
                type="email"
                placeholder="seu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div style={s.fieldGroup}>
              <label style={s.label}>Senha</label>
              <input
                style={s.input}
                type="password"
                placeholder="Mínimo 6 caracteres"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button style={{ ...s.button, opacity: loading ? 0.7 : 1 }} type="submit" disabled={loading}>
              {loading ? 'Criando conta...' : 'Criar conta →'}
            </button>
          </form>

          <p style={s.footer}>
            Já tem conta?{' '}
            <Link to="/login" style={s.link}>Entrar</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

const s = {
  page: {
    display: 'flex',
    minHeight: '100vh',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  },
  left: {
    flex: 1,
    background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  leftContent: {
    position: 'relative',
    zIndex: 2,
    padding: '3rem',
  },
  brand: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: '1rem',
    fontWeight: '600',
    letterSpacing: '0.05em',
    marginBottom: '3rem',
  },
  leftTitle: {
    color: 'white',
    fontSize: '2.4rem',
    fontWeight: '700',
    lineHeight: 1.2,
    marginBottom: '1rem',
    maxWidth: '320px',
  },
  leftSub: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: '1.1rem',
  },
  blob1: {
    position: 'absolute',
    width: '400px',
    height: '400px',
    borderRadius: '50%',
    background: 'rgba(255,255,255,0.06)',
    top: '-100px',
    right: '-100px',
  },
  blob2: {
    position: 'absolute',
    width: '300px',
    height: '300px',
    borderRadius: '50%',
    background: 'rgba(255,255,255,0.04)',
    bottom: '-80px',
    left: '-60px',
  },
  right: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8f8f6',
    padding: '2rem',
  },
  card: {
    width: '100%',
    maxWidth: '380px',
  },
  title: {
    fontSize: '1.8rem',
    fontWeight: '700',
    color: '#111',
    marginBottom: '0.4rem',
  },
  subtitle: {
    color: '#999',
    fontSize: '0.95rem',
    marginBottom: '2rem',
  },
  errorBox: {
    backgroundColor: '#fee2e2',
    color: '#991b1b',
    padding: '0.75rem 1rem',
    borderRadius: '10px',
    fontSize: '0.875rem',
    marginBottom: '1.2rem',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.2rem',
  },
  fieldGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.4rem',
  },
  label: {
    fontSize: '0.82rem',
    fontWeight: '600',
    color: '#555',
    letterSpacing: '0.03em',
  },
  input: {
    padding: '0.85rem 1rem',
    borderRadius: '12px',
    border: '1.5px solid #e8e8e8',
    fontSize: '0.95rem',
    backgroundColor: 'white',
    outline: 'none',
    width: '100%',
    boxSizing: 'border-box',
  },
  button: {
    padding: '0.9rem',
    borderRadius: '12px',
    border: 'none',
    background: 'linear-gradient(135deg, #111 0%, #333 100%)',
    color: 'white',
    fontSize: '1rem',
    fontWeight: '600',
    cursor: 'pointer',
    marginTop: '0.5rem',
    letterSpacing: '0.01em',
  },
  footer: {
    textAlign: 'center',
    marginTop: '1.5rem',
    color: '#999',
    fontSize: '0.9rem',
  },
  link: {
    color: '#4f46e5',
    fontWeight: '600',
    textDecoration: 'none',
  },
};

export default Register;