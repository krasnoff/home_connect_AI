import { fetchApplianceProgram, fetchAppliancePrograms, type ApplianceProgram, type ApplianceProgramDetails } from '@/services/appliancePrograms';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { fetchApplianceStatus, fetchApplianceStatuses, type ApplianceStatusEntry, type StatusKey, type StatusValue } from '@/services/applianceStatus';
import { useAuth } from '@/context/auth';
import { isHomeapplianceObj, type HomeapplianceObj } from '@/types/homeAppliances';

type HomeAppliancesContextValue = {
  appliances: HomeapplianceObj | null;
  isLoading: boolean;
  error: string | null;
  getApplianceProgram: (haId: string, programId: string) => Promise<ApplianceProgramDetails>;
  getAppliancePrograms: (haId: string) => Promise<ApplianceProgram[]>;
  getApplianceStatuses: (haId: string) => Promise<ApplianceStatusEntry[]>;
  getApplianceStatus: <K extends StatusKey>(haId: string, key: K) => Promise<StatusValue<K>>;
  getHomeAppliances: () => Promise<HomeapplianceObj>;
};
const HomeAppliancesContext = createContext<HomeAppliancesContextValue | null>(null);

export function HomeAppliancesProvider({ children }: PropsWithChildren) {
  const { tokens } = useAuth();
  // Remount per credential so an old request can never populate a new user's context.
  return <HomeAppliancesSession key={tokens?.access_token ?? ''}>{children}</HomeAppliancesSession>;
}

function HomeAppliancesSession({ children }: PropsWithChildren) {
  const { tokens } = useAuth();
  const [appliances, setAppliances] = useState<HomeapplianceObj | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  const applianceRequests = useRef(new Set<AbortController>());
  useEffect(() => {
    const pending = applianceRequests.current;
    return () => pending.forEach(controller => controller.abort());
  }, []);

  const runApplianceRequest = useCallback(async <T,>(fetchData: (signal: AbortSignal) => Promise<T>) => {
    const controller = new AbortController();
    applianceRequests.current.add(controller);
    try {
      return await fetchData(controller.signal);
    } finally {
      applianceRequests.current.delete(controller);
    }
  }, []);

  const getApplianceStatus = useCallback(<K extends StatusKey,>(haId: string, key: K) =>
    runApplianceRequest(signal => fetchApplianceStatus(haId, key, tokens?.access_token, signal)),
  [runApplianceRequest, tokens]);

  const getApplianceProgram = useCallback((haId: string, programId: string) =>
    runApplianceRequest(signal => fetchApplianceProgram(haId, programId, tokens?.access_token, signal)),
  [runApplianceRequest, tokens]);

  const getAppliancePrograms = useCallback((haId: string) =>
    runApplianceRequest(signal => fetchAppliancePrograms(haId, tokens?.access_token, signal)),
  [runApplianceRequest, tokens]);

  const getApplianceStatuses = useCallback((haId: string) =>
    runApplianceRequest(signal => fetchApplianceStatuses(haId, tokens?.access_token, signal)),
  [runApplianceRequest, tokens]);

  const getHomeAppliances = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setIsLoading(true);
    setError(null);
    try {
      if (!tokens?.access_token) throw new Error('Log in to retrieve your appliances.');
      const baseUrl = process.env.EXPO_PUBLIC_BASE_URL;
      if (!baseUrl) throw new Error('EXPO_PUBLIC_BASE_URL is not configured.');
      const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/homeappliances`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${tokens.access_token}`, Accept: 'application/vnd.bsh.sdk.v1+json' },
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`Could not retrieve appliances (HTTP ${response.status}).`);
      const body: unknown = await response.json();
      if (!isHomeapplianceObj(body)) throw new Error('The appliance response has an invalid structure.');
      controller.signal.throwIfAborted();
      setAppliances(body);
      return body;
    } catch (cause: unknown) {
      const failure = cause instanceof Error ? cause : new Error('Could not retrieve appliances.');
      if (!controller.signal.aborted) setError(failure.message);
      throw failure;
    } finally {
      if (request.current === controller && !controller.signal.aborted) {
        request.current = null;
        setIsLoading(false);
      }
    }
  }, [tokens]);

  return <HomeAppliancesContext.Provider value={{ appliances, isLoading, error, getHomeAppliances, getApplianceStatus, getApplianceStatuses, getAppliancePrograms, getApplianceProgram }}>{children}</HomeAppliancesContext.Provider>;
}

export function useHomeAppliances() {
  const context = useContext(HomeAppliancesContext);
  if (!context) throw new Error('useHomeAppliances requires HomeAppliancesProvider');
  return context;
}
