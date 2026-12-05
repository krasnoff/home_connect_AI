import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/context/auth';
import { styles } from '@/styles/auth';

export default function SuccessScreen() {
  const { logout } = useAuth();
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.brand}>HomeConnectAI</Text>
          <Text accessibilityRole="header" style={styles.title}>Login successful</Text>
          <Text style={styles.description}>Welcome, admin. You are now logged in.</Text>
          <Pressable accessibilityRole="button" onPress={logout} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
            <Text style={styles.buttonText}>Log out</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
