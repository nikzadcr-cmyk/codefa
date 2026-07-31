// لایهٔ ذخیره‌سازی: معمولی (AsyncStorage) + امن (SecureStore روی موبایل) — امن برای SSR وب
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/** در رندر سمت سرور (خروجی استاتیک وب) پنجره‌ای وجود ندارد */
const isServer = Platform.OS === 'web' && typeof window === 'undefined';

export const kv = {
  async get(key: string): Promise<string | null> {
    if (isServer) return null;
    return AsyncStorage.getItem(key);
  },
  async set(key: string, value: string): Promise<void> {
    if (isServer) return;
    await AsyncStorage.setItem(key, value);
  },
  async del(key: string): Promise<void> {
    if (isServer) return;
    await AsyncStorage.removeItem(key);
  },
};

/** آداپتر برای zustand persist — در SSR هیچ‌کاری انجام نمی‌دهد */
export const zustandStorage = {
  getItem: (name: string) => (isServer ? null : AsyncStorage.getItem(name)),
  setItem: (name: string, value: string) => {
    if (isServer) return;
    return AsyncStorage.setItem(name, value);
  },
  removeItem: (name: string) => {
    if (isServer) return;
    return AsyncStorage.removeItem(name);
  },
};

/** ذخیرهٔ امن کلید API — روی وب به localStorage برمی‌گردد */
export const secure = {
  async get(key: string): Promise<string | null> {
    if (isServer) return null;
    if (Platform.OS === 'web') return AsyncStorage.getItem(key);
    return SecureStore.getItemAsync(key);
  },
  async set(key: string, value: string): Promise<void> {
    if (isServer) return;
    if (Platform.OS === 'web') return AsyncStorage.setItem(key, value);
    return SecureStore.setItemAsync(key, value);
  },
  async del(key: string): Promise<void> {
    if (isServer) return;
    if (Platform.OS === 'web') return AsyncStorage.removeItem(key);
    return SecureStore.deleteItemAsync(key);
  },
};
