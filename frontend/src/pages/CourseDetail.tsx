import { useState, useEffect, useCallback, type ReactNode } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCourseDetail } from '../hooks/useCourseDetail';
import { useUI } from '../context/UIContext';
import api, { resolveCourseBanner } from '../api';
import {
  Lock, Play, Clipboard, Send,
  CheckCircle2, Zap, Eye, Code2, Briefcase, FileText,
  MessageSquare, Cpu, ExternalLink, ChevronRight, Users,
  Award, Clock, Signal, BookOpen, Check
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { motion, AnimatePresence } from 'framer-motion';
import { coursesConfig } from '../config/courses';

import CourseHero from '../components/organisms/CourseHero';
import SyllabusManager from '../components/organisms/SyllabusManager';
import EnrollmentPanel from '../components/organisms/EnrollmentPanel';
import Spinner from '../components/atoms/Spinner';
import ErrorState from '../components/atoms/ErrorState';
import CodePlayground from '../components/molecules/CodePlayground';
import PeerSolutionsModal from '../components/molecules/PeerSolutionsModal';
import PageContainer from '../components/layout/PageContainer';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../components/ui/Tabs';
import Dialog from '../components/atoms/Dialog';
import { scrollToId, scrollBehavior } from '../lib/motion';

// Custom static database of Anti-Patterns
const antiPatternsData: Record<string, Record<number, { title: string; badCode: string; explanation: string; fix: string }>> = {
  C: {
    1: {
      title: 'Uninitialized Local Variables',
      badCode: 'int counter;\nprintf("%d", counter); // prints garbage value',
      explanation: 'Local variables are stored on the stack and contain whatever garbage bits were left in that memory location. Accessing them leads to non-deterministic behavior.',
      fix: 'int counter = 0;\nprintf("%d", counter); // Safe!'
    },
    2: {
      title: 'Missing Switch-Case Breaks',
      badCode: 'switch (state) {\n  case 1: start_pump();\n  case 2: open_valve(); // executes case 2 as well!\n}',
      explanation: 'If a case statement lacks a `break`, execution falls through to the next case automatically. This is a common source of logic corruption in state machines.',
      fix: 'switch (state) {\n  case 1:\n    start_pump();\n    break;\n  case 2:\n    open_valve();\n    break;\n}'
    },
    3: {
      title: 'Dangling Heap Pointers',
      badCode: 'int* ptr = malloc(sizeof(int));\nfree(ptr);\n*ptr = 20; // Dereferencing after free!',
      explanation: 'Freeing memory marks the location as available but does not change the pointer value. Subsequent writes will corrupt the heap metadata.',
      fix: 'int* ptr = malloc(sizeof(int));\nfree(ptr);\nptr = NULL; // Safe from reuse!'
    },
    4: {
      title: 'Invalid Bitwise Shift Offset',
      badCode: 'uint16_t reg = 1;\nreg = reg << 18; // Shift count >= width of type!',
      explanation: 'Shifting a value by an offset greater than or equal to its bit-width causes undefined behavior in standard C and may zero out registers.',
      fix: 'uint32_t reg = 1;\nreg = reg << 18; // Safe with 32-bit width!'
    }
  },
  IoT: {
    1: {
      title: 'Delay-Blocking Main Loop',
      badCode: 'void loop() {\n  read_sensor();\n  delay(5000); // Blocks Wi-Fi network keepalive!\n}',
      explanation: 'Using `delay()` stops all CPU cycles on ESP32, which blocks background Wi-Fi beacon checks, causing frequent connection drops and packet loss.',
      fix: 'unsigned long lastRun = 0;\nvoid loop() {\n  if (millis() - lastRun >= 5000) {\n    read_sensor();\n    lastRun = millis();\n  }\n}'
    },
    2: {
      title: 'Floating Analog Pins (LDR/ADC)',
      badCode: 'int val = analogRead(LDR_PIN); // No pull-down, floating wire',
      explanation: 'If the analog pin does not have a stable reference resistor, static charge in the environment will cause volatile voltage readings (noise).',
      fix: 'Connect a 10K Ohm resistor between ADC pin and GND (pull-down setup).'
    },
    3: {
      title: 'Large MQTT Payloads (Memory Exhaustion)',
      badCode: 'String payload = get_giant_json();\nclient.publish("metrics", payload);',
      explanation: 'ESP8266 and ESP32 have restricted RAM. Creating very large string buffers dynamically leads to heap fragmentation and silent system crashes.',
      fix: 'Use StaticJsonDocument from ArduinoJson library to serialize data directly into small arrays.'
    },
    4: {
      title: 'Unsecured Wi-Fi Credentials Storage',
      badCode: '#define WIFI_SSID "MyHomeWiFi"\n#define WIFI_PASS "12345678"',
      explanation: 'Hardcoding plaintext Wi-Fi parameters directly inside the firmware files exposes critical network credentials to anyone with access to the source code/binary.',
      fix: 'Load configurations dynamically using SPIFFS storage or a separate config.h excluded from git commits.'
    }
  },
  Embedded: {
    1: {
      title: 'Writing to GPIO Registers without Gating Clocks',
      badCode: 'GPIOA->ODR |= (1 << 5); // CRASH! clock not enabled',
      explanation: 'Modern ARM Cortex microcontrollers disable peripheral clocks by default to conserve energy. Modifying registers before gating clocks causes hard faults.',
      fix: 'RCC->AHB1ENR |= RCC_AHB1ENR_GPIOAEN; // Enable clock first!'
    },
    2: {
      title: 'Blocking Delays Inside Interrupt Service Routines (ISRs)',
      badCode: 'ISR(TIMER1_COMPA_vect) {\n  printf("Timer tick\\n");\n  delay(10);\n}',
      explanation: 'ISRs must run as quickly as possible. Performing heavy operations (like I/O, UART printing, or delays) blocks other interrupts and leads to watchdog timer resets.',
      fix: 'ISR(TIMER1_COMPA_vect) {\n  flag_ticked = 1; // Set flag and return immediately\n}'
    },
    3: {
      title: 'Priority Inversion on Shared Mutexes',
      badCode: 'xSemaphoreTake(shMutex, portMAX_DELAY);\n// Critical section with low priority task',
      explanation: 'If a low priority task holds a mutex required by a high priority task, and a medium priority task preempts the low task, the high task is blocked indefinitely.',
      fix: 'Use mutexes with Priority Inheritance enabled to temporarily raise the low task priority.'
    },
    4: {
      title: 'Stack Overflow on Heavy RTOS Task Variables',
      badCode: 'void vTask(void* p) {\n  char large_buffer[512]; // Exceeds default task stack!\n}',
      explanation: 'RTOS tasks are allocated a fixed stack size at creation. Allocating large arrays on the task stack leads to immediate stack corruption and resets.',
      fix: 'Use dynamically allocated heap buffers or declare arrays as static if thread-safety permits.'
    }
  }
};

// Lightweight syntax highlighter for C/C++/MicroPython blocks (#79, showcase §03).
// Zero-dependency tokenizer — returns per-line React nodes so output is XSS-safe.
const CODE_KEYWORDS = new Set([
  'auto','break','case','char','const','continue','default','do','double','else','enum','extern',
  'float','for','goto','if','int','long','register','return','short','signed','sizeof','static',
  'struct','switch','typedef','union','unsigned','void','volatile','while','class','namespace',
  'using','template','public','private','protected','virtual','new','delete','this','friend',
  'inline','constexpr','static_cast','reinterpret_cast','dynamic_cast','const_cast','bool','true',
  'false','nullptr','and','or','not','def','import','from','return','lambda','None','print'
]);
const CODE_TYPES = new Set([
  'uint8_t','uint16_t','uint32_t','uint64_t','int8_t','int16_t','int32_t','int64_t','size_t',
  'ssize_t','ptrdiff_t','intptr_t','uintptr_t','RCC_TypeDef','GPIO_TypeDef','UART_TypeDef',
  'USART_TypeDef','TIM_TypeDef','SPI_TypeDef','I2C_TypeDef','float32_t'
]);
const CODE_TOKEN_RE = /(\/\/[^\n]*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|\b(0[xX][0-9a-fA-F]+|\d+(?:\.\d+)?[uUlLfF]*)\b|([A-Za-z_][A-Za-z0-9_]*)/g;

const highlightCodeLine = (line: string, lineKey: string): ReactNode => {
  const parts: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  CODE_TOKEN_RE.lastIndex = 0;
  while ((m = CODE_TOKEN_RE.exec(line)) !== null) {
    if (m.index > last) {
      parts.push(<span key={`${lineKey}-${last}`} className="text-nx-text">{line.slice(last, m.index)}</span>);
    }
    const tok = m[0];
    let cls = 'text-nx-text';
    if (m[1]) cls = 'text-nx-text0 italic';            // comment
    else if (m[2]) cls = 'text-amber-300';              // string literal
    else if (m[3]) cls = 'text-purple-300';             // number / hex literal
    else if (CODE_KEYWORDS.has(tok)) cls = 'text-cyan-400';
    else if (CODE_TYPES.has(tok)) cls = 'text-violet-400';
    else if (/^[A-Z][A-Z0-9_]*$/.test(tok)) cls = 'text-amber-300'; // macro / const
    parts.push(<span key={`${lineKey}-${m.index}`} className={cls}>{tok}</span>);
    last = m.index + tok.length;
  }
  if (last < line.length) {
    parts.push(<span key={`${lineKey}-end`} className="text-nx-text">{line.slice(last)}</span>);
  }
  return parts.length > 0 ? <>{parts}</> : <>{line}</>;
};

// Parser for step-by-step code annotations
const parseCodeSteps = (code: string) => {
  const lines = code.split('\n');
  const steps: Array<{ title: string; lines: string[]; explanation: string }> = [];
  let currentStep: { title: string; lines: string[]; explanation: string } | null = null;
  
  lines.forEach((line) => {
    const match = line.match(/^\s*\/\/\s*(Step\s+\d+:\s*(.*)|(Task.*))/i);
    if (match) {
      if (currentStep) {
        steps.push(currentStep);
      }
      currentStep = {
        title: match[1] || `Step ${steps.length + 1}`,
        lines: [line],
        explanation: match[2] || 'Configure memory register addresses or variables.'
      };
    } else {
      if (!currentStep) {
        currentStep = {
          title: 'Setup & Definitions',
          lines: [line],
          explanation: 'Initialize boilerplate libraries, definitions, or helper headers.'
        };
      } else {
        currentStep.lines.push(line);
      }
    }
  });
  if (currentStep) {
    steps.push(currentStep);
  }
  return steps;
};

const CourseDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToast, confirmDialog } = useUI();
  const [mobileView, setMobileView] = useState<'chapters' | 'content'>('content');
  
  const {
    course,
    weeks,
    activeWeekIndex,
    setActiveWeekIndex,
    loadingSyllabus,
    loadingDetails,
    activeModuleDetail,
    isPaid,
    checkingPayment,
    currentWeek,
    error,
    moduleAccessDenied,
    refetchSyllabus,
    refreshPaymentStatus,
    courseId: resolvedCourseId
  } = useCourseDetail(id);

  // Canonical Course.id (route param may be a slug or a legacy id). All API
  // calls and id-keyed lookups below MUST use courseKey, not the raw `id`.
  const courseKey = resolvedCourseId || id;

  // D1e: practice-arena category for this course (set only for courses with a
  // seeded practice set — CADD & BIM → 'Design'). Drives the sidebar entry.
  const practiceCategory = coursesConfig.find((c) => c.id === courseKey)?.practiceCategory;

  const courseConf = coursesConfig.find(c => c.id === courseKey);
  const courseTitle = course ? course.title : (courseConf ? courseConf.titleShort : 'Specialized Course');
  const courseDescription = course ? course.description : 'Welcome to this specialized curriculum track. Start with the first module to begin your training.';

  // M-048: view state (view / active tab / topic index) is persisted per course
  // so returning to the course restores exactly where the student left off.
  const [viewState, setViewState] = useState<'course-home' | 'module-home' | 'topic-reader'>(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(`cd_view_${id}`); } catch { /* storage unavailable */ }
    return saved === 'course-home' || saved === 'module-home' || saved === 'topic-reader' ? saved : 'course-home';
  });
  const [activeTopicIndex, setActiveTopicIndex] = useState<number | null>(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(`cd_topic_${id}`); } catch { /* storage unavailable */ }
    const n = saved !== null ? parseInt(saved, 10) : NaN;
    return Number.isInteger(n) && n >= 0 ? n : null;
  });

  const [hasReadMaterial, setHasReadMaterial] = useState(false);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<React.ReactNode | null>(null);
  const [activeTab, setActiveTab] = useState<'material' | 'project'>(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(`cd_tab_${id}`); } catch { /* storage unavailable */ }
    return saved === 'material' || saved === 'project' ? saved : 'material';
  });
  const [activePlayground, setActivePlayground] = useState<number | null>(null);
  const [activeCodeStep, setActiveCodeStep] = useState<string | null>(null);

  // Reset scroll to top when active topic, week or view state changes
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeTopicIndex, activeWeekIndex, viewState]);

  // M-048: persist each slice of view state on change.
  useEffect(() => {
    try { localStorage.setItem(`cd_view_${id}`, viewState); } catch { /* storage unavailable */ }
  }, [id, viewState]);
  useEffect(() => {
    try {
      if (activeTopicIndex !== null) localStorage.setItem(`cd_topic_${id}`, String(activeTopicIndex));
      else localStorage.removeItem(`cd_topic_${id}`);
    } catch { /* storage unavailable */ }
  }, [id, activeTopicIndex]);
  useEffect(() => {
    try { localStorage.setItem(`cd_tab_${id}`, activeTab); } catch { /* storage unavailable */ }
  }, [id, activeTab]);

  // Deliverables State
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [submittingWeek, setSubmittingWeek] = useState<number | null>(null);
  const [submittingFile, setSubmittingFile] = useState<File | null>(null);
  const [submittingNote, setSubmittingNote] = useState('');
  const [assignmentBriefs, setAssignmentBriefs] = useState<Record<number, any>>({});
  const [projectBrief, setProjectBrief] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Doubts State
  const [isDoubtOpen, setIsDoubtOpen] = useState(false);
  const [doubtTopicTitle, setDoubtTopicTitle] = useState('');
  const [doubtsList, setDoubtsList] = useState<any[]>([]);
  const [loadingDoubts, setLoadingDoubts] = useState(false);
  const [newDoubtText, setNewDoubtText] = useState('');
  const [expandedDoubtId, setExpandedDoubtId] = useState<number | null>(null);
  const [newCommentText, setNewCommentText] = useState('');

  // Peer Solutions (issue #75)
  const [peerModal, setPeerModal] = useState<{ type: 'assignment' | 'project'; week?: number } | null>(null);
  const [peerShareEnabled, setPeerShareEnabled] = useState(true);
  const [projectStatus, setProjectStatus] = useState<any>(null);

  // Final-project submission form state (M-048 / BE-29)
  const [projectTitle, setProjectTitle] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const [projectSourceUrl, setProjectSourceUrl] = useState('');
  const [projectReportUrl, setProjectReportUrl] = useState('');
  const [submittingProject, setSubmittingProject] = useState(false);
  const [projectFormError, setProjectFormError] = useState<string | null>(null);

  const fetchSubmissions = useCallback(async () => {
    if (!courseKey || !user) { setSubmissions([]); setLoadingSubmissions(false); return; }
    setLoadingSubmissions(true);
    try {
      const res = await api.get(`/assignments/status/${courseKey}`);
      setSubmissions(res.data.submissions || []);
    } catch (err) {
      console.error('Failed to load submissions:', err);
    } finally {
      setLoadingSubmissions(false);
    }
  }, [courseKey, user]);

  useEffect(() => {
    if (id) {
      fetchSubmissions();
    }
  }, [id, fetchSubmissions]);

  const fetchProjectStatus = useCallback(async () => {
    if (!courseKey || !user) { setProjectStatus(null); return; }
    try {
      const res = await api.get(`/projects/status/${courseKey}`);
      setProjectStatus(res.data.submission || null);
    } catch (err) {
      console.error('Failed to load project status:', err);
    }
  }, [courseKey, user]);

  // D3: challenge completion counts drive the sidebar "Challenges" entry.
  // `GET /challenges/counts` → { [courseId]: { total, completed } }.
  const [challengeTotal, setChallengeTotal] = useState(0);
  const [challengeCompleted, setChallengeCompleted] = useState(0);
  useEffect(() => {
    let cancelled = false;
    if (!courseKey || !user) { setChallengeTotal(0); setChallengeCompleted(0); return; }
    api
      .get('/challenges/counts')
      .then((res) => {
        if (cancelled) return;
        const entry = res.data?.[courseKey];
        setChallengeTotal(entry?.total ?? 0);
        setChallengeCompleted(entry?.completed ?? 0);
      })
      .catch(() => {
        if (!cancelled) {
          // Non-fatal — the sidebar simply omits the Challenges entry.
          setChallengeTotal(0);
          setChallengeCompleted(0);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [courseKey, user]);

  useEffect(() => {
    if (id) fetchProjectStatus();
  }, [id, fetchProjectStatus]);

  // P4-002: fetch assignment/project briefs for the deliverables tab
  useEffect(() => {
    let cancelled = false;
    if (!courseKey || !user || activeTab !== 'project') return;
    Promise.all([
      api.get(`/assignments/briefs/${encodeURIComponent(courseKey)}`).catch(() => ({ data: { briefs: [] } })),
      api.get(`/projects/brief/${encodeURIComponent(courseKey)}`).catch(() => ({ data: { brief: null } })),
    ]).then(([aRes, pRes]) => {
      if (cancelled) return;
      const map: Record<number, any> = {};
      (aRes.data?.briefs || []).forEach((b: any) => { map[b.weekNumber] = b; });
      setAssignmentBriefs(map);
      setProjectBrief(pRes.data?.brief || null);
    });
    return () => { cancelled = true; };
  }, [courseKey, user, activeTab]);

  // M-048 / BE-29: first FE caller of the (already-live) POST /projects/submit
  // route. Body keys match validateBody exactly. An APPROVED row must never be
  // silently demoted to PENDING — gate a re-submit behind an explicit confirm.
  const handleSubmitProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseKey) return;
    if (!projectTitle.trim() || !projectDescription.trim() || !projectSourceUrl.trim() || !projectReportUrl.trim()) {
      setProjectFormError('Please fill in all fields: title, description, source code URL, and report URL.');
      return;
    }
    if (projectStatus?.status === 'APPROVED') {
      const ok = await confirmDialog({
        title: 'Resubmit Final Project?',
        message: 'Your project was already approved. Resubmitting will set it back to Pending and require a new admin review. Continue?',
        confirmLabel: 'Resubmit',
        cancelLabel: 'Cancel',
        danger: true
      });
      if (!ok) return;
    }
    setSubmittingProject(true);
    setProjectFormError(null);
    try {
      await api.post('/projects/submit', {
        courseId: courseKey,
        title: projectTitle.trim(),
        description: projectDescription.trim(),
        sourceCodeUrl: projectSourceUrl.trim(),
        reportUrl: projectReportUrl.trim()
      });
      addToast('Final project submitted for review!', 'success');
      setProjectTitle('');
      setProjectDescription('');
      setProjectSourceUrl('');
      setProjectReportUrl('');
      fetchProjectStatus();
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to submit final project. Please try again.';
      setProjectFormError(msg);
    } finally {
      setSubmittingProject(false);
    }
  };

  const fetchDoubts = useCallback(async () => {
    if (!courseKey || !user) { setDoubtsList([]); setLoadingDoubts(false); return; }
    setLoadingDoubts(true);
    try {
      const res = await api.get(`/forum?courseId=${courseKey}`);
      setDoubtsList(res.data.discussions || []);
    } catch (err) {
      console.error('Failed to load doubts:', err);
    } finally {
      setLoadingDoubts(false);
    }
  }, [courseKey, user]);

  const handlePostDoubt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) { navigate('/login'); return; }
    if (!newDoubtText.trim() || !courseKey) return;
    try {
      const res = await api.post('/forum', {
        title: `Doubt: ${doubtTopicTitle}`,
        content: newDoubtText,
        courseId: courseKey
      });
      setDoubtsList([res.data, ...doubtsList]);
      setNewDoubtText('');
      addToast('Doubt posted to community discussion forum!', 'success');
    } catch (err: any) {
      console.error('Failed to post doubt:', err);
      addToast(err.response?.data?.message || 'Failed to post doubt.', 'error');
    }
  };

  const handlePostComment = async (postId: number) => {
    if (!user) { navigate('/login'); return; }
    if (!newCommentText.trim()) return;
    try {
      const res = await api.post(`/forum/${postId}/comment`, {
        content: newCommentText
      });
      setDoubtsList(prev => prev.map(d => {
        if (d.id === postId) {
          return {
            ...d,
            comments: [...(d.comments || []), res.data]
          };
        }
        return d;
      }));
      setNewCommentText('');
      addToast('Reply posted successfully!', 'success');
    } catch (err) {
      console.error('Failed to post reply:', err);
      addToast('Failed to post reply.', 'error');
    }
  };

  useEffect(() => {
    if (id && isDoubtOpen) {
      fetchDoubts();
    }
  }, [id, isDoubtOpen, fetchDoubts]);

  const handleUploadAssignment = async (weekNum: number) => {
    if (!submittingFile) {
      addToast('Please choose a file to upload.', 'error');
      return;
    }
    setIsSubmitting(true);
    try {
      const form = new FormData();
      form.append('file', submittingFile);
      const uploadRes = await api.post('/uploads', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const res = await api.post('/assignments/submit', {
        courseId: courseKey,
        weekNumber: weekNum,
        uploadId: uploadRes.data.id,
        note: submittingNote.trim() || undefined,
      });
      if (res.data.success) {
        addToast(`Week ${weekNum} assignment submitted successfully!`, 'success');
        setSubmittingWeek(null);
        setSubmittingFile(null);
        setSubmittingNote('');
        fetchSubmissions();
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to submit assignment.';
      addToast(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Peer solutions (issue #75)
  const openPeerSolutions = (week: number) => {
    const mySub = submissions.find((s: any) => s.weekNumber === week);
    if (mySub) setPeerShareEnabled(mySub.shareSolution);
    setPeerModal({ type: 'assignment', week });
  };

  const openProjectPeerSolutions = () => {
    if (projectStatus) setPeerShareEnabled(projectStatus.shareSolution);
    setPeerModal({ type: 'project' });
  };

  const fetchPeerSolutions = async (): Promise<any[]> => {
    if (!peerModal) return [];
    if (peerModal.type === 'assignment') {
      const res = await api.get(`/assignments/${courseKey}/solutions`, { params: { weekNumber: peerModal.week } });
      return res.data.solutions || [];
    }
    const res = await api.get(`/projects/${courseKey}/solutions`);
    return res.data.solutions || [];
  };

  const togglePeerShare = async (enabled: boolean) => {
    if (!peerModal) return;
    if (peerModal.type === 'assignment' && peerModal.week) {
      const mySub = submissions.find((s: any) => s.weekNumber === peerModal.week);
      if (!mySub) return;
      const res = await api.patch(`/assignments/${mySub.id}/privacy`, { shareSolution: enabled });
      setSubmissions((prev: any) => prev.map((s: any) => (s.id === mySub.id ? { ...s, shareSolution: res.data.shareSolution } : s)));
    } else if (peerModal.type === 'project') {
      if (!projectStatus) return;
      const res = await api.patch(`/projects/${projectStatus.id}/privacy`, { shareSolution: enabled });
      setProjectStatus((prev: any) => (prev ? { ...prev, shareSolution: res.data.shareSolution } : prev));
    }
  };

  const handleCopyCode = (code: string, topicIndex: number) => {
    navigator.clipboard
      .writeText(code)
      .then(() => {
        setCopiedText(`${topicIndex}`);
        setTimeout(() => setCopiedText(null), 2000);
      })
      .catch(() => addToast('Could not copy code. Clipboard permission denied.', 'error'));
  };

  const handleAskDoubt = (topicTitle: string) => {
    setDoubtTopicTitle(topicTitle);
    setIsDoubtOpen(true);
  };

  const selectedWeek = weeks[activeWeekIndex];
  const currentAntiPattern = antiPatternsData[courseKey as string]?.[selectedWeek?.week];

  // Concept Infographic Blueprint Renderer (Issue #13)
  const renderWeeklyDiagram = (courseKey: string, weekNum: number) => {
    const strokeColor = "#22d3ee"; // cyan-400
    const accentColor = "#3b82f6"; // blue-500
    const textTheme = "fill-slate-300 font-sans text-[12px] font-bold text-center";
    
    if (courseKey === "C") {
      if (weekNum === 1) {
        return (
          <svg viewBox="0 0 320 200" className="w-full h-auto max-h-[160px]">
            <rect x="10" y="10" width="80" height="30" rx="6" fill="#1e293b" stroke={accentColor} strokeWidth="1.5" />
            <text x="50" y="28" textAnchor="middle" className={textTheme}>Source (.c)</text>
            <path d="M 50 40 L 50 65" stroke={strokeColor} strokeWidth="1.5" markerEnd="url(#arrow)" />
            <rect x="10" y="65" width="80" height="30" rx="6" fill="#1e293b" stroke={accentColor} strokeWidth="1.5" />
            <text x="50" y="83" textAnchor="middle" className={textTheme}>Compiler</text>
            <path d="M 90 80 L 140 80" stroke={strokeColor} strokeWidth="1.5" />
            <text x="115" y="73" textAnchor="middle" className="fill-cyan-400 text-[12px] font-extrabold">Assembly</text>
            <rect x="140" y="65" width="80" height="30" rx="6" fill="#1e293b" stroke={accentColor} strokeWidth="1.5" />
            <text x="180" y="83" textAnchor="middle" className={textTheme}>Linker</text>
            <path d="M 180 95 L 180 120" stroke={strokeColor} strokeWidth="1.5" />
            <rect x="140" y="120" width="80" height="35" rx="6" fill="#0f172a" stroke="#10b981" strokeWidth="2" />
            <text x="180" y="141" textAnchor="middle" className="fill-emerald-400 font-sans text-xs font-black">Binary (.exe)</text>
            <defs>
              <marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill={strokeColor} />
              </marker>
            </defs>
          </svg>
        );
      }
      if (weekNum === 2) {
        return (
          <svg viewBox="0 0 320 200" className="w-full h-auto max-h-[160px]">
            <polygon points="160,20 240,60 160,100 80,60" fill="#1e293b" stroke={accentColor} strokeWidth="1.5" />
            <text x="160" y="64" textAnchor="middle" className={textTheme}>if (Score &gt;= 60)</text>
            <path d="M 240 60 L 270 60 L 270 120" stroke="#10b981" strokeWidth="1.5" />
            <text x="285" y="85" textAnchor="middle" className="fill-emerald-400 text-[12px] font-black">TRUE</text>
            <rect x="230" y="120" width="80" height="30" rx="6" fill="#065f46" stroke="#10b981" strokeWidth="1" />
            <text x="270" y="138" textAnchor="middle" className="fill-white text-[12px] font-black">PASS EXAM</text>
            <path d="M 80 60 L 50 60 L 50 120" stroke="#ef4444" strokeWidth="1.5" />
            <text x="35" y="85" textAnchor="middle" className="fill-red-400 text-[12px] font-black">FALSE</text>
            <rect x="10" y="120" width="80" height="30" rx="6" fill="#991b1b" stroke="#ef4444" strokeWidth="1" />
            <text x="50" y="138" textAnchor="middle" className="fill-white text-[12px] font-black">FAIL RETRY</text>
          </svg>
        );
      }
      if (weekNum === 3) {
        return (
          <svg viewBox="0 0 320 200" className="w-full h-auto max-h-[160px]">
            <g transform="translate(10, 50)">
              <rect x="0" y="20" width="50" height="40" fill="#1e293b" stroke={accentColor} strokeWidth="2" />
              <text x="25" y="45" textAnchor="middle" className="fill-white font-mono text-sm font-bold">10</text>
              <text x="25" y="80" textAnchor="middle" className="fill-slate-500 font-mono text-[12px]">Idx 0</text>
              <rect x="50" y="20" width="50" height="40" fill="#1e293b" stroke={accentColor} strokeWidth="2" />
              <text x="75" y="45" textAnchor="middle" className="fill-white font-mono text-sm font-bold">20</text>
              <text x="75" y="80" textAnchor="middle" className="fill-slate-500 font-mono text-[12px]">Idx 1</text>
              <rect x="100" y="20" width="50" height="40" fill="#1e293b" stroke={accentColor} strokeWidth="2" />
              <text x="125" y="45" textAnchor="middle" className="fill-white font-mono text-sm font-bold">30</text>
              <text x="125" y="80" textAnchor="middle" className="fill-slate-500 font-mono text-[12px]">Idx 2</text>
              <rect x="150" y="20" width="50" height="40" fill="#1e293b" stroke={accentColor} strokeWidth="2" />
              <text x="175" y="45" textAnchor="middle" className="fill-white font-mono text-sm font-bold">40</text>
              <text x="175" y="80" textAnchor="middle" className="fill-slate-500 font-mono text-[12px]">Idx 3</text>
            </g>
            <text x="110" y="30" textAnchor="middle" className="fill-cyan-400 text-xs font-black">Contiguous Array Layout</text>
          </svg>
        );
      }
      if (weekNum === 4) {
        return (
          <svg viewBox="0 0 320 200" className="w-full h-auto max-h-[160px]">
            <rect x="20" y="50" width="80" height="40" rx="6" fill="#1e293b" stroke={strokeColor} strokeWidth="1.5" />
            <text x="60" y="70" textAnchor="middle" className="fill-cyan-400 font-mono text-xs font-extrabold">int *ptr</text>
            <text x="60" y="82" textAnchor="middle" className="fill-slate-500 font-mono text-[12px]">Holds: 0x7FFA</text>
            <path d="M 100 70 L 180 70" stroke="#f59e0b" strokeWidth="2" strokeDasharray="3 3" markerEnd="url(#goldArrow)" />
            <text x="140" y="60" textAnchor="middle" className="fill-amber-400 text-[12px] font-bold">Points To</text>
            <rect x="190" y="50" width="100" height="45" rx="6" fill="#0f172a" stroke="#10b981" strokeWidth="2" />
            <text x="240" y="72" textAnchor="middle" className="fill-emerald-400 font-mono text-sm font-black">100</text>
            <text x="240" y="86" textAnchor="middle" className="fill-slate-400 font-mono text-[12px]">Address: 0x7FFA</text>
            <defs>
              <marker id="goldArrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#f59e0b" />
              </marker>
            </defs>
          </svg>
        );
      }
    }
    
    return (
      <svg viewBox="0 0 320 200" className="w-full h-auto max-h-[160px]">
        <circle cx="60" cy="100" r="30" fill="#1e293b" stroke={accentColor} strokeWidth="2" />
        <text x="60" y="104" textAnchor="middle" className="fill-white text-[12px] font-black">{courseKey} Micro</text>
        <path d="M 90 100 L 150 100" stroke={strokeColor} strokeWidth="2" />
        <rect x="150" y="75" width="80" height="50" rx="8" fill="#1e293b" stroke={accentColor} strokeWidth="2" />
        <text x="190" y="104" textAnchor="middle" className="fill-cyan-400 text-[12px] font-bold">Registers</text>
        <path d="M 230 100 L 280 100" stroke={strokeColor} strokeWidth="2" />
        <circle cx="290" cy="100" r="10" fill="#10b981" />
        <text x="190" y="50" textAnchor="middle" className="fill-amber-400 text-[12px] font-black">Chapter {weekNum} Concept</text>
      </svg>
    );
  };

  if (loadingSyllabus) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <h1 className="sr-only">{courseTitle}</h1>
        <Spinner size="lg" />
        <p className="text-nx-text-muted text-sm font-semibold">Loading course curriculum…</p>
      </div>
    );
  }

  // M-048: a failed syllabus fetch must render a visible error (not an empty
  // course shell) with a Retry that re-runs fetchSyllabus.
  if (error) {
    return (
      <PageContainer maxWidth="max-w-6xl" className="py-16">
        {/* The page keeps a real h1 even in its failure state (M-048). */}
        <h1 className="sr-only">{courseTitle}</h1>
        <ErrorState
          title={courseTitle}
          message={error}
          onRetry={() => refetchSyllabus()}
        />
      </PageContainer>
    );
  }

  const completedPercentage = weeks.length > 0 ? Math.min(Math.round(((currentWeek) / weeks.length) * 100), 100) : 0;
  // `|| 0` guards the case where selectedWeek is undefined (zero-module course):
  // `undefined + n` is NaN, which rendered "⏱ NaN Min Read".
  const wordCount = (selectedWeek?.description?.split(/\s+/).length || 0) + (activeModuleDetail?.topics?.reduce((acc: number, t: any) => acc + (t.text?.split(/\s+/).length || 0), 0) || 0);
  const readingTime = Math.max(Math.ceil(wordCount / 180), 1);

  return (
    <PageContainer maxWidth="max-w-6xl" className="py-6 space-y-6">

      {/* M-048: single page-level heading — visually hidden, no layout impact */}
      <h1 className="sr-only">{courseTitle}</h1>

      <CourseHero
        courseId={id}
        courseTitle={courseTitle}
        weekTitle={selectedWeek ? `Chapter ${selectedWeek.week}: ${selectedWeek.title}` : undefined}
        topicTitle={activeTopicIndex !== null && activeModuleDetail?.topics?.[activeTopicIndex] ? activeModuleDetail.topics[activeTopicIndex].title : undefined}
        viewState={viewState}
        setViewState={setViewState}
        mobileView={mobileView}
        onBackClick={() => setMobileView('chapters')}
      />

      {/* Course hero gradient card (#79, showcase §03) — TASK 6: the course's
          own banner is layered in as a subtle backdrop when the API provides one. */}
      {viewState === 'course-home' && (
        <div className="rounded-nx-panel border border-nx-border bg-nx-surface p-6 flex flex-col md:flex-row justify-between gap-4 relative overflow-hidden">
          {resolveCourseBanner(course?.banner) && (
            <>
              <img
                src={resolveCourseBanner(course.banner)!}
                alt={`${courseTitle} course banner`}
                loading="lazy"
                className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
              />
              <div className="absolute inset-0 bg-nx-surface/85 pointer-events-none" />
            </>
          )}
          <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />
          <div className="relative">
            <span className="text-[12px] font-bold text-cyan-400">{id} · Training Track</span>
            <h2 className="text-2xl font-extrabold text-nx-text mt-1">{courseTitle}</h2>
            <p className="text-nx-text-muted text-sm mt-1 max-w-md leading-relaxed">{courseDescription}</p>
            <div className="flex flex-wrap gap-2 mt-4">
              <span className="px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[12px] font-bold">
                {currentWeek} module{currentWeek === 1 ? '' : 's'} passed
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-[12px] font-bold">
                {completedPercentage}% complete
              </span>
            </div>
          </div>
          <div className="relative flex flex-col items-center justify-center gap-1 shrink-0">
            <svg className="w-20 h-20" viewBox="0 0 80 80">
              <circle cx="40" cy="40" r="34" fill="none" className="text-nx-border" stroke="currentColor" strokeWidth="6" />
              <circle
                cx="40" cy="40" r="34" fill="none" className="text-nx-signal" stroke="currentColor" strokeWidth="6"
                strokeDasharray="214"
                strokeDashoffset={214 * (1 - completedPercentage / 100)}
                strokeLinecap="round"
                transform="rotate(-90 40 40)"
              />
            </svg>
            <span className="text-[12px] font-black text-cyan-400 uppercase tracking-widest">{completedPercentage}%</span>
          </div>
        </div>
      )}

      {/* Main Split-Screen Layout */}
      <div className="flex flex-col md:flex-row gap-6 items-start">

        <div className={`w-full md:w-1/3 lg:w-1/4 xl:w-1/3 shrink-0 ${mobileView === 'content' ? 'hidden md:block' : 'block'}`}>
          <SyllabusManager
            weeks={weeks}
            activeWeekIndex={activeWeekIndex}
            setActiveWeekIndex={setActiveWeekIndex}
            currentWeek={currentWeek}
            completedPercentage={completedPercentage}
            viewState={viewState}
            setViewState={setViewState}
            courseId={id}
            challengeTotal={challengeTotal}
            challengeCompleted={challengeCompleted}
            practiceCategory={practiceCategory}
            onWeekChange={() => {
              setHasReadMaterial(false);
              setActivePlayground(null);
              setActiveCodeStep(null);
              setActiveTopicIndex(null);
              setMobileView('content');
            }}
          />
        </div>

        {/* Right Column: Dynamic E-Learning Viewer Console */}
        <div className={`flex-1 min-w-0 w-full bg-nx-surface border border-nx-border rounded-2xl p-4 sm:p-6 lg:p-8 space-y-6 overflow-hidden ${mobileView === 'chapters' ? 'hidden md:block' : 'block'}`}>
          
          {viewState === 'course-home' ? (
            <div className="space-y-6 text-left animate-fade-in">
              <div className="space-y-2">
                <span className="text-[12px] font-semibold text-blue-400 px-2.5 py-1 bg-blue-500/10 border border-blue-500/20 rounded">
                  Course Overview
                </span>
                <h2 className="text-2xl font-extrabold text-nx-text">{courseTitle}</h2>
                <p className="text-sm text-nx-text-muted leading-relaxed">
                  {courseDescription}
                </p>
              </div>

              {/* Course Meta Info Cards — real catalog data (single source: /api/courses) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 bg-nx-raised border border-nx-border rounded-xl">
                  <Clock size={14} className="text-blue-400" />
                  <span className="block text-[12px] font-semibold text-nx-text0 mt-1.5">Duration</span>
                  <p className="text-xs font-bold text-nx-text mt-0.5">{course?.duration || `${weeks.length} Modules`}</p>
                </div>
                <div className="p-4 bg-nx-raised border border-nx-border rounded-xl">
                  <BookOpen size={14} className="text-blue-400" />
                  <span className="block text-[12px] font-semibold text-nx-text0 mt-1.5">Chapters</span>
                  <p className="text-xs font-bold text-nx-text mt-0.5">{weeks.length} Interactive Modules</p>
                </div>
                <div className="p-4 bg-nx-raised border border-nx-border rounded-xl">
                  <Signal size={14} className="text-blue-400" />
                  <span className="block text-[12px] font-semibold text-nx-text0 mt-1.5">Skill Level</span>
                  <p className="text-xs font-bold text-nx-text mt-0.5">{course?.difficulty || 'All Levels'}</p>
                </div>
                <div className="p-4 bg-nx-raised border border-nx-border rounded-xl">
                  <Award size={14} className="text-blue-400" />
                  <span className="block text-[12px] font-semibold text-nx-text0 mt-1.5">Certificate</span>
                  <p className="text-xs font-bold text-nx-text mt-0.5">{course?.certificateAvailable ? 'Verifiable on Completion' : 'Training Completion'}</p>
                </div>
              </div>

              {/* Free learning CTA — all lessons/quizzes/challenges are free; payment is only for certificate issuance after assessments. */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-5 rounded-2xl border border-nx-border bg-nx-raised">
                <div className="flex-1 min-w-0">
                  <span className="text-sm font-black text-emerald-400 uppercase tracking-widest">Free to Learn</span>
                  <p className="text-[12px] text-nx-text-muted mt-1">
                    All modules, lessons, quizzes and practice are free. Earn your verifiable certificate after completing the assessments.
                  </p>
                </div>
                {!checkingPayment && isPaid && (
                  <button type="button"
                    onClick={() => navigate(`/certificate?courseId=${encodeURIComponent(courseKey || '')}`)}
                    className="px-6 py-3 border border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/10 font-extrabold text-xs uppercase tracking-widest rounded-xl transition cursor-pointer whitespace-nowrap"
                  >
                    View Certificate
                  </button>
                )}
                <button type="button"
                  onClick={() => {
                    if (!user) { navigate('/login'); return; }
                    scrollToId('curriculum-timeline', { block: 'start' });
                  }}
                  className="px-6 py-3 bg-nx-accent hover:bg-nx-accent-strong text-nx-on-accent font-bold text-sm rounded-nx-control transition-colors shadow active:scale-[0.98] cursor-pointer whitespace-nowrap"
                >
                  Start Learning
                </button>
                <button type="button"
                  onClick={() => navigate(`/course/${encodeURIComponent(courseKey || '')}/final-exam`)}
                  className="px-6 py-3 border border-nx-success/40 hover:border-nx-success text-nx-success font-bold text-xs rounded-nx-control transition cursor-pointer whitespace-nowrap"
                >
                  Final Exam
                </button>
                <button type="button"
                  onClick={() => scrollToId('curriculum-timeline', { block: 'start' })}
                  className="px-6 py-3 border border-nx-border hover:border-cyan-500/60 text-nx-text hover:text-nx-text font-extrabold text-xs uppercase tracking-widest rounded-xl transition cursor-pointer whitespace-nowrap"
                >
                  View Curriculum
                </button>
              </div>

              {/* What You'll Learn — real learningOutcomes from the DB */}
              {course?.learningOutcomes?.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-nx-text tracking-tight flex items-center gap-2">
                    <Check size={16} className="text-emerald-400" /> What You'll Learn
                  </h3>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {course.learningOutcomes.map((item: string, i: number) => (
                      <li key={i} className="flex items-start gap-2.5 p-3 rounded-xl bg-nx-raised border border-nx-border">
                        <Check size={14} className="text-emerald-400 shrink-0 mt-0.5" />
                        <span className="text-xs text-nx-text leading-relaxed">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Who This Is For — real targetAudience from the DB */}
              {course?.targetAudience?.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-nx-text tracking-tight flex items-center gap-2">
                    <Users size={16} className="text-cyan-400" /> Who This Is For
                  </h3>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {course.targetAudience.map((item: string, i: number) => (
                      <li key={i} className="flex items-start gap-2.5 p-3 rounded-xl bg-nx-raised border border-nx-border">
                        <Users size={14} className="text-cyan-400 shrink-0 mt-0.5" />
                        <span className="text-xs text-nx-text leading-relaxed">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Requirements — real prerequisites from the DB (was hardcoded "Basic Logic Foundations") */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-nx-text tracking-tight flex items-center gap-2">
                  <Clipboard size={16} className="text-blue-400" /> Requirements
                </h3>
                {course?.prerequisites?.length > 0 ? (
                  <ul className="flex flex-wrap gap-2">
                    {course.prerequisites.map((item: string, i: number) => (
                      <li key={i} className="px-3 py-1.5 rounded-lg bg-nx-raised border border-nx-border text-xs text-nx-text">{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-nx-text-muted leading-relaxed">No strict prerequisites — this track is designed for beginners.</p>
                )}
              </div>

              {/* Learning Syllabus Milestones */}
              <div id="curriculum-timeline" className="space-y-3 scroll-mt-24">
                <h3 className="text-sm font-bold text-nx-text tracking-tight">Syllabus Chapters Timeline</h3>
                <div className="space-y-2.5">
                  {weeks.map((week, index) => {
                    const isUnlocked = index <= currentWeek;
                    const isCompleted = index < currentWeek;
                    return (
                      <div 
                        key={index}
                        onClick={() => {
                          if (!user) { navigate('/login'); return; }
                          if (isUnlocked) {
                            setActiveWeekIndex(index);
                            setViewState('module-home');
                          }
                        }}
                        className={`p-4 rounded-xl border flex items-center justify-between transition group ${
                          isUnlocked 
                            ? 'bg-nx-raised border-nx-border hover:border-cyan-500/40 cursor-pointer' 
                            : 'bg-nx-raised border-nx-border/50 opacity-40 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-[12px] font-semibold shrink-0 ${
                            isCompleted
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              : isUnlocked
                                ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20'
                                : 'bg-nx-raised text-nx-text0'
                          }`}>
                            W{week.week}
                          </span>
                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-nx-text group-hover:text-nx-text transition break-words">{week.title}</h4>
                            <p className="text-[12px] text-nx-text-subtle">Chapter {week.week} Curriculum module.</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[12px] font-bold text-nx-text0">
                            {isCompleted ? 'Completed' : isUnlocked ? 'Start Chapter' : 'Locked'}
                          </span>
                          <ChevronRight size={12} className="text-nx-text-subtle group-hover:text-nx-text transition" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Start/Continue CTA Button */}
              <button type="button"
                onClick={() => {
                  if (!user) { navigate('/login'); return; }
                  const continueIdx = Math.min(currentWeek, weeks.length - 1);
                  setActiveWeekIndex(continueIdx);
                  setViewState('module-home');
                }}
                className="w-full py-3.5 bg-nx-accent hover:bg-nx-accent-strong text-nx-on-accent font-bold text-sm rounded-nx-control transition-colors shadow active:scale-[0.98] cursor-pointer"
              >
                {currentWeek > 0 ? 'Continue Curriculum' : 'Start Curriculum'}
              </button>
            </div>
          ) : (
            <>
              {/* Tab Navigation */}
              <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as typeof activeTab)}>
                <TabsList className="flex gap-4 border-b border-nx-border pb-1">
                  <TabsTrigger value="material" className={`pb-3 px-2 text-xs font-bold transition-all relative ${
                    activeTab === 'material' ? 'text-blue-400' : 'text-nx-text0 hover:text-nx-text'
                  }`}>
                    <div className="flex items-center gap-2">
                      <FileText size={14} /> Study Material
                    </div>
                    {activeTab === 'material' && <motion.div layoutId="tab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500" />}
                  </TabsTrigger>
                  <TabsTrigger value="project" className={`pb-3 px-2 text-xs font-bold transition-all relative ${
                    activeTab === 'project' ? 'text-purple-400' : 'text-nx-text0 hover:text-nx-text'
                  }`}>
                    <div className="flex items-center gap-2">
                      <Briefcase size={14} /> Project & Assignment
                    </div>
                    {activeTab === 'project' && <motion.div layoutId="tab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-purple-500" />}
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="material">
                  {loadingDetails ? (
                    <div className="space-y-6 animate-pulse py-4">
                      <div className="h-6 w-32 bg-nx-raised rounded"></div>
                      <div className="h-8 w-2/3 bg-nx-raised rounded"></div>
                      <div className="h-4 w-full bg-nx-raised rounded"></div>
                      <div className="space-y-6 pt-10 border-t border-nx-border">
                        {[1, 2].map((i) => (
                          <div key={i} className="space-y-3 pl-8 relative">
                            <div className="absolute left-0 top-0 h-6 w-6 rounded-full bg-nx-raised"></div>
                            <div className="h-6 w-40 bg-nx-raised rounded"></div>
                            <div className="h-4 w-full bg-nx-raised rounded"></div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <AnimatePresence mode="wait">
                      {viewState === 'module-home' ? (
                        <motion.div
                          key="module-home-view"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ duration: 0.25 }}
                          className="space-y-6"
                        >
                          {/* Header block */}
                          <div className="flex justify-between items-start gap-4 flex-wrap text-left">
                            <div>
                              <div className="flex flex-wrap items-center gap-2 mb-2">
                                <span className="inline-block text-xs font-bold text-cyan-400 uppercase tracking-widest bg-cyan-500/10 border border-cyan-500/20 px-2.5 py-1 rounded">
                                  Chapter {selectedWeek?.week} Module Outline
                                </span>
                                <span className="text-[12px] font-bold text-nx-text-muted bg-nx-surface border border-nx-border px-2.5 py-0.5 rounded uppercase tracking-wider">
                                  ⏱ {readingTime} Min Read
                                </span>
                              </div>
                              <h2 className="text-2xl font-extrabold tracking-tight text-nx-text">{selectedWeek?.title}</h2>
                              <p className="text-nx-text-muted text-sm mt-1">{selectedWeek?.description}</p>
                            </div>
                          </div>

                          {/* TASK 4: server returned 403 — authenticated but not enrolled.
                              Show a clean access message (no redesign, no premium content). */}
                          {moduleAccessDenied && (
                            <div className="p-5 rounded-2xl border border-yellow-500/30 bg-yellow-500/5 space-y-3 text-left">
                              <div className="flex items-center gap-2 text-yellow-400">
                                <Lock size={18} />
                                <h4 className="text-xs font-bold">Module Unavailable</h4>
                              </div>
                              <p className="text-nx-text text-xs leading-relaxed">
                                We could not load this module right now. Please refresh the page or try again.
                              </p>
                            </div>
                          )}

                          {/* List of Topic Cards */}
                          <div className="space-y-3.5 text-left">
                            <h3 className="text-xs font-extrabold tracking-tight text-nx-text-muted">Curriculum Study Topics</h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              {!moduleAccessDenied && activeModuleDetail?.topics?.map((topic: any, idx: number) => {
                                const isLocked = idx > 0 && activeModuleDetail?.topics?.[idx - 1]?.quizPassed !== true;
                                const isPassed = topic.quizPassed;
                                
                                return (
                                  <div 
                                    key={idx}
                                    onClick={() => {
                                      if (!user) { navigate('/login'); return; }
                                      if (isLocked) {
                                        addToast(`Please complete the quiz for Topic ${idx} "${activeModuleDetail.topics[idx - 1].title}" first!`, 'warning');
                                        return;
                                      }
                                      setActiveTopicIndex(idx);
                                      setViewState('topic-reader');
                                    }}
                                    className={`p-5 rounded-2xl border transition duration-300 flex flex-col justify-between h-36 shadow-inner text-left ${
                                      isLocked 
                                        ? 'bg-nx-raised border-nx-border/40 opacity-50 cursor-not-allowed' 
                                        : 'bg-nx-raised hover:bg-nx-raised border-nx-border hover:border-cyan-500/50 cursor-pointer group'
                                    }`}
                                  >
                                    <div className="space-y-1.5">
                                      <div className="flex justify-between items-center">
                                        <span className={`text-[12px] font-semibold px-2 py-0.5 rounded ${
                                          isLocked 
                                            ? 'text-nx-text0 bg-nx-surface border border-nx-border' 
                                            : isPassed 
                                              ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20' 
                                              : 'text-cyan-400 bg-cyan-500/10 border border-cyan-500/20'
                                        }`}>
                                          Topic {idx + 1}
                                        </span>
                                        {isLocked && <Lock size={12} className="text-nx-text-subtle" />}
                                        {isPassed && <CheckCircle2 size={12} className="text-emerald-400" />}
                                      </div>
                                      
                                      <h4 className={`text-sm font-bold truncate transition ${
                                        isLocked 
                                          ? 'text-nx-text-subtle' 
                                          : 'text-nx-text group-hover:text-cyan-400'
                                      }`}>{topic.title}</h4>
                                      
                                      <p className="text-[12px] text-nx-text0 line-clamp-2">
                                        {topic.text ? topic.text.replace(/[#*`_]/g, '').slice(0, 100) : 'Learn about this core concepts in detail.'}
                                      </p>
                                    </div>
                                    
                                    <div className="flex justify-between items-center text-[12px] font-bold">
                                      {isLocked ? (
                                        <span className="text-nx-text-subtle flex items-center gap-1">
                                          Locked <Lock size={8} />
                                        </span>
                                      ) : isPassed ? (
                                        <span className="text-emerald-400 flex items-center gap-1">
                                          Quiz Passed ({topic.quizScore}%) <CheckCircle2 size={8} />
                                        </span>
                                      ) : (
                                        <span className="text-nx-text-muted group-hover:text-nx-text transition flex items-center gap-1">
                                          Start Reading <ChevronRight size={10} />
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* Online Circuit Simulators Callout Box */}
                          {(courseKey === 'IoT' || courseKey === 'Embedded' || courseKey === 'C') && (
                            <div className="p-5 rounded-2xl border border-blue-500/25 bg-blue-500/5 space-y-3 mt-4 text-left">
                              <div className="flex items-center gap-2 text-blue-400">
                                <Cpu size={18} className="animate-pulse" />
                                <h4 className="text-xs font-bold">Interactive Circuit Simulators</h4>
                              </div>
                              <p className="text-nx-text-muted text-xs leading-relaxed">
                                No hardware? You can compile, run, and test your systems applications directly on browser-based online circuit simulator boxes:
                              </p>
                              <div className="flex flex-wrap gap-3 pt-1">
                                {courseKey === 'IoT' && (
                                  <a 
                                    href="https://wokwi.com/projects/arduino-esp32-blink" 
                                    target="_blank" 
                                    rel="noopener noreferrer" 
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-extrabold uppercase rounded text-[12px] transition-colors"
                                  >
                                    <ExternalLink size={12} /> Launch Wokwi ESP32 board Setup
                                  </a>
                                )}
                                {courseKey === 'Embedded' && (
                                  <a 
                                    href="https://www.tinkercad.com/circuits" 
                                    target="_blank" 
                                    rel="noopener noreferrer" 
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-extrabold uppercase rounded text-[12px] transition-colors"
                                  >
                                    <ExternalLink size={12} /> Launch Tinkercad Circuits Online
                                  </a>
                                )}
                                {courseKey === 'C' && (
                                  <a 
                                    href="https://wokwi.com/projects/new/c" 
                                    target="_blank" 
                                    rel="noopener noreferrer" 
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-extrabold uppercase rounded text-[12px] transition-colors"
                                  >
                                    <ExternalLink size={12} /> Launch Wokwi C sandbox
                                  </a>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Why It Fails - Anti-Patterns comparative block */}
                          {currentAntiPattern && (
                            <div className="p-5 rounded-2xl border border-red-500/20 bg-red-500/5 space-y-3.5 mt-6 text-left">
                              <div className="flex items-center gap-2 text-red-400">
                                <span className="text-lg leading-none select-none">⚠️</span>
                                <h4 className="text-xs font-bold">Why It Fails: Common Anti-Patterns</h4>
                              </div>
                              <div className="space-y-2">
                                <p className="text-nx-text text-xs font-extrabold">{currentAntiPattern.title}</p>
                                <p className="text-nx-text-muted text-[12px] leading-relaxed">{currentAntiPattern.explanation}</p>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                                  <div className="p-3 bg-red-950/10 border border-red-900/30 rounded-xl font-mono text-[12px] text-red-300">
                                    <p className="text-red-400 font-extrabold uppercase text-[12px] tracking-wider mb-1">❌ Bad Anti-Pattern Code</p>
                                    <pre className="overflow-x-auto whitespace-pre">{currentAntiPattern.badCode}</pre>
                                  </div>
                                  <div className="p-3 bg-emerald-950/10 border border-emerald-900/30 rounded-xl font-mono text-[12px] text-emerald-300">
                                    <p className="text-emerald-400 font-extrabold uppercase text-[12px] tracking-wider mb-1">✔️ Correct Fix Pattern</p>
                                    <pre className="overflow-x-auto whitespace-pre">{currentAntiPattern.fix}</pre>
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Concept Visualized Blueprint */}
                          <div className="p-6 rounded-xl bg-nx-surface border border-nx-border space-y-4 text-left">
                            <div className="flex items-center gap-2 text-cyan-400">
                              <Zap size={18} className="animate-pulse" />
                              <h4 className="text-xs font-bold">Concept Visualized Blueprint</h4>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                              <div className="space-y-2 text-nx-text text-xs leading-relaxed">
                                <p className="font-bold text-nx-text">Interactive Blueprint Visualization</p>
                                <p>Study this visual schematic representation of the concepts introduced this week.</p>
                                <button type="button" 
                                  onClick={() => setLightboxImage(renderWeeklyDiagram(courseKey as string, selectedWeek?.week))}
                                  className="flex items-center gap-1.5 mt-2 px-3 py-1.5 bg-nx-raised hover:bg-nx-raised text-cyan-400 hover:text-nx-text font-extrabold uppercase rounded text-[12px] border border-nx-border transition cursor-pointer"
                                >
                                  <Eye size={12} /> Click Diagram to Expand
                                </button>
                              </div>
                              <div 
                                onClick={() => setLightboxImage(renderWeeklyDiagram(courseKey as string, selectedWeek?.week))}
                                className="p-4 rounded-xl border border-nx-border bg-nx-bg hover:bg-nx-raised transition duration-300 cursor-pointer flex justify-center items-center group shadow-md"
                              >
                                <div className="transform group-hover:scale-[1.02] transition duration-300 w-full max-w-[280px]">
                                  {renderWeeklyDiagram(courseKey as string, selectedWeek?.week)}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Module Verification */}
                          <div className="p-6 rounded-xl bg-nx-surface border border-nx-border space-y-4 text-left">
                            <h4 className="text-xs font-bold text-nx-text-muted">Module Verification</h4>
                            {activeWeekIndex < currentWeek ? (
                              <div className="flex flex-wrap items-center gap-3 text-emerald-400">
                                <CheckCircle2 size={24} />
                                <div>
                                  <p className="text-sm font-bold">Chapter {selectedWeek?.week} Completed!</p>
                                  <p className="text-xs text-nx-text-muted">You passed the quiz. Re-take it to improve your score.</p>
                                </div>
                                <button type="button" 
                                  onClick={() => navigate(`/quiz/${courseKey}/${selectedWeek?.week}`)}
                                  className="ml-auto text-xs px-3 py-1.5 bg-nx-raised border border-nx-border hover:bg-nx-raised rounded-lg text-nx-text font-semibold transition cursor-pointer"
                                >
                                  Retry Quiz
                                </button>
                              </div>
                            ) : activeWeekIndex === currentWeek ? (
                              <div className="space-y-4">
                                <label className="flex items-start gap-3 cursor-pointer group text-xs text-nx-text-muted select-none">
                                  <input 
                                    type="checkbox"
                                    checked={hasReadMaterial}
                                    onChange={(e) => setHasReadMaterial(e.target.checked)}
                                    className="mt-0.5 w-4 h-4 text-cyan-600 rounded bg-nx-raised border-nx-border"
                                  />
                                  <span className="group-hover:text-nx-text transition">
                                    I have read and understood all the study concepts for Chapter {selectedWeek?.week}. I am ready to attempt the quiz.
                                  </span>
                                </label>
                                <button type="button" 
                                  disabled={!hasReadMaterial}
                                  onClick={() => navigate(`/quiz/${courseKey}/${selectedWeek?.week}`)}
                                  className={`w-full py-3 rounded-xl font-extrabold text-sm transition flex items-center justify-center gap-2 text-nx-text shadow-lg cursor-pointer ${
                                    hasReadMaterial ? 'bg-gradient-to-r from-cyan-600 to-blue-600' : 'bg-nx-raised text-nx-text0 cursor-not-allowed'
                                  }`}
                                >
                                  <Play size={16} /> Unlock & Start Chapter {selectedWeek?.week} Quiz
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-3 text-nx-text0 text-xs">
                                <Lock size={18} />
                                <span>Complete Chapter {currentWeek + 1} quiz to unlock these materials.</span>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      ) : (
                        /* Topic Reader view */
                        (() => {
                          const topicIndex = activeTopicIndex !== null ? activeTopicIndex : 0;
                          const topic = activeModuleDetail?.topics?.[topicIndex];
                          const topics = activeModuleDetail?.topics || [];
                          const hasPrev = topicIndex > 0;
                          const hasNext = topicIndex < topics.length - 1;

                          if (!topic) return null;

                          return (
                            <motion.div
                              key={`topic-reader-${topicIndex}`}
                              initial={{ opacity: 0, x: 15 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0, x: -15 }}
                              transition={{ duration: 0.2 }}
                              className="space-y-6 text-left"
                            >
                              <div className="flex justify-between items-center pb-2 border-b border-nx-border">
                                <span className="text-[12px] font-bold text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 px-2.5 py-1 rounded">
                                  Topic {topicIndex + 1} of {topics.length}
                                </span>
                                <button type="button" 
                                  onClick={() => handleAskDoubt(topic.title)}
                                  className="px-2.5 py-1 text-[12px] font-semibold text-amber-400 hover:text-amber-300 border border-amber-500/20 hover:border-amber-500/50 bg-amber-500/5 hover:bg-amber-500/10 rounded-lg transition-all flex items-center gap-1 cursor-pointer"
                                >
                                  <MessageSquare size={11} /> Ask Doubt
                                </button>
                              </div>

                              <h2 className="text-xl font-extrabold tracking-tight text-nx-text">{topic.title}</h2>

                              {topic.kind === 'workshop' && (
                                <div className="p-4 rounded-2xl border border-cyan-500/30 bg-cyan-500/5 flex flex-wrap items-center justify-between gap-3">
                                  <div>
                                    <p className="text-xs font-bold text-cyan-300">Guided Workshop</p>
                                    <p className="text-xs text-nx-text-muted mt-1">Build step by step with verified checks after every step.</p>
                                  </div>
                                  <button type="button"
                                    onClick={() => navigate(`/workshops/${topic.id}`)}
                                    className="px-5 py-2.5 rounded-xl bg-nx-accent hover:bg-nx-accent-strong text-nx-on-accent text-xs font-bold"
                                  >
                                    Open Workshop
                                  </button>
                                </div>
                              )}
                              {topic.kind === 'lab' && (
                                <div className="p-4 rounded-2xl border border-purple-500/30 bg-purple-500/5 flex flex-wrap items-center justify-between gap-3">
                                  <div>
                                    <p className="text-xs font-bold text-purple-300">Hands-on Lab</p>
                                    <p className="text-xs text-nx-text-muted mt-1">Open-ended build task with user stories and automated tests.</p>
                                  </div>
                                  <button type="button"
                                    onClick={() => navigate(`/labs/${topic.id}`)}
                                    className="px-5 py-2.5 rounded-xl bg-purple-500 hover:bg-purple-400 text-nx-text text-xs font-bold"
                                  >
                                    Open Lab
                                  </button>
                                </div>
                              )}

                              <div className="prose prose-invert prose-sm max-w-none text-nx-text-muted leading-relaxed break-words [&_pre]:overflow-x-auto [&_pre]:max-w-full [&_pre]:whitespace-pre [&_table]:block [&_table]:overflow-x-auto [&_table]:whitespace-nowrap">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                  {topic.text}
                                </ReactMarkdown>
                              </div>

                              {/* Integrated Topic Quiz Card
                                  (M-048: moved up so the CTA is discoverable before the
                                  student scrolls past code-along + takeaway) */}
                              {(
                                <div className="p-6 rounded-2xl border border-nx-border bg-nx-raised shadow-2xl flex flex-col md:flex-row justify-between items-center gap-6 mt-8">
                                  <div className="space-y-1.5 text-left flex-grow">
                                    <div className="flex items-center gap-2">
                                      <Clipboard size={16} className={topic.quizPassed ? 'text-emerald-400' : 'text-amber-500'} />
                                      <h4 className="text-base font-bold text-nx-text">Topic {topicIndex + 1} Quiz</h4>
                                    </div>
                                    <p className="text-xs text-nx-text-muted max-w-xl">
                                      {topic.quizPassed
                                        ? `Congratulations! You passed this topic's quiz with a score of ${topic.quizScore}%. You have unlocked the next sections of the curriculum.`
                                        : `To advance to the next topic in this module, you must test your understanding and pass a 5-question quiz on this topic (score >= 60%).`}
                                    </p>
                                  </div>
                                  <button type="button"
                                    onClick={() => {
                                      navigate(`/quiz/${courseKey}/${selectedWeek?.week}/${topic.id}`);
                                    }}
                                    className={`px-6 py-3 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-2 whitespace-nowrap shadow-md ${
                                      topic.quizPassed
                                        ? 'bg-nx-accent hover:bg-nx-accent-strong text-nx-on-accent hover:shadow-emerald-500/10'
                                        : 'bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-nx-text animate-pulse'
                                    }`}
                                  >
                                    {topic.quizPassed ? 'Retake Quiz' : 'Start Topic Quiz'} <ChevronRight size={14} />
                                  </button>
                                </div>
                              )}

                              {topic.code && (
                                <div className="space-y-4">
                                  <div className="rounded-xl overflow-hidden border border-nx-border bg-nx-raised relative group/code shadow-inner p-4">
                                    {(() => {
                                      const steps = parseCodeSteps(topic.code);
                                      return (
                                        <div className="space-y-4">
                                          {/* Code Steps Tabs */}
                                          <div className="flex flex-wrap gap-2 border-b border-nx-border pb-2">
                                            <span className="text-[12px] font-black text-nx-text0 uppercase tracking-widest self-center mr-2">Code-Along Steps:</span>
                                            {steps.map((step, sIdx) => {
                                              const isSelected = activeCodeStep === `${topicIndex}-${sIdx}` || (!activeCodeStep && sIdx === 0);
                                              return (
                                                <button type="button"
                                                  key={sIdx}
                                                  onClick={() => {
                                                    setActiveCodeStep(`${topicIndex}-${sIdx}`);
                                                  }}
                                                  className={`px-2.5 py-1 text-[12px] font-semibold rounded-lg border transition-all cursor-pointer ${
                                                    isSelected
                                                      ? 'bg-blue-500/10 border-blue-500/40 text-blue-400'
                                                      : 'bg-nx-surface border-nx-border text-nx-text-muted hover:text-nx-text'
                                                  }`}
                                                >
                                                  Step {sIdx + 1}
                                                </button>
                                              );
                                            })}
                                          </div>

                                          {/* Code Display Area */}
                                          {(() => {
                                            const activeStepIdx = activeCodeStep && activeCodeStep.startsWith(`${topicIndex}-`)
                                              ? parseInt(activeCodeStep.split('-')[1])
                                              : 0;
                                            const step = steps[activeStepIdx] || steps[0];
                                            if (!step) return null;
                                            
                                            return (
                                              <div className="space-y-3">
                                                <div className="relative">
                                                  <div className="absolute right-0 top-0 flex gap-2">
                                                    <button type="button"
                                                      onClick={() => setActivePlayground(topicIndex)}
                                                      className="p-1.5 rounded-lg bg-blue-500/20 border border-blue-500/40 text-blue-400 hover:bg-blue-500 hover:text-nx-text transition-all text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
                                                    >
                                                      <Code2 size={12} /> Sandbox Tryout
                                                    </button>
                                                    <button type="button"
                                                      onClick={() => handleCopyCode(topic.code, topicIndex)}
                                                      className="p-1.5 rounded-lg bg-nx-surface border border-nx-border text-nx-text-muted hover:text-nx-text transition-all text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
                                                    >
                                                      <Clipboard size={12} />
                                                      {copiedText === `${topicIndex}` ? 'Copied!' : 'Copy'}
                                                    </button>
                                                  </div>

                                                  <div className="overflow-x-auto w-full pt-8 sm:pt-4">
                                                    <pre className="text-xs font-mono leading-relaxed min-w-[300px]">
                                                      <code>
                                                        {step.lines.map((l, li) => (
                                                          <span key={li} className="block">
                                                            {highlightCodeLine(l, `${topicIndex}-${li}`)}
                                                          </span>
                                                        ))}
                                                      </code>
                                                    </pre>
                                                  </div>
                                                </div>

                                                {/* Step specific Explanation / Why annotation */}
                                                <div className="p-3 bg-blue-500/5 border border-blue-500/10 rounded-xl text-nx-text text-[12px] leading-relaxed">
                                                  <strong className="text-blue-300 uppercase tracking-widest text-[12px] block mb-1">🔍 Why this step?</strong>
                                                  {step.explanation}
                                                </div>
                                              </div>
                                            );
                                          })()}
                                        </div>
                                      );
                                    })()}
                                  </div>

                                  {/* Interactive Playground Sandbox */}
                                  <AnimatePresence>
                                    {activePlayground === topicIndex && (
                                      <motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        exit={{ opacity: 0, height: 0 }}
                                      >
                                        <CodePlayground 
                                          initialCode={topic.code} 
                                          language={courseKey === 'C' || courseKey === 'C++' ? 'C/C++' : 'MicroPython'} 
                                        />
                                      </motion.div>
                                    )}
                                  </AnimatePresence>
                                </div>
                              )}

                              {topic.note && (
                                <div className="p-4 rounded-xl border border-teal-500/20 bg-teal-500/5 text-teal-300 text-xs leading-relaxed flex items-start gap-3">
                                  <span className="text-lg leading-none select-none">💡</span>
                                  <div>
                                    <strong className="text-teal-200 block mb-0.5">Core Takeaway</strong>
                                    {topic.note}
                                  </div>
                                </div>
                              )}

                              {/* Reader Control Row */}
                              <div className="flex justify-between items-center pt-6 border-t border-nx-border mt-8">
                                <button type="button"
                                  onClick={() => {
                                    if (hasPrev) {
                                      setActiveTopicIndex(topicIndex - 1);
                                      setActiveCodeStep(null);
                                    } else {
                                      setViewState('module-home');
                                    }
                                  }}
                                  className="px-4 py-2 bg-nx-surface border border-nx-border hover:border-nx-border-strong text-nx-text hover:text-nx-text font-extrabold uppercase rounded-lg text-[12px] tracking-wider transition cursor-pointer"
                                >
                                  ← {hasPrev ? 'Prev Topic' : 'Back to Outline'}
                                </button>
                                 
                                <button type="button"
                                  onClick={() => {
                                    const canMoveNext = topic.quizPassed;
                                    
                                    if (!canMoveNext) {
                                      addToast(`Please pass the quiz for Topic ${topicIndex + 1} "${topic.title}" before moving to the next topic!`, 'warning');
                                      return;
                                    }

                                    if (hasNext) {
                                      setActiveTopicIndex(topicIndex + 1);
                                      setActiveCodeStep(null);
                                    } else {
                                      setViewState('module-home');
                                      // Scroll down to the verification / quiz unlock block in module-home
                                      setTimeout(() => {
                                        window.scrollTo({
                                          top: document.body.scrollHeight,
                                          behavior: scrollBehavior()
                                        });
                                      }, 100);
                                    }
                                  }}
                                  className={`px-5 py-2 font-extrabold uppercase rounded-lg text-[12px] tracking-widest transition cursor-pointer shadow-lg ${
                                    topic.quizPassed
                                      ? 'bg-cyan-600 hover:bg-cyan-500 text-white shadow-cyan-600/10'
                                      : 'bg-nx-raised text-nx-text-subtle border border-nx-border cursor-not-allowed opacity-60'
                                  }`}
                                >
                                  {hasNext
                                    ? (topic.quizPassed ? 'Next Topic →' : 'Next Topic Locked 🔒')
                                    : 'Complete Module 🎉'}
                                </button>
                              </div>
                            </motion.div>
                          );
                        })()
                      )}
                    </AnimatePresence>
                  )}
                </TabsContent>

                <TabsContent value="project">
                  {/* Project & Assignment Tab Content */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="py-4 space-y-8"
                  >
                  <div className="bg-nx-surface border border-nx-border rounded-2xl p-6 border-l-4 border-l-purple-500 text-left relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-r from-purple-500/5 to-transparent pointer-events-none"></div>
                    <h3 className="text-xl font-extrabold text-nx-text mb-2">Industrial Project Submission</h3>
                    <p className="text-nx-text-muted text-sm leading-relaxed">
                      As part of your training, you are required to submit a practical implementation of the concepts learned. 
                      This is mandatory for generating your final certificate.
                    </p>
                    <div className="mt-6 flex flex-wrap gap-4">
                      <div className="px-4 py-2 bg-nx-bg border border-nx-border rounded-xl text-xs font-bold text-nx-text">
                        Status: <span className="text-amber-400 font-extrabold">{currentWeek >= weeks.length ? 'Eligible for Certificate' : 'Pending Eligibility'}</span>
                      </div>
                      <div className="px-4 py-2 bg-nx-bg border border-nx-border rounded-xl text-xs font-bold text-nx-text">
                        Syllabus Completed: <span className="text-purple-400 font-black">{currentWeek}/{weeks.length} Chapters</span>
                      </div>
                    </div>
                    {projectStatus?.status === 'APPROVED' && (
                      <button type="button" onClick={openProjectPeerSolutions}
                        className="mt-4 flex items-center gap-1.5 px-4 py-2 bg-purple-600/10 hover:bg-purple-600/20 border border-purple-500/30 hover:border-purple-500/60 text-purple-300 font-extrabold text-[12px] uppercase tracking-widest rounded-lg transition-colors cursor-pointer">
                        <Users size={13} /> View Peer Project Solutions
                      </button>
                    )}
                    {projectBrief && (
                      <div className="mt-4 p-4 rounded-xl border border-nx-border bg-nx-raised space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-xs font-bold text-cyan-300">Project Brief · {projectBrief.title}</h4>
                          <span className="text-[12px] font-bold text-nx-text-muted">Max marks: {projectBrief.maxMarks}</span>
                        </div>
                        <p className="text-xs text-nx-text leading-relaxed whitespace-pre-wrap">{projectBrief.instructions}</p>
                        {projectBrief.rubric && <p className="text-[12px] text-nx-text0 whitespace-pre-wrap"><span className="font-bold text-nx-text-muted">Rubric:</span> {projectBrief.rubric}</p>}
                      </div>
                    )}
                  </div>

                  {/* Final Project Submission (M-048 / BE-29) — writes the
                      student's own ProjectSubmission row via POST /projects/submit */}
                  <div className="bg-nx-surface border border-nx-border rounded-2xl p-6 text-left space-y-4">
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div>
                        <h3 className="text-sm font-extrabold tracking-wider text-purple-400 flex items-center gap-2">
                          <Briefcase size={15} /> Submit Your Final Project
                        </h3>
                        <p className="text-[12px] text-nx-text0 mt-1">
                          {projectStatus
                            ? `Current status: ${projectStatus.status}${projectStatus.marks != null ? ` · Marks: ${projectStatus.marks}${projectBrief ? `/${projectBrief.maxMarks}` : ''}` : ''}${projectStatus.attempts?.length ? ` · Attempts: ${projectStatus.attempts.length}` : ''}`
                            : 'No submission yet — your work will be reviewed by the admin team.'}
                        </p>
                        {projectStatus?.feedback && (
                          <p className="text-[12px] text-nx-text-muted mt-1 bg-nx-raised border border-nx-border rounded-lg p-2">Reviewer feedback: {projectStatus.feedback}</p>
                        )}
                      </div>
                      {user?.role !== 'ADMIN' && currentWeek < weeks.length && (
                        <span className="text-[12px] font-semibold px-2.5 py-1 rounded bg-amber-500/10 border border-amber-500/30 text-amber-400">
                          {currentWeek}/{weeks.length} modules — not yet eligible
                        </span>
                      )}
                    </div>

                    <form onSubmit={handleSubmitProject} className="space-y-3">
                      <div>
                        <label className="text-[12px] font-semibold text-nx-text0 block mb-1" htmlFor="proj-title">Project Title</label>
                        <input aria-label="e.g. Bare-metal LED Blink Driver in C"
                          id="proj-title"
                          type="text"
                          value={projectTitle}
                          onChange={(e) => setProjectTitle(e.target.value)}
                          placeholder="e.g. Bare-metal LED Blink Driver in C"
                          className="w-full bg-nx-bg border border-nx-border rounded-lg px-3 py-2 text-xs text-nx-text placeholder:text-nx-text-subtle focus:outline-none focus:border-purple-500"
                        />
                      </div>
                      <div>
                        <label className="text-[12px] font-semibold text-nx-text0 block mb-1" htmlFor="proj-desc">Description</label>
                        <textarea aria-label="Briefly describe what you built and the concepts it demonstrates."
                          id="proj-desc"
                          rows={2}
                          value={projectDescription}
                          onChange={(e) => setProjectDescription(e.target.value)}
                          placeholder="Briefly describe what you built and the concepts it demonstrates."
                          className="w-full bg-nx-bg border border-nx-border rounded-lg px-3 py-2 text-xs text-nx-text placeholder:text-nx-text-subtle focus:outline-none focus:border-purple-500 resize-none"
                        />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="text-[12px] font-semibold text-nx-text0 block mb-1" htmlFor="proj-src">Source Code URL</label>
                          <input aria-label="https://github.com/you/project"
                            id="proj-src"
                            type="url"
                            value={projectSourceUrl}
                            onChange={(e) => setProjectSourceUrl(e.target.value)}
                            placeholder="https://github.com/you/project"
                            className="w-full bg-nx-bg border border-nx-border rounded-lg px-3 py-2 text-xs text-nx-text placeholder:text-nx-text-subtle focus:outline-none focus:border-purple-500"
                          />
                        </div>
                        <div>
                          <label className="text-[12px] font-semibold text-nx-text0 block mb-1" htmlFor="proj-report">Report URL</label>
                          <input aria-label="https://drive.google.com/..."
                            id="proj-report"
                            type="url"
                            value={projectReportUrl}
                            onChange={(e) => setProjectReportUrl(e.target.value)}
                            placeholder="https://drive.google.com/..."
                            className="w-full bg-nx-bg border border-nx-border rounded-lg px-3 py-2 text-xs text-nx-text placeholder:text-nx-text-subtle focus:outline-none focus:border-purple-500"
                          />
                        </div>
                      </div>

                      {projectFormError && (
                        <div role="alert" className="p-3 rounded-xl border border-red-500/30 bg-red-500/5 text-xs text-red-400 leading-relaxed">
                          {projectFormError}
                        </div>
                      )}

                      <div className="flex items-center justify-end gap-3 pt-1">
                        {projectStatus?.status === 'APPROVED' && (
                          <span className="text-[12px] text-nx-text0 font-semibold">Re-submitting will reset your status to Pending.</span>
                        )}
                        <button
                          type="submit"
                          disabled={submittingProject}
                          className="px-6 py-2.5 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-nx-text font-extrabold uppercase rounded-lg text-[12px] tracking-wider transition-colors cursor-pointer inline-flex items-center gap-2"
                        >
                          {submittingProject ? <Spinner size="sm" /> : <Send size={12} />}
                          {projectStatus ? 'Resubmit Final Project' : 'Submit Final Project'}
                        </button>
                      </div>
                    </form>
                  </div>

                  {loadingSubmissions ? (
                    <div className="flex justify-center items-center py-12">
                      <Spinner size="md" />
                    </div>
                  ) : (
                    <div className="space-y-6 text-left">
                      <h4 className="text-xs font-semibold text-nx-text-muted tracking-wider">Weekly Micro-Deliverables Checklist</h4>
                      {[1, 2, 3, 4].map((weekNum) => {
                        const submission = submissions.find(s => s.weekNumber === weekNum);
                        // Unlock threshold derived from the real module count (no /5 hardcode).
                        const requiredModule = Math.ceil((weekNum / 4) * weeks.length);
                        const isUnlocked = currentWeek >= requiredModule;
                        return (
                          <div key={weekNum} className="p-5 rounded-2xl border border-nx-border bg-nx-surface space-y-4 flex flex-col md:flex-row md:items-center justify-between gap-4 transition hover:border-nx-border-strong/80">
                            <div className="space-y-1.5 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-black text-purple-400 uppercase tracking-wide">Week {weekNum} Deliverable</span>
                                {submission ? (
                                  <span className={`text-[12px] font-semibold px-2 py-0.5 rounded border ${submission.status === 'APPROVED' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-amber-500/10 border-amber-500/30 text-amber-400'}`}>{submission.status}</span>
                                ) : isUnlocked ? (
                                  <span className="text-[12px] font-semibold bg-blue-500/10 border border-blue-500/30 text-blue-400 px-2 py-0.5 rounded">Eligible</span>
                                ) : (
                                  <span className="text-[12px] font-semibold bg-nx-raised border border-nx-border text-nx-text0 px-2 py-0.5 rounded">Locked</span>
                                )}
                              </div>
                              <p className="text-xs font-bold text-nx-text">Week {weekNum} Practical Task Submission</p>
                              {assignmentBriefs[weekNum] && (
                                <div className="mt-1.5 p-3 rounded-xl border border-nx-border bg-nx-raised space-y-1">
                                  <p className="text-[12px] font-bold text-cyan-300">{assignmentBriefs[weekNum].title} · Max {assignmentBriefs[weekNum].maxMarks} marks</p>
                                  <p className="text-[12px] text-nx-text whitespace-pre-wrap leading-relaxed">{assignmentBriefs[weekNum].instructions}</p>
                                </div>
                              )}
                              {submission?.marks != null && (
                                <p className="text-[12px] font-bold text-emerald-400 mt-1">
                                  Marks: {submission.marks}{assignmentBriefs[weekNum] ? `/${assignmentBriefs[weekNum].maxMarks}` : ''}
                                </p>
                              )}
                              {submission?.attempts?.length > 0 && (
                                <p className="text-[12px] text-nx-text0">Submission attempts: {submission.attempts.length}</p>
                              )}
                              {submission?.feedback && <div className="p-2.5 bg-nx-raised border border-nx-border rounded-xl text-[12px] text-nx-text-muted mt-2">{submission.feedback}</div>}
                            </div>
                            <div className="shrink-0 flex items-center">
                              {submission ? (
                                <div className="text-[12px] text-nx-text0 font-mono flex flex-col items-end gap-2">
                                  <span>Submitted: {new Date(submission.submittedAt).toLocaleDateString()}</span>
                                  <button type="button"
                                    onClick={() => { setSubmittingWeek(weekNum); setSubmittingFile(null); setSubmittingNote(''); }}
                                    className="px-3 py-1.5 bg-purple-600/10 hover:bg-purple-600/20 border border-purple-500/30 text-purple-300 font-extrabold text-[12px] uppercase tracking-widest rounded-lg transition-colors cursor-pointer"
                                  >
                                    Resubmit
                                  </button>
                                  {submission.status === 'APPROVED' && (
                                    <button type="button" onClick={() => openPeerSolutions(weekNum)}
                                      className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600/10 hover:bg-purple-600/20 border border-purple-500/30 hover:border-purple-500/60 text-purple-300 font-extrabold text-[12px] uppercase tracking-widest rounded-lg transition-colors cursor-pointer">
                                      <Users size={11} /> View Peer Solutions
                                    </button>
                                  )}
                                </div>
                              ) : isUnlocked ? (
                                submittingWeek === weekNum ? (
                                  <div className="flex flex-col gap-2 w-full md:w-56 text-left">
                                    <input
                                      type="file"
                                      aria-label="Assignment file"
                                      onChange={(e) => setSubmittingFile(e.target.files?.[0] || null)}
                                      className="bg-nx-bg border border-nx-border rounded-lg px-3 py-1.5 text-xs text-nx-text file:mr-2 file:py-1 file:px-2 file:rounded file:border-0 file:bg-purple-600/20 file:text-purple-300 file:text-[12px] file:font-bold"
                                    />
                                    <textarea
                                      rows={2}
                                      aria-label="Submission note"
                                      placeholder="Optional note for reviewer"
                                      value={submittingNote}
                                      onChange={(e) => setSubmittingNote(e.target.value)}
                                      className="bg-nx-bg border border-nx-border rounded-lg px-3 py-1.5 text-xs text-nx-text placeholder:text-nx-text-subtle focus:outline-none focus:border-purple-500 resize-none"
                                    />
                                    <div className="flex gap-2">
                                      <button type="button" disabled={isSubmitting} onClick={() => handleUploadAssignment(weekNum)} className="flex-1 py-1.5 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-nx-text font-extrabold uppercase rounded text-[12px] tracking-wider transition-colors">{isSubmitting ? 'Uploading…' : 'Upload & Submit'}</button>
                                    </div>
                                  </div>
                                ) : (
                                  <button type="button" onClick={() => { setSubmittingWeek(weekNum); setSubmittingFile(null); }} className="w-full md:w-36 py-2 bg-purple-600/10 hover:bg-purple-600/20 border border-purple-500/20 hover:border-purple-500/50 text-purple-400 font-extrabold text-[12px] uppercase tracking-widest rounded-lg">Upload</button>
                                )
                              ) : <div className="text-[12px] text-nx-text0 font-semibold uppercase"><Lock size={12} /> Locked</div>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
                </TabsContent>
              </Tabs>

              {/* Bottom Navigation */}
              {activeTab === 'material' && viewState === 'module-home' && (
                <div className="flex justify-between items-center pt-6 border-t border-nx-border mt-10">
                  <button type="button" disabled={activeWeekIndex === 0} onClick={() => { setActiveWeekIndex(activeWeekIndex - 1); }} className="px-4 py-2.5 rounded-xl border border-nx-border hover:border-nx-border-strong text-[12px] font-semibold disabled:opacity-30 transition cursor-pointer">← Prev Module</button>
                  <button type="button" disabled={activeWeekIndex >= Math.min(currentWeek, weeks.length - 1)} onClick={() => { setActiveWeekIndex(activeWeekIndex + 1); }} className="px-4 py-2.5 rounded-xl border border-nx-border hover:border-nx-border-strong text-[12px] font-semibold disabled:opacity-30 transition cursor-pointer">Next Module →</button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {(currentWeek >= weeks.length || new URLSearchParams(window.location.search).get('pay_debug') === 'true') && !checkingPayment && (
        <EnrollmentPanel
          courseId={courseKey}
          price={course?.price}
          user={user}
          isPaid={isPaid}
          onPaymentSuccess={() => refreshPaymentStatus()}
          navigate={navigate}
        />
      )}

      {/* Contextual Doubts Side Drawer (M-048: migrated onto M-042 Dialog primitive) */}
      <Dialog
        open={isDoubtOpen}
        onClose={() => setIsDoubtOpen(false)}
        title="Ask a Doubt"
        placement="right"
        backdropClassName="bg-black"
        backdropOpacity={0.6}
        className="bg-nx-bg border-nx-border p-6 text-left"
      >
              {/* Header */}
              <div className="flex justify-between items-center pb-4 border-b border-nx-border">
                <div>
                  <h3 className="text-base font-extrabold text-nx-text tracking-wider">Ask a Doubt</h3>
                  <p className="text-[12px] text-nx-text0 font-semibold truncate max-w-[280px]">
                    Topic: {doubtTopicTitle}
                  </p>
                </div>
                <button type="button"
                  onClick={() => setIsDoubtOpen(false)}
                  aria-label="Close doubt form"
                  className="w-8 h-8 rounded-full bg-nx-surface border border-nx-border text-nx-text-muted hover:text-nx-text flex items-center justify-center text-sm transition-colors cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Scrollable Doubt & Community Panel */}
              <div className="flex-1 overflow-y-auto py-4 space-y-6 pr-1">
                {/* 1. Community Discussion Forum */}
                <div className="space-y-4">
                  <h4 className="text-[12px] font-semibold text-nx-text0 tracking-widest border-b border-nx-border pb-1 flex items-center gap-1.5">
                    <MessageSquare size={12} className="text-blue-400" />
                    Community Doubts for this Track
                  </h4>

                  {loadingDoubts ? (
                    <div className="space-y-3 py-4 animate-pulse">
                      <div className="h-10 bg-nx-bg rounded-lg w-full"></div>
                      <div className="h-10 bg-nx-bg rounded-lg w-full"></div>
                    </div>
                  ) : doubtsList.length === 0 ? (
                    <div className="p-5 rounded-xl border border-dashed border-nx-border bg-nx-raised text-center space-y-3">
                      <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400">
                        <MessageSquare size={18} />
                      </span>
                      <div className="space-y-0.5">
                        <p className="text-xs font-bold text-nx-text">No doubts posted yet</p>
                        <p className="text-[12px] text-nx-text-subtle">Be the first to ask — the community's here to help.</p>
                      </div>
                      <button type="button"
                        onClick={() => handleAskDoubt(course?.title || '')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold text-amber-400 hover:text-amber-300 border border-amber-500/20 hover:border-amber-500/50 bg-amber-500/5 hover:bg-amber-500/10 rounded-lg transition-all cursor-pointer"
                      >
                        <MessageSquare size={11} /> Ask a Doubt
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      {doubtsList.map((doubt: any) => {
                        const isExpanded = expandedDoubtId === doubt.id;
                        return (
                          <div 
                            key={doubt.id} 
                            className={`border rounded-xl p-3.5 transition-all bg-nx-raised ${isExpanded ? 'border-nx-border' : 'border-nx-border hover:border-nx-border'}`}
                          >
                            <div className="flex justify-between items-start gap-2">
                              <div>
                                <span className="text-[12px] font-black text-blue-400 bg-blue-500/10 border border-blue-500/20 px-1.5 py-0.5 rounded uppercase tracking-wider block mb-1 w-max">
                                  {doubt.user?.name ? doubt.user.name.split(' ')[0] : 'Student'}
                                </span>
                                <p className="text-xs font-extrabold text-nx-text leading-relaxed">{doubt.content}</p>
                                <span className="text-[12px] text-nx-text-subtle font-mono block mt-1">
                                  {new Date(doubt.createdAt).toLocaleString()}
                                </span>
                              </div>
                              <button type="button"
                                onClick={() => setExpandedDoubtId(isExpanded ? null : doubt.id)}
                                className="text-[12px] font-black text-nx-text-muted hover:text-nx-text uppercase tracking-wider border border-nx-border px-2 py-0.5 rounded bg-nx-surface cursor-pointer"
                              >
                                {isExpanded ? 'Collapse' : `Replies (${doubt.comments?.length || 0})`}
                              </button>
                            </div>

                            {/* Replies List */}
                            <AnimatePresence>
                              {isExpanded && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: "auto", opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  className="overflow-hidden mt-3 pl-4 border-l-2 border-nx-border space-y-3"
                                >
                                  <div className="space-y-2.5 max-h-[160px] overflow-y-auto pr-1">
                                    {(doubt.comments || []).length === 0 ? (
                                      <p className="text-[12px] text-nx-text0 italic">No replies yet.</p>
                                    ) : (
                                      doubt.comments.map((comment: any) => (
                                        <div key={comment.id} className="p-2 bg-nx-bg rounded-lg border border-nx-border text-left">
                                          <div className="flex justify-between items-center mb-1">
                                            <span className={`text-[12px] font-semibold ${comment.user?.role === 'ADMIN' ? 'text-amber-400 bg-amber-500/10' : 'text-nx-text-muted bg-nx-surface'} px-1.5 py-0.5 rounded`}>
                                              {comment.user?.name || 'User'} {comment.user?.role === 'ADMIN' && '★ Staff'}
                                            </span>
                                            <span className="text-[12px] text-nx-text-subtle font-mono">{new Date(comment.createdAt).toLocaleDateString()}</span>
                                          </div>
                                          <p className="text-[12px] text-nx-text-muted leading-relaxed font-medium">{comment.content}</p>
                                        </div>
                                      ))
                                    )}
                                  </div>

                                  {/* Reply Comment Form */}
                                  <div className="flex gap-2 pt-1">
                                    <input
                                      type="text"
                                      placeholder="Write a reply..."
                                      aria-label="Write a reply"
                                      value={newCommentText}
                                      onChange={(e) => setNewCommentText(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') handlePostComment(doubt.id);
                                      }}
                                      className="flex-1 bg-nx-bg border border-nx-border rounded-lg px-2.5 py-1 text-xs text-nx-text placeholder:text-nx-text-subtle focus:outline-none focus:border-blue-500"
                                    />
                                    <button type="button"
                                      onClick={() => handlePostComment(doubt.id)}
                                      className="px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white font-extrabold uppercase rounded-lg text-[12px] tracking-wider transition cursor-pointer"
                                    >
                                      Reply
                                    </button>
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

              </div>

              {/* Bottom New Doubt Input Form */}
              <form onSubmit={handlePostDoubt} className="border-t border-nx-border pt-4 mt-2 space-y-2.5">
                <textarea aria-label="Post a new doubt/question for the community..."
                  placeholder="Post a new doubt/question for the community..."
                  value={newDoubtText}
                  onChange={(e) => setNewDoubtText(e.target.value)}
                  rows={2}
                  className="w-full bg-nx-bg border border-nx-border rounded-xl p-3 text-xs text-nx-text placeholder:text-nx-text-subtle focus:outline-none focus:border-blue-500 resize-none font-medium"
                />
                <button
                  type="submit"
                  disabled={!newDoubtText.trim()}
                  className="w-full py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-extrabold uppercase rounded-xl text-[12px] tracking-wider transition cursor-pointer"
                >
                  Post Doubt to Forum
                </button>
              </form>
      </Dialog>

      {/* Lightbox Modal (M-048: migrated onto M-042 Dialog primitive) */}
      <Dialog
        open={!!lightboxImage}
        onClose={() => setLightboxImage(null)}
        title="Interactive Technical Blueprint"
        size="xl"
        backdropClassName="bg-black/90 backdrop-blur-md"
        className="bg-nx-raised border-nx-border rounded-2xl p-8 items-center"
      >
        <button type="button"
          onClick={() => setLightboxImage(null)}
          aria-label="Close lightbox"
          className="absolute right-4 top-4 text-xs font-bold text-nx-text0 hover:text-nx-text cursor-pointer"
        >
          Close ✕
        </button>
        <div className="w-full flex justify-center">{lightboxImage}</div>
        <p className="text-[12px] text-nx-text-muted font-semibold mt-4">
          Interactive Technical Blueprint - Concept Visualized
        </p>
      </Dialog>

      {/* Peer Solutions Modal (issue #75) */}
      <PeerSolutionsModal
        open={peerModal !== null}
        onClose={() => setPeerModal(null)}
        title={peerModal?.type === 'assignment' ? `Week ${peerModal?.week} Peer Solutions` : 'Final Project Peer Solutions'}
        subtitle="Community solutions · approved submissions only"
        type={peerModal?.type || 'assignment'}
        fetchSolutions={fetchPeerSolutions}
        myShareEnabled={peerShareEnabled}
        onToggleShare={togglePeerShare}
      />
    </PageContainer>
  );
};

export default CourseDetail;
