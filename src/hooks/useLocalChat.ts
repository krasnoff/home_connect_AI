import { useEffect, useRef, useState } from 'react';
import { useHomeAppliances } from '@/context/homeAppliances';
import { useModelDownload } from '@/hooks/useModelDownload';
import { liteRtLm, runtimeUnavailable } from '@/services/liteRtLm';

export type ChatMessage = { id: string; role: 'user' | 'assistant'; text: string };

export function useLocalChat() {
  const model = useModelDownload();
  const { getHomeAppliances } = useHomeAppliances();
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [generating, setGenerating] = useState(false);
  const session = useRef<string | null>(null);
  const busy = useRef(false);
  const revision = useRef(0);

  useEffect(() => {
    let active = true;
    let ownedSession: string | null = null;
    const runtime = liteRtLm;
    revision.current += 1;

    if (runtime && model.localUri && !model.error) {
      void runtime.initialize(model.localUri).then((id) => {
        ownedSession = id;
        if (!active) {
          void runtime.dispose(id).catch(() => {});
          return;
        }
        session.current = id;
        setStatus('ready');
      }).catch((cause: unknown) => {
        if (active) {
          setStatus('error');
          setError(cause instanceof Error ? cause.message : 'Could not load FunctionGemma. Please retry.');
        }
      });
    }
    return () => {
      active = false;
      revision.current += 1;
      session.current = null;
      if (runtime && ownedSession) void runtime.dispose(ownedSession).catch(() => {});
    };
  }, [model.localUri, model.error, attempt]);

  async function send(text: string) {
    const prompt = text.trim();
    const id = session.current;
    const runtime = liteRtLm;
    if (!prompt || !id || !runtime || busy.current || status !== 'ready') return false;
    busy.current = true;
    setGenerating(true);
    setError('');
    const version = revision.current;
    const messageId = `${version}-${Date.now()}`;
    setMessages((items) => [...items, { id: messageId, role: 'user', text: prompt }]);
    try {
      let response = await runtime.sendMessage(id, prompt);
      for (let round = 0; response.toolCalls.length > 0; round += 1) {
        if (version !== revision.current) return true;
        if (round >= 3) throw new Error('The model requested too many tools. Start a new chat to retry.');
        const results = [];
        for (const call of response.toolCalls) {
          if (call.name !== 'getHomeAppliances' || Object.keys(call.arguments).length > 0) {
            results.push({ name: call.name, response: { error: 'Unsupported tool or arguments.' } });
            continue;
          }
          try {
            if (__DEV__) console.info('[chat] Calling getHomeAppliances for this request.');
            results.push({ name: call.name, response: await getHomeAppliances() });
            if (__DEV__) console.info('[chat] getHomeAppliances fetched fresh data successfully.');
          } catch (cause: unknown) {
            results.push({ name: call.name, response: { error: cause instanceof Error ? cause.message : 'Could not retrieve appliances.' } });
          }
        }
        if (version !== revision.current) return true;
        response = await runtime.sendToolResults(id, JSON.stringify(results));
      }
      if (version === revision.current) {
        setMessages((items) => [...items, {
          id: `${messageId}-reply`, role: 'assistant', text: response.text.trim() || 'The model returned an empty response.',
        }]);
      }
    } catch (cause: unknown) {
      if (version === revision.current) {
        setError(cause instanceof Error ? cause.message : 'Generation failed. Start a new chat to retry.');
        // History may have changed in native code; reset before accepting another turn.
        setStatus('error');
      }
    } finally {
      if (version === revision.current) {
        busy.current = false;
        setGenerating(false);
      }
    }
    return true;
  }

  function reset() {
    if (busy.current) return;
    session.current = null;
    setStatus('loading');
    setError('');
    setMessages([]);
    if (model.error) model.retry();
    setAttempt((value) => value + 1);
  }

  return {
    messages,
    status: !liteRtLm || model.error ? 'error' as const : status,
    error: !liteRtLm ? runtimeUnavailable : model.error || error,
    generating, send, reset, supported: liteRtLm !== null,
  };
}
