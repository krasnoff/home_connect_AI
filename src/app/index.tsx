import { useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/context/auth';
import { styles } from '@/styles/auth';

export default function LoginScreen() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  function submit() {
    if (!login(username, password)) setError('Incorrect username or password. Please try again.');
  }
  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.brand}>HomeConnectAI</Text>
            <Text accessibilityRole="header" style={styles.title}>Welcome back</Text>
            <Text style={styles.description}>Log in to continue.</Text>
            <Text style={styles.label}>Username</Text>
            <TextInput accessibilityLabel="Username" autoCapitalize="none" autoCorrect={false} autoComplete="username"
              placeholder="Enter your username" placeholderTextColor="#64748b" value={username}
              onChangeText={(value) => { setUsername(value); setError(''); }} returnKeyType="next"
              onSubmitEditing={() => passwordInput.current?.focus()} style={styles.input} />
            <Text style={styles.label}>Password</Text>
            <TextInput ref={passwordInput} accessibilityLabel="Password" autoCapitalize="none" autoCorrect={false}
              autoComplete="current-password" secureTextEntry placeholder="Enter your password" placeholderTextColor="#64748b"
              value={password} onChangeText={(value) => { setPassword(value); setError(''); }}
              returnKeyType="go" onSubmitEditing={submit} style={styles.input} />
            {error ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
            <Pressable accessibilityRole="button" onPress={submit} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
              <Text style={styles.buttonText}>Log in</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
