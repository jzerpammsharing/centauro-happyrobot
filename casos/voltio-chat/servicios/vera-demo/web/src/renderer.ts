import { Rive, Layout, Fit, type ViewModelInstance } from "@rive-app/webgl2";
import type { CharacterInputs, CharacterRenderer } from "./contract";

export class RiveCharacter implements CharacterRenderer {
  ready: Promise<void>;
  private vm: ViewModelInstance | null = null;
  private last: Partial<CharacterInputs> = {};

  constructor(canvas: HTMLCanvasElement, src = "/vera.riv") {
    this.ready = new Promise((resolve, reject) => {
      const rive = new Rive({
        src, canvas,
        artboard: "Vera",
        stateMachine: "Vera",
        autoplay: true,
        autoBind: true,
        layout: new Layout({ fit: Fit.Contain }),
        onLoad: () => {
          rive.resizeDrawingSurfaceToCanvas();
          this.vm = rive.viewModelInstance;
          if (!this.vm) return reject(new Error("El .riv no trae view model enlazado"));
          resolve();
        },
        onLoadError: () => reject(new Error("No se pudo cargar " + src)),
      });
      addEventListener("resize", () => rive.resizeDrawingSurfaceToCanvas());
    });
  }

  set(inputs: Partial<CharacterInputs>) {
    if (!this.vm) return;
    for (const k of Object.keys(inputs) as (keyof CharacterInputs)[]) {
      const v = inputs[k]!;
      if (this.last[k] === v) continue;
      const prop = this.vm.number(k);
      if (prop) prop.value = v;
      this.last[k] = v;
    }
  }
}
