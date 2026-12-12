import { HomeAppliancesProvider } from '@/context/homeAppliances';
import { Stack } from 'expo-router';
import { AuthProvider, useAuth } from '@/context/auth';

export default function RootLayout() {
  return <AuthProvider><HomeAppliancesProvider><AppNavigator /></HomeAppliancesProvider></AuthProvider>;
}

function AppNavigator() {
  const { isLoggedIn } = useAuth();
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!isLoggedIn}>
        <Stack.Screen name="index" />
      </Stack.Protected>
      <Stack.Protected guard={isLoggedIn}>
        <Stack.Screen name="chat" />
        <Stack.Screen name="success" />
      </Stack.Protected>
    </Stack>
  );
}
