import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { colors, font } from '@/theme';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.faint,
        tabBarStyle: {
          backgroundColor: colors.bgSoft,
          borderTopColor: colors.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontFamily: font, fontSize: 11, fontWeight: '700' },
        sceneStyle: { backgroundColor: colors.bg },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'گفتگو',
          tabBarIcon: ({ color, size }) => <Ionicons name="sparkles" size={size - 2} color={color} />,
        }}
      />
      <Tabs.Screen
        name="files"
        options={{
          title: 'فایل‌ها',
          tabBarIcon: ({ color, size }) => <Ionicons name="folder" size={size - 2} color={color} />,
        }}
      />
      <Tabs.Screen
        name="terminal"
        options={{
          title: 'ترمینال',
          tabBarIcon: ({ color, size }) => <Ionicons name="terminal" size={size - 2} color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'تنظیمات',
          tabBarIcon: ({ color, size }) => <Ionicons name="settings" size={size - 2} color={color} />,
        }}
      />
    </Tabs>
  );
}
