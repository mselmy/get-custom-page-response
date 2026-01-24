import { IInputs, IOutputs } from "./generated/ManifestTypes";
import * as React from "react";
import { createRoot, Root } from "react-dom/client";
import { Bridge } from "./Bridge";

/**
 * PowerDialog.CustomPageResponse PCF Control
 *
 * Bidirectional bridge for data exchange between Model-driven apps and Custom Pages:
 * - INBOUND: Reads data from sessionStorage (set by model-driven app) → outputs to Canvas
 * - OUTBOUND: Posts data from Canvas back to model-driven app via window.postMessage
 */
export class CustomPageResponse
  implements ComponentFramework.StandardControl<IInputs, IOutputs>
{
  private container!: HTMLDivElement;
  private context!: ComponentFramework.Context<IInputs>;
  private root: Root | null = null;
  private notifyOutputChanged!: () => void;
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

    this.loadDataFromSessionStorage();
    this.root = createRoot(this.container as unknown as HTMLElement);
    this.renderControl();
  }

  public updateView(context: ComponentFramework.Context<IInputs>): void {
    this.context = context;
    this.renderControl();
  }

  public getOutputs(): IOutputs {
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
   * Reads custom data from sessionStorage that was set by the model-driven app.
   * Data is stored with key "PowerDialog_CurrentKey" pointing to the actual data key.
   */
  private loadDataFromSessionStorage(): void {
    try {
      const storageKey = sessionStorage.getItem("PowerDialog_CurrentKey");
      if (storageKey) {
        const data = sessionStorage.getItem(storageKey);
        if (data) {
          this.receivedData = data;
          this.notifyOutputChanged();
        }
      }
    } catch (error) {
      console.warn(
        "[CustomPageResponse] Could not read sessionStorage:",
        error
      );
    }
  }

  private renderControl(): void {
    if (!this.root) return;

    const { parameters } = this.context;
    const payloadJson = parameters.payloadJson?.raw ?? null;
    const sendSignal = parameters.sendSignal?.raw ?? null;
    const targetOrigin = parameters.targetOrigin?.raw ?? null;
    const debug = parameters.debug?.raw ?? false;

    this.root.render(
      React.createElement(Bridge, {
        payloadJson,
        sendSignal,
        targetOrigin,
        debug,
      })
    );
  }
}
