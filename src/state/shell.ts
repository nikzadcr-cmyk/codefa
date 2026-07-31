// وضعیت مشترک شل — بین تب ترمینال و ابزار run_shell ایجنت
import { create } from 'zustand';

export interface LogLine {
  id: string;
  kind: 'cmd' | 'out' | 'err' | 'sys';
  text: string;
  ts: number;
}

interface ShellStore {
  cwd: string;
  log: LogLine[];
  push: (line: LogLine) => void;
  setCwd: (cwd: string) => void;
  clearLog: () => void;
}

export const useShell = create<ShellStore>((set) => ({
  cwd: '/',
  log: [
    {
      id: 'welcome',
      kind: 'sys',
      text: 'ترمینال کدفا 💜 — «help» را برای راهنما بنویس. ایجنت هم از همین‌جا دستور اجرا می‌کند.',
      ts: Date.now(),
    },
  ],
  push: (line) => set((s) => ({ log: [...s.log, line].slice(-600) })),
  setCwd: (cwd) => set({ cwd }),
  clearLog: () => set({ log: [] }),
}));
