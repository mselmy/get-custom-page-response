# PowerDialog

**Enable bidirectional data exchange between Model-driven apps and Custom Pages**
Pass ANY custom data to Custom Pages and receive responses back - no platform limitations!

---

## 🚀 Quick Start

### What You'll Build

A Custom Page dialog that:

- ✅ Receives custom data from Model-driven app (not just entityName/recordId)
- ✅ Returns data back to Model-driven app
- ✅ Secure, fast, no polling

### Prerequisites

- Power Apps environment
- Model-driven app
- Permission to create Custom Pages and PCF controls

---

## 📦 Step 1: Deploy the PCF Control

### Option A: Use Pre-built Solution (Recommended)

1. Download the managed solution from [**Releases**](https://github.com/mselmy/power-dialog/releases)
2. Go to **Power Apps** → **Solutions** → **Import solution**
3. Upload the `.zip` file
4. Click **Next** → **Import**
5. ✅ Done! PCF is now in your environment

### Option B: Build from Source

1. **Clone this repository:**

   ```powershell
   git clone https://github.com/mselmy/power-dialog.git
   cd power-dialog/pcf
   ```

2. **Install dependencies:**

   ```powershell
   npm install
   ```

3. **Build the PCF:**

   ```powershell
   npm run build
   ```

4. **Authenticate to your environment:**

   ```powershell
   pac auth create --url https://yourorg.crm.dynamics.com
   ```

5. **Push to your environment:**

   ```powershell
   pac pcf push --publisher-prefix contoso
   ```

6. ✅ PCF control is now deployed!

---

## 📄 Step 2: Add PowerDialog.js as Web Resource

1. **Copy the file:**

   - Navigate to `modeldriven/lib/PowerDialog.js`

2. **Create Web Resource:**
   - Go to **Power Apps** → **Solutions** → Open your solution
   - Click **New** → **More** → **Web resource**
3. **Configure:**
   - **Name:** `contoso_PowerDialog.js` (use your publisher prefix)
   - **Display Name:** `PowerDialog`
   - **Type:** Script (JScript)
   - **Upload File:** Select `PowerDialog.js`
   - Click **Save** → **Publish**

---

## 📋 Step 3: Add Web Resource to Your Form

1. **Open your Model-driven form:**

   - Go to **Power Apps** → **Tables** → Select your table → **Forms**
   - Open the form where you want the dialog

2. **Add the library:**

   - In form designer, click **Form Libraries**
   - Click **Add library**
   - Search for `contoso_PowerDialog.js`
   - Click **Add**

3. **Save and Publish the form**

---

## 🎨 Step 4: Create Your Custom Page

1. **Create new Custom Page:**

   - Go to **Power Apps** → **Create** → **Custom page**
   - Choose template or blank
   - Name it (e.g., `contoso_productselector`)

2. **Add the PCF Control:**

   - In your Custom Page, click **Insert** → **Get more components**
   - Go to **Code components** tab
   - Search for `PowerDialog`
   - Click **Import**

3. **Add control to screen:**

   - Click **Insert** → **Code component** → **PowerDialog**
   - Rename it to: `BridgeControl`
   - Position anywhere (it's invisible by default)

4. **Create variables in OnVisible:**

   ```javascript
   // Initialize variables
   Set(varSendSignal, 0);
   Set(varPayload, {});
   ```

5. **Configure PCF Control Properties:**

   Click on `BridgeControl` → **Advanced** → Properties:

| Property     | Value                                           |
| ------------ | ----------------------------------------------- |
| payloadJson  | `JSON(varPayload, JSONFormat.IgnoreBinaryData)` |
| sendSignal   | `varSendSignal`                                 |
| targetOrigin | _leave blank or set to your org URL_            |
| debug        | `false`                                         |

5. **Use the received data:**

   Use the `With()` function to safely access data from the model-driven app:

   ```javascript
   // Example: Show data in a label using With()
   With(
     {
       d: If(
         !IsBlank(BridgeControl.receivedData),
         ParseJSON(BridgeControl.receivedData),
         Blank()
       )
     },
     If(
       IsBlank(d),
       "Loading...",
       "You can select up to " & Text(d.maxItems) & " items"
     )
   )
  ```
    Or use it in galleries, forms, etc.:
   ```javascript
   // Example: Filter gallery based on received data
   With(
     {
       d: If(
         !IsBlank(BridgeControl.receivedData),
         ParseJSON(BridgeControl.receivedData),
         Blank()
       )
     },
     If(!IsBlank(d), Filter(Products, (Category = Text(d.filters.category))))
   )
   ```

6. **Create Submit Button:**

   Add a button with **OnSelect:**

   ```javascript
   // Prepare response data
   Set(varPayload, {
     success: true,
     selectedProducts: Gallery1.Selected,
     totalCount: CountRows(Gallery1.Selected),
   });

   // Trigger send (this closes dialog and sends data back)
   Set(varSendSignal, varSendSignal + 1);
   ```

7. **Save and Publish:**
   - Click **Save**
   - Click **Publish**
   - ✅ Note the **logical name** (e.g., `contoso_productselector`)

---

## 🔗 Step 5: Add Custom Page to Model-driven App

> ⚠️ **Important:** Custom Pages must be added to your Model-driven app before they can be opened via `Xrm.Navigation.navigateTo()`. Without this step, you'll get an error when trying to open the dialog.

1. **Open your Model-driven app in edit mode:**

   - Go to **Power Apps** → **Apps**
   - Find your Model-driven app
   - Click **...** → **Edit**

2. **Add the Custom Page:**

   - In the app designer, click **+ Add page** (in the left navigation pane)
   - Select **Custom page**
   - Choose **Use an existing custom page**
   - Select your Custom Page (e.g., `contoso_productselector`)
   - Click **Add**

3. **Optional - Hide from navigation:**

   If you only want to open this page as a dialog (not from the sitemap):

   - In the left pane, hover over the Custom Page
   - Click **...** → **Remove from navigation**

   > 💡 This keeps the page accessible via code but removes it from the app's navigation menu.

4. **Save and Publish:**
   - Click **Save**
   - Click **Publish**

---

## 🎯 Step 6: Create Ribbon Command Web Resource

This web resource defines the function called from your ribbon button.

1. **Create file:** `RibbonCommands.js`

   ```javascript
   // RibbonCommands.js - Ribbon button handlers

   var MyCompany = MyCompany || {};
   MyCompany.RibbonCommands = (function () {
     /**
      * Open Product Selector Custom Page
      */
     function openProductSelector(primaryControl) {
       PowerDialog.openDialog({
         formContext: primaryControl,

         // ✅ REQUIRED: Your Custom Page logical name
         customPageName: "contoso_productselector",

         // Optional: Dialog appearance
         title: "Select Products",
         width: 70,
         height: 80,

         // ✅ IMPORTANT: Pass custom data to Custom Page
         customData: {
           mode: "multiselect",
           maxItems: 10,
           filters: {
             category: "Electronics",
             status: "Active",
           },
           metadata: {
             userId: Xrm.Utility.getGlobalContext().userSettings.userId,
             timestamp: new Date().toISOString(),
           },
         },

         // ✅ IMPORTANT: Handle response from Custom Page
         // The second parameter (context) includes formContext, entityName, recordId, customData, etc.
         onResponse: function (payload, context) {
           console.log("Received from Custom Page:", payload);

           if (payload.success) {
             // Show success message
             Xrm.Navigation.openAlertDialog({
               text: payload.totalCount + " products selected!",
               confirmButtonLabel: "OK",
             }).then(function () {
               // Access formContext directly from context parameter - no closure needed!
               if (context.formContext) {
                 context.formContext.data.refresh();
               }
             });
           }
         },

         // Security: validate origin
         targetOrigin: window.location.origin,
       });
     }

     /**
      * Example: Simple confirmation dialog
      */
     function openConfirmation(primaryControl) {
       PowerDialog.openDialog({
         formContext: primaryControl,
         customPageName: "contoso_confirmation",
         width: 40,
         height: 30,
         customData: {
           message: "Are you sure you want to proceed?",
           action: "delete",
         },
         onResponse: function (payload, context) {
           if (payload.confirmed) {
             // User confirmed - proceed with action
             console.log("User confirmed action");
             // Use formContext from context parameter
             if (context.formContext) {
               context.formContext.data.refresh();
             }
           }
         },
       });
     }

     // Public API
     return {
       openProductSelector: openProductSelector,
       openConfirmation: openConfirmation,
     };
   })();
   ```

2. **Upload as Web Resource:**
   - Go to **Power Apps** → **Solutions** → Your solution
   - Click **New** → **More** → **Web resource**
   - **Name:** `contoso_RibbonCommands.js`
   - **Display Name:** `Ribbon Commands`
   - **Type:** Script (JScript)
   - Upload `RibbonCommands.js`
   - **Save** → **Publish**

---

## 🎛️ Step 7: Add Ribbon Button (Optional)

### Option A: Using Ribbon Workbench

1. Install [Ribbon Workbench](https://www.develop1.net/public/rwb/ribbonworkbench.aspx)
2. Open your solution in Ribbon Workbench
3. Select your entity (e.g., Account)
4. Add a new button to the ribbon
5. **Configure Command:**
   - **Function Name:** `MyCompany.RibbonCommands.openProductSelector`
   - **Library:** `contoso_PowerDialog.js`, `contoso_RibbonCommands.js`
   - **Pass Execution Context:** No
   - **CRM Parameter:** PrimaryControl
6. Publish

### Option B: Using Command Designer (Modern)

1. Open your Model-driven app
2. Click **...** → **Edit** → **Command bar**
3. Select entity (e.g., Account)
4. Click **+ New** → **Command**
5. **Action:** Run JavaScript
6. **Library:** `contoso_RibbonCommands.js`
7. **Function Name:** `MyCompany.RibbonCommands.openProductSelector`
8. Add parameter: `PrimaryControl`
9. **Save** → **Publish**

### Option C: Call from Form Script

If you don't need a ribbon button, call directly from form events:

1. **Add Form Libraries:**

   - Form Properties → Events → Form Libraries
   - Add: `contoso_PowerDialog.js`, `contoso_RibbonCommands.js`

2. **Add Event Handler:**
   - Go to **OnLoad** event (or any other event)
   - Add handler: `MyCompany.RibbonCommands.openProductSelector`
   - Check **Pass execution context**

---

## ✅ Step 8: Test It!

1. **Open your Model-driven app**
2. **Navigate to a record** (or list view if ribbon button)
3. **Click your ribbon button** (or trigger your form event)
4. **Custom Page should open** with data loaded
5. **Interact and click Submit** in Custom Page
6. **Check console** for received data: `console.log`
7. ✅ **Success!** Data flows both ways

---

## 🧪 Testing Checklist

- [ ] Custom Page opens when button clicked
- [ ] Custom Page receives data (`BridgeControl.receivedData` is not blank)
- [ ] Custom Page displays data correctly (using `With()` pattern)
- [ ] Submit button triggers send
- [ ] Model-driven app receives response
- [ ] `onResponse` callback is called
- [ ] Data is correct in callback
- [ ] Dialog closes after submit
- [ ] Console shows no errors

---

## 🐛 Troubleshooting

### Custom Page doesn't receive data

1. Check `BridgeControl.receivedData` property is bound
2. Use `With()` for safe data access:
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
3. Enable debug mode: `BridgeControl.debug = true`

### Model-driven doesn't receive response

1. Verify `sendSignal` increments:
   ```javascript
   Set(varSendSignal, varSendSignal + 1);
   ```
2. Check `payloadJson` is bound to `JSON(varPayload)`
3. Check browser console for origin errors

### Dialog doesn't open

1. Verify Custom Page logical name is correct
2. Check Custom Page is published
3. Verify user has permission to access Custom Page
4. Check browser console for errors

---

## 📖 Full Documentation

For complete API reference, advanced scenarios, and detailed examples:

👉 **See [DOCUMENTATION.md](./DOCUMENTATION.md)**

---

## 🎯 Complete Example

**Model-driven (RibbonCommands.js):**

```javascript
PowerDialog.openDialog({
  formContext: primaryControl,
  customPageName: "contoso_productselector",
  customData: {
    accountId: recordId,
    maxSelections: 5,
  },
  onResponse: function (payload, context) {
    console.log("Selected:", payload.products);
    // Access formContext from context parameter
    if (context.formContext) {
      context.formContext.data.refresh();
    }
  },
});
```

**Custom Page (Use With() to access data):**

```javascript
// In a Label or other control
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
    "Account: " & Text(d.accountId) & " - Max: " & Text(d.maxSelections)
  )
);
```

**Custom Page (Submit Button):**

```javascript
Set(varPayload, {
  products: Gallery1.Selected,
  count: CountRows(Gallery1.Selected),
});
Set(varSendSignal, varSendSignal + 1);
```

**PCF Properties:**

- payloadJson: `JSON(varPayload)`
- sendSignal: `varSendSignal`

---

## 📦 What's Included

```
power-dialog/
├── README.md                          # This file
├── DOCUMENTATION.md                   # Complete API reference
├── LICENSE                            # MIT License
│
├── pcf/                               # PCF Control source
│   ├── PowerDialog/
│   │   ├── index.ts                   # PCF lifecycle
│   │   ├── Bridge.ts                  # React component
│   │   └── ControlManifest.Input.xml  # PCF manifest
│   └── package.json
│
└── modeldriven/                       # Model-driven library
    └── lib/
        └── PowerDialog.js             # JavaScript library
```

---

## 🤝 Contributing

Contributions welcome! Please open an issue or pull request.

---

## 📄 License

MIT License - See [LICENSE](./LICENSE) file

---

## ⭐ Show Your Support

If this helps you, please star the repo!

**Built with ❤️ for the Power Platform Community**
