# PowerDialog.CustomPageResponse

**A bidirectional PCF bridge for Power Apps Custom Pages and Model-driven apps**

[![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)](https://github.com/mselmy/get-custom-page-response)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

---

## 🎯 Problem Statement

Power Apps **Custom Pages** opened as dialogs from Model-driven apps have two major limitations:

1. **❌ Cannot pass arbitrary parameters** to Custom Pages via `Xrm.Navigation.navigateTo()` (only `entityName` and `recordId` are supported)
2. **❌ Cannot return values** when the dialog closes (no return value from `navigateTo`)

This makes it impossible to create rich, reusable Custom Page dialogs that need custom input data or need to return user selections.

---

## ✅ Solution

This PCF control provides **bidirectional data flow** using a combination of:

- **sessionStorage** (Model-driven → Custom Page)
- **window.postMessage** (Custom Page → Model-driven)

### Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│  Model-driven App (Form/Command Bar)                            │
│                                                                  │
│  1. Store customData in sessionStorage                          │
│  2. Call Xrm.Navigation.navigateTo({                            │
│       pageType: "custom",                                       │
│       name: "your_custompage"                                   │
│     })                                                          │
│  3. Attach postMessage listener                                 │
│                                                                  │
└──────────────────────┬──────────────────────────────────────────┘
                       │
                       │ Dialog opens
                       ▼
┌─────────────────────────────────────────────────────────────────┐
│  Custom Page (Canvas App)                                        │
│                                                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  PowerDialog.CustomPageResponse PCF Control             │   │
│  │                                                          │   │
│  │  • OnInit: Read sessionStorage → receivedData output    │   │
│  │  • OnSignalChange: Post payload via postMessage         │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                  │
│  Canvas binds to:                                               │
│  - INPUT: BridgeControl.receivedData (from model-driven)        │
│  - OUTPUT: varPayload (to model-driven)                         │
│                                                                  │
└──────────────────────┬──────────────────────────────────────────┘
                       │
                       │ User clicks Submit
                       │ (increments sendSignal)
                       ▼
┌─────────────────────────────────────────────────────────────────┐
│  Model-driven App                                                │
│                                                                  │
│  4. Receive postMessage event                                   │
│  5. Validate origin + message schema                            │
│  6. Call onResponse(payload) callback                           │
│  7. Clean up sessionStorage + listeners                         │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🚀 Quick Start

### 1. Install the PCF Control

```bash
# Import the solution
pac solution import -p CustomPageResponse_1_0_0_0.zip
```

### 2. Add the Web Resource

Upload `modeldriven/dialog-listener/dialogListener.js` as a web resource to your solution.

### 3. Create Your Custom Page

In Power Apps Studio:

1. Create a new **Custom Page**
2. Add the `PowerDialog.CustomPageResponse` control
3. Configure variables:

   ```javascript
   // OnStart or Screen OnVisible:
   Set(varSendSignal, 0);
   Set(varPayload, {});

   // Read input data from model-driven
   Set(varInputData, ParseJSON(BridgeControl.receivedData));
   ```

4. Bind PCF properties:

   - **payloadJson**: `JSON(varPayload, JSONFormat.IndentFour)`
   - **sendSignal**: `varSendSignal`
   - **targetOrigin**: `"https://yourorg.crm.dynamics.com"`
   - **debug**: `false`

5. On Submit button:
   ```javascript
   Set(varPayload, { success: true, selectedItems: Gallery.AllItems });
   Set(varSendSignal, varSendSignal + 1);
   ```

### 4. Open from Model-driven App

In your form script or ribbon command:

```javascript
PowerDialog.CustomPageResponse.openDialog({
  formContext: primaryControl,
  customPageName: "prefix_yourcustompage",
  title: "Select Items",

  // Pass custom data to Custom Page
  customData: {
    mode: "multiselect",
    filters: { category: "Active" },
    maxItems: 5,
  },

  // Security: Always set in production!
  targetOrigin: window.location.origin,

  // Handle response
  onResponse: function (payload) {
    console.log("Received:", payload);
    Xrm.Navigation.openAlertDialog({ text: "Success!" });
  },
});
```

---

## 📖 Documentation

- **[USAGE_EXAMPLES.md](USAGE_EXAMPLES.md)** - Complete examples with code snippets
- **[CODE_REVIEW_CHECKLIST.md](CODE_REVIEW_CHECKLIST.md)** - Security & quality checklist

---

## 🔒 Security

### ⚠️ CRITICAL: Always Set targetOrigin

**❌ Never use wildcard in production:**

```javascript
targetOrigin: "*"; // DANGEROUS! Any site can intercept your data
```

**✅ Use your environment origin:**

```javascript
targetOrigin: window.location.origin; // Safe
```

### Message Schema Validation

The listener validates:

- ✅ `message.source === "PowerDialog.CustomPageResponse"`
- ✅ `message.type === "CUSTOM_PAGE_RESPONSE"`
- ✅ `message.version === "1.0.0"`
- ✅ `event.origin` matches `targetOrigin` (if provided)

---

## 📦 API Reference

### Model-driven Side: `PowerDialog.CustomPageResponse.openDialog(options)`

#### Options

| Parameter        | Type     | Required | Description                                   |
| ---------------- | -------- | -------- | --------------------------------------------- |
| `customPageName` | string   | ✅ Yes   | Logical name of the Custom Page               |
| `formContext`    | object   | No       | Primary control (for entityName/recordId)     |
| `title`          | string   | No       | Dialog title (default: "Custom Page")         |
| `entityName`     | string   | No       | Override entity name                          |
| `recordId`       | string   | No       | Override record ID (GUID)                     |
| **`customData`** | object   | No       | **Arbitrary data to pass to Custom Page**     |
| `correlationId`  | string   | No       | Unique ID for this dialog session             |
| `targetOrigin`   | string   | No       | Origin for security validation (recommended!) |
| `onResponse`     | function | No       | Callback when Custom Page responds            |

#### Returns

```typescript
{
  dispose: () => void,      // Cancel listening
  isDisposed: boolean       // Check if disposed
}
```

#### Example

```javascript
var dialog = PowerDialog.CustomPageResponse.openDialog({
  customPageName: "contoso_productselector",
  customData: {
    orderId: "12345",
    filters: { status: "Active" },
  },
  targetOrigin: window.location.origin,
  onResponse: function (payload) {
    console.log(payload);
  },
});

// Optionally cancel listening
// dialog.dispose();
```

---

### Custom Page Side: PCF Properties

#### Input Properties (Canvas → Model-driven)

| Property       | Type    | Description                                            |
| -------------- | ------- | ------------------------------------------------------ |
| `payloadJson`  | string  | JSON string to send back (bind to `JSON(varPayload)`)  |
| `sendSignal`   | number  | Increment to trigger sending (bind to `varSendSignal`) |
| `targetOrigin` | string  | Target origin for postMessage security                 |
| `debug`        | boolean | Show debug UI on screen                                |

#### Output Properties (Model-driven → Canvas)

| Property           | Type   | Description                                    |
| ------------------ | ------ | ---------------------------------------------- |
| **`receivedData`** | string | **JSON string received from model-driven app** |

#### Canvas Bindings Example

```javascript
// PCF control properties:
payloadJson = JSON(varPayload, JSONFormat.IndentFour);
sendSignal = varSendSignal;
targetOrigin = "https://yourorg.crm.dynamics.com";
debug = false;

// Read received data:
Set(varInputData, ParseJSON(BridgeControl.receivedData));
```

---

## 🔄 Message Schema

### Outbound Message (Custom Page → Model-driven)

```typescript
{
  source: "PowerDialog.CustomPageResponse",
  type: "CUSTOM_PAGE_RESPONSE",
  version: "1.0.0",
  payload: any  // Your custom data
}
```

### Inbound Data (Model-driven → Custom Page)

Stored in `sessionStorage` with key format: `PowerDialog_CustomPageData_{correlationId}`

The PCF control automatically reads this on init and exposes it via `receivedData` output property.

---

## 🧪 Testing

### Unit Testing

```bash
cd pcf
npm test  # (if tests are configured)
```

### Manual Testing Checklist

- [ ] Dialog opens successfully
- [ ] Custom Page receives `customData` in `receivedData`
- [ ] Canvas can parse and display data
- [ ] Submit button triggers `sendSignal` increment
- [ ] Model-driven `onResponse` callback fires
- [ ] Payload matches expected structure
- [ ] sessionStorage cleaned up after response
- [ ] Dialog close without submit doesn't cause errors
- [ ] Multiple sequential dialogs work
- [ ] Security: Wrong `targetOrigin` blocks message
- [ ] Works from form iframe (ribbon button)
- [ ] Works from main app (dashboard button)

---

## 🐛 Known Limitations

### 1. No Built-in Correlation ID

If you open **multiple dialogs simultaneously**, the first response will be accepted by the first available listener.

**Workaround:** Pass a `correlationId` in `customData` and validate it in `onResponse`:

```javascript
var dialogId = Date.now();

PowerDialog.CustomPageResponse.openDialog({
  customData: { correlationId: dialogId, ... },
  onResponse: function(payload) {
    if (payload.correlationId === dialogId) {
      // This is the correct response
    }
  }
});
```

### 2. sessionStorage Limits

- **Size limit:** ~5-10 MB per origin (browser-dependent)
- **Scope:** Same origin only (can't pass data cross-domain)
- **Lifetime:** Cleared when tab/window closes

**Workaround for large data:** Use a relay table (create temporary record, pass recordId, retrieve in Custom Page, delete after use).

### 3. Browser Compatibility

Requires:

- ✅ Modern browser with `sessionStorage` support (IE11+)
- ✅ `window.postMessage` support (IE8+)
- ✅ React 18+ for PCF (bundled)

---

## 🛠️ Development

### Prerequisites

- Node.js 18+
- Power Apps CLI (`pac`)
- Visual Studio 2019+ (for solution build)

### Build

```bash
cd pcf
npm install
npm run build
```

### Watch Mode

```bash
npm start watch
```

### Lint

```bash
npm run lint
npm run lint:fix
```

### Package Solution

```bash
cd ..
msbuild /p:Configuration=Release
# Output: bin/Release/CustomPageResponse_1_0_0_0.zip
```

---

## 📂 Repository Structure

```
get-custom-page-response/
├── pcf/
│   ├── CustomPageResponse/
│   │   ├── index.ts           # PCF lifecycle
│   │   ├── Bridge.ts          # React component (postMessage sender)
│   │   ├── ControlManifest.Input.xml
│   │   └── generated/
│   │       └── ManifestTypes.d.ts
│   ├── package.json
│   └── eslint.config.mjs
├── modeldriven/
│   └── dialog-listener/
│       └── dialogListener.js  # Model-driven listener library
├── README.md                  # This file
├── USAGE_EXAMPLES.md          # Detailed examples
└── CODE_REVIEW_CHECKLIST.md  # Quality checklist
```

---

## 🤝 Contributing

Contributions welcome! Please:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Run linter (`npm run lint`)
4. Commit changes (`git commit -m 'Add amazing feature'`)
5. Push to branch (`git push origin feature/amazing-feature`)
6. Open a Pull Request

---

## 📜 License

MIT License - see [LICENSE](LICENSE) file for details

---

## 🙏 Acknowledgments

- Inspired by the Power Platform community's need for Custom Page return values
- Built with React 18 and PCF Framework
- Tested on Dynamics 365 / Power Apps environments

---

## 📞 Support

- **Issues:** [GitHub Issues](https://github.com/mselmy/get-custom-page-response/issues)
- **Discussions:** [GitHub Discussions](https://github.com/mselmy/get-custom-page-response/discussions)
- **Twitter:** [@mselmy](https://twitter.com/mselmy) (if applicable)

---

## 🗺️ Roadmap

- [ ] Add TypeScript types for dialogListener.js
- [ ] Create video walkthrough
- [ ] Publish to PCF Gallery
- [ ] Add unit tests (Jest + React Testing Library)
- [ ] Support for multiple simultaneous dialogs (correlation ID enforcement)
- [ ] Fallback to relay table for large payloads

---

**⭐ If this helped you, please star the repo!**
