# 🔄 Bidirectional Data Flow Diagram

## Complete Flow: Model-driven ↔ Custom Page

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 1: Model-driven App Prepares Data                                      │
│ (Form Script / Ribbon Command)                                              │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ JavaScript Call
                                    ▼
        PowerDialog.CustomPageResponse.openDialog({
          customData: { orderId: "123", filters: {...} },
          targetOrigin: window.location.origin,
          onResponse: function(payload) { ... }
        })
                                    │
                                    │
┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 2: Store Data in sessionStorage                                        │
│ (dialogListener.js)                                                          │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                    sessionStorage.setItem(
                      "PowerDialog_CustomPageData_12345",
                      JSON.stringify(customData)
                    )
                    sessionStorage.setItem(
                      "PowerDialog_CurrentKey",
                      "PowerDialog_CustomPageData_12345"
                    )
                                    │
                                    │
┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 3: Attach Message Listeners                                            │
│ (dialogListener.js)                                                          │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
            [window, window.parent, window.parent.parent]
              .addEventListener("message", handler)
                                    │
                                    │
┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 4: Open Custom Page Dialog                                             │
│ (Xrm.Navigation.navigateTo)                                                 │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                    Xrm.Navigation.navigateTo({
                      pageType: "custom",
                      name: "your_custompage",
                      entityName: "...",  // Optional
                      recordId: "..."     // Optional
                    }, { target: 2 })
                                    │
                                    │ Dialog Opens
                                    ▼
╔═════════════════════════════════════════════════════════════════════════════╗
║                         CUSTOM PAGE (Canvas App)                             ║
╚═════════════════════════════════════════════════════════════════════════════╝

┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 5: PCF Control Initializes                                             │
│ (index.ts - init method)                                                     │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
            this.loadDataFromSessionStorage()
                                    │
                    key = sessionStorage.getItem("PowerDialog_CurrentKey")
                    data = sessionStorage.getItem(key)
                    this.receivedData = data
                    this.notifyOutputChanged()
                                    │
                                    │
┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 6: Canvas Reads Data from PCF Output                                   │
│ (Canvas Formula)                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
        Set(varInputData, ParseJSON(BridgeControl.receivedData))
                                    │
                    varInputData = {
                      orderId: "123",
                      filters: {...}
                    }
                                    │
                                    │
┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 7: User Interacts with Custom Page                                     │
│ (Gallery, Forms, Buttons, etc.)                                              │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
            User selects items, fills forms, etc.
                                    │
                                    │
┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 8: User Clicks Submit                                                  │
│ (Canvas Button OnSelect)                                                     │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
        Set(varPayload, {
          success: true,
          selectedItems: Gallery.AllItems,
          userInput: TextInput.Text
        });
        Set(varSendSignal, varSendSignal + 1);  // Trigger!
                                    │
                                    │
┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 9: PCF Detects Signal Change                                           │
│ (Bridge.ts - useEffect)                                                      │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
            if (sendSignal !== lastSignalRef.current) {
              // Parse JSON
              payload = JSON.parse(payloadJson);

              // Build message
              message = {
                source: "PowerDialog.CustomPageResponse",
                type: "CUSTOM_PAGE_RESPONSE",
                version: "1.0.0",
                payload: payload
              };

              // Post to parent
              (window.parent || window).postMessage(
                message,
                targetOrigin || window.location.origin
              );
            }
                                    │
                                    │ postMessage event
                                    ▼
╔═════════════════════════════════════════════════════════════════════════════╗
║                         MODEL-DRIVEN APP (Parent)                            ║
╚═════════════════════════════════════════════════════════════════════════════╝

┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 10: Message Listener Receives Event                                    │
│ (dialogListener.js - handler function)                                       │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
            window.addEventListener("message", function(event) {
              // Validate origin
              if (event.origin !== targetOrigin) return;

              // Validate message schema
              if (event.data.source !== "PowerDialog.CustomPageResponse") return;
              if (event.data.type !== "CUSTOM_PAGE_RESPONSE") return;
              if (event.data.version !== "1.0.0") warn;

              // Deduplicate (prevent double-handling)
              if (alreadyHandled) return;

              // Extract payload
              payload = event.data.payload;
            })
                                    │
                                    │
┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 11: Cleanup sessionStorage                                             │
│ (dialogListener.js)                                                          │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
        sessionStorage.removeItem("PowerDialog_CustomPageData_12345");
        sessionStorage.removeItem("PowerDialog_CurrentKey");
                                    │
                                    │
┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 12: Call User Callback                                                 │
│ (dialogListener.js)                                                          │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
        options.onResponse(payload, { event: event });
                                    │
                                    │
┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 13: User Code Processes Response                                       │
│ (Your Form Script)                                                           │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
        function(payload) {
          // payload = { success: true, selectedItems: [...], ... }

          // Create records, update form, show alerts, etc.
          payload.selectedItems.forEach(function(item) {
            createRecord(item);
          });

          Xrm.Navigation.openAlertDialog({
            text: "Successfully processed " + payload.selectedItems.length + " items!"
          });

          formContext.data.refresh();
        }
                                    │
                                    │
┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 14: Remove Message Listeners                                           │
│ (dialogListener.js - cleanup function)                                       │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
        listenerWindows.forEach(function(w) {
          w.removeEventListener("message", handler);
        });
                                    │
                                    ✓ COMPLETE!


═══════════════════════════════════════════════════════════════════════════════
                              KEY SECURITY POINTS
═══════════════════════════════════════════════════════════════════════════════

1. ✅ sessionStorage is same-origin only (secure by default)
2. ✅ postMessage validates targetOrigin (no wildcard!)
3. ✅ Message schema validated (source, type, version)
4. ✅ Event deduplication (no double-handling)
5. ✅ Automatic cleanup (sessionStorage + listeners)
6. ✅ Error handling at each step


═══════════════════════════════════════════════════════════════════════════════
                              DATA FLOW SUMMARY
═══════════════════════════════════════════════════════════════════════════════

MODEL-DRIVEN → CUSTOM PAGE:
┌──────────────┐                ┌──────────────┐                ┌──────────────┐
│   JavaScript │                │ sessionStorage│                │  PCF Output  │
│   customData │   ─────────▶   │   (temp)     │   ─────────▶   │ receivedData │
│    object    │                │   JSON str   │                │  JSON string │
└──────────────┘                └──────────────┘                └──────────────┘
                                                                         │
                                                                         ▼
                                                                 Canvas ParseJSON()
                                                                         │
                                                                         ▼
                                                                 varInputData (object)


CUSTOM PAGE → MODEL-DRIVEN:
┌──────────────┐                ┌──────────────┐                ┌──────────────┐
│    Canvas    │                │  PCF Input   │                │ postMessage  │
│  varPayload  │   ─────────▶   │ payloadJson  │   ─────────▶   │   to parent  │
│   (object)   │                │ (JSON string)│                │   + cleanup  │
└──────────────┘                └──────────────┘                └──────────────┘
                                        │                                │
                            sendSignal increment                         │
                              triggers posting                           ▼
                                                                 onResponse(payload)


═══════════════════════════════════════════════════════════════════════════════
                         CANVAS SETUP QUICK REFERENCE
═══════════════════════════════════════════════════════════════════════════════

Variables to Create:
  • varSendSignal (Number, default: 0)
  • varPayload (Record/Object)
  • varInputData (Record/Object)

PCF Control Bindings:
  • payloadJson = JSON(varPayload, JSONFormat.IndentFour)
  • sendSignal = varSendSignal
  • targetOrigin = "https://yourorg.crm.dynamics.com"
  • debug = false

Screen OnVisible:
  Set(varInputData, ParseJSON(BridgeControl.receivedData))

Submit Button OnSelect:
  Set(varPayload, { success: true, data: [...] });
  Set(varSendSignal, varSendSignal + 1);


═══════════════════════════════════════════════════════════════════════════════
                    MODEL-DRIVEN SETUP QUICK REFERENCE
═══════════════════════════════════════════════════════════════════════════════

Web Resource Required:
  • dialogListener.js (uploaded to solution)

Form Script Pattern:
  function openMyDialog(primaryControl) {
    PowerDialog.CustomPageResponse.openDialog({
      formContext: primaryControl,
      customPageName: "prefix_yourcustompage",
      title: "Dialog Title",
      customData: { /* your data here */ },
      targetOrigin: window.location.origin,
      onResponse: function(payload) {
        // Process payload here
        console.log(payload);
      }
    });
  }

Ribbon Command Pattern:
  Same as above, primaryControl is passed automatically


═══════════════════════════════════════════════════════════════════════════════
```
