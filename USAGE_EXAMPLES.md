# PowerDialog.CustomPageResponse - Usage Examples

## 🎯 Overview

This PCF control provides **bidirectional data flow** between Model-driven apps and Custom Pages:

- **Model-driven → Custom Page**: Pass custom data via sessionStorage
- **Custom Page → Model-driven**: Return results via postMessage

---

## 📤 Part 1: Sending Data FROM Model-driven TO Custom Page

### Model-driven Side (JavaScript)

```javascript
// In your ribbon command or form script
PowerDialog.CustomPageResponse.openDialog({
  formContext: primaryControl,
  customPageName: "your_custompage_name", // Replace with your Custom Page logical name
  title: "Select Products",

  // NEW: Pass any custom data you want!
  customData: {
    mode: "multiselect",
    maxItems: 5,
    filters: {
      category: "Electronics",
      status: "Active",
      priceRange: { min: 0, max: 1000 },
    },
    metadata: {
      userId: Xrm.Utility.getGlobalContext().userSettings.userId,
      userName: Xrm.Utility.getGlobalContext().userSettings.userName,
      timestamp: new Date().toISOString(),
    },
  },

  // Security: Always set targetOrigin in production!
  targetOrigin: window.location.origin,

  // Callback when Custom Page sends data back
  onResponse: function (payload) {
    console.log("Received from Custom Page:", payload);
    // Process the response...
  },
});
```

### Custom Page Side (Canvas App)

**Step 1: Add the PCF Control**

- Insert `PowerDialog.CustomPageResponse` control onto your Custom Page
- Name it: `BridgeControl` (or any name you prefer)
- Set properties:
  - **Width**: 1 (invisible)
  - **Height**: 1 (invisible)
  - **Visible**: `false` (or keep visible and set `debug` to `true` for testing)

**Step 2: Read the Input Data**

The control automatically reads from sessionStorage on load and exposes it via the `receivedData` output property.

```javascript
// In your OnStart or OnVisible event of the Custom Page Screen:

// Parse the received data from the PCF output
Set(
  varInputData,
  If(
    !IsBlank(BridgeControl.receivedData),
    ParseJSON(BridgeControl.receivedData),
    Blank()
  )
);

// Now you can access properties:
// varInputData.mode          => "multiselect"
// varInputData.maxItems      => 5
// varInputData.filters.category => "Electronics"
// varInputData.metadata.userId  => the user GUID
```

**Step 3: Use the Data in Your App**

```javascript
// Example: Show max items in a label
Label1.Text = "You can select up to " & Text(varInputData.maxItems) & " items";

// Example: Filter a gallery based on received category
Gallery1.Items = Filter(
  Products,
  (Category = varInputData.filters.category),
  (Status.Value = "Active")
);

// Example: Display user name
WelcomeLabel.Text = "Hello, " & varInputData.metadata.userName;
```

---

## 📥 Part 2: Sending Data FROM Custom Page TO Model-driven

### Custom Page Side (Canvas App)

**Step 1: Build Your Response Payload**

```javascript
// When user clicks "Submit" or "OK" button:
Set(varPayload, {
  success: true,
  selectedItems: Gallery1.AllItems,
  userComment: TextInput1.Text,
  timestamp: Text(Now(), DateTimeFormat.ISO8601),
});

// Increment the signal to trigger sending
Set(varSendSignal, varSendSignal + 1);
```

**Step 2: Bind PCF Properties**

In the PCF control properties:

- **payloadJson**: `JSON(varPayload, JSONFormat.IndentFour)`
- **sendSignal**: `varSendSignal`
- **targetOrigin**: `"https://yourorg.crm.dynamics.com"` (your environment URL)
- **debug**: `false` (or `true` to see debug UI)

### Model-driven Side (JavaScript)

The `onResponse` callback receives the payload:

```javascript
PowerDialog.CustomPageResponse.openDialog({
  // ... other options ...

  onResponse: function (payload) {
    if (payload.success) {
      // Process selected items
      payload.selectedItems.forEach(function (item) {
        console.log("Selected:", item.name, item.id);
      });

      // Show confirmation
      Xrm.Navigation.openAlertDialog({
        text: "Received " + payload.selectedItems.length + " items!",
        title: "Success",
      });

      // Update form fields, create records, etc.
      // ...
    }
  },
});
```

---

## 🔄 Complete End-to-End Example: Product Selector

### Scenario

A user on an Order form wants to add multiple products. You open a Custom Page with a searchable product gallery, pass filter criteria from the Order, and return the selected products.

### Model-driven Code (Order Form)

```javascript
function openProductSelector(primaryControl) {
  var formContext = primaryControl;
  var orderId = formContext.data.entity.getId();
  var customerId = formContext.getAttribute("customerid").getValue()[0].id;
  var orderType = formContext.getAttribute("ordertypecode").getValue();

  PowerDialog.CustomPageResponse.openDialog({
    formContext: formContext,
    customPageName: "contoso_productselector",
    title: "Select Products for Order",

    customData: {
      orderId: orderId,
      customerId: customerId,
      orderType: orderType,
      existingProductIds: getExistingOrderProducts(formContext), // helper function
      maxProducts: 10,
      showPricing: true,
    },

    targetOrigin: window.location.origin,

    onResponse: function (payload) {
      if (payload.cancelled) {
        console.log("User cancelled product selection");
        return;
      }

      // Create Order Products from selected items
      payload.selectedProducts.forEach(function (product) {
        createOrderProduct(
          orderId,
          product.id,
          product.quantity,
          product.pricePerUnit
        );
      });

      // Refresh the subgrid
      formContext.getControl("orderproducts_subgrid").refresh();

      Xrm.Navigation.openAlertDialog({
        text: "Added " + payload.selectedProducts.length + " products to order",
        title: "Products Added",
      });
    },
  });
}

function getExistingOrderProducts(formContext) {
  // Implementation to fetch existing order products
  return [];
}

function createOrderProduct(orderId, productId, quantity, pricePerUnit) {
  // Implementation to create order product record via WebAPI
  // ...
}
```

### Custom Page Code (Canvas App)

**OnVisible of Screen:**

```javascript
// Read input data from model-driven app
Set(varOrderData, ParseJSON(BridgeControl.receivedData));

// Initialize variables
Set(varSelectedProducts, []);
Set(varSendSignal, 0);

// Load products filtered by order type
ClearCollect(
  colAvailableProducts,
  Filter(
    Products,
    (Status.Value = "Active"),
    (OrderType = varOrderData.orderType),
    // Exclude already added products
    !(ID in varOrderData.existingProductIds)
  )
);

// Show max products message
Set(
  varMaxProductsMessage,
  "Select up to " & Text(varOrderData.maxProducts) & " products"
);
```

**Gallery (Product List):**

```javascript
Gallery_Products.Items = colAvailableProducts;

// Gallery template has:
// - Product name, image, description
// - Quantity spinner
// - "Add" button
```

**Add Button (in gallery):**

```javascript
OnSelect: If(
  CountRows(varSelectedProducts) < varOrderData.maxProducts,
  Collect(varSelectedProducts, {
    id: ThisItem.ID,
    name: ThisItem.Name,
    quantity: Value(TextInput_Quantity.Text),
    pricePerUnit: ThisItem.Price,
  }),
  Notify("Maximum products reached!", NotificationType.Warning)
);
```

**OK Button (Submit):**

```javascript
// Build response payload
OnSelect: Set(varPayload, {
  cancelled: false,
  selectedProducts: varSelectedProducts,
  totalItems: CountRows(varSelectedProducts),
  timestamp: Text(Now(), DateTimeFormat.ISO8601),
});

// Trigger send
Set(varSendSignal, varSendSignal + 1);

// Close dialog (optional - can happen automatically)
// Back();
```

**Cancel Button:**

```javascript
OnSelect: Set(varPayload, { cancelled: true });
Set(varSendSignal, varSendSignal + 1);
```

**PCF Bindings:**

- **payloadJson**: `JSON(varPayload, JSONFormat.IndentFour)`
- **sendSignal**: `varSendSignal`
- **targetOrigin**: `"https://yourorg.crm.dynamics.com"`
- **debug**: `false`

---

## 🎨 Advanced: Custom Dialog Sizing and Positioning

### Example 1: Small Centered Dialog

```javascript
PowerDialog.CustomPageResponse.openDialog({
  customPageName: "contoso_quicknote",
  title: "Quick Note",
  width: 40, // 40% of screen width
  height: 50, // 50% of screen height
  position: 1, // 1 = center (default)
  customData: { noteType: "quick" },
  onResponse: function (payload) {
    console.log("Note saved:", payload);
  },
});
```

### Example 2: Full-Width Side Panel

```javascript
PowerDialog.CustomPageResponse.openDialog({
  customPageName: "contoso_inspector",
  title: "Record Inspector",
  width: 500, // Fixed width
  widthUnit: "px", // Use pixels instead of percentage
  height: 100, // Full height
  heightUnit: "%",
  position: 2, // 2 = side panel
  customData: { recordId: recordId },
  onResponse: function (payload) {
    console.log("Inspection complete:", payload);
  },
});
```

### Example 3: Large Modal for Complex Forms

```javascript
PowerDialog.CustomPageResponse.openDialog({
  customPageName: "contoso_bulkeditor",
  title: "Bulk Edit Records",
  width: 95, // Nearly full screen
  height: 95,
  target: 2, // 2 = dialog (default), 1 = new window
  customData: {
    recordIds: selectedRecords,
    operation: "bulkUpdate",
  },
  onResponse: function (payload) {
    // Refresh the grid after bulk operation
    formContext.getControl("subgrid").refresh();
  },
});
```

### Navigation Options Reference

| Option     | Type   | Default | Description                                        |
| ---------- | ------ | ------- | -------------------------------------------------- |
| width      | number | 80      | Dialog width value                                 |
| widthUnit  | string | "%"     | Unit for width: "%" (percentage) or "px" (pixels)  |
| height     | number | 80      | Dialog height value                                |
| heightUnit | string | "%"     | Unit for height: "%" (percentage) or "px" (pixels) |
| position   | number | 1       | 1 = center of screen, 2 = side panel               |
| target     | number | 2       | 1 = open in new window, 2 = open as dialog (modal) |

---

## 🔒 Security Best Practices

### 1. Always Set targetOrigin

**❌ Bad (Development Only):**

```javascript
targetOrigin: "*"; // DON'T DO THIS IN PRODUCTION!
```

**✅ Good:**

```javascript
targetOrigin: window.location.origin; // Dynamically gets your environment URL
```

**✅ Better (if you know the exact URL):**

```javascript
targetOrigin: "https://yourorg.crm.dynamics.com";
```

### 2. Validate Received Data in Canvas

```javascript
// Check if data is valid before using
If(
  IsBlank(BridgeControl.receivedData),
  // Handle missing data
  Set(varInputData, { mode: "default", maxItems: 5 }),
  // Parse received data
  Set(varInputData, ParseJSON(BridgeControl.receivedData))
);
```

### 3. Sanitize User Input Before Sending Back

```javascript
// Don't just send raw form data - validate first
Set(varPayload, {
  // Only include necessary fields
  selectedIds: Gallery1.AllItems.ID,
  comment: Left(TextInput_Comment.Text, 500), // Limit length
  timestamp: Text(Now()),
  // Don't send sensitive data like passwords, tokens, etc.
});
```

---

## 🐛 Debugging Tips

### Enable Debug Mode

Set `debug: true` in the PCF properties (both in Canvas binding and manifest if needed):

```javascript
// In Custom Page, set PCF property:
BridgeControl.debug = true;
```

You'll see a debug panel showing:

- ✓ Message sent successfully with timestamp
- ✗ Error messages if postMessage fails

### Check Browser Console

**Model-driven side:**

```javascript
// After dialog closes, check global variable
console.log(window.PowerDialog_LastResponse);
// Output: { payload: {...}, receivedAt: "2026-01-24T...", origin: "..." }
```

**Custom Page side:**

```javascript
// Check if data was received
console.log(BridgeControl.receivedData);

// Check sessionStorage directly
console.log(sessionStorage.getItem("PowerDialog_CurrentKey"));
var key = sessionStorage.getItem("PowerDialog_CurrentKey");
console.log(sessionStorage.getItem(key));
```

### Common Issues

#### Issue: Canvas shows blank/undefined for receivedData

**Causes:**

- Model-driven didn't set `customData` parameter
- sessionStorage was cleared before Canvas loaded
- sessionStorage blocked by browser privacy settings

**Fix:**

```javascript
// In Custom Page, add fallback:
Set(
  varInputData,
  If(
    IsBlank(BridgeControl.receivedData),
    { mode: "default" }, // Fallback default data
    ParseJSON(BridgeControl.receivedData)
  )
);
```

#### Issue: onResponse never fires

**Causes:**

- `payloadJson` binding is incorrect
- `sendSignal` never changes (still 0)
- `targetOrigin` mismatch

**Fix:**

- Verify PCF bindings in Canvas
- Add debug label: `"Signal: " & Text(varSendSignal)`
- Check browser console for origin errors

#### Issue: Data is truncated or malformed

**Cause:** JSON parsing error

**Fix:**

```javascript
// Use JSONFormat.IndentFour for cleaner JSON
payloadJson: JSON(varPayload, JSONFormat.IndentFour)

// If still issues, stringify manually:
payloadJson: Concatenate(
  "{",
  """success"": true,",
  """count"": ", Text(CountRows(colItems)),
  "}"
)
```

---

## 📚 Advanced Patterns

### Pattern 1: Multi-Step Wizard

```javascript
// Pass current step and previous selections
customData: {
  wizardStep: 2,
  previousSelections: {
    step1: { category: "Hardware" },
    step2: { vendor: "Contoso" }
  }
}
```

### Pattern 2: Conditional Rendering

```javascript
// In Canvas OnVisible:
If(
  (varInputData.mode = "readonly"),
  UpdateContext({ showEditButtons: false }),
  UpdateContext({ showEditButtons: true })
);
```

### Pattern 3: Passing Record Collections

```javascript
// Model-driven side: Convert retrieved records to plain objects
customData: {
  relatedContacts: retrievedContacts.map(function (c) {
    return {
      id: c.contactid,
      name: c.fullname,
      email: c.emailaddress1,
    };
  });
}
```

---

## ✅ Testing Checklist

- [ ] Model-driven opens dialog successfully
- [ ] Custom Page receives `customData` in `receivedData` output
- [ ] Canvas can parse JSON and display data
- [ ] User can interact with Custom Page
- [ ] Submit button increments `sendSignal`
- [ ] Model-driven `onResponse` callback fires
- [ ] Payload structure matches expectations
- [ ] sessionStorage is cleaned up after response
- [ ] Dialog close without submit doesn't break anything
- [ ] Multiple sequential dialogs work correctly
- [ ] Works in form iframe context (ribbon button)
- [ ] Works in main app context (dashboard button)
- [ ] Security: Wrong `targetOrigin` blocks message (intentional test)

---

## 🚀 Next Steps

1. **Replace placeholder values:**

   - `customPageName: "your_custompage_name"`
   - `targetOrigin: "https://yourorg.crm.dynamics.com"`

2. **Design your data contract:**

   - Document what fields you'll pass in `customData`
   - Document what fields you'll return in `payload`

3. **Implement error handling:**

   - Handle cases where data is missing
   - Show user-friendly messages

4. **Test thoroughly:**

   - Use debug mode during development
   - Test with various data sizes
   - Test edge cases (empty data, large data, special characters)

5. **Document for your team:**
   - Create internal wiki with your specific data schemas
   - Provide example JSON structures
   - Include screenshots of the integration

---

**Need help?** Check the main README.md for architecture details, or review the CODE_REVIEW_CHECKLIST.md for implementation best practices.
