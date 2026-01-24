import { IInputs, IOutputs } from "./generated/ManifestTypes";
import * as React from "react";
import { createRoot, Root } from "react-dom/client";
import { Bridge } from "./Bridge";

export class CustomPageResponse
  implements ComponentFramework.StandardControl<IInputs, IOutputs>
{
  private container!: HTMLDivElement;
  private context!: ComponentFramework.Context<IInputs>;
  private root: Root | null = null;
  private notifyOutputChanged!: () => void;

  // Store received data from sessionStorage (model-driven → canvas)
  private receivedData: string | undefined = undefined;

  public init(
    context: ComponentFramework.Context<IInputs>,
    notifyOutputChanged: () => void,
    state: ComponentFramework.Dictionary,
    container: HTMLDivElement
  ): void {
    this.context = context;
    this.container = container;
    this.notifyOutputChanged = notifyOutputChanged;

    // Read data from sessionStorage (sent by model-driven app)
    this.loadDataFromSessionStorage();

    // Create React 18 root
    this.root = createRoot(this.container as unknown as HTMLElement);
    this.renderControl();
  }

  public updateView(context: ComponentFramework.Context<IInputs>): void {
    this.context = context;
    this.renderControl();
  }

  public getOutputs(): IOutputs {
    // Output received data to Canvas
    return {
      receivedData: this.receivedData,
    };
  }

  public destroy(): void {
    if (this.root) {
      this.root.unmount();
      this.root = null;
    }
  }

  /**
   * Load custom data from sessionStorage that was set by the model-driven app
   * before opening the Custom Page dialog.
   */
  private loadDataFromSessionStorage(): void {
    try {
      const storageKey = sessionStorage.getItem("PowerDialog_CurrentKey");
      if (storageKey) {
        const data = sessionStorage.getItem(storageKey);
        if (data) {
          this.receivedData = data; // Store as JSON string
          this.notifyOutputChanged(); // Notify Canvas that output is ready
        }
      }
    } catch (error) {
      // sessionStorage might be unavailable in some contexts (e.g., iframe restrictions)
      console.warn(
        "[CustomPageResponse] Could not read from sessionStorage:",
        error
      );
    }
  }

  private renderControl(): void {
    if (!this.root) {
      return;
    }

    const { parameters } = this.context;

    // Read inputs safely (some may be undefined depending on manifest)
    const payloadJson =
      (parameters.payloadJson && parameters.payloadJson.raw) ?? null;
    const sendSignal =
      (parameters.sendSignal && parameters.sendSignal.raw) ?? null;
    const targetOrigin =
      (parameters.targetOrigin && parameters.targetOrigin.raw) ?? null;
    const debug = (parameters.debug && parameters.debug.raw) ?? false; // TwoOptions -> boolean

    const element = React.createElement(Bridge, {
      payloadJson,
      sendSignal,
      targetOrigin,
      debug,
    });

    this.root.render(element);
  }
}
