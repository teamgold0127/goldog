"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

type LogEntry = {
  id?: string;
  timestamp: string;
  message: string;
  labels?: Record<string, string>;
};

export function LogsViewer({ projectId }: { projectId: string }) {
  const [lines, setLines] = useState<LogEntry[]>([]);
  const [streaming, setStreaming] = useState(true);
  const [connected, setConnected] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!streaming) return;
    const url = `/api/projects/${projectId}/logs`;
    const source = new EventSource(url);

    source.addEventListener("ready", () => setConnected(true));
    source.addEventListener("log", (e) => {
      try {
        const entry = JSON.parse((e as MessageEvent).data) as LogEntry;
        setLines((prev) => {
          const next = [...prev, entry];
          return next.length > 500 ? next.slice(-500) : next;
        });
      } catch {}
    });
    source.addEventListener("error", () => {});

    source.onerror = () => {
      setConnected(false);
    };

    return () => {
      source.close();
      setConnected(false);
    };
  }, [projectId, streaming]);

  useEffect(() => {
    if (autoScroll) bottomRef.current?.scrollIntoView({ block: "end" });
  }, [lines.length, autoScroll]);

  return (
    <div className="rounded-lg border bg-black/60 text-xs font-mono">
      <div className="flex items-center justify-between border-b border-border/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              connected ? "bg-emerald-400" : "bg-muted-foreground/40"
            }`}
          />
          <span className="text-muted-foreground">
            {connected ? "Live" : streaming ? "Connecting…" : "Paused"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1 text-muted-foreground">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
              className="h-3 w-3"
            />
            Auto-scroll
          </label>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setStreaming((v) => !v)}
          >
            {streaming ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {streaming ? "Pause" : "Resume"}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setLines([])}>
            <Trash2 className="h-3 w-3" /> Clear
          </Button>
        </div>
      </div>
      <div className="h-[420px] overflow-auto px-3 py-2">
        {lines.length === 0 ? (
          <div className="text-muted-foreground">
            {streaming ? "Waiting for logs…" : "No logs. Resume to reconnect."}
          </div>
        ) : (
          lines.map((log, i) => (
            <div key={log.id ?? `${log.timestamp}-${i}`} className="whitespace-pre-wrap">
              <span className="text-muted-foreground">
                {new Date(log.timestamp).toLocaleTimeString()}
              </span>{" "}
              {log.message}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
