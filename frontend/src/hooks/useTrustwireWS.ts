import { useEffect, useState, useCallback, useRef } from "react";
import { AlertItem, SystemStatus, fetchStatus, fetchAlerts } from "../services/api";
import { wsClient, WSEvent } from "../services/websocket";

export function useTrustwireWS() {
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [transcripts, setTranscripts] = useState<Array<{ text: string; financial: any; ts: number }>>([]);
  const [videoFusion, setVideoFusion] = useState<any>(null);
  const [audioFusion, setAudioFusion] = useState<any>(null);
  const [waveformBins, setWaveformBins] = useState<number[]>([]);
  const [audioChannel, setAudioChannel] = useState<string>("loopback");
  const [coreEvents, setCoreEvents] = useState<any[]>([]);
  const [activeAlertToast, setActiveAlertToast] = useState<AlertItem | null>(null);

  const audioChimeRef = useRef<HTMLAudioElement | null>(null);

  const refresh = useCallback(async () => {
    try {
      const s = await fetchStatus();
      setStatus(s);
      setIsConnected(true);
    } catch {
      setIsConnected(false);
    }
  }, []);

  useEffect(() => {
    // Initial fetch
    refresh();
    fetchAlerts(50).then(setAlerts).catch(() => {});

    // Polling interval for OS CPU/RAM telemetry
    const interval = setInterval(refresh, 4000);

    // WebSocket subscription
    const unsubscribe = wsClient.subscribe((event: WSEvent) => {
      setIsConnected(true);
      if (event.type === "hello") {
        setStatus(event.status);
      } else if (event.type === "alert") {
        setAlerts((prev) => [event.alert, ...prev.slice(0, 99)]);
        setActiveAlertToast(event.alert);
      } else if (event.type === "video_status") {
        setVideoFusion(event.fusion);
        setStatus((prev) => prev ? {
          ...prev,
          live_status: { ...prev.live_status, video: event.fusion.label || "active" }
        } : null);
      } else if (event.type === "audio_status") {
        setAudioFusion(event.fusion);
        if (Array.isArray(event.waveform_bins)) {
          setWaveformBins(event.waveform_bins);
        }
        if (event.channel) {
          setAudioChannel(event.channel);
        }
        setStatus((prev) => prev ? {
          ...prev,
          live_status: { ...prev.live_status, audio: event.fusion.label || "active" }
        } : null);
      } else if (event.type === "core_event") {
        setCoreEvents((prev) => [event.event, ...prev.slice(0, 49)]);
      } else if (event.type === "core_emergency_stop") {
        refresh();
      } else if (event.type === "transcript") {
        if (event.text) {
          setTranscripts((prev) => [
            { text: event.text, financial: event.financial, ts: event.ts },
            ...prev.slice(0, 49),
          ]);
        }
      } else if (event.type === "monitor") {
        refresh();
      }
    });

    return () => {
      clearInterval(interval);
      unsubscribe();
    };
  }, [refresh]);

  const dismissToast = () => setActiveAlertToast(null);

  return {
    status,
    alerts,
    transcripts,
    videoFusion,
    audioFusion,
    waveformBins,
    audioChannel,
    coreEvents,
    isConnected,
    activeAlertToast,
    dismissToast,
    refreshStatus: refresh,
  };
}
