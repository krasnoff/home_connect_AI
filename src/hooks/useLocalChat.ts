import { useEffect, useRef, useState } from 'react';
import { useHomeAppliances } from '@/context/homeAppliances';
import { useModelDownload } from '@/hooks/useModelDownload';
import { isStatusKey } from '@/services/applianceStatus';
import { liteRtLm, runtimeUnavailable } from '@/services/liteRtLm';

export type ChatMessage = { id: string; role: 'user' | 'assistant'; text: string };

export function useLocalChat() {
  const model = useModelDownload();
  const { getHomeAppliances, getApplianceStatus, getApplianceStatuses, getAppliancePrograms, getApplianceProgram } = useHomeAppliances();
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
          const { name, arguments: args } = call;
          const { haId, state, programId } = args;
          const count = Object.keys(args).length;
          try {
            if (name === 'getHomeAppliances' && count === 0) {
              results.push({ name, response: await getHomeAppliances() });
            } else if (name === 'getAppliancePrograms' && count === 1 && typeof haId === 'string' && haId.trim()) {
              results.push({ name, response: { haId, programs: await getAppliancePrograms(haId) } });
            } else if (name === 'getApplianceProgram' && count === 2 &&
              typeof haId === 'string' && haId.trim() && typeof programId === 'string' && programId.trim()) {
              results.push({ name, response: { haId, program: await getApplianceProgram(haId, programId) } });
            } else if (name === 'getApplianceStatuses' && count === 1 && typeof haId === 'string' && haId.trim()) {
              results.push({ name, response: { haId, status: await getApplianceStatuses(haId) } });
            } else if (name === 'getApplianceStatus' && count === 2 &&
              typeof haId === 'string' && haId.trim() && isStatusKey(state)) {
              const value = await getApplianceStatus(haId, state);
              results.push({ name, response: { haId, state, value } });
            } else {
              results.push({ name, response: { error: 'Unsupported tool or arguments.' } });
              continue;
            }
            if (__DEV__) console.info(`[chat] ${name} fetched fresh data successfully.`);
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
