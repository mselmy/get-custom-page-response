import * as React from "react";

export interface BridgeProps {
  payloadJson?: string | null;
  sendSignal?: number | null;
  targetOrigin?: string | null;
  debug?: boolean | null;
}

/**
 * Invisible (or nearly invisible) bridge:
 * - Watches sendSignal
 * - When sendSignal changes, posts a message to the parent window
 *
 * Note: This version intentionally does NOT include a correlationId in the message.
 * The listener will accept the first valid message it receives (source/type).
 */
export const Bridge: React.FC<BridgeProps> = (props) => {
  const { payloadJson, sendSignal, targetOrigin, debug } = props;

  const lastSignalRef = React.useRef<number | null | undefined>(sendSignal);
  const [lastStatus, setLastStatus] = React.useState<string>("Idle");

  React.useEffect(() => {
    // Ignore first render or unchanged signal
    if (sendSignal == null || sendSignal === lastSignalRef.current) {
      return;
    }

    lastSignalRef.current = sendSignal;

    let payload: unknown = payloadJson ?? "";
    if (payloadJson) {
      const trimmed = payloadJson.trim();
      if (trimmed) {
        try {
          payload = JSON.parse(trimmed);
        } catch {
          // keep as raw string if not valid JSON
          payload = payloadJson;
        }
      }
    }

    const message = {
      source: "PowerDialog.CustomPageResponse",
      type: "CUSTOM_PAGE_RESPONSE",
      payload
    };

    // Use parent (dialog host) if available, fallback to current window
    const targetWin = window.parent || window;

    try {
      targetWin.postMessage(message, targetOrigin || "*");
      setLastStatus(`Sent at ${new Date().toISOString()} (signal: ${sendSignal})`);
    } catch (e) {
      setLastStatus("Error sending message");
      // console.error("postMessage failed", e);
    }
  }, [sendSignal, payloadJson, targetOrigin]);

  // Invisible by default
  if (!debug) {
    return null;
  }

  // Tiny debug panel when debug = true
  return React.createElement(
    "div",
    {
      style: {
        fontFamily: "Segoe UI, Arial, sans-serif",
        fontSize: "10px",
        padding: "6px",
        border: "1px solid #ccc",
        borderRadius: "4px",
        background: "#f9f9f9",
        maxWidth: "320px",
        wordBreak: "break-word"
      }
    },
    `PowerDialog bridge – ${lastStatus}`
  );
};
