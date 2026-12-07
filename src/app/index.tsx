import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/context/auth';
import { styles } from '@/styles/auth';
import { useApi } from '@/hooks/useApi';
import { isAuthTokens } from '@/types/auth';

export default function LoginScreen() {
  const { login } = useAuth();
  const [clientId, setClientId] = useState('');
  const [authorizationCode, setAuthorizationCode] = useState('');
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const baseUrl = process.env.EXPO_PUBLIC_BASE_URL;
  const url = typeof baseUrl === 'string' && baseUrl.trim()
    ? `${baseUrl.trim().replace(/\/+$/, '')}/security/oauth/token` : '';
  const payload = new URLSearchParams({
    client_id: clientId.trim(),
    code: authorizationCode.trim(),
    redirect_uri: 'https://api-docs.home-connect.com/quickstart/',
    grant_type: 'authorization_code',
  }).toString();
  const { execute, isLoading } = useApi('POST', url, payload, 'application/x-www-form-urlencoded');

  async function submit() {
    if (submitting.current) return;
    setError('');
    if (!url || !clientId.trim() || !authorizationCode.trim()) {
      setError('An Error has occured');
      return;
    }
    submitting.current = true;
    try {
      const result = await execute();
      if (!result.success || !isAuthTokens(result.data)) {
        setError('An Error has occured');
        return;
      }
      // The protected navigator opens success only after these tokens are stored.
      login(result.data);
    } finally {
      submitting.current = false;
    }
  }
  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.brand}>HomeConnectAI</Text>
            <Text accessibilityRole="header" style={styles.title}>Welcome back</Text>
            <Text style={styles.description}>Log in to continue.</Text>
            <Text style={styles.label}>client_id</Text>
            <TextInput accessibilityLabel="client_id" autoCapitalize="none" autoCorrect={false} autoComplete="off"
              multiline submitBehavior="newline" textAlignVertical="top"
              editable={!isLoading}
              placeholder="Enter your client_id" placeholderTextColor="#64748b" value={clientId}
              onChangeText={(value) => { setClientId(value); setError(''); }}
              style={[styles.input, styles.multilineInput]} />
            <Text style={styles.label}>authorization_code</Text>
            <TextInput accessibilityLabel="authorization_code" autoCapitalize="none" autoCorrect={false}
              multiline submitBehavior="newline" textAlignVertical="top"
              autoComplete="off" placeholder="Enter your authorization_code" placeholderTextColor="#64748b"
              editable={!isLoading}
              value={authorizationCode} onChangeText={(value) => { setAuthorizationCode(value); setError(''); }}
              style={[styles.input, styles.multilineInput]} />
            {error ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
            <Pressable accessibilityRole="button" accessibilityState={{ disabled: isLoading, busy: isLoading }} disabled={isLoading}
              onPress={submit} style={({ pressed }) => [styles.button, (pressed || isLoading) && styles.pressed]}>
              <Text style={styles.buttonText}>{isLoading ? 'Logging in…' : 'Log in'}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
