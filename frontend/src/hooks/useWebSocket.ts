import { useCallback, useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import type { WsBroadcastEvent } from '../types/models';

export interface UseWebSocketReturn {
  sendMessage: (message: unknown) => boolean;
  ws: RefObject<WebSocket | null>;
}

const useWebSocket = <TMessage = WsBroadcastEvent>(
  url: string | null | undefined,
  onMessage?: (data: TMessage) => void,
  onOpen?: (event: Event) => Record<string, unknown> | null | undefined | void,
  onClose?: (event: CloseEvent) => void,
  onError?: (event: Event) => void
): UseWebSocketReturn => {
  const ws = useRef<WebSocket | null>(null);
  const reconnectAttempts = useRef<number>(0);
  const maxReconnectAttempts = 5;
  const reconnectTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intentionalClose = useRef<boolean>(false);

  const onMessageRef = useRef(onMessage);
  const onOpenRef = useRef(onOpen);
  const onCloseRef = useRef(onClose);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onMessageRef.current = onMessage;
    onOpenRef.current = onOpen;
    onCloseRef.current = onClose;
    onErrorRef.current = onError;
  }, [onMessage, onOpen, onClose, onError]);

  useEffect(() => {
    if (!url) return undefined;
    intentionalClose.current = false;

    const connect = (): void => {
      if (ws.current) {
        ws.current.onopen = null;
        ws.current.onmessage = null;
        ws.current.onclose = null;
        ws.current.onerror = null;
        ws.current.close(1000, 'Reconnecting');
      }

      const socket = new WebSocket(url);
      ws.current = socket;

      socket.onopen = (event: Event) => {
        reconnectAttempts.current = 0;
        if (typeof onOpenRef.current === 'function') {
          const maybePayload = onOpenRef.current(event);
          if (maybePayload && typeof maybePayload === 'object' && socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify(maybePayload));
          }
        }
      };

      socket.onmessage = (event: MessageEvent<unknown>) => {
        if (typeof onMessageRef.current !== 'function') return;
        try {
          const parsed = JSON.parse(String(event.data)) as TMessage;
          onMessageRef.current(parsed);
        } catch (err: unknown) {
          console.error('[WebSocket] Failed to parse message:', err);
        }
      };

      socket.onclose = (event: CloseEvent) => {
        if (typeof onCloseRef.current === 'function') {
          onCloseRef.current(event);
        }
        if (
          !intentionalClose.current &&
          event.code !== 1000 &&
          event.code !== 4003 &&
          reconnectAttempts.current < maxReconnectAttempts
        ) {
          reconnectAttempts.current += 1;
          const delay = Math.min(1000 * Math.pow(2, reconnectAttempts.current), 30000);
          reconnectTimeout.current = setTimeout(connect, delay);
        }
      };

      socket.onerror = (error: Event) => {
        console.error('[WebSocket] Error:', error);
        if (typeof onErrorRef.current === 'function') {
          onErrorRef.current(error);
        }
      };
    };

    connect();

    return () => {
      intentionalClose.current = true;
      if (reconnectTimeout.current) {
        clearTimeout(reconnectTimeout.current);
      }
      if (ws.current) {
        ws.current.onopen = null;
        ws.current.onmessage = null;
        ws.current.onclose = null;
        ws.current.onerror = null;
        ws.current.close(1000, 'Component unmounted');
        ws.current = null;
      }
    };
  }, [url]);

  const sendMessage = useCallback((message: unknown): boolean => {
    if (ws.current && ws.current.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify(message));
      return true;
    }
    return false;
  }, []);

  return { sendMessage, ws };
};

export default useWebSocket;
