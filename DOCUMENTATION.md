# PowerDialog - Complete Documentation

## 📋 Overview

**PowerDialog** is a PCF control that enables **bidirectional data exchange** between Model-driven apps and Custom Pages (Canvas apps).

### The Problem It Solves

Power Platform's native `Xrm.Navigation.navigateTo()` can only pass two parameters to Custom Pages:

- `entityName` - The entity logical name
- `recordId` - The record GUID

**You cannot pass custom data like filters, settings, or complex objects.**

### The Solution

This solution provides:

- ✅ **Send ANY data** from Model-driven app to Custom Page (via sessionStorage)
- ✅ **Return ANY data** from Custom Page back to Model-driven app (via postMessage)
- ✅ Secure by default (origin validation)
- ✅ No polling or timers needed
- ✅ Works in iframe contexts

---

## 🏗️ Architecture

### Components

1. **PCF Control** (`PowerDialog`)

   - Invisible React-based PCF control
   - Placed on the Custom Page (Canvas app)
   - Reads data from sessionStorage → outputs to Canvas
   - Watches Canvas input changes → posts message to parent window

2. **JavaScript Library** (`PowerDialog.js`)

   - Web resource loaded in Model-driven app
   - Opens Custom Page dialog
   - Writes data to sessionStorage before opening
   - Listens for postMessage response

3. **Custom Page** (Canvas App)
   - Your Canvas app with the PCF control added
   - Reads input using `With()`:
     ```
     With({ d: If(!IsBlank(BridgeControl.receivedData), ParseJSON(BridgeControl.receivedData), Blank()) }, ...)
     ```
   - Sends output: Increment `varSendSignal`

### Data Flow

```
┌─────────────────────────────────────────────────────────────────┐
│ MODEL-DRIVEN APP                                                 │
├─────────────────────────────────────────────────────────────────┤
│ 1. User clicks ribbon button                                     │
│ 2. PowerDialog.openDialog({ customData: {...} })                │
│ 3. Write customData to sessionStorage                            │
│ 4. Open Custom Page dialog                                       │
│ 5. Listen for postMessage response                               │
└────────────────────┬────────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────────┐
│ CUSTOM PAGE (Canvas App)                                         │
├─────────────────────────────────────────────────────────────────┤
│ 6. PCF Control loads                                             │
│ 7. Read sessionStorage → output to receivedData property         │
│ 8. Canvas: With({d: ParseJSON(BridgeControl.receivedData)}, ...) │
│ 9. User interacts, makes selections                              │
│ 10. Canvas: Set(varPayload, {...})                              │
│ 11. Canvas: Set(varSendSignal, varSendSignal + 1)               │
│ 12. PCF detects signal change → posts message to parent         │
└────────────────────┬────────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────────┐
│ MODEL-DRIVEN APP                                                 │
├─────────────────────────────────────────────────────────────────┤
│ 13. Receive postMessage event                                    │
│ 14. Validate origin and message schema                           │
│ 15. Call onResponse(payload) callback                            │
│ 16. Clean up listeners and sessionStorage                        │
└─────────────────────────────────────────────────────────────────┘
```

---

## 📖 API Reference

### PowerDialog.openDialog(options)

Opens a Custom Page dialog with bidirectional data exchange.

#### Parameters

| Parameter      | Type     | Required | Default       | Description                                      |
| -------------- | -------- | -------- | ------------- | ------------------------------------------------ |
| customPageName | string   | ✅ Yes   | -             | Custom Page logical name                         |
| customData     | object   | No       | undefined     | Any JSON object to pass to Custom Page           |
| onResponse     | function | No       | console.log   | Callback when Custom Page responds               |
| targetOrigin   | string   | No       | (same origin) | Security: validate message origin                |
| title          | string   | No       | "Custom Page" | Dialog title bar text                            |
| formContext    | object   | No       | undefined     | Primary control to auto-fill entityName/recordId |
| entityName     | string   | No       | (auto)        | Entity logical name to pass to Custom Page       |
| recordId       | string   | No       | (auto)        | Record GUID to pass to Custom Page               |
| width          | number   | No       | 80            | Dialog width value                               |
| widthUnit      | string   | No       | "%"           | Width unit: "%" or "px"                          |
| height         | number   | No       | 80            | Dialog height value                              |
| heightUnit     | string   | No       | "%"           | Height unit: "%" or "px"                         |
| position       | number   | No       | 1             | 1 = center, 2 = side panel                       |
| target         | number   | No       | 2             | 1 = new window, 2 = dialog (modal)               |
| correlationId  | string   | No       | Date.now()    | Unique ID for tracking (advanced)                |

#### Returns

Object with:

- `dispose()` - Method to manually stop listening
- `isDisposed` - Boolean indicating if already disposed

#### Example

```javascript
PowerDialog.openDialog({
  customPageName: "contoso_productselector",
  title: "Select Products",

  customData: {
    mode: "multiselect",
    maxItems: 5,
    filters: { category: "Electronics" },
  },

  targetOrigin: window.location.origin,

  onResponse: function (payload) {
    console.log("Selected products:", payload.products);
    // Refresh form or update UI
  },
});
```

---

### PowerDialog.openDialogFromRibbon(primaryControl, customPageName, customData, onResponse)

Convenience wrapper for ribbon buttons.

#### Parameters

| Parameter      | Type     | Required | Description                        |
| -------------- | -------- | -------- | ---------------------------------- |
| primaryControl | object   | ✅ Yes   | Form context from ribbon           |
| customPageName | string   | ✅ Yes   | Custom Page logical name           |
| customData     | object   | No       | Data to pass to Custom Page        |
| onResponse     | function | No       | Callback when Custom Page responds |

#### Example (Ribbon Workbench)

```javascript
// In Ribbon Workbench Command:
// Function: PowerDialog.openDialogFromRibbon
// Parameters:
//   - CrmParameter: PrimaryControl
//   - String: "contoso_productselector"
```

---

## 🎨 Custom Page (Canvas) Integration

### PCF Control Properties

Add the **PowerDialog** PCF control to your Custom Page. Configure these properties:

#### Input Properties

| Property     | Type   | Description                               | Bind To            |
| ------------ | ------ | ----------------------------------------- | ------------------ |
| payloadJson  | string | JSON string to send back to model-driven  | `JSON(varPayload)` |
| sendSignal   | number | Increment to trigger send (like a button) | `varSendSignal`    |
| targetOrigin | string | Security: origin to send message to       | `"https://..."`    |
| debug        | bool   | Show debug UI (development only)          | `false`            |

#### Output Properties

| Property     | Type   | Description                                |
| ------------ | ------ | ------------------------------------------ |
| receivedData | string | JSON string received from model-driven app |

### Canvas Formulas

#### 1. Read Input Data (Using With() for safe access)

```javascript
// Use With() to safely access received data inline
With(
  {
    d: If(
      !IsBlank(BridgeControl.receivedData),
      ParseJSON(BridgeControl.receivedData),
      Blank()
    ),
  },
  If(
    IsBlank(d),
    "Loading...",
    "You can select up to " & Text(d.maxItems) & " items"
  )
);

// Access nested properties safely
With(
  {
    d: If(
      !IsBlank(BridgeControl.receivedData),
      ParseJSON(BridgeControl.receivedData),
      Blank()
    ),
  },
  If(!IsBlank(d), Text(d.filters.category), "No category")
);
```

#### 2. Send Response Back (Button OnSelect)

```javascript
// Prepare payload
Set(varPayload, {
  success: true,
  products: Gallery1.AllItems,
  selectedCount: CountRows(Gallery1.Selected),
});

// Trigger send by incrementing signal
Set(varSendSignal, varSendSignal + 1);
```

#### 3. Bind PCF Properties

**Control Name:** `BridgeControl`

**Properties:**

- **payloadJson:** `JSON(varPayload, JSONFormat.IgnoreBinaryData)`
- **sendSignal:** `varSendSignal`
- **targetOrigin:** `"https://yourorg.crm.dynamics.com"` (or leave blank for auto)
- **debug:** `false`

---

## 🔒 Security

### Origin Validation

The library validates the message origin to prevent malicious cross-origin messages.

**Default Behavior:** If `targetOrigin` is not specified, defaults to `window.location.origin` (same origin only).

**Explicit Origin:**

```javascript
targetOrigin: "https://yourorg.crm.dynamics.com";
```

**⚠️ Never use wildcard in production:**

```javascript
targetOrigin: "*"; // ❌ DON'T DO THIS - Security risk!
```

### Message Schema Validation

The library validates:

- `event.data.source === "PowerDialog"`
- `event.data.type === "CUSTOM_PAGE_RESPONSE"`
- `event.data.version === "1.0.0"`

### Event Deduplication

Prevents double-handling when multiple listener windows exist (iframe contexts).

### Auto Cleanup

- Removes event listeners when dialog closes
- Clears sessionStorage data
- Prevents memory leaks

---

## 💡 Common Use Cases

### 1. Multi-Select Lookup

**Model-driven:**

```javascript
PowerDialog.openDialog({
  customPageName: "contoso_contactpicker",
  customData: {
    accountId: recordId,
    maxSelections: 10,
  },
  onResponse: function (payload) {
    // Associate selected contacts
    payload.contacts.forEach(function (contact) {
      // Create relationship record
    });
  },
});
```

**Custom Page:**

```javascript
// Read filters using With()
With(
  {
    d: If(
      !IsBlank(BridgeControl.receivedData),
      ParseJSON(BridgeControl.receivedData),
      Blank()
    ),
  }
  // Use d.accountId, d.maxSelections in your controls
);

// On submit
Set(varPayload, { contacts: Gallery1.AllItems });
Set(varSendSignal, varSendSignal + 1);
```

### 2. Bulk Operations

**Model-driven:**

```javascript
PowerDialog.openDialog({
  customPageName: "contoso_bulkedit",
  customData: {
    recordIds: selectedRecords,
    entityName: "opportunity",
  },
  onResponse: function (payload) {
    Xrm.Navigation.openAlertDialog({
      text: payload.updatedCount + " records updated",
    });
    // Refresh grid
    formContext.getControl("grid").refresh();
  },
});
```

### 3. Configuration Wizard

**Model-driven:**

```javascript
PowerDialog.openDialog({
  customPageName: "contoso_wizard",
  width: 70,
  height: 80,
  customData: {
    currentSettings: getCurrentSettings(),
  },
  onResponse: function (payload) {
    if (payload.completed) {
      saveSettings(payload.settings);
    }
  },
});
```

### 4. Complex Filters

**Model-driven:**

```javascript
PowerDialog.openDialog({
  customPageName: "contoso_advancedfilter",
  title: "Advanced Search",
  customData: {
    entityName: "account",
    availableFields: getFields(),
  },
  onResponse: function (payload) {
    applyFilter(payload.filterXml);
  },
});
```

---

## 🐛 Troubleshooting

### Issue: Custom Page doesn't receive data

**Symptoms:** `BridgeControl.receivedData` is blank

**Solutions:**

1. Verify PCF control is added to Custom Page
2. Check `receivedData` property is bound to a variable
3. Use `With()` for safe access:
   ```javascript
   With(
     {
       d: If(
         !IsBlank(BridgeControl.receivedData),
         ParseJSON(BridgeControl.receivedData),
         Blank()
       ),
     },
     If(IsBlank(d), "Loading...", Text(d.yourProperty))
   );
   ```
4. Check browser console for errors
5. Enable debug mode: `debug: true`

### Issue: Model-driven app doesn't receive response

**Symptoms:** `onResponse` callback not called

**Solutions:**

1. Verify `sendSignal` is incrementing:
   ```javascript
   Set(varSendSignal, varSendSignal + 1);
   ```
2. Check `payloadJson` is bound:
   ```javascript
   JSON(varPayload);
   ```
3. Check origin matches:
   ```javascript
   targetOrigin: window.location.origin;
   ```
4. Check browser console for origin validation errors
5. Verify Custom Page is actually sending (debug mode)

### Issue: Data is truncated or corrupted

**Symptoms:** Partial JSON or error parsing

**Solutions:**

1. Check sessionStorage limits (~5-10 MB)
2. Reduce data size
3. Use JSON.stringify() properly:
   ```javascript
   JSON(varPayload, JSONFormat.IgnoreBinaryData);
   ```
4. Check for circular references in payload

### Issue: Dialog doesn't open

**Symptoms:** Nothing happens when calling `openDialog()`

**Solutions:**

1. Check browser console for errors
2. Verify `customPageName` is correct (logical name, not display name)
3. Verify Custom Page is published
4. Check user has permission to access Custom Page
5. Verify Xrm.Navigation API is available

### Issue: Multiple responses received

**Symptoms:** `onResponse` called multiple times

**Solutions:**

- This shouldn't happen (deduplication is built-in)
- Check if you're calling `openDialog()` multiple times
- Verify you're not manually adding duplicate listeners

---

## 📊 Limitations

### Platform Limitations

1. **sessionStorage size:** ~5-10 MB per origin (browser dependent)
2. **Same origin only:** Cannot send data cross-domain (security)
3. **Browser support:** Requires modern browser with sessionStorage and postMessage
4. **Custom Page must stay open:** Closing dialog early may lose response

### Not Included

1. **Correlation tracking:** For multiple simultaneous dialogs (you can implement with `correlationId`)
2. **Retry logic:** One-time send/receive (no automatic retry)
3. **Progress updates:** One-way response only (no streaming)
4. **File uploads:** Not designed for large binary data

---

## 🚀 Performance Tips

1. **Minimize data size:** Only pass necessary data
2. **Use compression:** Consider compressing large JSON payloads
3. **Avoid OnStart:** Use reactive formulas in Custom Page
4. **Clean up:** Always call `dispose()` if managing manually
5. **Debounce sends:** Don't increment `sendSignal` in rapid succession

---

## 🔧 Advanced Scenarios

### Multiple Dialogs

Use `correlationId` to track multiple dialogs:

```javascript
var handle1 = PowerDialog.openDialog({
  customPageName: "page1",
  correlationId: "dialog-1",
  onResponse: function (payload) {
    /* handle 1 */
  },
});

var handle2 = PowerDialog.openDialog({
  customPageName: "page2",
  correlationId: "dialog-2",
  onResponse: function (payload) {
    /* handle 2 */
  },
});
```

### Manual Cleanup

```javascript
var handle = PowerDialog.openDialog({
  customPageName: "mypage",
  onResponse: function (payload) {
    console.log(payload);
  },
});

// Later... cancel listening
setTimeout(function () {
  if (!handle.isDisposed) {
    handle.dispose();
  }
}, 30000); // Timeout after 30 seconds
```

### Debug Mode

Enable debug UI on Custom Page:

```javascript
// In Canvas Custom Page
BridgeControl.debug = true;
```

Shows:

- Last received data
- Last sent payload
- Send trigger count
- Status messages

---

## 📝 Version History

- **1.0.0** - Production release with full parameterization
- **0.0.3** - Added bidirectional support (receivedData output)
- **0.0.2** - Added sessionStorage for inbound data
- **0.0.1** - Initial postMessage bridge

---

## 📞 Support

For issues, questions, or contributions:

- **GitHub Issues:** [github.com/mselmy/power-dialog](https://github.com/mselmy/power-dialog)
- **Discussions:** Use GitHub Discussions for questions

---

## 📄 License

MIT License - See LICENSE file for details

---

**Built with ❤️ for the Power Platform Community**
