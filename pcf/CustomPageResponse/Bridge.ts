import * as React from "react";

export interface BridgeProps {
  payloadJson?: string | null;
  sendSignal?: number | null;
  targetOrigin?: string | null;
  debug?: boolean | null;
}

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
    let parseError = false;

    if (payloadJson) {
      const trimmed = payloadJson.trim();
      if (trimmed) {
        try {
          payload = JSON.parse(trimmed);
        } catch (e) {
          // keep as raw string if not valid JSON
          payload = payloadJson;
          parseError = true;
          if (debug) {
            console.warn(
              "[Bridge] JSON parse failed, sending as raw string:",
              e
            );
          }
        }
      }
    }

    const message = {
      source: "PowerDialog.CustomPageResponse",
      type: "CUSTOM_PAGE_RESPONSE",
      version: "1.0.0",
      payload,
      ...(parseError && debug ? { parseError: true } : {}),
    };

    // Use parent (dialog host) if available, fallback to current window
    const targetWin = window.parent || window;

    // SECURITY FIX: Default to same-origin instead of wildcard
    const safeOrigin =
      targetOrigin && targetOrigin.trim() !== ""
        ? targetOrigin
        : window.location.origin;

    try {
      targetWin.postMessage(message, safeOrigin);
      if (debug) {
        setLastStatus(
          `✓ Sent at ${new Date().toISOString()} (signal: ${sendSignal})`
        );
      }
    } catch (e) {
      if (debug) {
        setLastStatus(`✗ Error sending message: ${e}`);
        console.error("[Bridge] postMessage failed:", e);
      }
    }

    // Cleanup function (best practice for effects)
    return () => {
      // No async operations to cancel in this effect, but included for future-proofing
    };
  }, [sendSignal, payloadJson, targetOrigin, debug]);

  // Invisible by default
  if (!debug) {
    return null;
  }

  // Compact debug panel when debug = true
  return React.createElement(
    "div",
    {
      style: {
        fontFamily: "Segoe UI, Arial, sans-serif",
        fontSize: "10px",
        padding: "8px",
        border: "1px solid #0078d4",
        borderRadius: "4px",
        background: "#f3f2f1",
        maxWidth: "400px",
        wordBreak: "break-word",
        boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
      },
    },
    React.createElement("strong", null, "🔗 PowerDialog Bridge"),
    React.createElement("br"),
    `Status: ${lastStatus}`
  );
};
