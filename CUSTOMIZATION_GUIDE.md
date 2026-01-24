# 🎯 Customization Guide - Zero Code Editing Required!

## ✅ **The Good News**

You **DO NOT** need to edit any library code! Everything is configured through **function parameters**.

---

## 📞 **Basic Usage**

```javascript
PowerDialog.CustomPageResponse.openDialog({
  customPageName: "your_custompage_logicalname", // ✅ Pass as parameter
  customData: { orderId: "123", mode: "view" }, // ✅ Pass any data
  onResponse: function (payload) {
    console.log("Received:", payload);
  },
});
```

---

## 🎛️ **All Available Parameters**

### Required Parameters

| Parameter      | Type   | Example                   | Description              |
| -------------- | ------ | ------------------------- | ------------------------ |
| customPageName | string | "contoso_productselector" | Custom Page logical name |

### Optional Parameters

| Parameter     | Type     | Default       | Example                   | Description                         |
| ------------- | -------- | ------------- | ------------------------- | ----------------------------------- |
| customData    | object   | undefined     | `{ orderId: "123" }`      | Data to pass to Custom Page         |
| onResponse    | function | console.log   | `function(payload) {...}` | Callback when page responds         |
| targetOrigin  | string   | (same origin) | `window.location.origin`  | Security validation                 |
| title         | string   | "Custom Page" | "Select Products"         | Dialog title                        |
| width         | number   | 80            | 60                        | Dialog width value                  |
| widthUnit     | string   | "%"           | "%" or "px"               | Width unit                          |
| height        | number   | 80            | 70                        | Dialog height value                 |
| heightUnit    | string   | "%"           | "%" or "px"               | Height unit                         |
| position      | number   | 1             | 1 (center) or 2 (side)    | Window position                     |
| target        | number   | 2             | 2 (dialog) or 1 (window)  | Dialog target                       |
| formContext   | object   | undefined     | `primaryControl`          | Auto-fills entityName/recordId      |
| entityName    | string   | (auto)        | "account"                 | Override entity                     |
| recordId      | string   | (auto)        | "guid-here"               | Override record GUID                |
| correlationId | string   | (timestamp)   | "custom-id-123"           | Unique ID for multi-dialog tracking |

---

## 📖 **Common Scenarios**

### 1. Simple Dialog with Data

```javascript
PowerDialog.CustomPageResponse.openDialog({
  customPageName: "contoso_quicknote",
  customData: { type: "note", context: "meeting" },
  onResponse: function (payload) {
    alert("Note saved: " + payload.noteText);
  },
});
```

### 2. Small Centered Dialog

```javascript
PowerDialog.CustomPageResponse.openDialog({
  customPageName: "contoso_confirmation",
  width: 40,
  height: 30,
  position: 1, // Center
  customData: { action: "delete", count: 5 },
  onResponse: function (payload) {
    if (payload.confirmed) {
      // Proceed with deletion
    }
  },
});
```

### 3. Side Panel with Fixed Width

```javascript
PowerDialog.CustomPageResponse.openDialog({
  customPageName: "contoso_inspector",
  width: 500,
  widthUnit: "px", // Fixed pixel width
  height: 100,
  heightUnit: "%", // Full height
  position: 2, // Side panel
  customData: { recordId: recordId },
  onResponse: function (payload) {
    console.log("Inspection result:", payload);
  },
});
```

### 4. From Ribbon Button (Auto-context)

```javascript
PowerDialog.CustomPageResponse.openDialog({
  formContext: primaryControl, // Auto-fills entityName and recordId
  customPageName: "contoso_relatedrecords",
  title: "Related Records",
  customData: { relationship: "contacts" },
  onResponse: function (payload) {
    // Refresh form after changes
    primaryControl.data.refresh();
  },
});
```

### 5. With Security Origin Validation

```javascript
PowerDialog.CustomPageResponse.openDialog({
  customPageName: "contoso_sensitive",
  targetOrigin: "https://yourorg.crm.dynamics.com", // Security!
  customData: { sensitiveData: true },
  onResponse: function (payload) {
    console.log("Secure response received");
  },
});
```

---

## 🔐 **Security Recommendations**

### Production Checklist

- ✅ **Always set `targetOrigin`** (defaults to same origin, but be explicit)
- ✅ **Validate payload in `onResponse`** callback
- ✅ **Don't pass sensitive data** unless necessary
- ✅ **Use HTTPS** in production environments
- ✅ **Sanitize user input** before displaying

### Example: Secure Configuration

```javascript
PowerDialog.CustomPageResponse.openDialog({
  customPageName: "contoso_secure",
  targetOrigin: window.location.origin, // Explicit origin
  customData: {
    userId: Xrm.Utility.getGlobalContext().userSettings.userId,
    timestamp: new Date().toISOString(),
  },
  onResponse: function (payload) {
    // Validate payload structure
    if (payload && typeof payload === "object" && payload.success) {
      // Process valid response
      console.log("Valid response:", payload);
    } else {
      console.warn("Invalid response structure");
    }
  },
});
```

---

## 🎨 **Dialog Sizing Guide**

| Use Case                | Width | Height | Position | Notes                  |
| ----------------------- | ----- | ------ | -------- | ---------------------- |
| Quick Confirmation      | 30-40 | 30-40  | 1        | Small centered modal   |
| Standard Form           | 60-80 | 60-80  | 1        | Default experience     |
| Large Complex Form      | 90-95 | 90-95  | 1        | Nearly full screen     |
| Side Inspector          | 500px | 100%   | 2        | Fixed-width side panel |
| Full Side Panel         | 50    | 100    | 2        | Half-screen side panel |
| Embedded Content Viewer | 100   | 100    | 1        | Full screen modal      |

---

## 🚀 **Quick Start Template**

Copy this template and customize for your needs:

```javascript
PowerDialog.CustomPageResponse.openDialog({
  // REQUIRED: Your Custom Page logical name
  customPageName: "YOUR_CUSTOMPAGE_NAME", // ⚠️ Change this

  // Optional: Dialog appearance
  title: "Your Dialog Title",
  width: 80, // Percentage or use widthUnit: "px"
  height: 80,
  position: 1, // 1=center, 2=side

  // Optional: Pass data to Custom Page
  customData: {
    // Add your properties here
    exampleField: "value",
    anotherField: 123,
  },

  // Optional: Handle response
  onResponse: function (payload) {
    console.log("Received from Custom Page:", payload);
    // Add your logic here
  },

  // Optional: Security (recommended)
  targetOrigin: window.location.origin,
});
```

---

## 🆘 **Troubleshooting**

### Error: "customPageName is required"

**Fix:** Make sure you pass `customPageName` parameter:

```javascript
openDialog({ customPageName: "your_page_name" });
```

### Custom Page not receiving data

**Fix:** Check these steps:

1. Verify PCF control is added to Custom Page
2. Check `BridgeControl.receivedData` is bound
3. Use reactive formula (not OnStart):

```javascript
Set(varData, ParseJSON(BridgeControl.receivedData));
```

### Response not received in model-driven app

**Fix:** Ensure Custom Page increments `sendSignal`:

```javascript
Set(varSendSignal, varSendSignal + 1);
```

---

## 📚 **More Resources**

- **Full API Documentation:** See `README.md`
- **Code Examples:** See `USAGE_EXAMPLES.md`
- **Architecture Diagram:** See `ARCHITECTURE_FLOW.md`
- **Quick Setup:** See `QUICK_START.md`

---

**🎉 That's it! No code editing required - just pass parameters!**
