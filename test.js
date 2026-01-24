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
      customPageName: "selmy_custompage_5cf7f",

      // Optional: Dialog appearance
      title: "Important Names",
      width: 70,
      height: 80,

      // ✅ IMPORTANT: Pass custom data to Custom Page
      customData: {
        // get muName from field "selmy_whatismyname" on the form
        myName: primaryControl.getAttribute("selmy_whatismyname").getValue(),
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
      onResponse: function (payload) {
        console.log("Received from Custom Page:", payload);

        if (payload.success) {
          // Show success message
          Xrm.Navigation.openAlertDialog({
            text: "Best Manager Reward Goes To " + payload.managerName,
            confirmButtonLabel: "OK",
          });
        }
      },

      // Security: validate origin
      targetOrigin: window.location.origin,
    });
  }

  // Public API
  return {
    openProductSelector: openProductSelector
  };
})();
