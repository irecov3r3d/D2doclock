export interface Task {
  id: string;
  title: string;
  time: string; // "HH:MM"
  isRecurring: boolean;
  style: 'pop' | 'rock' | 'classical' | 'electronic' | 'jazz';
  isCompleted: boolean;
  lastTriggered?: string;
}

export interface AppState {
  tasks: Task[];
  status: 'idle' | 'notifying';
  activeReminderTask: Task | null;
  notificationsEnabled: boolean;
  errorMessage: string | null;
  logs: string[];
}
