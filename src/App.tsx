import React, { useState, useEffect } from 'react';
import { fetchStudentsHierarchy, fetchStudentHistory, runBatchAnalysis, fetchSessionAudioArchive } from './api';
import { 
  Users, 
  ChevronRight, 
  Calendar, 
  Play, 
  CheckCircle2, 
  Loader2,
  ChevronDown,
  RefreshCw,
  UserCircle,
  Clock,
  MessageSquare
} from 'lucide-react';

// Интерфейсы для TypeScript
type HistoryEntry = {
  date: string;
  original: string;
  answer: string | null;
};

interface Hierarchy {
  [key: string]: string[];
}

const App: React.FC = () => {
  const [students, setStudents] = useState<string[]>([]);
  const [hierarchy, setHierarchy] = useState<Hierarchy>({});
  const [selectedStudent, setSelectedStudent] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);
  const [loadingStudents, setLoadingStudents] = useState<boolean>(false);
  const [analyzing, setAnalyzing] = useState<boolean>(false);
  const [expandedDates, setExpandedDates] = useState<{ [key: string]: boolean }>({});
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [audioUrls, setAudioUrls] = useState<{ [date: string]: string[] }>({});
  const [loadingAudio, setLoadingAudio] = useState<{ [date: string]: boolean }>({});

  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    setLoadingStudents(true);
    setFetchError(null);
    try {
      const data = await fetchStudentsHierarchy();
      setStudents(data.students);
      setHierarchy(data.students_hierarhy);
    } catch (error) {
      setFetchError("Сервер недоступен. Проверьте main.py и CORS.");
    } finally {
      setLoadingStudents(false);
    }
  };

  const fetchHistory = async (name: string) => {
    setLoadingHistory(true);
    try {
      const flat = await fetchStudentHistory(name);
      setHistory(flat);
    } catch (e) { 
      console.error(e); 
    } finally { 
      setLoadingHistory(false); 
    }
  };

  const handleStudentClick = (name: string) => {
    setSelectedStudent(name);
    setHistory([]);
    fetchHistory(name);
    setExpandedDates({});
    setAudioUrls({});
    setLoadingAudio({});
  };

  const runAnalysis = async (date: string) => {
    if (!selectedStudent) return;
    setAnalyzing(true);
    try {
      const response = await runBatchAnalysis(selectedStudent, date);
      if (response.ok) {
        alert("Анализ успешно запущен и сохранен!");
        fetchHistory(selectedStudent);
      }
    } catch (e) {
      alert("Ошибка при запуске анализа");
    } finally { 
      setAnalyzing(false); 
    }
  };

  const ensureAudioLoaded = async (date: string) => {
    if (!selectedStudent) return;
    if (audioUrls[date] || loadingAudio[date]) return;
    setLoadingAudio((p: { [key: string]: boolean }) => ({ ...p, [date]: true }));
    try {
      const audioMap = await fetchSessionAudioArchive(selectedStudent, date);
      // Build an ordered list of URLs by ascending numeric filename (2,4,6,...) → [first, second, third...]
      const orderedKeys = Object.keys(audioMap).map(Number).sort((a, b) => a - b);
      const urlList: string[] = orderedKeys.map((k) => URL.createObjectURL(audioMap[k].blob));
      setAudioUrls((p: { [key: string]: string[] }) => ({ ...p, [date]: urlList }));
    } catch (e) {
      console.error('Audio load failed', e);
    } finally {
      setLoadingAudio((p: { [key: string]: boolean }) => ({ ...p, [date]: false }));
    }
  };

  // Функция для красивого форматирования JSON-ответов от нейросети
  const formatAIAnswer = (rawAnswer: any): string => {
    if (!rawAnswer) return 'Нет данных анализа';

    if (Array.isArray(rawAnswer)) {
      return rawAnswer.filter(Boolean).join('\n\n');
    }

    let text = '';
    if (typeof rawAnswer === 'object') {
      text = (rawAnswer as any).out || (rawAnswer as any).answer || JSON.stringify(rawAnswer);
    } else {
      try {
        const parsed = JSON.parse(rawAnswer);
        text = (parsed as any).out || (parsed as any).answer || rawAnswer;
      } catch (e) {
        text = String(rawAnswer);
      }
    }

    const doc = new DOMParser().parseFromString(text, "text/html");
    const decodedText = doc.documentElement.textContent || text;

    return decodedText
      .replace(/\\n/g, '\n')
      .replace(/^"|"$/g, '')
      .trim();
  };

  // Группировка истории по датам
  const groupedHistory = history.reduce((acc: { [key: string]: HistoryEntry[] }, item: HistoryEntry) => {
    if (!acc[item.date]) acc[item.date] = [];
    acc[item.date].push(item);
    return acc;
  }, {});

  // Стили (встроены для надежности отображения)
  const styles: { [key: string]: any } = {
    app: { display: 'flex', height: '100vh', width: '100vw', fontFamily: 'Inter, system-ui, sans-serif', backgroundColor: '#f8fafc', overflow: 'hidden' },
    sidebar: { width: '300px', backgroundColor: '#ffffff', borderRight: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', flexShrink: 0 },
    sidebarHeader: { padding: '24px 20px', backgroundColor: '#4f46e5', color: '#ffffff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
    studentList: { flex: 1, overflowY: 'auto', padding: '12px' },
    studentItem: (isActive: boolean) => ({
      width: '100%', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '12px', border: 'none', borderRadius: '10px',
      backgroundColor: isActive ? '#eef2ff' : 'transparent', color: isActive ? '#4f46e5' : '#475569', cursor: 'pointer',
      textAlign: 'left' as const, marginBottom: '6px', transition: 'all 0.2s ease', fontWeight: isActive ? '600' : '500'
    }),
    main: { flex: 1, overflowY: 'auto', padding: '40px 60px' },
    sectionTitle: { fontSize: '12px', fontWeight: '800', color: '#94a3b8', letterSpacing: '1.5px', textTransform: 'uppercase' as const, marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' },
    card: { backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '24px', marginBottom: '24px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' },
    grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px', marginBottom: '48px' },
    button: { backgroundColor: '#4f46e5', color: '#ffffff', border: 'none', padding: '12px 20px', borderRadius: '10px', fontWeight: '700', cursor: 'pointer', fontSize: '13px', transition: 'background 0.2s' },
    historyBox: { backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', overflow: 'hidden', marginBottom: '16px' },
    aiBubble: { 
      color: '#1e293b', 
      fontSize: '15px', 
      backgroundColor: '#f5f7ff', 
      padding: '20px', 
      borderRadius: '12px', 
      whiteSpace: 'pre-wrap', 
      lineHeight: '1.7', 
      borderLeft: '4px solid #4f46e5',
      marginTop: '10px'
    }
  };

  return (
    <div style={styles.app}>
      <aside style={styles.sidebar}>
        <div style={styles.sidebarHeader}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Users size={22} /> <span style={{ fontWeight: '800', fontSize: '18px' }}>VR interpreting Trainer</span>
          </div>
          <button onClick={fetchStudents} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: 'white', cursor: 'pointer', padding: '6px', borderRadius: '6px' }}>
            <RefreshCw size={18} className={loadingStudents ? 'animate-spin' : ''} />
          </button>
        </div>
        <div style={styles.studentList}>
          {loadingStudents ? <div style={{ textAlign: 'center', padding: '40px' }}><Loader2 className="animate-spin" color="#4f46e5" /></div> :
            students.map((name: string) => (
              <button key={name} style={styles.studentItem(selectedStudent === name)} onClick={() => handleStudentClick(name)}>
                <UserCircle size={20} opacity={selectedStudent === name ? 1 : 0.5} />
                <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
                {selectedStudent === name && <ChevronRight size={16} />}
              </button>
            ))
          }
          {fetchError && <div style={{ color: '#ef4444', padding: '20px', fontSize: '13px', textAlign: 'center', fontWeight: '500' }}>{fetchError}</div>}
        </div>
      </aside>

      <main style={styles.main}>
        {!selectedStudent ? (
          <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#cbd5e1' }}>
            <Users size={80} style={{ opacity: 0.1, marginBottom: '20px' }} />
            <p style={{ fontSize: '18px', fontWeight: '500' }}>Выберите студента для просмотра аналитики</p>
          </div>
        ) : (
          <div style={{ maxWidth: '1000px' }}>
            <header style={{ marginBottom: '40px' }}>
              <h1 style={{ fontSize: '36px', fontWeight: '900', color: '#1e293b', marginBottom: '8px' }}>{selectedStudent}</h1>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#64748b', fontSize: '15px' }}>
                <Clock size={16} /> Профиль студента • Система оценки произношения
              </div>
            </header>

            <h3 style={styles.sectionTitle}><Play size={14} /> Доступные записи</h3>
            <div style={styles.grid}>
              {hierarchy[selectedStudent]?.map((date: string) => (
                <div key={date} style={styles.card}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
                    <div style={{ padding: '10px', backgroundColor: '#eef2ff', borderRadius: '10px' }}>
                      <Calendar size={20} color="#4f46e5" />
                    </div>
                    <span style={{ fontSize: '15px', fontWeight: '700', fontFamily: 'monospace', color: '#334155' }}>{date}</span>
                  </div>
                  <button 
                    style={{...styles.button, width: '100%'}} 
                    onClick={() => runAnalysis(date)} 
                    disabled={analyzing}
                  >
                    {analyzing ? 'В ПРОЦЕССЕ...' : 'НАЧАТЬ АНАЛИЗ AI'}
                  </button>
                </div>
              ))}
              {!hierarchy[selectedStudent]?.length && <p style={{ color: '#94a3b8', fontStyle: 'italic' }}>Новых записей для анализа не найдено</p>}
            </div>

            <h3 style={styles.sectionTitle}><MessageSquare size={14} />Результаты ИИ-анализа устного перевода</h3>
            {loadingHistory ? <div style={{ textAlign: 'center', padding: '60px' }}><Loader2 className="animate-spin" size={32} color="#4f46e5" /></div> :
              Object.keys(groupedHistory).length === 0 ? <div style={{ textAlign: 'center', padding: '40px', backgroundColor: '#f1f5f9', borderRadius: '12px', border: '2px dashed #e2e8f0', color: '#94a3b8' }}>История анализов пуста</div> :
              Object.entries(groupedHistory).sort(([a], [b]) => b.localeCompare(a)).map(([date, items]) => (
                <div key={date} style={styles.historyBox}>
                  <div 
                    onClick={async () => {
                      const nextOpen = !expandedDates[date];
                      setExpandedDates(p => ({...p, [date]: nextOpen}));
                      if (nextOpen) {
                        await ensureAudioLoaded(date);
                      }
                    }}
                    style={{ padding: '20px 24px', backgroundColor: '#ffffff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '16px', fontWeight: '700', color: '#334155' }}>
                      <CheckCircle2 size={18} color="#22c55e" /> Сессия от {date}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 'bold' }}>{items.length} ФРАЗ</span>
                      {loadingAudio[date] && <Loader2 className="animate-spin" size={16} color="#4f46e5" />}
                      <ChevronDown size={20} style={{ transform: expandedDates[date] ? 'rotate(180deg)' : 'none', transition: '0.3s', color: '#94a3b8' }} />
                    </div>
                  </div>
                  {expandedDates[date] && (
                    <div style={{ padding: '0 24px 24px 24px', borderTop: '1px solid #f1f5f9' }}>
                      {items.map((entry, i) => (
                        <div key={i} style={{ paddingTop: '24px', borderBottom: i === items.length - 1 ? 'none' : '1px solid #f1f5f9', paddingBottom: '24px' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div>
                              <div style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '900', letterSpacing: '1px', marginBottom: '8px' }}>АУДИО:</div>
                              {audioUrls[date]?.[i] ? (
                                <audio controls style={{ width: '100%' }} src={audioUrls[date][i]} />
                              ) : (
                                <div style={{ color: '#94a3b8', fontSize: '13px' }}>
                                  {loadingAudio[date] ? 'Загрузка аудио…' : 'Аудио не найдено в архиве'}
                                </div>
                              )}
                            </div>
                            <div>
                              <div style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '900', letterSpacing: '1px', marginBottom: '8px' }}>Исходный текст:</div>
                              <div style={{ color: '#475569', fontSize: '16px', fontWeight: '500', lineHeight: '1.5' }}>
                                "{entry.original}"
                              </div>
                            </div>
                            <div>
                              <div style={{ fontSize: '11px', color: '#4f46e5', fontWeight: '900', letterSpacing: '1px', marginBottom: '8px' }}>АНАЛИЗ ПРОИЗНОШЕНИЯ И ОШИБОК:</div>
                              <div style={styles.aiBubble}>
                                {formatAIAnswer(entry.answer)}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            }
          </div>
        )}
      </main>
      
      {/* Глобальная анимация спиннера для иконок */}
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .animate-spin {
          animation: spin 1s linear infinite;
        }
      `}</style>
    </div>
  );
};

export default App;