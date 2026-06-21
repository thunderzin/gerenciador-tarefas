import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import { useIsMobile } from '../hooks/useMediaQuery';

const QUADRANTS = [
  { id: 1, label: 'Fazer agora', sub: 'Urgente + Importante', color: '#ef4444', light: '#fef2f2', dot: '#ef4444' },
  { id: 2, label: 'Agendar', sub: 'Importante + Não urgente', color: '#4f46e5', light: '#eef2ff', dot: '#4f46e5' },
  { id: 3, label: 'Delegar', sub: 'Urgente + Não importante', color: '#f59e0b', light: '#fffbeb', dot: '#f59e0b' },
  { id: 4, label: 'Eliminar', sub: 'Não urgente + Não importante', color: '#9ca3af', light: '#f9fafb', dot: '#9ca3af' },
];

const NOTIFY_OPTIONS = [
  { label: 'Na hora', value: 0 },
  { label: '5 min antes', value: 5 },
  { label: '10 min antes', value: 10 },
  { label: '15 min antes', value: 15 },
  { label: '30 min antes', value: 30 },
];

const POMODORO_WORK = 25 * 60;
const POMODORO_BREAK = 5 * 60;

const playChime = () => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [523, 659, 784].forEach((freq, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.connect(g);
      g.connect(ctx.destination);
      o.frequency.value = freq;
      o.type = 'sine';
      g.gain.setValueAtTime(0, ctx.currentTime + i * 0.18);
      g.gain.linearRampToValueAtTime(0.18, ctx.currentTime + i * 0.18 + 0.05);
      g.gain.linearRampToValueAtTime(0, ctx.currentTime + i * 0.18 + 0.4);
      o.start(ctx.currentTime + i * 0.18);
      o.stop(ctx.currentTime + i * 0.18 + 0.5);
    });
  } catch {}
};

const buildGoogleCalendarUrl = (task) => {
  const today = new Date();
  const [hours, minutes] = task.time.split(':').map(Number);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate(), hours, minutes);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  const fmt = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(task.title)}&dates=${fmt(start)}/${fmt(end)}&details=${encodeURIComponent(task.description || '')}`;
};

export default function Tasks() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState(2);
  const [time, setTime] = useState('');
  const [notifyBefore, setNotifyBefore] = useState(0);
  const [aiLoading, setAiLoading] = useState(false);

  const [focusTask, setFocusTask] = useState(null);
  const [pomodoroActive, setPomodoroActive] = useState(false);
  const [pomodoroSeconds, setPomodoroSeconds] = useState(POMODORO_WORK);
  const [isBreak, setIsBreak] = useState(false);
  const pomodoroRef = useRef(null);

  const { user, logout } = useAuth();
  const notifyIntervalsRef = useRef({});
  const isMobile = useIsMobile();
  const s = getStyles(isMobile);

  useEffect(() => {
    fetchTasks();
    return () => {
      Object.values(notifyIntervalsRef.current).forEach(clearInterval);
      if (pomodoroRef.current) clearInterval(pomodoroRef.current);
    };
  }, []);

  useEffect(() => {
    tasks.forEach(scheduleNotification);
  }, [tasks]);

  useEffect(() => {
    if (pomodoroActive) {
      pomodoroRef.current = setInterval(() => {
        setPomodoroSeconds((s) => {
          if (s <= 1) {
            playChime();
            if (!isBreak) {
              setIsBreak(true);
              showToast('🎉 Foco concluído! Descanse 5 minutos.', 'success');
              return POMODORO_BREAK;
            } else {
              setIsBreak(false);
              showToast('💪 Pausa acabou! Hora de focar.', 'info');
              return POMODORO_WORK;
            }
          }
          return s - 1;
        });
      }, 1000);
    } else {
      clearInterval(pomodoroRef.current);
    }
    return () => clearInterval(pomodoroRef.current);
  }, [pomodoroActive, isBreak]);

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const scheduleNotification = (task) => {
    if (!task.time || task.completed) return;
    if (notifyIntervalsRef.current[task.id]) clearInterval(notifyIntervalsRef.current[task.id]);
    notifyIntervalsRef.current[task.id] = setInterval(() => {
      const now = new Date();
      const [h, m] = task.time.split(':').map(Number);
      const target = new Date();
      target.setHours(h, m - (task.notify_before || 0), 0, 0);
      if (Math.abs(now - target) < 30000) {
        playChime();
        showToast(
          task.notify_before
            ? `⏰ "${task.title}" começa em ${task.notify_before} min!`
            : `🔔 Hora de: "${task.title}"`,
          'reminder'
        );
        clearInterval(notifyIntervalsRef.current[task.id]);
      }
    }, 20000);
  };

  const fetchTasks = async () => {
    try {
      const response = await api.get('/tasks');
      setTasks(response.data);
    } catch {
      showToast('Erro ao carregar tarefas', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      const response = await api.post('/tasks', { title, description, priority, time: time || null, notify_before: notifyBefore });
      setTasks([response.data, ...tasks]);
      setTitle(''); setDescription(''); setPriority(2); setTime(''); setNotifyBefore(0);
      setShowForm(false);
      showToast('Tarefa criada!', 'success');
    } catch {
      showToast('Erro ao criar tarefa', 'error');
    }
  };

  const handleAiSuggest = async () => {
    if (!title.trim()) {
      showToast('Digite um título antes de pedir a sugestão', 'error');
      return;
    }
    setAiLoading(true);
    try {
      const response = await api.post('/tasks/suggest', { title, description });
      const { isUrgent, isImportant, reasoning } = response.data;
      const suggestedPriority = isUrgent && isImportant ? 1 : !isUrgent && isImportant ? 2 : isUrgent && !isImportant ? 3 : 4;
      setPriority(suggestedPriority);
      const quadrant = QUADRANTS.find((q) => q.id === suggestedPriority);
      showToast(`✨ IA sugere: ${quadrant.label} — ${reasoning}`, 'info');
    } catch {
      showToast('Erro ao consultar a IA', 'error');
    } finally {
      setAiLoading(false);
    }
  };

  const handleToggle = async (task) => {
    try {
      const response = await api.put(`/tasks/${task.id}`, {
        title: task.title, description: task.description || '',
        completed: !task.completed, priority: task.priority,
        time: task.time, notify_before: task.notify_before,
      });
      setTasks(tasks.map((t) => (t.id === task.id ? response.data : t)));
    } catch {
      showToast('Erro ao atualizar tarefa', 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/tasks/${id}`);
      setTasks(tasks.filter((t) => t.id !== id));
      if (focusTask?.id === id) { setFocusTask(null); setPomodoroActive(false); }
      showToast('Tarefa removida', 'info');
    } catch {
      showToast('Erro ao deletar', 'error');
    }
  };

  const startFocus = (task) => {
    setFocusTask(task);
    setPomodoroSeconds(POMODORO_WORK);
    setIsBreak(false);
    setPomodoroActive(true);
    showToast(`🎯 Focando em: "${task.title}"`, 'info');
  };

  const stopFocus = () => {
    setFocusTask(null);
    setPomodoroActive(false);
    setPomodoroSeconds(POMODORO_WORK);
    setIsBreak(false);
  };

  const exportToIcs = (task) => {
    if (!task.time) {
      showToast('Essa tarefa não tem horário definido', 'error');
      return;
    }
    const today = new Date();
    const [hours, minutes] = task.time.split(':').map(Number);
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate(), hours, minutes);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const pad = (n) => String(n).padStart(2, '0');
    const formatIcs = (date) =>
      `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}00`;
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Tarefas App//PT',
      'BEGIN:VEVENT',
      `SUMMARY:${task.title}`,
      `DESCRIPTION:${task.description || ''}`,
      `DTSTART:${formatIcs(start)}`,
      `DTEND:${formatIcs(end)}`,
      task.notify_before
        ? `BEGIN:VALARM\r\nTRIGGER:-PT${task.notify_before}M\r\nACTION:DISPLAY\r\nDESCRIPTION:Lembrete\r\nEND:VALARM`
        : '',
      'END:VEVENT',
      'END:VCALENDAR',
    ].filter(Boolean).join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${task.title.replace(/\s+/g, '-')}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('📅 Evento exportado!', 'success');
  };

  const formatTime = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const pending = tasks.filter((t) => !t.completed);
  const done = tasks.filter((t) => t.completed);

  return (
    <div style={s.page}>
      {toast && (
        <div style={{ ...s.toast, ...(toast.type === 'success' ? s.tSuccess : toast.type === 'reminder' ? s.tReminder : toast.type === 'error' ? s.tError : s.tInfo) }}>
          {toast.message}
        </div>
      )}

      <header style={s.header}>
        <div style={s.headerLeft}>
          <span style={s.logo}>✦</span>
          <span style={s.logoText}>tarefas</span>
        </div>
        <div style={s.headerRight}>
          <span style={s.greeting}>Olá, {user?.name?.split(' ')[0]}</span>
          <button style={s.logoutBtn} onClick={logout}>Sair</button>
        </div>
      </header>

      <main style={s.main}>
        <div style={s.hero}>
          <h1 style={s.heroTitle}>
            {pending.length === 0 ? 'Tudo em dia 🎉' : `${pending.length} tarefa${pending.length > 1 ? 's' : ''} pendente${pending.length > 1 ? 's' : ''}`}
          </h1>
          <p style={s.heroSub}>
            {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>

        {focusTask && (
          <div style={{ ...s.pomodoroCard, background: isBreak ? 'linear-gradient(135deg, #10b981, #059669)' : 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}>
            <div style={s.pomodoroLeft}>
              <p style={s.pomodoroLabel}>{isBreak ? '☕ Pausa' : '🎯 Foco'}</p>
              <p style={s.pomodoroTask}>{focusTask.title}</p>
            </div>
            <div style={s.pomodoroCenter}>
              <p style={s.pomodoroTimer}>{formatTime(pomodoroSeconds)}</p>
            </div>
            <div style={s.pomodoroRight}>
              <button style={s.pomodoroBtn} onClick={() => setPomodoroActive((a) => !a)}>
                {pomodoroActive ? '⏸' : '▶'}
              </button>
              <button style={{ ...s.pomodoroBtn, fontSize: '0.8rem' }} onClick={stopFocus}>✕</button>
            </div>
          </div>
        )}

        <button style={s.addBtn} onClick={() => setShowForm(!showForm)}>
          {showForm ? '✕ Cancelar' : '+ Nova tarefa'}
        </button>

        {showForm && (
          <div style={s.formCard}>
            <form onSubmit={handleCreate} style={s.form}>
              <input style={s.input} type="text" placeholder="O que você precisa fazer?" value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus />
              <input style={s.input} type="text" placeholder="Descrição (opcional)" value={description} onChange={(e) => setDescription(e.target.value)} />

              <button type="button" onClick={handleAiSuggest} disabled={aiLoading} style={{ ...s.aiBtn, ...(aiLoading ? s.aiBtnLoading : {}) }}>
                {aiLoading ? 'Pensando...' : '✨ Sugerir quadrante com IA'}
              </button>

              <div>
                <p style={s.fieldLabel}>Prioridade</p>
                <div style={s.quadrantGrid}>
                  {QUADRANTS.map((q) => (
                    <button key={q.id} type="button"
                      onClick={() => setPriority(q.id)}
                      style={{ ...s.quadrantBtn, borderColor: priority === q.id ? q.color : '#e8e8e8', backgroundColor: priority === q.id ? q.light : 'white', color: priority === q.id ? q.color : '#666' }}>
                      <span style={{ ...s.quadrantDot, backgroundColor: q.color }} />
                      <span style={s.quadrantLabel}>{q.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div style={s.row}>
                <div style={s.fieldGroup}>
                  <label style={s.fieldLabel}>Horário</label>
                  <input style={{ ...s.input, margin: 0 }} type="time" value={time} onChange={(e) => setTime(e.target.value)} />
                </div>
                <div style={s.fieldGroup}>
                  <label style={s.fieldLabel}>Avisar</label>
                  <select style={{ ...s.input, margin: 0 }} value={notifyBefore} onChange={(e) => setNotifyBefore(Number(e.target.value))}>
                    {NOTIFY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
              </div>

              <button style={s.submitBtn} type="submit">Adicionar tarefa</button>
            </form>
          </div>
        )}

        {loading ? <p style={s.empty}>Carregando...</p> : (
          <>
            <div style={s.matrix}>
              {QUADRANTS.map((q) => {
                const qtasks = pending.filter((t) => t.priority === q.id);
                return (
                  <div key={q.id} style={{ ...s.quadrant, borderTop: `3px solid ${q.color}` }}>
                    <div style={s.quadrantHeader}>
                      <span style={{ ...s.quadrantDot, backgroundColor: q.color }} />
                      <div>
                        <p style={{ ...s.quadrantTitle, color: q.color }}>{q.label}</p>
                        <p style={s.quadrantSub}>{q.sub}</p>
                      </div>
                      <span style={s.quadrantCount}>{qtasks.length}</span>
                    </div>
                    {qtasks.length === 0 ? (
                      <p style={s.quadrantEmpty}>Nenhuma tarefa</p>
                    ) : (
                      qtasks.map((task) => (
                        <TaskCard key={task.id} task={task} color={q.color} s={s} isMobile={isMobile} onToggle={handleToggle} onDelete={handleDelete} onFocus={startFocus} onExport={exportToIcs} onGoogleCal={buildGoogleCalendarUrl} isFocused={focusTask?.id === task.id} />
                      ))
                    )}
                  </div>
                );
              })}
            </div>

            {done.length > 0 && (
              <div style={s.doneSection}>
                <p style={s.doneLabel}>CONCLUÍDAS ({done.length})</p>
                {done.map((task) => (
                  <TaskCard key={task.id} task={task} color="#9ca3af" s={s} isMobile={isMobile} onToggle={handleToggle} onDelete={handleDelete} onFocus={() => {}} onExport={exportToIcs} onGoogleCal={buildGoogleCalendarUrl} isFocused={false} />
                ))}
              </div>
            )}

            {tasks.length === 0 && <p style={s.empty}>Nenhuma tarefa ainda. Crie uma acima!</p>}
          </>
        )}
      </main>
    </div>
  );
}

const TaskCard = ({ task, color, s, isMobile, onToggle, onDelete, onFocus, onExport, onGoogleCal, isFocused }) => {
  const [hover, setHover] = useState(false);
  const [showCalMenu, setShowCalMenu] = useState(false);
  return (
    <div style={{ ...s.taskCard, ...(hover ? s.taskCardHover : {}), ...(isFocused ? { borderLeft: `3px solid ${color}` } : {}), opacity: task.completed ? 0.5 : 1 }}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => { setHover(false); setShowCalMenu(false); }}>
      <button style={{ ...s.check, ...(task.completed ? { backgroundColor: color, borderColor: color } : { borderColor: color }) }} onClick={() => onToggle(task)}>
        {task.completed && <span style={{ color: 'white', fontSize: '0.65rem' }}>✓</span>}
      </button>
      <div style={s.taskBody}>
        <p style={{ ...s.taskTitle, textDecoration: task.completed ? 'line-through' : 'none' }}>{task.title}</p>
        {task.description && <p style={s.taskDesc}>{task.description}</p>}
        {task.time && <p style={{ ...s.taskTime, color }}> 🕐 {task.time}{task.notify_before ? ` · aviso ${task.notify_before} min antes` : ''}</p>}
      </div>
      {!task.completed && (
        <button style={{ ...s.focusBtn, color, borderColor: color }} onClick={() => onFocus(task)} title="Modo foco">
          🎯
        </button>
      )}
      {task.time && (
        <div style={{ position: 'relative' }}>
          <button
            style={{ ...s.focusBtn, color: '#4f46e5', borderColor: '#4f46e5' }}
            onClick={() => setShowCalMenu((v) => !v)}
            title="Adicionar ao calendário"
          >
            📅
          </button>
          {showCalMenu && (
            <div style={{ ...s.calMenu, ...(isMobile ? { right: 'auto', left: 0 } : {}) }}>
              <a href={onGoogleCal(task)} target="_blank" rel="noreferrer" style={s.calMenuItem}>
                Google Calendar
              </a>
              <button style={{ ...s.calMenuItem, border: 'none', cursor: 'pointer', width: '100%', textAlign: 'left' }} onClick={() => { onExport(task); setShowCalMenu(false); }}>
                Apple / Outlook (.ics)
              </button>
            </div>
          )}
        </div>
      )}
      <button style={s.deleteBtn} onClick={() => onDelete(task.id)}>✕</button>
    </div>
  );
};

const getStyles = (isMobile) => ({
  page: { minHeight: '100vh', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' },
  toast: {
    position: 'fixed',
    top: isMobile ? '0.75rem' : '1.5rem',
    right: isMobile ? '0.75rem' : '1.5rem',
    left: isMobile ? '0.75rem' : 'auto',
    padding: '0.9rem 1.4rem',
    borderRadius: '12px',
    fontWeight: '500',
    fontSize: '0.9rem',
    zIndex: 999,
    boxShadow: '0 8px 30px rgba(0,0,0,0.12)',
  },
  tSuccess: { backgroundColor: '#d1fae5', color: '#065f46' },
  tReminder: { backgroundColor: '#fef3c7', color: '#92400e' },
  tError: { backgroundColor: '#fee2e2', color: '#991b1b' },
  tInfo: { backgroundColor: '#f3f4f6', color: '#111' },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: isMobile ? '1rem 1.1rem' : '1.2rem 2rem',
    backgroundColor: 'rgba(255,255,255,0.85)',
    backdropFilter: 'blur(12px)',
    position: 'sticky',
    top: 0,
    zIndex: 10,
    borderBottom: '1px solid #e8e8e8',
  },
  headerLeft: { display: 'flex', alignItems: 'center', gap: '0.6rem' },
  logo: { fontSize: '1.3rem', color: '#111' },
  logoText: { fontWeight: '800', fontSize: '1.1rem', color: '#111', letterSpacing: '-0.02em' },
  headerRight: { display: 'flex', alignItems: 'center', gap: isMobile ? '0.6rem' : '1rem' },
  greeting: { color: '#999', fontSize: '0.9rem', display: isMobile ? 'none' : 'inline' },
  logoutBtn: { padding: '0.4rem 1rem', borderRadius: '20px', border: '1px solid #e0e0e0', backgroundColor: 'white', cursor: 'pointer', fontSize: '0.85rem', color: '#666' },
  main: { maxWidth: '900px', margin: '0 auto', padding: isMobile ? '1.25rem 0.85rem' : '2rem 1rem' },
  hero: { marginBottom: '1.5rem' },
  heroTitle: { fontSize: isMobile ? '1.5rem' : '2.2rem', fontWeight: '800', color: '#111', margin: '0 0 0.3rem', letterSpacing: '-0.03em' },
  heroSub: { color: '#aaa', fontSize: '0.9rem', margin: 0, textTransform: 'capitalize' },
  pomodoroCard: {
    borderRadius: '16px',
    padding: isMobile ? '1rem 1.1rem' : '1.2rem 1.5rem',
    marginBottom: '1.5rem',
    display: 'flex',
    flexDirection: isMobile ? 'column' : 'row',
    alignItems: isMobile ? 'stretch' : 'center',
    justifyContent: 'space-between',
    gap: isMobile ? '0.75rem' : '1rem',
  },
  pomodoroLeft: { flex: 1 },
  pomodoroLabel: { color: 'rgba(255,255,255,0.5)', fontSize: '0.75rem', fontWeight: '700', margin: '0 0 0.2rem', textTransform: 'uppercase', letterSpacing: '0.08em' },
  pomodoroTask: { color: 'white', fontWeight: '600', fontSize: '1rem', margin: 0 },
  pomodoroCenter: { flex: 1, textAlign: isMobile ? 'left' : 'center' },
  pomodoroTimer: { color: 'white', fontSize: isMobile ? '2rem' : '2.5rem', fontWeight: '800', margin: 0, letterSpacing: '-0.02em' },
  pomodoroRight: { display: 'flex', gap: '0.5rem', justifyContent: isMobile ? 'flex-end' : 'flex-start' },
  pomodoroBtn: { width: '40px', height: '40px', borderRadius: '50%', border: '2px solid rgba(255,255,255,0.3)', backgroundColor: 'transparent', color: 'white', cursor: 'pointer', fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  addBtn: { display: 'block', width: '100%', padding: '0.9rem', borderRadius: '14px', border: '2px dashed #d0d0d0', backgroundColor: 'rgba(255,255,255,0.7)', cursor: 'pointer', fontSize: '0.95rem', color: '#aaa', marginBottom: '1rem', backdropFilter: 'blur(8px)' },
  formCard: { backgroundColor: 'white', borderRadius: '16px', padding: isMobile ? '1.1rem' : '1.5rem', marginBottom: '1.5rem', boxShadow: '0 4px 24px rgba(0,0,0,0.08)', border: '1px solid #f0f0f0' },
  form: { display: 'flex', flexDirection: 'column', gap: '1rem' },
  input: { padding: '0.75rem 1rem', borderRadius: '10px', border: '1px solid #e8e8e8', fontSize: '0.95rem', outline: 'none', backgroundColor: '#fafafa', width: '100%', boxSizing: 'border-box' },
  aiBtn: { padding: '0.7rem 1rem', borderRadius: '10px', border: '1.5px solid #111', backgroundColor: 'white', color: '#111', fontSize: '0.85rem', fontWeight: '700', cursor: 'pointer', width: '100%' },
  aiBtnLoading: { opacity: 0.5, cursor: 'default' },
  fieldLabel: { fontSize: '0.72rem', color: '#aaa', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.5rem' },
  quadrantGrid: { display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '0.5rem' },
  quadrantBtn: { display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 0.8rem', borderRadius: '10px', border: '1.5px solid', cursor: 'pointer', fontSize: '0.85rem', fontWeight: '500', transition: 'all 0.15s' },
  quadrantDot: { width: '7px', height: '7px', borderRadius: '50%', flexShrink: 0 },
  quadrantLabel: { fontSize: '0.82rem' },
  row: { display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: '0.75rem' },
  fieldGroup: { display: 'flex', flexDirection: 'column', gap: '0.3rem', flex: 1 },
  submitBtn: { padding: '0.85rem', borderRadius: '12px', border: 'none', background: '#111', color: 'white', fontSize: '0.95rem', fontWeight: '700', cursor: 'pointer', letterSpacing: '-0.01em' },
  matrix: { display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: isMobile ? '0.85rem' : '1rem', marginBottom: '1.5rem' },
  quadrant: { backgroundColor: 'white', borderRadius: '16px', padding: isMobile ? '1rem' : '1.2rem', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', border: '1px solid #f0f0f0' },
  quadrantHeader: { display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1rem' },
  quadrantTitle: { fontSize: '0.9rem', fontWeight: '700', margin: 0 },
  quadrantSub: { fontSize: '0.7rem', color: '#bbb', margin: 0 },
  quadrantCount: { marginLeft: 'auto', fontSize: '0.8rem', color: '#ccc', fontWeight: '700' },
  quadrantEmpty: { fontSize: '0.82rem', color: '#ddd', textAlign: 'center', padding: '1rem 0' },
  taskCard: {
    borderRadius: '10px',
    padding: isMobile ? '0.65rem 0.7rem' : '0.7rem 0.8rem',
    marginBottom: '0.5rem',
    display: 'flex',
    alignItems: 'center',
    gap: isMobile ? '0.45rem' : '0.6rem',
    backgroundColor: '#fafafa',
    border: '1px solid #f0f0f0',
    transition: 'all 0.15s',
    flexWrap: 'wrap',
  },
  taskCardHover: { boxShadow: '0 4px 16px rgba(0,0,0,0.08)', transform: 'translateY(-1px)', backgroundColor: 'white' },
  check: { width: '20px', height: '20px', borderRadius: '50%', border: '2px solid', backgroundColor: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  taskBody: { flex: 1, minWidth: isMobile ? '100%' : 0, order: isMobile ? 1 : 0 },
  taskTitle: { margin: 0, fontSize: '0.88rem', fontWeight: '500', color: '#222', whiteSpace: isMobile ? 'normal' : 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  taskDesc: { margin: '0.15rem 0 0', fontSize: '0.78rem', color: '#bbb' },
  taskTime: { margin: '0.2rem 0 0', fontSize: '0.75rem', fontWeight: '600' },
  focusBtn: { background: 'none', border: '1px solid', borderRadius: '6px', cursor: 'pointer', padding: '0.2rem 0.4rem', fontSize: '0.8rem', flexShrink: 0 },
  deleteBtn: { background: 'none', border: 'none', cursor: 'pointer', color: '#e0e0e0', fontSize: '0.85rem', padding: '0.2rem', flexShrink: 0 },
  calMenu: { position: 'absolute', right: 0, top: '110%', backgroundColor: 'white', borderRadius: '10px', boxShadow: '0 8px 24px rgba(0,0,0,0.12)', border: '1px solid #f0f0f0', zIndex: 50, minWidth: '160px', overflow: 'hidden' },
  calMenuItem: { display: 'block', padding: '0.65rem 1rem', fontSize: '0.82rem', color: '#333', textDecoration: 'none', backgroundColor: 'white', fontWeight: '500' },
  doneSection: { marginTop: '1.5rem' },
  doneLabel: { fontSize: '0.72rem', fontWeight: '700', color: '#ccc', letterSpacing: '0.08em', marginBottom: '0.75rem', textTransform: 'uppercase' },
  empty: { textAlign: 'center', color: '#ccc', marginTop: '3rem', fontSize: '0.95rem' },
});
