import { AlertItem, SystemStatus } from "./api";

export type WSEvent =
  | { type: "hello"; status: SystemStatus }
  | { type: "alert"; alert: AlertItem }
  | { type: "video_status"; fusion: any; scope?: string; alerts_suppressed?: boolean; ts: number }
  | { type: "audio_status"; fusion: any; channel?: string; waveform_bins?: number[]; scope?: string; alerts_suppressed?: boolean; ts: number }
  | { type: "transcript"; text: string; financial: any; ts: number }
  | { type: "monitor"; snapshot: any }
  | { type: "core_event"; event: any }
  | { type: "core_emergency_stop"; monitoring_enabled: boolean; stopped_at: number };

type Listener = (event: WSEvent) => void;

class WebSocketClient {
  private ws: WebSocket | null = null;
  private listeners: Set<Listener> = new Set();
  private reconnectTimer: any = null;
  private isExplicitlyClosed = false;
  private retryCount = 0;

  public isConnected = false;

  connect() {
    this.isExplicitlyClosed = false;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host = window.location.host;
    // When running with vite proxy, /ws will proxy to backend ws port
    const url = `${protocol}//${host}/ws`;

    try {
      this.ws = new WebSocket(url);

      this.ws.onopen = () => {
        this.isConnected = true;
        this.retryCount = 0;
        this.notify({ type: "monitor", snapshot: { wsConnected: true } });
      };

      this.ws.onmessage = (event) => {
        try {
          const data: WSEvent = JSON.parse(event.data);
          this.notify(data);
        } catch (err) {
          console.error("Failed to parse WS payload:", err);
        }
      };

      this.ws.onclose = () => {
        this.isConnected = false;
        this.scheduleReconnect();
      };

      this.ws.onerror = () => {
        this.isConnected = false;
        this.ws?.close();
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.isExplicitlyClosed) return;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    const delay = Math.min(1000 * Math.pow(1.5, this.retryCount), 5000);
    this.retryCount++;
    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, delay);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    if (!this.isConnected && !this.ws) {
      this.connect();
    }
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(event: WSEvent) {
    this.listeners.forEach((fn) => {
      try {
        fn(event);
      } catch (e) {
        console.error("Error in WS subscriber:", e);
      }
    });
  }

  disconnect() {
    this.isExplicitlyClosed = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.isConnected = false;
  }
}

export const wsClient = new WebSocketClient();
