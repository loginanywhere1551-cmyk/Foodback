import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import axios from 'axios';
import { Users, CheckCircle, XCircle, Star, QrCode, TrendingUp, TrendingDown, Trash2, Edit, Save, Download, AlertTriangle, Calendar, Cloud, Sun, CloudRain, Megaphone, Settings, Camera, X } from 'lucide-react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useSocket } from '../components/SocketContext';

const api = axios.create();
api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const getToday = () => {
  if (localStorage.getItem('sandbox_enabled') === 'true') {
    return localStorage.getItem('sim_date') || new Date().toISOString().split('T')[0];
  }
  return new Date().toISOString().split('T')[0];
};

const Card = ({ children, className = '' }) => (
  <div className={`bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm border border-slate-200 dark:border-slate-700 rounded-2xl shadow-lg ${className}`}>
    {children}
  </div>
);

// ─── DASHBOARD OVERVIEW ────────────────────────────────────────────────────────
const DashboardOverview = () => {
  const [attendanceStats, setAttendanceStats] = useState(null);
  const [feedbackStats, setFeedbackStats] = useState(null);
  const [wasteData, setWasteData] = useState([]);
  const [complaints, setComplaints] = useState([]);
  
  const fetchDashboardData = () => {
    const today = getToday();
    api.get(`/api/attendance/live?date=${today}`).then(r => setAttendanceStats(r.data.data)).catch(() => {});
    api.get('/api/feedback/stats').then(r => setFeedbackStats(r.data.data)).catch(() => {});
    api.get('/api/waste').then(r => setWasteData(r.data.data.records.slice(0, 7))).catch(() => {});
    api.get('/api/complaints/all').then(r => setComplaints(r.data.data.slice(0, 10))).catch(() => {});
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const socket = useSocket();

  useEffect(() => {
    if (socket) {
      socket.on('attendance_updated', () => {
        fetchDashboardData();
      });
      socket.on('complaint_new', (c) => {
        setComplaints(prev => [c, ...prev].slice(0, 10));
      });
      socket.on('feedback_new', (f) => {
        setFeedbackStats(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            recentFeedback: [f, ...(prev.recentFeedback || [])].slice(0, 50)
          };
        });
      });
    }
    return () => {
      if (socket) {
        socket.off('feedback_new');
        socket.off('complaint_new');
        socket.off('attendance_updated');
      }
    };
  }, [socket]);

  const totalPresent = attendanceStats ? (attendanceStats.breakfast.present + attendanceStats.lunch.present + attendanceStats.dinner.present) : 0;
  const totalAbsent = attendanceStats ? (attendanceStats.breakfast.absent + attendanceStats.lunch.absent + attendanceStats.dinner.absent) : 0;
  
  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-extrabold text-slate-800 dark:text-white">Mess Overview</h2>
      
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 border-l-4 border-l-blue-500">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">Total Students</p>
          <p className="text-2xl font-extrabold mt-1 text-slate-800 dark:text-white">{attendanceStats?.totalStudents || 0}</p>
        </Card>
        <Card className="p-5 border-l-4 border-l-emerald-500">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">Total Present (Today)</p>
          <p className="text-2xl font-extrabold mt-1 text-emerald-500">{totalPresent}</p>
        </Card>
        <Card className="p-5 border-l-4 border-l-red-500">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">Total Absent (Today)</p>
          <p className="text-2xl font-extrabold mt-1 text-red-500">{totalAbsent}</p>
        </Card>
        <Card className="p-5 border-l-4 border-l-amber-500">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">Average Rating</p>
          <p className="text-2xl font-extrabold mt-1 text-amber-500 flex items-center gap-1">
            {feedbackStats?.averageRating || '0.0'} <Star size={18} className="fill-amber-500" />
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-6 h-[300px]">
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-4">Recent Waste Trends (kg)</h3>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={wasteData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
              <XAxis dataKey="date" tickFormatter={(v) => new Date(v).toLocaleDateString('en-US', {weekday: 'short'})} stroke="#94a3b8" fontSize={10} />
              <YAxis stroke="#94a3b8" fontSize={10} />
              <Tooltip cursor={{fill: 'transparent'}} contentStyle={{backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '12px'}} />
              <Bar dataKey="wasteWeight" fill="#f59e0b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card className="p-6">
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-4">Recent Feedback</h3>
          <div className="space-y-3 overflow-y-auto max-h-[220px] pr-2">
            {feedbackStats?.recentFeedback?.map((f, i) => (
              <div key={i} className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-800 text-xs">
                <div className="flex justify-between mb-1">
                  <span className="font-bold text-slate-700 dark:text-slate-300">{f.student?.name || 'Student'} ({f.mealType})</span>
                  <span className="flex gap-0.5 text-amber-500">{[...Array(f.rating)].map((_,j)=><Star key={j} size={10} className="fill-amber-500"/>)}</span>
                </div>
                <p className="text-slate-500">{f.comments}</p>
              </div>
            )) || <p className="text-xs text-slate-400">No recent feedback.</p>}
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-4">Recent Complaints</h3>
          <div className="space-y-3 overflow-y-auto max-h-[220px] pr-2">
            {complaints.length > 0 ? complaints.map((c, i) => (
              <div key={i} className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-800 text-xs">
                <div className="flex justify-between items-center mb-1">
                  <span className="font-bold text-slate-700 dark:text-slate-300">{c.title}</span>
                  <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${c.status === 'Resolved' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>{c.status}</span>
                </div>
                <p className="text-[10px] text-slate-400 mb-1">{c.student?.name || 'Student'} - {c.category}</p>
                <p className="text-slate-500 line-clamp-2">{c.description}</p>
              </div>
            )) : <p className="text-xs text-slate-400">No recent complaints.</p>}
          </div>
        </Card>
      </div>
    </div>
  );
};

// ─── LIVE ATTENDANCE & QR SCANNER ──────────────────────────────────────────────
const LiveAttendance = () => {
  const [stats, setStats] = useState(null);
  const [students, setStudents] = useState([]);
  const [logs, setLogs] = useState([]);
  const [qrRoll, setQrRoll] = useState('');
  const [qrMeal, setQrMeal] = useState('Lunch');
  const [scanMsg, setScanMsg] = useState(null);
  
  const [selectedDate, setSelectedDate] = useState(getToday());
  const [addStudentModal, setAddStudentModal] = useState(false);
  const [newStudent, setNewStudent] = useState({ name: '', email: '', rollNumber: '', password: '', roomNumber: '', contact: '' });
  const [loading, setLoading] = useState(false);

  const fetchData = async () => {
    try {
      const sRes = await api.get(`/api/attendance/live?date=${selectedDate}`);
      setStats(sRes.data.data);
      const lRes = await api.get(`/api/attendance/students-list?date=${selectedDate}`);
      setStudents(lRes.data.data);
      const qRes = await api.get(`/api/attendance/logs?date=${selectedDate}`);
      setLogs(qRes.data.data);
    } catch {}
  };

  const [historyModal, setHistoryModal] = useState({ isOpen: false, student: null, month: getToday().substring(0, 7), data: null, stats: null });

  useEffect(() => { fetchData(); }, [selectedDate]);

  const fetchHistory = async (studentId, month) => {
    try {
      const res = await api.get(`/api/attendance/student/${studentId}/monthly?month=${month}`);
      setHistoryModal(prev => ({ ...prev, data: res.data.data, stats: res.data.stats }));
    } catch (err) {
      console.error(err);
    }
  };

  const openHistory = (student) => {
    const defaultMonth = getToday().substring(0, 7);
    setHistoryModal({ isOpen: true, student, month: defaultMonth, data: null, stats: null });
    fetchHistory(student._id || student.id, defaultMonth);
  };

  const socket = useSocket();

  useEffect(() => {
    if (socket) {
      socket.on('attendance_updated', () => {
        fetchData();
      });
    }
    return () => {
      if (socket) socket.off('attendance_updated');
    };
  }, [socket, selectedDate]);

  const handleScan = async () => {
    if (students.length === 0) return;
    const randomStudent = students[Math.floor(Math.random() * students.length)];
    try {
      const res = await api.patch('/api/attendance/scan', { rollNumber: randomStudent.rollNumber, mealType: qrMeal, date: selectedDate });
      setScanMsg({ type: res.data.data.correctedFromAbsent ? 'warning' : 'success', text: `Scanned ${randomStudent.name} (${randomStudent.rollNumber}): ${res.data.message}` });
      fetchData();
    } catch (err) {
      setScanMsg({ type: 'error', text: err.response?.data?.message || 'Scan failed' });
    }
  };

  const handleEditDates = async (id, sDate, eDate) => {
    const start = prompt('Enter Join Date (YYYY-MM-DD):', sDate ? sDate.split('T')[0] : '');
    if (!start) return;
    const end = prompt('Enter End Date (YYYY-MM-DD):', eDate ? eDate.split('T')[0] : '');
    if (!end) return;
    try {
      await api.put(`/api/managers/students/${id}/subscription`, { subscriptionStart: start, subscriptionEnd: end });
      fetchData();
    } catch (e) {
      alert('Failed to update dates');
    }
  };

  const handleAddStudent = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/api/managers/students', newStudent);
      setAddStudentModal(false);
      setNewStudent({ name: '', email: '', rollNumber: '', password: '', roomNumber: '', contact: '' });
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to add student');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteStudent = async (id, name) => {
    if (!window.confirm(`Are you sure you want to completely remove ${name} from this hostel? This action cannot be undone.`)) return;
    try {
      await api.delete(`/api/managers/students/${id}`);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to remove student');
    }
  };

  const MealStat = ({ label, data }) => (
    <div className="flex-1 bg-slate-50 dark:bg-slate-900 rounded-xl p-4 border border-slate-100 dark:border-slate-800 text-center">
      <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">{label}</p>
      <div className="flex justify-center gap-4">
        <div><p className="text-lg font-extrabold text-emerald-500">{data?.present || 0}</p><p className="text-[9px] text-slate-400 uppercase">Present</p></div>
        <div><p className="text-lg font-extrabold text-red-500">{data?.absent || 0}</p><p className="text-[9px] text-slate-400 uppercase">Absent</p></div>
        <div><p className="text-lg font-extrabold text-amber-500">{data?.corrected || 0}</p><p className="text-[9px] text-slate-400 uppercase">Corrected</p></div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-4">
            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
              <Users size={16} className="text-amber-500" /> Live Meal Stats
            </h3>
            <input 
              type="date" 
              value={selectedDate} 
              onChange={e => setSelectedDate(e.target.value)}
              className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-800 dark:text-white"
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-4">
            <MealStat label="Breakfast" data={stats?.breakfast} />
            <MealStat label="Lunch" data={stats?.lunch} />
            <MealStat label="Dinner" data={stats?.dinner} />
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-4 flex items-center gap-2">
            <Camera size={16} className="text-amber-500" /> Simulated QR Scanner
          </h3>
          <div className="space-y-4">
            <p className="text-[11px] text-slate-500">Clicking the button will randomly simulate scanning an active student's QR code.</p>
            <select value={qrMeal} onChange={e=>setQrMeal(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs">
              <option>Breakfast</option><option>Lunch</option><option>Dinner</option>
            </select>
            <button onClick={handleScan} className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs transition-all shadow-lg shadow-amber-500/20 flex justify-center items-center gap-2">
              <Camera size={14} /> Simulate Scan QR
            </button>
            {scanMsg && (
              <p className={`text-[11px] font-bold p-2 rounded-lg text-center ${scanMsg.type === 'success' ? 'bg-emerald-500/10 text-emerald-500' : scanMsg.type === 'warning' ? 'bg-amber-500/10 text-amber-500' : 'bg-red-500/10 text-red-500'}`}>
                {scanMsg.text}
              </p>
            )}
          </div>
        </Card>
      </div>

      <Card className="p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200">Student Attendance List</h3>
          <button onClick={() => setAddStudentModal(true)} className="py-1.5 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-[11px] transition-all flex items-center gap-1 shadow-lg shadow-amber-500/20">
            + Add Student
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                <th className="pb-3 pl-2">Name / Roll</th>
                <th className="pb-3">Room</th>
                <th className="pb-3">Join Date</th>
                <th className="pb-3">End Date</th>
                <th className="pb-3">Breakfast</th>
                <th className="pb-3">Lunch</th>
                <th className="pb-3">Dinner</th>
                <th className="pb-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {students.map((s, i) => (
                <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="py-3 pl-2"><p className="font-bold text-slate-800 dark:text-white">{s.name}</p><p className="text-[10px] text-slate-400">{s.rollNumber}</p></td>
                  <td className="py-3 text-slate-600 dark:text-slate-400">{s.roomNumber}</td>
                  <td className="py-3 text-slate-600 dark:text-slate-400 text-[10px]">{s.subscriptionStart ? new Date(s.subscriptionStart).toLocaleDateString() : 'N/A'}</td>
                  <td className="py-3 text-slate-600 dark:text-slate-400 text-[10px]">{s.subscriptionEnd ? new Date(s.subscriptionEnd).toLocaleDateString() : 'N/A'}</td>
                  <td className="py-3"><span className={`px-2 py-1 rounded-full text-[9px] font-bold ${s.attendance?.breakfast?.status === 'Present' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>{s.attendance?.breakfast?.status || 'Present'}</span></td>
                  <td className="py-3"><span className={`px-2 py-1 rounded-full text-[9px] font-bold ${s.attendance?.lunch?.status === 'Present' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>{s.attendance?.lunch?.status || 'Present'}</span></td>
                  <td className="py-3"><span className={`px-2 py-1 rounded-full text-[9px] font-bold ${s.attendance?.dinner?.status === 'Present' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>{s.attendance?.dinner?.status || 'Present'}</span></td>
                  <td className="py-3 pr-2 text-right whitespace-nowrap">
                    <button onClick={() => openHistory(s)} className="text-slate-400 hover:text-indigo-500 transition-colors p-1" title="View Monthly History">
                      <Calendar size={14} />
                    </button>
                    <button onClick={() => handleEditDates(s._id || s.id, s.subscriptionStart, s.subscriptionEnd)} className="text-slate-400 hover:text-amber-500 transition-colors p-1" title="Edit Subscription Dates">
                      <Edit size={14} />
                    </button>
                    <button onClick={() => handleDeleteStudent(s._id || s.id, s.name)} className="text-slate-400 hover:text-red-500 transition-colors p-1" title="Remove Student">
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add Student Modal */}
      {addStudentModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <Card className="max-w-md w-full p-6 border-slate-700">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-lg font-bold text-slate-800 dark:text-white">Add New Student</h2>
              <button onClick={() => setAddStudentModal(false)} className="text-slate-400 hover:text-white"><X size={20} /></button>
            </div>
            <form onSubmit={handleAddStudent} className="space-y-4">
              <div>
                <label className="text-[11px] font-semibold text-slate-500 mb-1 block">Full Name</label>
                <input type="text" required value={newStudent.name} onChange={e=>setNewStudent({...newStudent, name: e.target.value})} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-semibold text-slate-500 mb-1 block">Roll Number</label>
                  <input type="text" required value={newStudent.rollNumber} onChange={e=>setNewStudent({...newStudent, rollNumber: e.target.value})} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs" />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-500 mb-1 block">Room Number</label>
                  <input type="text" required value={newStudent.roomNumber} onChange={e=>setNewStudent({...newStudent, roomNumber: e.target.value})} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs" />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-500 mb-1 block">Email</label>
                <input type="email" required value={newStudent.email} onChange={e=>setNewStudent({...newStudent, email: e.target.value})} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs" />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-500 mb-1 block">Contact Number</label>
                <input type="text" required value={newStudent.contact} onChange={e=>setNewStudent({...newStudent, contact: e.target.value})} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs" />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-500 mb-1 block">Password</label>
                <input type="password" required minLength={6} value={newStudent.password} onChange={e=>setNewStudent({...newStudent, password: e.target.value})} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs" />
              </div>
              <button type="submit" disabled={loading} className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs transition-all mt-6 disabled:opacity-50">
                {loading ? 'Adding...' : 'Add Student'}
              </button>
            </form>
          </Card>
        </div>
      )}

      {/* History Modal */}
      {historyModal.isOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <Card className="max-w-3xl w-full max-h-[90vh] flex flex-col p-6 border-slate-700">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h2 className="text-lg font-bold text-slate-800 dark:text-white">Attendance History</h2>
                <p className="text-xs text-slate-500">{historyModal.student?.name} ({historyModal.student?.rollNumber})</p>
              </div>
              <div className="flex items-center gap-4">
                <input 
                  type="month" 
                  value={historyModal.month}
                  onChange={(e) => {
                    setHistoryModal(prev => ({ ...prev, month: e.target.value }));
                    fetchHistory(historyModal.student._id || historyModal.student.id, e.target.value);
                  }}
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-800 dark:text-white"
                />
                <button onClick={() => setHistoryModal({ isOpen: false, student: null, month: '', data: null, stats: null })} className="text-slate-400 hover:text-white">
                  <X size={20} />
                </button>
              </div>
            </div>

            {historyModal.stats && (
              <div className="grid grid-cols-3 gap-4 mb-6">
                {['breakfast', 'lunch', 'dinner'].map(meal => (
                  <div key={meal} className="bg-slate-50 dark:bg-slate-900 rounded-xl p-3 border border-slate-100 dark:border-slate-800 text-center">
                    <p className="text-[10px] font-bold text-slate-500 uppercase mb-2">{meal}</p>
                    <div className="flex justify-between px-2 text-xs">
                      <div><span className="font-extrabold text-emerald-500 block">{historyModal.stats[meal].present}</span><span className="text-[9px] text-slate-400">Present</span></div>
                      <div><span className="font-extrabold text-red-500 block">{historyModal.stats[meal].absent}</span><span className="text-[9px] text-slate-400">Absent</span></div>
                      <div><span className="font-extrabold text-amber-500 block">{historyModal.stats[meal].leave}</span><span className="text-[9px] text-slate-400">Leave</span></div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex-1 overflow-y-auto min-h-[200px]">
              {!historyModal.data ? (
                <p className="text-center text-slate-500 py-10 text-xs">Loading data...</p>
              ) : historyModal.data.length === 0 ? (
                <p className="text-center text-slate-500 py-10 text-xs">No records found for this month.</p>
              ) : (
                <table className="w-full text-xs text-left">
                  <thead className="sticky top-0 bg-white dark:bg-slate-950">
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                      <th className="py-3">Date</th>
                      <th className="py-3">Breakfast</th>
                      <th className="py-3">Lunch</th>
                      <th className="py-3">Dinner</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {historyModal.data.map((r, i) => (
                      <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="py-2 text-slate-700 dark:text-slate-300 font-mono">{r.date}</td>
                        <td className="py-2"><span className={`px-2 py-1 rounded-full text-[9px] font-bold ${r.breakfast === 'Present' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>{r.breakfast}</span></td>
                        <td className="py-2"><span className={`px-2 py-1 rounded-full text-[9px] font-bold ${r.lunch === 'Present' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>{r.lunch}</span></td>
                        <td className="py-2"><span className={`px-2 py-1 rounded-full text-[9px] font-bold ${r.dinner === 'Present' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>{r.dinner}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};

// ─── AI FORECASTING ────────────────────────────────────────────────────────────
const Forecasting = () => {
  const [date, setDate] = useState(getToday());
  const [mealType, setMealType] = useState('Lunch');
  const [isExam, setIsExam] = useState(false);
  const [isHoliday, setIsHoliday] = useState(false);
  const [weather, setWeather] = useState('Normal');
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleForecast = async () => {
    setLoading(true);
    try {
      const r = await api.get(`/api/forecasting?date=${date}&mealType=${mealType}&isExamSeason=${isExam}&weather=${weather}&isHoliday=${isHoliday}`);
      setForecast(r.data.data);
    } catch {} finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="p-6 max-w-4xl mx-auto border-t-4 border-t-amber-500">
        <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-6 flex items-center gap-2">
          <TrendingUp size={20} className="text-amber-500" /> Generate AI Demand Forecast
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6 items-end">
          <div>
            <label className="text-[11px] font-semibold text-slate-500 mb-1 block">Target Date</label>
            <input type="date" value={date} onChange={e=>setDate(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-500 mb-1 block">Meal Type</label>
            <select value={mealType} onChange={e=>setMealType(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs">
              <option>Breakfast</option><option>Lunch</option><option>Dinner</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-500 mb-1 block">Weather</label>
            <select value={weather} onChange={e=>setWeather(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs">
              <option>Normal</option><option>Rainy</option><option>Hot</option>
            </select>
          </div>
          <div className="flex gap-4 col-span-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <input type="checkbox" checked={isExam} onChange={e=>setIsExam(e.target.checked)} className="rounded text-amber-500 focus:ring-amber-500 bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600" />
              Exam Season
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <input type="checkbox" checked={isHoliday} onChange={e=>setIsHoliday(e.target.checked)} className="rounded text-amber-500 focus:ring-amber-500 bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600" />
              Holiday
            </label>
            <button onClick={handleForecast} disabled={loading} className="ml-auto py-2 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs transition-all whitespace-nowrap">
              {loading ? 'Analyzing...' : 'Generate Prediction'}
            </button>
          </div>
        </div>

        {forecast && (
          <div className="pt-6 border-t border-slate-200 dark:border-slate-700 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <h4 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-4">Forecast Results</h4>
            
            <div className="mb-6 relative h-4 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div className="absolute top-0 left-0 h-full bg-amber-500 transition-all duration-1000" style={{ width: `${(forecast.predictedAttendance / forecast.totalStudents) * 100}%` }} />
            </div>
            <div className="flex justify-between text-[11px] font-bold text-slate-500 mt-[-20px] mb-6">
              <span>0</span>
              <span className="text-amber-500 drop-shadow-md">Predicted: {forecast.predictedAttendance} Students</span>
              <span>{forecast.totalStudents} (Max)</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 text-center">
                <p className="text-[11px] font-bold text-amber-600 dark:text-amber-400 uppercase">Suggested Roti Count</p>
                <p className="text-3xl font-extrabold text-amber-600 dark:text-amber-500 mt-2">{forecast.suggestedFoodAmounts.roti}</p>
                <p className="text-[10px] text-amber-600/70 mt-1">Based on ~{forecast.predictedAttendance} attendees</p>
              </div>
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 text-center">
                <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase">Suggested Rice Amount</p>
                <p className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-500 mt-2">{forecast.suggestedFoodAmounts.rice} <span className="text-base font-semibold">kg</span></p>
              </div>
              <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4 text-center">
                <p className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase">Suggested Vegetables</p>
                <p className="text-3xl font-extrabold text-blue-600 dark:text-blue-500 mt-2">{forecast.suggestedFoodAmounts.vegetables} <span className="text-base font-semibold">kg</span></p>
              </div>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};

// ─── WASTE TRACKING ────────────────────────────────────────────────────────────
const WasteTracking = () => {
  const [date, setDate] = useState(getToday());
  const [mealType, setMealType] = useState('Lunch');
  const [weight, setWeight] = useState('');
  const [items, setItems] = useState('');
  const [data, setData] = useState(null);
  
  const fetchWaste = async () => {
    try {
      const r = await api.get('/api/waste');
      setData(r.data.data);
    } catch {}
  };

  useEffect(() => { fetchWaste(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/api/waste', { date, mealType, wasteWeight: Number(weight), itemsWasted: items.split(',').map(s=>s.trim()) });
      setWeight(''); setItems('');
      fetchWaste();
    } catch {}
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card className="p-6 lg:col-span-1 h-fit">
        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-4 flex items-center gap-2">
          <Trash2 size={16} className="text-amber-500" /> Log Food Waste
        </h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-[11px] font-semibold text-slate-500 mb-1 block">Date</label>
            <input type="date" value={date} onChange={e=>setDate(e.target.value)} required className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-500 mb-1 block">Meal Type</label>
            <select value={mealType} onChange={e=>setMealType(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs">
              <option>Breakfast</option><option>Lunch</option><option>Dinner</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-500 mb-1 block">Waste Weight (kg)</label>
            <input type="number" step="0.1" value={weight} onChange={e=>setWeight(e.target.value)} required placeholder="e.g. 15.5" className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-500 mb-1 block">Items Wasted (comma separated)</label>
            <input type="text" value={items} onChange={e=>setItems(e.target.value)} required placeholder="Rice, Dal" className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs" />
          </div>
          <button type="submit" className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs transition-all">Save Record</button>
        </form>
      </Card>

      <div className="lg:col-span-2 space-y-6">
        <div className="grid grid-cols-2 gap-4">
          <Card className="p-5 border-l-4 border-l-amber-500">
            <p className="text-[11px] font-semibold text-slate-500 uppercase">Today's Total Waste</p>
            <p className="text-3xl font-extrabold mt-1 text-slate-800 dark:text-white">{data?.todayTotal || 0} <span className="text-sm font-normal text-slate-400">kg</span></p>
          </Card>
          <Card className="p-5 border-l-4 border-l-red-500">
            <p className="text-[11px] font-semibold text-slate-500 uppercase">Est. Lost Value (Today)</p>
            <p className="text-3xl font-extrabold mt-1 text-red-500">₹{Math.round((data?.todayTotal || 0) * 85)}</p>
            <p className="text-[9px] text-slate-400 mt-1">Based on avg ₹85/kg cost</p>
          </Card>
        </div>

        <Card className="p-6 h-[300px]">
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-4">Weekly Waste Trend</h3>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data?.records?.slice(0, 14).reverse() || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
              <XAxis dataKey="date" tickFormatter={(v) => new Date(v).toLocaleDateString('en-US', {month: 'short', day: 'numeric'})} stroke="#94a3b8" fontSize={10} />
              <YAxis stroke="#94a3b8" fontSize={10} />
              <Tooltip cursor={{stroke: '#334155', strokeWidth: 1}} contentStyle={{backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '12px'}} />
              <Line type="monotone" dataKey="wasteWeight" stroke="#f59e0b" strokeWidth={3} dot={{fill: '#f59e0b', r: 4}} activeDot={{r: 6}} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
};

// ─── MENU MANAGEMENT ───────────────────────────────────────────────────────────
const MenuManagement = () => {
  const [menu, setMenu] = useState([]);
  const [editId, setEditId] = useState(null);
  const [editForm, setEditForm] = useState({ breakfast: '', lunch: '', dinner: '' });

  const fetchMenu = async () => {
    try {
      const r = await api.get('/api/menu');
      setMenu(r.data.data);
    } catch {}
  };

  useEffect(() => { fetchMenu(); }, []);

  const handleEdit = (m) => {
    setEditId(m._id);
    setEditForm({ breakfast: m.breakfast, lunch: m.lunch, dinner: m.dinner });
  };

  const handleSave = async (id) => {
    try {
      await api.put(`/api/menu/${id}`, editForm);
      setEditId(null);
      fetchMenu();
    } catch {}
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {menu.map((m, i) => (
          <Card key={i} className="flex flex-col">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-900/50 rounded-t-2xl">
              <h3 className="font-bold text-slate-800 dark:text-white flex items-center gap-2">
                <Calendar size={14} className="text-amber-500" /> {m.day}
              </h3>
              {editId === m._id ? (
                <button onClick={() => handleSave(m._id)} className="text-emerald-500 hover:bg-emerald-500/10 p-1.5 rounded-lg transition-colors"><Save size={14} /></button>
              ) : (
                <button onClick={() => handleEdit(m)} className="text-slate-400 hover:text-amber-500 hover:bg-amber-500/10 p-1.5 rounded-lg transition-colors"><Edit size={14} /></button>
              )}
            </div>
            
            <div className="p-4 flex-1 space-y-4">
              {['breakfast', 'lunch', 'dinner'].map(meal => (
                <div key={meal}>
                  <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">{meal}</p>
                  {editId === m._id ? (
                    <textarea value={editForm[meal]} onChange={e=>setEditForm({...editForm, [meal]: e.target.value})} rows={2} className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg py-1.5 px-2 text-[11px] resize-none focus:ring-amber-500 focus:border-amber-500" />
                  ) : (
                    <p className="text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 p-2 rounded-lg border border-slate-100 dark:border-slate-800/50 min-h-[40px]">{m[meal]}</p>
                  )}
                </div>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};

// ─── REPORTS & EXPORT ──────────────────────────────────────────────────────────
const Reports = () => {
  const [reportType, setReportType] = useState('attendance');
  const [date, setDate] = useState(getToday());
  const [loading, setLoading] = useState(false);

  const handleDownload = async () => {
    setLoading(true);
    try {
      const r = await api.get(`/api/reports/export?reportType=${reportType}&date=${date}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([r.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `foodback_${reportType}_report_${date}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {} finally {
      setLoading(false);
    }
  };

  return (
    <Card className="p-6 max-w-2xl">
      <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-6 flex items-center gap-2">
        <Download size={20} className="text-amber-500" /> Export Data to CSV
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <div>
          <label className="text-[11px] font-semibold text-slate-500 mb-1 block">Report Type</label>
          <select value={reportType} onChange={e=>setReportType(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-3 text-sm">
            <option value="attendance">Daily Attendance Report</option>
            <option value="feedback">Meal Feedback Report</option>
            <option value="waste">Waste Tracking Report</option>
          </select>
        </div>
        <div>
          <label className="text-[11px] font-semibold text-slate-500 mb-1 block">Target Date</label>
          <input type="date" value={date} onChange={e=>setDate(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-3 text-sm" />
        </div>
      </div>
      <button onClick={handleDownload} disabled={loading} className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-sm transition-all flex items-center justify-center gap-2">
        <Download size={16} /> {loading ? 'Generating CSV...' : 'Download CSV File'}
      </button>
    </Card>
  );
};

// ─── ANNOUNCEMENTS ─────────────────────────────────────────────────────────────
const ManagerAnnouncements = () => {
  const [announcements, setAnnouncements] = useState([]);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => { fetchAnnouncements(); }, []);

  const fetchAnnouncements = async () => {
    try {
      const r = await api.get('/api/announcements');
      setAnnouncements(r.data.data);
    } catch {}
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/api/announcements', { title, message, targetAudience: 'All' });
      setTitle(''); setMessage('');
      fetchAnnouncements();
    } catch {} finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/api/announcements/${id}`);
      fetchAnnouncements();
    } catch {}
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card className="p-6 h-fit">
        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-4 flex items-center gap-2">
          <Megaphone size={16} className="text-amber-500" /> Create Announcement
        </h3>
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="text-[11px] font-semibold text-slate-500 mb-1 block">Title</label>
            <input type="text" value={title} onChange={e=>setTitle(e.target.value)} required className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs focus:ring-amber-500 focus:border-amber-500" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-500 mb-1 block">Message</label>
            <textarea value={message} onChange={e=>setMessage(e.target.value)} required rows={4} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs focus:ring-amber-500 focus:border-amber-500 resize-none" />
          </div>
          <button type="submit" disabled={loading} className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs transition-all flex justify-center items-center gap-2 shadow-lg shadow-amber-500/20">
            <Megaphone size={14} /> Post Announcement
          </button>
        </form>
      </Card>
      
      <Card className="p-6">
        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-4">Past Announcements</h3>
        {announcements.length === 0 ? <p className="text-xs text-slate-400">No announcements found.</p> : (
          <div className="space-y-3">
            {announcements.map(a => (
              <div key={a._id} className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-800">
                <div className="flex justify-between items-start">
                  <h4 className="font-bold text-slate-800 dark:text-slate-200 text-sm">{a.title}</h4>
                  <button onClick={() => handleDelete(a._id)} className="text-red-500 hover:text-red-600 p-1.5 transition-colors" title="Delete Announcement"><Trash2 size={14} /></button>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{a.message}</p>
                <p className="text-[10px] font-semibold text-slate-400 mt-3 border-t border-slate-200 dark:border-slate-700 pt-2">{new Date(a.date).toLocaleDateString()}</p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};

// ─── SETTINGS ──────────────────────────────────────────────────────────────────
const ManagerSettings = () => {
  const [fee, setFee] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/api/managers/fee').then(r => setFee(r.data.messFee)).catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setLoading(true); setMsg('');
    try {
      await api.put('/api/managers/fee', { messFee: Number(fee) });
      setMsg('Fee updated successfully!');
    } catch {
      setMsg('Failed to update fee');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="p-6 max-w-lg">
      <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-6 flex items-center gap-2">
        <Settings size={18} className="text-amber-500" /> Manager Settings
      </h3>
      <form onSubmit={handleSave} className="space-y-5">
        <div>
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2 block">Monthly Mess Fee (₹)</label>
          <p className="text-[11px] text-slate-500 mb-3">This fee is displayed to your students on their payment portal.</p>
          <input type="number" value={fee} onChange={e=>setFee(e.target.value)} required placeholder="e.g. 3500" className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-3 text-sm font-bold text-slate-800 dark:text-white focus:ring-amber-500 focus:border-amber-500" />
        </div>
        {msg && <p className={`text-[11px] font-bold p-2 rounded-lg text-center ${msg.includes('success') ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>{msg}</p>}
        <button type="submit" disabled={loading} className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs transition-all shadow-lg shadow-amber-500/20 flex justify-center items-center gap-2">
          <Save size={14} /> {loading ? 'Saving...' : 'Save Changes'}
        </button>
      </form>
    </Card>
  );
};

// ─── MAIN ROUTER ───────────────────────────────────────────────────────────────
const ManagerDashboard = () => {
  const location = useLocation();
  const path = location.pathname;

  if (path === '/manager/attendance') return <LiveAttendance />;
  if (path === '/manager/forecasting') return <Forecasting />;
  if (path === '/manager/waste') return <WasteTracking />;
  if (path === '/manager/menu') return <MenuManagement />;
  if (path === '/manager/reports') return <Reports />;
  if (path === '/manager/announcements') return <ManagerAnnouncements />;
  if (path === '/manager/settings') return <ManagerSettings />;
  return <DashboardOverview />;
};

export default ManagerDashboard;
