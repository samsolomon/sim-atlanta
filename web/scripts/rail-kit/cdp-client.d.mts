export function connect(ws: WebSocket, onEvent?: (message: any) => void, timeout?: number): Promise<{
  send(method: string, params?: object, sessionId?: string): Promise<any>;
  readonly lost?: Error;
  close(): void;
}>;
