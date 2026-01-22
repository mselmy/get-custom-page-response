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
   * Important: Because the platform only supports passing entityName and recordId
   * via Xrm.Navigation.navigateTo for custom pages, this function will NOT attempt
   * to pass arbitrary parameters through navigateTo. Instead, the PCF inside the
   * Custom Page will send the response back using window.postMessage and this
   * listener will receive it.
   *
   * options:
   *  - formContext: optional, current formContext (primaryControl) — used to derive entityName/recordId
   *  - customPageName: logical name of the Custom Page (required)
   *  - title: dialog title (optional)
   *  - entityName: optional override for entityName (string)
   *  - recordId: optional override for recordId (string GUID)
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
      name: options.customPageName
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
      title: options.title || "Custom Page"
    };

    var disposed = false;

    // Handler for incoming messages from the custom page / PCF
    var handler = function (event) {
      try {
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

        var payload = msg.payload;

        // Save globally for convenience and debugging
        window.PowerDialog_LastResponse = {
          payload: payload,
          receivedAt: new Date().toISOString(),
          origin: event.origin
        };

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
        removeMessageListener(handler);
        disposed = true;
      } catch (e) {
        console.error("[PowerDialog] error in message handler:", e);
      }
    };

    // Attach listener BEFORE opening dialog to avoid race conditions
    addMessageListener(handler);

    // Open the custom page
    try {
      console.log("[PowerDialog] Opening custom page", pageInput, navigationOptions);
      Xrm.Navigation.navigateTo(pageInput, navigationOptions).then(
        function () {
          // User closed the dialog (without or after sending response).
          // Ensure listener is cleaned up.
          try {
            removeMessageListener(handler);
          } catch (e) {
            /* ignore */
          }
        },
        function (error) {
          // navigateTo rejected — clean up and surface error
          try {
            removeMessageListener(handler);
          } catch (e) {
            /* ignore */
          }
          console.error("[PowerDialog] navigateTo failed:", error);
        }
      );
    } catch (err) {
      try {
        removeMessageListener(handler);
      } catch (e) {
        /* ignore */
      }
      console.error("[PowerDialog] navigateTo threw:", err);
    }

    // Return a small handle so callers can optionally cancel listening
    return {
      dispose: function () {
        if (!disposed) {
          try {
            removeMessageListener(handler);
          } catch (e) {
            /* ignore */
          }
          disposed = true;
        }
      },
      get isDisposed() {
        return disposed;
      }
    };
  }

  /**
   * Convenience wrapper intended for ribbon/button usage.
   * Accepts the primaryControl and opens the page using the current record context.
   */
  function openDialogFromRibbon(primaryControl) {
    openDialog({
      formContext: primaryControl,
      customPageName: "selmy_returnresponse_073c8", // => consumers replace this
      title: "Custom Page Dialog"
      // Recommended for production security:
      // targetOrigin: window.location.origin,
      // onResponse: function (payload) { console.log("PowerDialog.CustomPageResponse payload:", payload); }
    });
  }

  // Public API
  return {
    openDialog: openDialog,
    openDialogFromRibbon: openDialogFromRibbon
  };
})();
