declare module "./assets" {
  export function advAsset(name: string): string;
}

declare module "./melt" {
  export function meltDoor(
    door: HTMLElement,
    leaf: HTMLElement,
    options?: {
      seed?: number;
      duration?: number;
      frost?: string;
      onDone?: () => void;
    },
  ): () => void;
}

declare module "./stage" {
  export const OPEN_END: number;
  export const TIMES: {
    fly: number;
    pop: number;
    [key: string]: number;
  };
  export function prepareStage(
    theme: "light" | "dark",
    options?: { urgent?: boolean },
  ): { ready: Promise<boolean> };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export function takeStage(theme: "light" | "dark"): any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export function disposeStage(stage: any): void;
  export function drawTileFace(
    el: HTMLElement,
    pixelRatio: number,
  ): HTMLCanvasElement;
}
