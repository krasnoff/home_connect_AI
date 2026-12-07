import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: '#f1f5f9' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 440, alignSelf: 'center', backgroundColor: '#ffffff', borderRadius: 24, padding: 24 },
  brand: { color: '#2563eb', fontSize: 16, fontWeight: '700', marginBottom: 24 },
  title: { color: '#0f172a', fontSize: 30, fontWeight: '700', marginBottom: 8 },
  description: { color: '#475569', fontSize: 16, lineHeight: 24, marginBottom: 24 },
  label: { color: '#0f172a', fontSize: 14, fontWeight: '600', marginBottom: 8 },
  input: { color: '#0f172a', fontSize: 16, minHeight: 50, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 20, backgroundColor: '#f8fafc' },
  multilineInput: { minHeight: 110 },
  error: { color: '#b91c1c', fontSize: 14, lineHeight: 20, marginBottom: 16 },
  button: { backgroundColor: '#2563eb', minHeight: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', padding: 14 },
  buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  pressed: { opacity: 0.8 },
});
