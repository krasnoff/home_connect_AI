import { useCallback, useEffect, useRef, useState } from 'react';

export type ApiMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export class ApiError extends Error {
  constructor(message: string, public readonly status: number, public readonly body: unknown) {
    super(message);
    this.name = 'ApiError';
  }
}

export type ApiResult =
  | { success: true; data: unknown }
  | { success: false; error: Error };

/**
 * Runs only when execute() is called. JSON payloads are serialized automatically;
 * other content types require a preformatted string payload. Use query parameters
 * in the URL for GET/HEAD. Validate the unknown response before using it.
 * A new execution cancels the previous one. Empty responses return null.
 */
export function useApi(
  method: ApiMethod,
  url: string,
  payload?: JsonValue,
  contentType = 'application/json',
) {
  const [data, setData] = useState<unknown>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const activeRequest = useRef<AbortController | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      activeRequest.current?.abort();
      activeRequest.current = null;
    };
  }, []);

  const execute = useCallback(async (): Promise<ApiResult> => {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    const isCurrent = () => mounted.current && activeRequest.current === controller;

    if (isCurrent()) {
      setIsLoading(true);
      setError(null);
      setData(null);
    }

    try {
      if ((method === 'GET' || method === 'HEAD') && payload !== undefined) {
        throw new Error(`${method} requests cannot contain a payload. Use URL query parameters.`);
      }

      const mediaType = contentType.split(';')[0].trim().toLowerCase();
      const isJson = mediaType === 'application/json' || mediaType.endsWith('+json');
      if (payload !== undefined && !isJson && typeof payload !== 'string') {
        throw new Error('Non-JSON content types require a preformatted string payload.');
      }

      const response = await fetch(url, {
        method,
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'Content-Type': contentType,
        },
        body: payload === undefined ? undefined : isJson ? JSON.stringify(payload) : String(payload),
      });
      const text = await response.text();
      let body: unknown = text || null;
      if (text) {
        try {
          body = JSON.parse(text);
        } catch {
          // Preserve text responses, including server error messages.
        }
      }
      if (!response.ok) {
        throw new ApiError(`Request failed with status ${response.status}`, response.status, body);
      }
      controller.signal.throwIfAborted();
      if (isCurrent()) setData(body);
      return { success: true, data: body };
    } catch (cause) {
      const requestError = cause instanceof Error ? cause : new Error(String(cause));
      if (isCurrent() && !controller.signal.aborted) setError(requestError);
      return { success: false, error: requestError };
    } finally {
      if (isCurrent()) {
        activeRequest.current = null;
        setIsLoading(false);
      }
    }
  }, [method, url, payload, contentType]);

  const cancel = useCallback(() => {
    activeRequest.current?.abort();
    activeRequest.current = null;
    if (mounted.current) setIsLoading(false);
  }, []);

  return { data, error, isLoading, execute, cancel };
}
