// تنظیمات اپ: پرووایدر، مدل، کلید API، SSH
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { secure, zustandStorage } from '@/lib/kv';

export type ProviderId = 'openai' | 'openrouter' | 'custom';

interface SettingsState {
  provider: ProviderId;
  customBaseUrl: string;
  model: string;
  temperature: number;
  apiKey: string;
  hydrated: boolean;
  ssh: { bridgeUrl: string; host: string; port: string; username: string };
  set: (patch: Partial<SettingsState>) => void;
  setSsh: (patch: Partial<SettingsState['ssh']>) => void;
  saveApiKey: (key: string) => Promise<void>;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set, get) => ({
      provider: 'openrouter',
      customBaseUrl: '',
      model: 'openai/gpt-4o-mini',
      temperature: 0.4,
      apiKey: '',
      hydrated: false,
      ssh: { bridgeUrl: '', host: '', port: '22', username: '' },
      set: (patch) => set(patch),
      setSsh: (patch) => set({ ssh: { ...get().ssh, ...patch } }),
      saveApiKey: async (key: string) => {
        set({ apiKey: key.trim() });
        await secure.set('codefa.apikey', key.trim());
      },
    }),
    {
      name: 'codefa.settings.v1',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (s) => ({
        provider: s.provider,
        customBaseUrl: s.customBaseUrl,
        model: s.model,
        temperature: s.temperature,
        ssh: s.ssh,
      }),
      onRehydrateStorage: () => async (state) => {
        const key = await secure.get('codefa.apikey');
        state?.set({ apiKey: key ?? '', hydrated: true });
      },
    },
  ),
);
