import * as THREE from 'three';
import type { InputIntent } from '../game/types';

type PointerState = {
  active: boolean;
  id: number | null;
  centerX: number;
  centerY: number;
  radius: number;
};

export class InputController {
  private readonly keys = new Set<string>();
  private readonly pointer = new THREE.Vector2();
  private readonly look = new THREE.Vector2();
  private readonly keyVector = new THREE.Vector2();
  private readonly pointerState: PointerState = {
    active: false,
    id: null,
    centerX: 0,
    centerY: 0,
    radius: 1,
  };

  private dashDown = false;
  private spaceDown = false;
  private readonly pressed = new Set<'interact' | 'scan' | 'pause' | 'mute' | 'restart'>();
  private readonly intent: InputIntent = {
    move: new THREE.Vector2(),
    look: new THREE.Vector2(),
    boostHeld: false,
    spaceHeld: false,
    interactPressed: false,
    scanPressed: false,
    pausePressed: false,
    mutePressed: false,
    restartPressed: false,
  };

  private readonly onKeyDown = (event: KeyboardEvent) => {
    this.keys.add(event.code);
    if (['Space', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.code === 'Space') this.spaceDown = true;
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      this.dashDown = true;
    }
    if (event.repeat) return;
    if (event.code === 'KeyE' || event.code === 'Enter') this.pressed.add('interact');
    if (event.code === 'KeyQ') this.pressed.add('scan');
    if (event.code === 'Escape') this.pressed.add('pause');
    if (event.code === 'KeyM') this.pressed.add('mute');
    if (event.code === 'KeyR') this.pressed.add('restart');
  };

  private readonly onKeyUp = (event: KeyboardEvent) => {
    this.keys.delete(event.code);
    if (event.code === 'Space') this.spaceDown = false;
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      this.dashDown = false;
    }
  };

  private readonly onPointerMove = (event: PointerEvent) => {
    this.look.set(
      THREE.MathUtils.clamp((event.clientX / Math.max(1, window.innerWidth) - 0.5) * 2, -1, 1),
      THREE.MathUtils.clamp((event.clientY / Math.max(1, window.innerHeight) - 0.5) * 2, -1, 1),
    );
  };

  private readonly onWindowBlur = () => {
    this.keys.clear();
    this.dashDown = false;
    this.spaceDown = false;
    this.pointerState.active = false;
    this.pointer.set(0, 0);
    this.updateKnob();
  };

  private readonly onStickDown = (event: PointerEvent) => {
    event.preventDefault();
    const rect = this.stick.getBoundingClientRect();
    this.pointerState.active = true;
    this.pointerState.id = event.pointerId;
    this.pointerState.centerX = rect.left + rect.width / 2;
    this.pointerState.centerY = rect.top + rect.height / 2;
    this.pointerState.radius = rect.width * 0.42;
    try {
      this.stick.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic test events do not always have a capturable pointer id.
    }
    this.updatePointer(event.clientX, event.clientY);
  };

  private readonly onStickMove = (event: PointerEvent) => {
    if (!this.pointerState.active || event.pointerId !== this.pointerState.id) return;
    event.preventDefault();
    this.updatePointer(event.clientX, event.clientY);
  };

  private readonly onStickUp = (event: PointerEvent) => {
    if (event.pointerId !== this.pointerState.id) return;
    event.preventDefault();
    this.pointerState.active = false;
    this.pointerState.id = null;
    this.pointer.set(0, 0);
    this.updateKnob();
  };

  private readonly onDashDown = (event: PointerEvent) => {
    event.preventDefault();
    this.dashDown = true;
  };

  private readonly onScanDown = (event: PointerEvent) => {
    event.preventDefault();
    this.pressed.add('scan');
  };

  private readonly onInteractDown = (event: PointerEvent) => {
    event.preventDefault();
    this.pressed.add('interact');
  };

  private readonly onDashUp = (event: PointerEvent) => {
    event.preventDefault();
    this.dashDown = false;
  };

  constructor(
    private readonly stick: HTMLElement,
    private readonly knob: HTMLElement,
    private readonly dashButton: HTMLElement,
    private readonly scanButton: HTMLElement,
    private readonly interactButton: HTMLElement,
  ) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    window.addEventListener('blur', this.onWindowBlur);
    this.stick.addEventListener('pointerdown', this.onStickDown);
    this.stick.addEventListener('pointermove', this.onStickMove);
    this.stick.addEventListener('pointerup', this.onStickUp);
    this.stick.addEventListener('pointercancel', this.onStickUp);
    this.dashButton.addEventListener('pointerdown', this.onDashDown);
    this.dashButton.addEventListener('pointerup', this.onDashUp);
    this.dashButton.addEventListener('pointercancel', this.onDashUp);
    this.dashButton.addEventListener('pointerleave', this.onDashUp);
    this.scanButton.addEventListener('pointerdown', this.onScanDown);
    this.interactButton.addEventListener('pointerdown', this.onInteractDown);
  }

  read(): InputIntent {
    this.keyVector.set(0, 0);
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.keyVector.x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.keyVector.x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) this.keyVector.y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) this.keyVector.y += 1;

    this.intent.move.copy(this.keyVector).add(this.pointer);
    if (this.intent.move.lengthSq() > 1) this.intent.move.normalize();
    this.intent.look.copy(this.look);
    this.intent.boostHeld = this.dashDown;
    this.intent.spaceHeld = this.spaceDown;
    this.intent.interactPressed = this.pressed.delete('interact');
    this.intent.scanPressed = this.pressed.delete('scan');
    this.intent.pausePressed = this.pressed.delete('pause');
    this.intent.mutePressed = this.pressed.delete('mute');
    this.intent.restartPressed = this.pressed.delete('restart');
    return this.intent;
  }

  isDashHeld(): boolean {
    return this.dashDown;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('blur', this.onWindowBlur);
    this.stick.removeEventListener('pointerdown', this.onStickDown);
    this.stick.removeEventListener('pointermove', this.onStickMove);
    this.stick.removeEventListener('pointerup', this.onStickUp);
    this.stick.removeEventListener('pointercancel', this.onStickUp);
    this.dashButton.removeEventListener('pointerdown', this.onDashDown);
    this.dashButton.removeEventListener('pointerup', this.onDashUp);
    this.dashButton.removeEventListener('pointercancel', this.onDashUp);
    this.dashButton.removeEventListener('pointerleave', this.onDashUp);
    this.scanButton.removeEventListener('pointerdown', this.onScanDown);
    this.interactButton.removeEventListener('pointerdown', this.onInteractDown);
  }

  private updatePointer(clientX: number, clientY: number): void {
    const dx = clientX - this.pointerState.centerX;
    const dy = clientY - this.pointerState.centerY;
    this.pointer.set(dx / this.pointerState.radius, dy / this.pointerState.radius);
    if (this.pointer.lengthSq() > 1) this.pointer.normalize();
    this.updateKnob();
  }

  private updateKnob(): void {
    const distance = 38;
    this.knob.style.transform = `translate(calc(-50% + ${this.pointer.x * distance}px), calc(-50% + ${this.pointer.y * distance}px))`;
  }
}
