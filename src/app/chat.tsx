import { useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/context/auth';
import { useLocalChat, type ChatMessage } from '@/hooks/useLocalChat';
import { styles } from '@/styles/chat';

export default function ChatScreen() {
  const { logout } = useAuth();
  const chat = useLocalChat();
  const [draft, setDraft] = useState('');
  const list = useRef<FlatList<ChatMessage>>(null);
  const canSend = chat.status === 'ready' && !chat.generating && !!draft.trim();

  function send() {
    if (!canSend) return;
    const text = draft;
    setDraft('');
    void chat.send(text);
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.header}>
          <View style={styles.heading}>
            <Text style={styles.brand}>HomeConnectAI</Text>
            <Text accessibilityRole="header" style={styles.title}>Chat</Text>
          </View>
          <Pressable accessibilityRole="button" disabled={chat.generating || chat.status === 'loading' || !chat.supported}
            accessibilityState={{ disabled: chat.generating || chat.status === 'loading' || !chat.supported }}
            onPress={() => { setDraft(''); chat.reset(); }} style={styles.textButton}>
            <Text style={styles.link}>New chat</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={logout} style={styles.textButton}>
            <Text style={styles.link}>Log out</Text>
          </Pressable>
        </View>
        <View style={styles.status}>
          {chat.status === 'loading' ? <ActivityIndicator color="#2563eb" /> : null}
          <Text style={styles.caption} accessibilityLiveRegion="polite">
            {chat.status === 'loading' ? 'Loading FunctionGemma…' : chat.status === 'ready' ? 'FunctionGemma · On device' : 'Model unavailable'}
          </Text>
        </View>
        <FlatList ref={list} data={chat.messages} keyExtractor={(item) => item.id}
          style={styles.flex} contentContainerStyle={styles.messages} keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          ListEmptyComponent={<View style={styles.empty}>
            <Text style={styles.emptyTitle}>Talk to FunctionGemma</Text>
            <Text style={styles.description}>Send a message to the model on your device. This mobile-actions model may return structured actions. Actions are displayed here and are not executed.</Text>
          </View>}
          renderItem={({ item }) => <View style={[styles.bubble, item.role === 'user' ? styles.userBubble : styles.assistantBubble]}>
            <Text style={[styles.role, item.role === 'user' && styles.userText]}>{item.role === 'user' ? 'You' : 'FunctionGemma'}</Text>
            <Text selectable style={[styles.message, item.role === 'user' && styles.userText]}>{item.text}</Text>
          </View>}
          ListFooterComponent={chat.generating ? <View style={styles.thinking}>
            <ActivityIndicator color="#2563eb" /><Text accessibilityLiveRegion="polite" style={styles.caption}>Generating response…</Text>
          </View> : undefined} />
        {chat.error ? <View style={styles.errorBox}>
          <Text accessibilityRole="alert" style={styles.error}>{chat.error}</Text>
          {chat.supported ? <Pressable accessibilityRole="button" onPress={chat.reset} style={styles.textButton}>
            <Text style={styles.link}>Reload model and start new chat</Text>
          </Pressable> : null}
        </View> : null}
        <View style={styles.composer}>
          <TextInput accessibilityLabel="Message FunctionGemma" value={draft} onChangeText={setDraft}
            multiline maxLength={2000} editable={chat.status === 'ready' && !chat.generating}
            placeholder="Type a message…" placeholderTextColor="#64748b" style={styles.input} />
          <Pressable accessibilityRole="button" accessibilityLabel="Send message" disabled={!canSend}
            accessibilityState={{ disabled: !canSend, busy: chat.generating }} onPress={send}
            style={({ pressed }) => [styles.send, !canSend && styles.disabled, pressed && styles.pressed]}>
            <Text style={styles.sendText}>Send</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
