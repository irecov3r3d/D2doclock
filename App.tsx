import React, { useState, useEffect } from 'react';
import { Clock } from './components/Clock';
import { Visualizer } from './components/Visualizer';
import { AppState, Task, SubTask } from './types';
import { synth } from './services/sound';
import {
  Power, Play, Bell, RefreshCw, Trash2, Plus,
  ChevronDown, ChevronUp, FileText, CheckSquare,
  Tag, Calendar, AlertCircle, Edit
} from 'lucide-react';

const App: React.FC = () => {
  const [state, setState] = useState<AppState>({
    tasks: [
      {
        id: '1',
        title: 'Morning Exercise',
        time: '08:00',
        isRecurring: true,
        style: 'pop',
        isCompleted: false,
        dueDate: new Date().toISOString().split('T')[0],
        priority: 'high',
        category: 'Health',
        notes: '30 mins of cardio & stretching.',
        subtasks: [
          { id: '1-1', title: 'Stretching', isCompleted: true },
          { id: '1-2', title: 'Cardio', isCompleted: false },
        ]
      },
      {
        id: '2',
        title: 'Review Code',
        time: '14:00',
        isRecurring: false,
        style: 'electronic',
        isCompleted: false,
        dueDate: new Date().toISOString().split('T')[0],
        priority: 'medium',
        category: 'Work',
        notes: 'Check PRs and ensure standard compliance.',
        subtasks: []
      },
    ],
    status: 'idle',
    activeReminderTask: null,
    notificationsEnabled: 'Notification' in window && Notification.permission === 'granted',
    errorMessage: null,
    logs: []
  });

  const [newTask, setNewTask] = useState({ title: '', time: '07:00', style: 'pop' as const, isRecurring: false });
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [newSubtaskText, setNewSubtaskText] = useState<string>("");

  // Initialize notification permission check on mount
  useEffect(() => {
    if ('Notification' in window) {
      setState(prev => ({ ...prev, notificationsEnabled: Notification.permission === 'granted' }));
    }
  }, []);

  const requestNotificationPermission = async () => {
    if ('Notification' in window) {
      const permission = await Notification.requestPermission();
      setState(prev => ({ ...prev, notificationsEnabled: permission === 'granted' }));
    }
  };

  const addTask = () => {
    if (!newTask.title) return;
    const addedId = Date.now().toString();
    setState(prev => ({
      ...prev,
      tasks: [...prev.tasks, {
        id: addedId,
        title: newTask.title,
        time: newTask.time,
        style: newTask.style,
        isRecurring: newTask.isRecurring,
        isCompleted: false,
        priority: 'medium',
        category: 'General',
        notes: '',
        subtasks: []
      }]
    }));
    setNewTask({ title: '', time: '07:00', style: 'pop', isRecurring: false });
    setEditingTaskId(addedId); // Automatically open edit panel for the newly added task!
  };

  const toggleTask = (id: string) => {
    setState(prev => ({
      ...prev,
      tasks: prev.tasks.map(t => t.id === id ? { ...t, isCompleted: !t.isCompleted } : t)
    }));
  };

  const toggleRecurring = (id: string) => {
    setState(prev => ({
      ...prev,
      tasks: prev.tasks.map(t => t.id === id ? { ...t, isRecurring: !t.isRecurring } : t)
    }));
  };

  const deleteTask = (id: string) => {
    if (editingTaskId === id) {
      setEditingTaskId(null);
    }
    setState(prev => ({
      ...prev,
      tasks: prev.tasks.filter(t => t.id !== id)
    }));
  };

  const updateTaskField = <K extends keyof Task>(id: string, field: K, value: Task[K]) => {
    setState(prev => ({
      ...prev,
      tasks: prev.tasks.map(t => t.id === id ? { ...t, [field]: value } : t)
    }));
  };

  const addSubtask = (taskId: string) => {
    if (!newSubtaskText.trim()) return;
    setState(prev => ({
      ...prev,
      tasks: prev.tasks.map(t => {
        if (t.id !== taskId) return t;
        const currentSubtasks = t.subtasks || [];
        const newSub: SubTask = { id: Date.now().toString(), title: newSubtaskText.trim(), isCompleted: false };
        return { ...t, subtasks: [...currentSubtasks, newSub] };
      })
    }));
    setNewSubtaskText("");
  };

  const toggleSubtask = (taskId: string, subtaskId: string) => {
    setState(prev => ({
      ...prev,
      tasks: prev.tasks.map(t => {
        if (t.id !== taskId) return t;
        const currentSubtasks = t.subtasks || [];
        return {
          ...t,
          subtasks: currentSubtasks.map(st => st.id === subtaskId ? { ...st, isCompleted: !st.isCompleted } : st)
        };
      })
    }));
  };

  const deleteSubtask = (taskId: string, subtaskId: string) => {
    setState(prev => ({
      ...prev,
      tasks: prev.tasks.map(t => {
        if (t.id !== taskId) return t;
        const currentSubtasks = t.subtasks || [];
        return {
          ...t,
          subtasks: currentSubtasks.filter(st => st.id !== subtaskId)
        };
      })
    }));
  };

  const triggerReminder = (task: Task) => {
    synth.play(task.style);

    // Browser Notification
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(`Task Reminder: ${task.title}`, {
        body: `Scheduled at ${task.time} (${task.style.toUpperCase()} style)${task.category ? ` • Category: ${task.category}` : ''}`,
        requireInteraction: true
      });
    }

    setState(prev => ({
      ...prev,
      status: 'notifying',
      activeReminderTask: task,
      tasks: !task.isRecurring
        ? prev.tasks.map(t => t.id === task.id ? { ...t, isCompleted: true } : t)
        : prev.tasks
    }));
  };

  const dismissReminder = () => {
    synth.stop();
    setState(prev => ({
      ...prev,
      status: 'idle',
      activeReminderTask: null
    }));
  };

  // Alarm Check
  useEffect(() => {
    const checkAlarm = () => {
      if (state.status !== 'idle') return;
      const now = new Date();
      const currentTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
      
      const taskToTrigger = state.tasks.find(t => {
        if (t.time !== currentTime) return false;
        if (t.lastTriggered === currentTime) return false;
        if (t.isRecurring) return true;
        return !t.isCompleted;
      });

      if (taskToTrigger) {
        setState(prev => ({
          ...prev,
          tasks: prev.tasks.map(t => t.id === taskToTrigger.id ? { ...t, lastTriggered: currentTime } : t)
        }));
        triggerReminder(taskToTrigger);
      }
    };
    const interval = setInterval(checkAlarm, 1000);
    return () => clearInterval(interval);
  }, [state.tasks, state.status]);

  const getPriorityColor = (priority?: 'low' | 'medium' | 'high') => {
    switch (priority) {
      case 'high': return 'text-red-500 border-red-500/30 bg-red-500/5';
      case 'low': return 'text-sky-400 border-sky-400/30 bg-sky-400/5';
      default: return 'text-amber-400 border-amber-400/30 bg-amber-400/5';
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 md:p-8 overflow-hidden select-none">
      
      {/* The Device Case */}
      <div className="relative bg-radio-case w-full max-w-4xl rounded-xl shadow-device border-t border-white/10 p-4 sm:p-6 md:p-10 flex flex-col md:flex-row gap-8">
         
         {/* Left: Speaker Grille */}
         <div className="hidden md:block w-24 lg:w-32 flex-shrink-0 relative">
             <div className="absolute inset-0 bg-speaker-grille bg-[length:8px_8px] opacity-80 rounded-lg shadow-inset-screen border border-black"></div>
             {/* Badge */}
             <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-[85%] bg-black/80 border border-white/20 py-1.5 rounded text-[7px] lg:text-[9px] font-mono text-radio-dim uppercase tracking-wider text-center z-20 leading-tight">
                SYSTEM:<br/>TASK MASTER
             </div>
         </div>

         {/* Right: Main Interface */}
         <div className="flex-1 flex flex-col gap-6 relative z-10">
            
            {/* Top Display Panel */}
            <div className="bg-radio-face border-4 border-radio-dim rounded-lg p-4 sm:p-6 relative shadow-inset-screen overflow-hidden min-h-[260px] sm:min-h-[300px] flex flex-col">
                {/* Glass Glare */}
                <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-white/5 to-transparent pointer-events-none transform skew-x-12 z-20"></div>
                
                <div className="flex flex-col sm:flex-row justify-between items-start gap-4 sm:gap-0 mb-4 relative z-10">
                    <div className="flex flex-col w-full sm:w-auto overflow-hidden">
                        <span className="text-radio-lit text-xs font-mono uppercase tracking-widest opacity-80 flex items-center gap-2 w-full">
                             <Bell className="w-3.5 h-3.5 flex-shrink-0 text-radio-lit" />
                             <span className="font-digital tracking-widest truncate">
                               {state.notificationsEnabled ? "NOTIFICATIONS: ACTIVE" : "NOTIFICATIONS: SYSTEM OFF"}
                             </span>
                        </span>
                        <div className="flex items-center gap-2 mt-1">
                             <span className="font-digital text-lg text-radio-lit led-text-shadow">
                               {state.tasks.filter(t => !t.isCompleted).length} PENDING
                             </span>
                        </div>
                    </div>
                    <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-2">
                        <div className="text-radio-lit text-xs font-mono border border-radio-lit/30 px-2 py-0.5 rounded shadow-[0_0_5px_rgba(255,51,51,0.3)] uppercase tracking-widest">
                            {state.status === 'idle' ? 'System Ready' : 'Reminder Triggered'}
                        </div>
                        <button 
                            onClick={requestNotificationPermission}
                            className="text-[10px] font-mono text-gray-400 hover:text-white border border-gray-600 px-2 py-0.5 rounded uppercase tracking-widest transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-radio-lit"
                            aria-label="Request Notification Permissions"
                        >
                            ALLOW ALERTS
                        </button>
                    </div>
                </div>

                <div className="flex-grow flex flex-col justify-center">
                    <Clock className="mb-6" isAlarmActive={state.status === 'notifying'} />
                    
                    {/* Visualizer Container - always rendered but fades out */}
                    <div className="h-20 sm:h-24">
                        <Visualizer isActive={state.status === 'notifying'} status={state.status === 'notifying' ? 'playing' : 'idle'} />
                    </div>

                    {/* Active Task Reminder Description */}
                    {state.activeReminderTask && state.status === 'notifying' && (
                      <div className="mt-3 max-h-20 overflow-y-auto scrollbar-thin scrollbar-thumb-amber-900 scrollbar-track-transparent">
                        <p className="text-radio-lit text-sm font-mono text-center whitespace-pre-wrap leading-relaxed animate-pulse">
                          🔔 REMINDER: {state.activeReminderTask.title} ({state.activeReminderTask.style.toUpperCase()})
                        </p>
                      </div>
                    )}
                </div>
            </div>

            {/* Middle: Task List */}
            <div className="flex flex-col gap-2">
                <label className="text-[10px] font-mono text-radio-dim uppercase tracking-widest pl-1">Tasks</label>
                <div className="bg-neutral-800 rounded border border-white/10 p-2 shadow-inner h-56 sm:h-64 overflow-y-auto scrollbar-thin scrollbar-thumb-yellow-900 scrollbar-track-transparent">
                    {state.tasks.map(task => {
                        const isEditing = editingTaskId === task.id;
                        const hasSubtasks = task.subtasks && task.subtasks.length > 0;
                        const completedSubtasks = task.subtasks ? task.subtasks.filter(st => st.isCompleted).length : 0;
                        const totalSubtasks = task.subtasks ? task.subtasks.length : 0;

                        return (
                            <div key={task.id} className="flex flex-col p-1.5 border-b border-white/5 gap-2 hover:bg-neutral-850 transition-colors">
                                {/* Main Task Info Header */}
                                <div className="flex items-center gap-2">
                                    <input
                                      type="checkbox"
                                      checked={task.isCompleted}
                                      onChange={() => toggleTask(task.id)}
                                      className="accent-radio-lit w-4 h-4"
                                    />

                                    <div className="flex-grow flex flex-col min-w-0" onClick={() => setEditingTaskId(isEditing ? null : task.id)}>
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className={`font-mono text-sm cursor-pointer truncate ${task.isCompleted ? 'line-through text-gray-500' : 'text-amber-300'}`}>
                                              {task.time} - {task.title}
                                            </span>
                                            {task.category && (
                                              <span className="text-[10px] font-mono px-1 border border-white/10 bg-white/5 rounded text-gray-400">
                                                {task.category}
                                              </span>
                                            )}
                                            <span className={`text-[9px] font-bold font-mono px-1 border rounded uppercase ${getPriorityColor(task.priority)}`}>
                                              {task.priority || 'medium'}
                                            </span>
                                        </div>
                                        {hasSubtasks && (
                                          <span className="text-[10px] text-gray-400 font-mono mt-0.5">
                                            📋 Subtasks: {completedSubtasks}/{totalSubtasks}
                                          </span>
                                        )}
                                    </div>

                                    <button
                                      onClick={() => toggleRecurring(task.id)}
                                      className="text-xs px-1 py-0.5 border border-white/10 rounded font-mono hover:bg-neutral-700 transition-colors flex items-center gap-1"
                                      title="Toggle recurrence"
                                    >
                                      <RefreshCw className={`w-3 h-3 ${task.isRecurring ? 'text-green-400' : 'text-gray-400'}`} />
                                      <span className={task.isRecurring ? 'text-green-400' : 'text-gray-400'}>
                                        {task.isRecurring ? 'Recur' : 'Once'}
                                      </span>
                                    </button>

                                    <button
                                      onClick={() => setEditingTaskId(isEditing ? null : task.id)}
                                      className={`p-1 border border-white/10 rounded hover:bg-neutral-700 text-gray-300 transition-colors ${isEditing ? 'bg-neutral-700 border-radio-lit/50' : ''}`}
                                      aria-label="Edit task details"
                                    >
                                      {isEditing ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                    </button>

                                    <button
                                      onClick={() => triggerReminder(task)}
                                      className="text-green-500 text-xs px-2 py-0.5 border border-green-500/30 rounded font-mono hover:bg-green-500/10 transition-colors"
                                    >
                                      Test
                                    </button>

                                    <button
                                      onClick={() => deleteTask(task.id)}
                                      className="text-red-500 text-xs p-1 hover:bg-red-500/10 rounded transition-colors"
                                      aria-label="Delete task"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>

                                {/* Expanded Editor/Details Drawer */}
                                {isEditing && (
                                  <div className="bg-black/20 border border-white/5 rounded-lg p-3 mt-1 flex flex-col gap-3 font-mono text-xs">

                                      {/* Row 1: Direct Fields Edit (Title, Time, Style) */}
                                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                          <div>
                                              <label className="text-[10px] text-gray-400 uppercase">Title</label>
                                              <input
                                                type="text"
                                                value={task.title}
                                                onChange={(e) => updateTaskField(task.id, 'title', e.target.value)}
                                                className="w-full bg-neutral-700 text-white px-2 py-1 rounded text-xs mt-0.5 focus:outline-none focus:ring-1 focus:ring-radio-lit"
                                              />
                                          </div>
                                          <div>
                                              <label className="text-[10px] text-gray-400 uppercase">Alert Time</label>
                                              <input
                                                type="time"
                                                value={task.time}
                                                onChange={(e) => updateTaskField(task.id, 'time', e.target.value)}
                                                className="w-full bg-neutral-700 text-white px-2 py-1 rounded text-xs mt-0.5 focus:outline-none focus:ring-1 focus:ring-radio-lit"
                                              />
                                          </div>
                                          <div>
                                              <label className="text-[10px] text-gray-400 uppercase">Synth Melody</label>
                                              <select
                                                value={task.style}
                                                onChange={(e) => updateTaskField(task.id, 'style', e.target.value as any)}
                                                className="w-full bg-neutral-700 text-white px-2 py-1 rounded text-xs mt-0.5 focus:outline-none focus:ring-1 focus:ring-radio-lit"
                                              >
                                                  <option value="pop">Pop Synth</option>
                                                  <option value="rock">Rock Beat</option>
                                                  <option value="classical">Classical Chord</option>
                                                  <option value="electronic">Elec Pulse</option>
                                                  <option value="jazz">Jazz Major7</option>
                                              </select>
                                          </div>
                                      </div>

                                      {/* Row 2: Priority, Category, Due Date */}
                                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                          <div>
                                              <label className="text-[10px] text-gray-400 uppercase flex items-center gap-1">
                                                <AlertCircle className="w-3 h-3 text-amber-500" /> Priority
                                              </label>
                                              <select
                                                value={task.priority || 'medium'}
                                                onChange={(e) => updateTaskField(task.id, 'priority', e.target.value as any)}
                                                className="w-full bg-neutral-700 text-white px-2 py-1 rounded text-xs mt-0.5 focus:outline-none focus:ring-1 focus:ring-radio-lit"
                                              >
                                                  <option value="low">Low Priority</option>
                                                  <option value="medium">Medium Priority</option>
                                                  <option value="high">High Priority</option>
                                              </select>
                                          </div>
                                          <div>
                                              <label className="text-[10px] text-gray-400 uppercase flex items-center gap-1">
                                                <Tag className="w-3 h-3 text-sky-400" /> Category
                                              </label>
                                              <input
                                                type="text"
                                                value={task.category || ''}
                                                placeholder="e.g., Work, Health..."
                                                onChange={(e) => updateTaskField(task.id, 'category', e.target.value)}
                                                className="w-full bg-neutral-700 text-white px-2 py-1 rounded text-xs mt-0.5 focus:outline-none focus:ring-1 focus:ring-radio-lit"
                                              />
                                          </div>
                                          <div>
                                              <label className="text-[10px] text-gray-400 uppercase flex items-center gap-1">
                                                <Calendar className="w-3 h-3 text-red-400" /> Due Date
                                              </label>
                                              <input
                                                type="date"
                                                value={task.dueDate || ''}
                                                onChange={(e) => updateTaskField(task.id, 'dueDate', e.target.value)}
                                                className="w-full bg-neutral-700 text-white px-2 py-1 rounded text-xs mt-0.5 focus:outline-none focus:ring-1 focus:ring-radio-lit"
                                              />
                                          </div>
                                      </div>

                                      {/* Row 3: Notes & Descriptions */}
                                      <div className="flex flex-col">
                                          <label className="text-[10px] text-gray-400 uppercase flex items-center gap-1">
                                            <FileText className="w-3 h-3 text-purple-400" /> Task Notes
                                          </label>
                                          <textarea
                                            value={task.notes || ''}
                                            rows={2}
                                            placeholder="Enter extra task details, descriptions or instructions..."
                                            onChange={(e) => updateTaskField(task.id, 'notes', e.target.value)}
                                            className="w-full bg-neutral-700 text-white px-2 py-1 rounded text-xs mt-0.5 focus:outline-none focus:ring-1 focus:ring-radio-lit resize-none"
                                          />
                                      </div>

                                      {/* Row 4: Subtasks Section */}
                                      <div className="border-t border-white/5 pt-2 flex flex-col gap-1.5">
                                          <label className="text-[10px] text-gray-400 uppercase flex items-center gap-1">
                                            <CheckSquare className="w-3 h-3 text-green-400" /> Subtasks Checklist
                                          </label>

                                          {/* Existing Subtasks */}
                                          <div className="flex flex-col gap-1 max-h-24 overflow-y-auto">
                                              {task.subtasks && task.subtasks.map(st => (
                                                  <div key={st.id} className="flex items-center gap-2 py-0.5 px-1 hover:bg-neutral-700/50 rounded">
                                                      <input
                                                        type="checkbox"
                                                        checked={st.isCompleted}
                                                        onChange={() => toggleSubtask(task.id, st.id)}
                                                        className="accent-radio-lit"
                                                      />
                                                      <span className={`flex-grow ${st.isCompleted ? 'line-through text-gray-500' : 'text-gray-300'}`}>
                                                        {st.title}
                                                      </span>
                                                      <button
                                                        onClick={() => deleteSubtask(task.id, st.id)}
                                                        className="text-red-400 hover:text-red-500 p-0.5"
                                                        aria-label="Delete subtask"
                                                      >
                                                        <Trash2 className="w-3 h-3" />
                                                      </button>
                                                  </div>
                                              ))}
                                              {(!task.subtasks || task.subtasks.length === 0) && (
                                                <span className="text-[10px] text-gray-500 italic pl-1">No subtasks added yet.</span>
                                              )}
                                          </div>

                                          {/* Add New Subtask inline */}
                                          <div className="flex gap-1.5 mt-1">
                                              <input
                                                type="text"
                                                value={newSubtaskText}
                                                placeholder="Add subtask..."
                                                onChange={(e) => setNewSubtaskText(e.target.value)}
                                                onKeyDown={(e) => {
                                                  if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    addSubtask(task.id);
                                                  }
                                                }}
                                                className="flex-grow bg-neutral-700 text-white px-2 py-1 rounded text-xs focus:outline-none focus:ring-1 focus:ring-radio-lit"
                                              />
                                              <button
                                                onClick={() => addSubtask(task.id)}
                                                className="bg-neutral-600 hover:bg-neutral-500 text-white px-2 rounded flex items-center justify-center transition-colors"
                                              >
                                                <Plus className="w-3 h-3" />
                                              </button>
                                          </div>
                                      </div>

                                      {/* Inline Actions (Close / Done) */}
                                      <div className="flex justify-end gap-2 border-t border-white/5 pt-2">
                                          <button
                                            onClick={() => setEditingTaskId(null)}
                                            className="bg-radio-lit hover:bg-red-600 text-white px-3 py-1 rounded text-[10px] uppercase font-bold tracking-wider transition-colors"
                                          >
                                            Done Editing
                                          </button>
                                      </div>
                                  </div>
                                )}
                            </div>
                        );
                    })}
                </div>

                {/* Add Task Quick Form */}
                <div className="flex flex-col sm:flex-row gap-2 mt-1">
                    <input
                      type="text"
                      value={newTask.title}
                      onChange={(e) => setNewTask(prev => ({ ...prev, title: e.target.value }))}
                      placeholder="Task title..."
                      className="flex-grow bg-neutral-700 text-white p-1.5 rounded font-mono text-sm focus:outline-none focus:ring-1 focus:ring-radio-lit"
                    />
                    <div className="flex gap-2">
                        <input
                          type="time"
                          value={newTask.time}
                          onChange={(e) => setNewTask(prev => ({ ...prev, time: e.target.value }))}
                          className="bg-neutral-700 text-white p-1.5 rounded font-mono text-sm focus:outline-none focus:ring-1 focus:ring-radio-lit"
                        />
                        <select
                          value={newTask.style}
                          onChange={(e) => setNewTask(prev => ({ ...prev, style: e.target.value as any }))}
                          className="bg-neutral-700 text-white p-1.5 rounded font-mono text-sm focus:outline-none focus:ring-1 focus:ring-radio-lit"
                        >
                            <option value="pop">Pop Synth</option>
                            <option value="rock">Rock Beat</option>
                            <option value="classical">Classical Chord</option>
                            <option value="electronic">Elec Pulse</option>
                            <option value="jazz">Jazz Major7</option>
                        </select>
                        <label className="flex items-center gap-1.5 bg-neutral-700 px-2 rounded cursor-pointer select-none border border-white/5 hover:bg-neutral-600 transition-colors">
                            <input
                              type="checkbox"
                              checked={newTask.isRecurring}
                              onChange={(e) => setNewTask(prev => ({ ...prev, isRecurring: e.target.checked }))}
                              className="accent-radio-lit"
                            />
                            <span className="text-xs font-mono text-gray-300 font-bold">Recur</span>
                        </label>
                        <button
                          onClick={addTask}
                          className="bg-radio-lit hover:bg-red-600 active:translate-y-[1px] transition-all text-white px-3 py-1.5 rounded font-mono text-sm flex items-center gap-1"
                        >
                          <Plus className="w-4 h-4" /> Add
                        </button>
                    </div>
                </div>
            </div>

            {/* Bottom: Control Deck */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 sm:gap-4 mt-auto">
                
                {/* Big Action Button */}
                <button
                   onClick={() => {
                     if (state.status === 'notifying') {
                        dismissReminder();
                     }
                   }}
                   disabled={state.status !== 'notifying'}
                   className={`col-span-1 sm:col-span-4 rounded shadow-btn active:shadow-btn-pressed active:translate-y-[2px] transition-all flex flex-col items-center justify-center p-3 border-t border-white/5 bg-neutral-700 hover:bg-neutral-600 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-radio-lit focus-visible:ring-inset`}
                   aria-label={state.status === 'notifying' ? 'Dismiss' : 'System Ready'}
                >
                   {state.status === 'notifying' ? (
                      <Power className="w-5 h-5 text-red-500 mb-1 animate-pulse drop-shadow-[0_0_3px_rgba(239,68,68,0.5)]" />
                   ) : (
                      <Play className="w-5 h-5 text-green-500 mb-1 drop-shadow-[0_0_3px_rgba(34,197,94,0.5)]" />
                   )}
                   <span className="text-[10px] font-bold text-gray-300 uppercase tracking-widest">
                      {state.status === 'notifying' ? 'DISMISS ALARM' : 'ALARM SYSTEM ACTIVE'}
                   </span>
                </button>
            </div>

         </div>

      </div>
    </div>
  );
};

export default App;