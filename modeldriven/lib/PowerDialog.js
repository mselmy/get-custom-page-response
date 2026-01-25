/**
 * PowerDialog - Model-driven App Library
 *
 * Opens Custom Page dialogs and enables bidirectional data exchange:
 * - Sends custom data to Custom Page via sessionStorage
 * - Receives response from Custom Page via postMessage
 *
 * Usage:
 *   PowerDialog.openDialog({
 *     customPageName: "your_custompage_logicalname",  // REQUIRED - Replace with your Custom Page logical name
 *     formContext: primaryControl,                    // OPTIONAL - Form context (returned in onResponse context)
 *     title: "Custom Page Dialog",                     // OPTIONAL - Dialog title
 *     customData: { ... },                            // OPTIONAL - Data to pass to Custom Page
 *     onResponse: function(payload, context) { ... } // OPTIONAL - Callback with payload and context
 *       // context includes: formContext, entityName, recordId, customData, correlationId, event
 *     targetOrigin: window.location.origin,           // RECOMMENDED - For security
 *     entityName: "account",                           // OPTIONAL - Override entity name
 *     recordId: "00000000-0000-0000-0000-000000000000", // OPTIONAL - Override record ID (GUID)
 *     width: 80,                                     // OPTIONAL - Dialog width value
 *     widthUnit: "%",                                // OPTIONAL - "%" or "px"
 *     height: 80,                                    // OPTIONAL - Dialog height value
 *     heightUnit: "%",                               // OPTIONAL - "%" or "px"
 *     position: 1,                                   // OPTIONAL - 1=center, 2=side
 *     target: 2,                                     // OPTIONAL - 1=window, 2=dialog
 *   });
 */

var PowerDialog = PowerDialog || {};
(function (PowerDialog) {
  "use strict";

  /**
   * Gets all relevant windows to attach message listeners.
   * Handles iframe contexts where command bar runs in child frame but dialog opens in parent.
   */
  function getListenerWindows() {
    var wins = [window];

    try {
      if (window.parent && window.parent !== window) {
        wins.push(window.parent);
      }
    } catch (e) {
      /* ignore */
    }

    try {
      var p = window.parent;
      if (p && p.parent && p.parent !== p && p.parent !== window) {
        wins.push(p.parent);
      }
    } catch (e) {
      /* ignore */
    }

    // De-duplicate by reference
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

  /**
   * Opens a Custom Page dialog with bidirectional data exchange.
   *
   * @param {Object} options - Configuration object
   * @param {Object} [options.formContext] - Form context (primaryControl) for entityName/recordId
   * @param {string} options.customPageName - **REQUIRED** Logical name of your Custom Page
   * @param {string} [options.title="Custom Page"] - Dialog title
   * @param {string} [options.entityName] - Override entity name
   * @param {string} [options.recordId] - Override record ID (GUID)
   * @param {Object} [options.customData] - **Custom data to pass to Custom Page** (any JSON object)
   * @param {string} [options.correlationId] - Unique ID for multi-dialog scenarios
   * @param {string} [options.targetOrigin] - **RECOMMENDED** Origin for security (e.g., window.location.origin)
   * @param {Function} [options.onResponse] - Callback when Custom Page responds: function(payload, context) { }
   * @param {Object} [options.onResponse.context.formContext] - The form context if provided
   * @param {string} [options.onResponse.context.entityName] - The entity name
   * @param {string} [options.onResponse.context.recordId] - The record ID
   * @param {Object} [options.onResponse.context.customData] - The original custom data sent
   * @param {string} [options.onResponse.context.correlationId] - The correlation ID
   * @param {MessageEvent} [options.onResponse.context.event] - The raw postMessage event
   * @param {number} [options.width=80] - Dialog width value (default: 80)
   * @param {string} [options.widthUnit="%"] - Dialog width unit: "%" or "px" (default: "%")
   * @param {number} [options.height=80] - Dialog height value (default: 80)
   * @param {string} [options.heightUnit="%"] - Dialog height unit: "%" or "px" (default: "%")
   * @param {number} [options.position=1] - Window position: 1=center, 2=side (default: 1)
   * @param {number} [options.target=2] - Dialog target: 1=window, 2=dialog (default: 2)
   *
   * @returns {Object} Handle with dispose() method to cancel listening
   *
   * @example
   * PowerDialog.openDialog({
   *   formContext: primaryControl,
   *   customPageName: "contoso_productselector",
   *   customData: {
   *     orderId: "12345",
   *     filters: { category: "Electronics" }
   *   },
   *   targetOrigin: window.location.origin,
   *   width: 60,
   *   height: 70,
   *   position: 1,
   *   onResponse: function(payload, context) {
   *     console.log("Received:", payload);
   *     // Access form context directly from callback
   *     if (context.formContext) {
   *       context.formContext.data.refresh();
   *     }
   *   }
   * });
   */
  function openDialog(options) {
    if (!options || !options.customPageName) {
      throw new Error("customPageName is required in PowerDialog.openDialog");
    }

    // Store custom data in sessionStorage for Custom Page PCF to read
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

    // Build navigation parameters (only entityName and recordId are supported by platform)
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

    // Build navigation options with user-provided values or defaults
    var navigationOptions = {
      target: options.target !== undefined ? options.target : 2,
      position: options.position !== undefined ? options.position : 1,
      width: {
        value: options.width !== undefined ? options.width : 80,
        unit: options.widthUnit || "%",
      },
      height: {
        value: options.height !== undefined ? options.height : 80,
        unit: options.heightUnit || "%",
      },
      title: options.title || "Custom Page",
    };

    var disposed = false;
    var handledEventSignature = null;
    var listenerWindows = getListenerWindows();

    // Message event handler
    var handler = function (event) {
      try {
        // Deduplicate events (prevents double-handling across multiple listener windows)
        var eventSig = event.timeStamp + "|" + JSON.stringify(event.data);
        if (eventSig === handledEventSignature) {
          return;
        }

        // Validate origin if provided (security best practice)
        if (options.targetOrigin && event.origin !== options.targetOrigin) {
          return;
        }

        var msg = event.data;
        if (!msg || typeof msg !== "object") {
          return;
        }

        // Validate message schema
        if (msg.source !== "PowerDialog") return;
        if (msg.type !== "CUSTOM_PAGE_RESPONSE") return;

        // Check version compatibility
        if (msg.version && msg.version !== "1.0.0") {
          console.warn(
            "[PowerDialog] Message version mismatch. Expected 1.0.0, got",
            msg.version
          );
        }

        handledEventSignature = eventSig;

        var payload = msg.payload;

        // Store response globally for debugging
        window.PowerDialog_LastResponse = {
          payload: payload,
          receivedAt: new Date().toISOString(),
          origin: event.origin,
        };

        // Clean up sessionStorage
        if (storageKey) {
          try {
            sessionStorage.removeItem(storageKey);
            sessionStorage.removeItem("PowerDialog_CurrentKey");
          } catch (e) {
            /* ignore */
          }
        }

        // Invoke user callback with enhanced context
        if (typeof options.onResponse === "function") {
          try {
            var responseContext = {
              formContext: options.formContext || null,
              entityName: entityName || null,
              recordId: recordId || null,
              customData: options.customData || null,
              correlationId: options.correlationId || null,
              event: event
            };
            options.onResponse(payload, responseContext);
          } catch (cbError) {
            console.error("[PowerDialog] onResponse callback threw:", cbError);
          }
        } else {
          console.log("[PowerDialog] received payload:", payload);
        }
      } catch (e) {
        console.error("[PowerDialog] error in message handler:", e);
      }
    };

    // Cleanup function
    function cleanup() {
      if (!disposed) {
        listenerWindows.forEach(function (w) {
          try {
            w.removeEventListener("message", handler);
          } catch (e) {
            /* ignore */
          }
        });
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

    // Attach listeners before opening dialog
    listenerWindows.forEach(function (w) {
      try {
        w.addEventListener("message", handler);
      } catch (e) {
        /* ignore */
      }
    });

    // Open the Custom Page dialog
    try {
      Xrm.Navigation.navigateTo(pageInput, navigationOptions).then(
        function () {
          cleanup();
        },
        function (error) {
          cleanup();
          console.error("[PowerDialog] navigateTo failed:", error);
        }
      );
    } catch (err) {
      cleanup();
      console.error("[PowerDialog] navigateTo threw:", err);
    }

    return {
      dispose: cleanup,
      get isDisposed() {
        return disposed;
      },
    };
  }

  /**
   * Convenience wrapper for ribbon button usage - pass your customPageName.
   *
   * @param {Object} primaryControl - Form context passed from ribbon
   * @param {string} customPageName - **REQUIRED** Logical name of your Custom Page
   * @param {Object} [customData] - Optional data to pass to Custom Page
   * @param {Function} [onResponse] - Optional callback: function(payload, context) { }
   *   context includes: formContext, entityName, recordId, customData, correlationId, event
   *
   * @example in Ribbon Workbench:
   * Command Action: JavaScript Function
   * Function Name: PowerDialog.openDialogFromRibbon
   * Pass Execution Context: No
   * CRM Parameter: PrimaryControl
   * String Parameter 1: "contoso_productselector"  (your Custom Page logical name)
   */
  function openDialogFromRibbon(
    primaryControl,
    customPageName,
    customData,
    onResponse
  ) {
    if (!customPageName) {
      throw new Error(
        "customPageName is required. Pass it as second parameter to openDialogFromRibbon."
      );
    }

    openDialog({
      formContext: primaryControl,
      customPageName: customPageName,
      title: "Custom Page Dialog",
      customData: customData || {},
      targetOrigin: window.location.origin,
      onResponse:
        onResponse ||
        function (payload, context) {
          console.log("[PowerDialog] Received:", payload);
          console.log("[PowerDialog] Context:", context);
        },
    });
  }

  // Public API
  PowerDialog.openDialog = openDialog;
  PowerDialog.openDialogFromRibbon = openDialogFromRibbon;
})(PowerDialog);
