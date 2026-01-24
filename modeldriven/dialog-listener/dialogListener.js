var PowerDialog = PowerDialog || {};
PowerDialog.CustomPageResponse = (function () {
  "use strict";

  /**
   * In model-driven apps, command bar code often runs in a form iframe,
   * while dialogs are hosted by the app shell (parent window).
   * To reliably receive postMessage from a Custom Page dialog, we attach
   * the listener to multiple likely windows (current + parent + parent.parent).
   */

  function getListenerWindows() {
    var wins = [window];

    // parent
    try {
      if (window.parent && window.parent !== window) {
        wins.push(window.parent);
      }
    } catch (e) {
      /* ignore */
    }

    // parent.parent (best-effort, without directly using window.top)
    try {
      var p = window.parent;
      if (p && p.parent && p.parent !== p && p.parent !== window) {
        wins.push(p.parent);
      }
    } catch (e) {
      /* ignore */
    }

    // de-dupe (by reference)
    var unique = [];
    for (var i = 0; i < wins.length; i++) {
      var exists = false;
      for (var j = 0; j < unique.length; j++) {
        if (unique[j] === wins[i]) {
          exists = true;
          break;
        }
      }
      if (!exists) unique.push(wins[i]);
    }
    return unique;
  }

  function addMessageListener(handler) {
    getListenerWindows().forEach(function (w) {
      try {
        w.addEventListener("message", handler);
      } catch (e) {
        /* ignore */
      }
    });
  }

  function removeMessageListener(handler) {
    getListenerWindows().forEach(function (w) {
      try {
        w.removeEventListener("message", handler);
      } catch (e) {
        /* ignore */
      }
    });
  }

  /**
   * Open a Custom Page dialog and listen for the response (via postMessage).
   *
   * Enhanced with sessionStorage support for passing custom data to the Custom Page.
   *
   * Important: Because the platform only supports passing entityName and recordId
   * via Xrm.Navigation.navigateTo for custom pages, this function uses sessionStorage
   * to pass arbitrary custom data to the Custom Page.
   *
   * options:
   *  - formContext: optional, current formContext (primaryControl) — used to derive entityName/recordId
   *  - customPageName: logical name of the Custom Page (required)
   *  - title: dialog title (optional)
   *  - entityName: optional override for entityName (string)
   *  - recordId: optional override for recordId (string GUID)
   *  - customData: optional object with arbitrary data to pass to Custom Page (NEW)
   *  - correlationId: optional unique ID for this dialog session (recommended for multi-dialog scenarios)
   *  - targetOrigin: optional string origin to validate incoming postMessage events (recommended)
   *  - onResponse: function(payload, meta) callback when response arrives (optional)
   *
   * Returns: a small object with { disposed: boolean } so caller can optionally cancel listening.
   */
  function openDialog(options) {
    if (!options || !options.customPageName) {
      throw new Error(
        "customPageName is required in PowerDialog.CustomPageResponse.openDialog"
      );
    }

    // NEW: Store custom data in sessionStorage for the Custom Page to read
    var storageKey = null;
    if (options.customData) {
      storageKey =
        "PowerDialog_CustomPageData_" + (options.correlationId || Date.now());
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(options.customData));
        sessionStorage.setItem("PowerDialog_CurrentKey", storageKey);
      } catch (e) {
        console.warn("[PowerDialog] Failed to write to sessionStorage:", e);
      }
    }

    // Build the pageInput using only supported fields (entityName, recordId)
    var entityName =
      options.entityName ||
      (options.formContext &&
      options.formContext.data &&
      options.formContext.data.entity
        ? options.formContext.data.entity.getEntityName()
        : null);

    var recordId =
      options.recordId ||
      (options.formContext &&
      options.formContext.data &&
      options.formContext.data.entity
        ? options.formContext.data.entity.getId()
        : null);

    // Navigation input: only include entityName and recordId when available
    var pageInput = {
      pageType: "custom",
      name: options.customPageName,
    };

    if (entityName) {
      pageInput.entityName = entityName;
    }
    if (recordId) {
      pageInput.recordId = recordId;
    }

    var navigationOptions = {
      target: 2, // dialog
      position: 1,
      width: { value: 80, unit: "%" },
      height: { value: 80, unit: "%" },
      title: options.title || "Custom Page",
    };

    var disposed = false;
    var handledEventSignature = null; // NEW: track handled events to prevent duplicates

    // Cache listener windows at invocation time (prevents cleanup mismatches)
    var listenerWindows = getListenerWindows();

    // Handler for incoming messages from the custom page / PCF
    var handler = function (event) {
      try {
        // NEW: Deduplicate by event timestamp + message fingerprint
        var eventSig = event.timeStamp + "|" + JSON.stringify(event.data);
        if (eventSig === handledEventSignature) {
          // Already processed this exact message
          return;
        }

        // Helpful while debugging: uncomment to see all incoming messages
        // console.log("[PowerDialog] message received (raw):", event.origin, event.data);

        // If caller provided a targetOrigin to tighten security, enforce it
        if (options.targetOrigin && event.origin !== options.targetOrigin) {
          // Not the origin we expect - ignore
          // console.warn("[PowerDialog] Ignoring message due to origin mismatch:", event.origin);
          return;
        }

        var msg = event.data;
        if (!msg || typeof msg !== "object") {
          // Not an object payload (ignore)
          return;
        }

        // Validate the message contract produced by the PCF
        // The PCF's source/type should match exactly (case sensitive)
        if (msg.source !== "PowerDialog.CustomPageResponse") return;
        if (msg.type !== "CUSTOM_PAGE_RESPONSE") return;

        // NEW: Validate message schema version (warn if mismatch)
        if (msg.version && msg.version !== "1.0.0") {
          console.warn(
            "[PowerDialog] Message version mismatch. Expected 1.0.0, got",
            msg.version
          );
          // Optionally return here to reject incompatible versions
        }

        // Mark as handled BEFORE callback to prevent re-entry
        handledEventSignature = eventSig;

        var payload = msg.payload;

        // Save globally for convenience and debugging
        window.PowerDialog_LastResponse = {
          payload: payload,
          receivedAt: new Date().toISOString(),
          origin: event.origin,
        };

        // NEW: Clean up sessionStorage after receiving response
        if (storageKey) {
          try {
            sessionStorage.removeItem(storageKey);
            sessionStorage.removeItem("PowerDialog_CurrentKey");
          } catch (e) {
            /* ignore */
          }
        }

        // Call consumer callback if provided
        if (typeof options.onResponse === "function") {
          try {
            options.onResponse(payload, { event: event });
          } catch (cbError) {
            console.error("[PowerDialog] onResponse callback threw:", cbError);
          }
        } else {
          console.log("[PowerDialog] received payload:", payload);
        }

        // Clean up listener after first valid response
        cleanup();
      } catch (e) {
        console.error("[PowerDialog] error in message handler:", e);
      }
    };

    // Cleanup function to remove listeners and sessionStorage
    function cleanup() {
      if (!disposed) {
        listenerWindows.forEach(function (w) {
          try {
            w.removeEventListener("message", handler);
          } catch (e) {
            /* ignore */
          }
        });
        // Clean up sessionStorage if dialog closed without response
        if (storageKey) {
          try {
            sessionStorage.removeItem(storageKey);
            sessionStorage.removeItem("PowerDialog_CurrentKey");
          } catch (e) {
            /* ignore */
          }
        }
        disposed = true;
      }
    }

    // Attach listener BEFORE opening dialog to avoid race conditions
    listenerWindows.forEach(function (w) {
      try {
        w.addEventListener("message", handler);
      } catch (e) {
        /* ignore */
      }
    });

    // Open the custom page
    try {
      console.log(
        "[PowerDialog] Opening custom page",
        pageInput,
        navigationOptions
      );
      Xrm.Navigation.navigateTo(pageInput, navigationOptions).then(
        function () {
          // User closed the dialog (without or after sending response).
          // Ensure listener is cleaned up.
          cleanup();
        },
        function (error) {
          // navigateTo rejected — clean up and surface error
          cleanup();
          console.error("[PowerDialog] navigateTo failed:", error);
        }
      );
    } catch (err) {
      cleanup();
      console.error("[PowerDialog] navigateTo threw:", err);
    }

    // Return a small handle so callers can optionally cancel listening
    return {
      dispose: cleanup,
      get isDisposed() {
        return disposed;
      },
    };
  }

  /**
   * Convenience wrapper intended for ribbon/button usage.
   * Accepts the primaryControl and opens the page using the current record context.
   *
   * EXAMPLE: Demonstrates how to pass custom data to the Custom Page.
   */
  function openDialogFromRibbon(primaryControl) {
    openDialog({
      formContext: primaryControl,
      customPageName: "selmy_returnresponse_073c8", // => consumers replace this
      title: "Custom Page Dialog",
      // NEW: Pass custom data to the Custom Page via sessionStorage
      customData: {
        mode: "example",
        timestamp: new Date().toISOString(),
        userId: Xrm.Utility.getGlobalContext().userSettings.userId,
      },
      // Recommended for production security:
      targetOrigin: window.location.origin,
      onResponse: function (payload) {
        Xrm.Navigation.openAlertDialog({
          text: "Received from Custom Page: " + JSON.stringify(payload),
        });
      },
    });
  }

  // Public API
  return {
    openDialog: openDialog,
    openDialogFromRibbon: openDialogFromRibbon,
  };
})();
