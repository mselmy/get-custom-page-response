import * as React from "react";

export interface BridgeProps {
  payloadJson?: string | null;
  sendSignal?: number | null;
  targetOrigin?: string | null;
  debug?: boolean | null;
}

/**
 * Bridge Component - Handles postMessage communication from Canvas to Model-driven app
 *
 * Watches for changes to sendSignal and posts the payload to the parent window.
 * Invisible by default; shows debug panel when debug=true.
 */
export const Bridge: React.FC<BridgeProps> = (props) => {
  const { payloadJson, sendSignal, targetOrigin, debug } = props;
  const lastSignalRef = React.useRef<number | null | undefined>(sendSignal);
  const [lastStatus, setLastStatus] = React.useState<string>("Idle");

  React.useEffect(() => {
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
          payload = payloadJson;
          parseError = true;
          if (debug) {
            console.warn("[Bridge] JSON parse failed, sending as string:", e);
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

    const targetWin = window.parent || window;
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
        setLastStatus(`✗ Error: ${e}`);
        console.error("[Bridge] postMessage failed:", e);
      }
    }
  }, [sendSignal, payloadJson, targetOrigin, debug]);

  if (!debug) {
    return null;
  }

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
