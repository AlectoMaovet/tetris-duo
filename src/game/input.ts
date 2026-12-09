import type { DuoEngine } from "./engine";
import type { Hand, Settings } from "./types";

type Action = "left" | "right" | "cw" | "ccw" | "soft" | "hard" | "hold";
type Binding = { hand: Hand; action: Action };
type Repeat = { binding: Binding; startedAt: number; repeatedAt: number };

type Callbacks = {
  start: () => void;
  pause: () => void;
  changed: (pressed: Set<string>) => void;
};

const bindings: Record<string, Binding> = {
  KeyA: { hand: "left", action: "left" },
  KeyD: { hand: "left", action: "right" },
  KeyW: { hand: "left", action: "cw" },
  KeyQ: { hand: "left", action: "ccw" },
  KeyZ: { hand: "left", action: "ccw" },
  KeyS: { hand: "left", action: "soft" },
  KeyF: { hand: "left", action: "hard" },
  ShiftLeft: { hand: "left", action: "hard" },
  KeyE: { hand: "left", action: "hold" },
  KeyC: { hand: "left", action: "hold" },
  ArrowLeft: { hand: "right", action: "left" },
  ArrowRight: { hand: "right", action: "right" },
  ArrowUp: { hand: "right", action: "cw" },
  Slash: { hand: "right", action: "ccw" },
  Period: { hand: "right", action: "ccw" },
  ArrowDown: { hand: "right", action: "soft" },
  Enter: { hand: "right", action: "hard" },
  ShiftRight: { hand: "right", action: "hard" },
  Backslash: { hand: "right", action: "hold" },
  KeyM: { hand: "right", action: "hold" }
};

export class InputController {
  private pressed = new Set<string>();
  private repeats = new Map<string, Repeat>();

  constructor(private engine: DuoEngine, private settings: () => Settings, private callbacks: Callbacks) {}

  press(code: string, now: number) {
    if (code === "KeyR") {
      this.callbacks.start();
      return true;
    }
    if (code === "KeyP" || code === "Escape") {
      this.callbacks.pause();
      return true;
    }
    if ((this.engine.phase === "title" || this.engine.phase === "over" || this.engine.phase === "victory") && (code === "Enter" || code === "Space")) {
      this.callbacks.start();
      return true;
    }
    if (this.engine.phase !== "playing") return false;
    let binding = bindings[code];
    if (code === "Space") {
      const action = this.settings().spaceAction;
      if (action === "off") return true;
      if (action === "both") {
        this.engine.hardDrop("left", now);
        this.engine.hardDrop("right", now);
        this.mark(code);
        return true;
      }
      binding = { hand: "left", action: "hard" };
    }
    if (!binding) return false;
    this.perform(binding, now);
    if (binding.action === "left" || binding.action === "right" || binding.action === "soft") {
      this.repeats.set(code, { binding, startedAt: now, repeatedAt: now });
    }
    this.mark(code);
    return true;
  }

  release(code: string) {
    this.pressed.delete(code);
    this.repeats.delete(code);
    this.callbacks.changed(new Set(this.pressed));
  }

  update(now: number) {
    for (const repeat of this.repeats.values()) {
      const { binding } = repeat;
      const horizontal = binding.action === "left" || binding.action === "right";
      const delay = horizontal ? this.settings().das : 45;
      const interval = horizontal ? this.settings().arr : Math.max(24, this.settings().arr);
      if (now - repeat.startedAt >= delay && now - repeat.repeatedAt >= interval) {
        this.perform(binding, now);
        repeat.repeatedAt = now;
      }
    }
  }

  clear() {
    this.pressed.clear();
    this.repeats.clear();
    this.callbacks.changed(new Set());
  }

  private mark(code: string) {
    this.pressed.add(code);
    this.callbacks.changed(new Set(this.pressed));
  }

  private perform(binding: Binding, now: number) {
    switch (binding.action) {
      case "left": this.engine.move(binding.hand, -1, now); break;
      case "right": this.engine.move(binding.hand, 1, now); break;
      case "cw": this.engine.rotate(binding.hand, 1, now); break;
      case "ccw": this.engine.rotate(binding.hand, -1, now); break;
      case "soft": this.engine.softDrop(binding.hand, now); break;
      case "hard": this.engine.hardDrop(binding.hand, now); break;
      case "hold": this.engine.hold(binding.hand, now); break;
    }
  }
}
