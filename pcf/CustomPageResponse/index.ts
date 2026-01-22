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

  public init(
    context: ComponentFramework.Context<IInputs>,
    notifyOutputChanged: () => void,
    state: ComponentFramework.Dictionary,
    container: HTMLDivElement
  ): void {
    this.context = context;
    this.container = container;

    // Create React 18 root
    this.root = createRoot(this.container as unknown as HTMLElement);
    this.renderControl();
  }

  public updateView(context: ComponentFramework.Context<IInputs>): void {
    this.context = context;
    this.renderControl();
  }

  public getOutputs(): IOutputs {
    // Input-only bridge control — no outputs
    return {};
  }

  public destroy(): void {
    if (this.root) {
      this.root.unmount();
      this.root = null;
    }
  }

  private renderControl(): void {
    if (!this.root) {
      return;
    }

    const { parameters } = this.context;

    // Read inputs safely (some may be undefined depending on manifest)
    const payloadJson = (parameters.payloadJson && parameters.payloadJson.raw) ?? null;
    const sendSignal = (parameters.sendSignal && parameters.sendSignal.raw) ?? null;
    const targetOrigin = (parameters.targetOrigin && parameters.targetOrigin.raw) ?? null;
    const debug = (parameters.debug && parameters.debug.raw) ?? false; // TwoOptions -> boolean

    const element = React.createElement(Bridge, {
      payloadJson,
      sendSignal,
      targetOrigin,
      debug
    });

    this.root.render(element);
  }
}
