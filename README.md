# PowerDialog.CustomPageResponse

**Enable bidirectional data exchange between Model-driven apps and Custom Pages**

Pass ANY custom data to Custom Pages and receive responses back - no platform limitations!

---

##  What This Does

Send **any JSON data** from Model-driven apps to Custom Pages, and receive **any data back** - bypassing platform limitations!

```javascript
// Model-driven app
PowerDialog.CustomPageResponse.openDialog({
  customPageName: "contoso_productselector",
  customData: { filters: {...}, maxItems: 10 },
  onResponse: function(payload) {
    console.log("Received:", payload);
  }
});
```

---

##  Complete Documentation

 **[See DOCUMENTATION.md for full step-by-step guide](./DOCUMENTATION.md)**

Includes:
-  Complete installation steps
-  PCF deployment (managed solution or build from source)  
-  Web resource setup
-  Custom Page integration
-  Ribbon button configuration
-  Full API reference
-  Troubleshooting guide

---

##  Quick Overview

### 7 Simple Steps:

1. **Deploy PCF** - Import solution from Releases or build from source
2. **Add PowerDialog.js** - Upload as web resource
3. **Add to Form** - Include web resource in form libraries
4. **Create Custom Page** - Add CustomPageResponse PCF control
5. **Configure Canvas** - Bind properties and create formulas
6. **Create Ribbon Command** - Upload RibbonCommands.js web resource
7. **Test** - Click button and see data flow!

---

##  Files Included

| File | Purpose |
|------|---------|
| `README.md` | This file (quick overview) |
| `DOCUMENTATION.md` | **Complete step-by-step guide** |
| `PowerDialog.js` | JavaScript library for Model-driven apps |
| `pcf/` | PCF control source code |
| `modeldriven/dialog-listener/` | Original location of PowerDialog.js |

---

##  Example Use Cases

-  Multi-select lookups with complex filters
-  Bulk record operations
-  Configuration wizards
-  Advanced search dialogs
-  Approval workflows
-  Data import/export interfaces

---

##  Troubleshooting

**Custom Page doesn't receive data?**
- Use reactive formula: `Set(varData, ParseJSON(BridgeControl.receivedData))`
- Don't use OnStart - use OnVisible or With()

**Model-driven doesn't receive response?**
- Increment sendSignal: `Set(varSendSignal, varSendSignal + 1)`
- Check browser console for origin errors

**See full troubleshooting guide in [DOCUMENTATION.md](./DOCUMENTATION.md)**

---

##  Show Your Support

If this helps you, please star the repo!

---

##  License

MIT License - See [LICENSE](./LICENSE) file

---

**Built with  for the Power Platform Community**
