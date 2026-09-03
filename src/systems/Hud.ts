import { ARTIFACT_TOTAL, OBJECTIVES, SCANNER_COOLDOWN } from '../game/constants';
import type { MissionSnapshot, MissionState } from '../game/types';
import { formatMissionTime } from './Persistence';

export class Hud {
  private readonly hud = this.element<HTMLElement>('#hud');
  private readonly title = this.element<HTMLElement>('#title-screen');
  private readonly briefing = this.element<HTMLElement>('#briefing-panel');
  private readonly pause = this.element<HTMLElement>('#pause-menu');
  private readonly failure = this.element<HTMLElement>('#failure-screen');
  private readonly victory = this.element<HTMLElement>('#victory-screen');
  private readonly touchControls = this.element<HTMLElement>('#touch-controls');
  private readonly controls = this.element<HTMLElement>('#controls-modal');
  private readonly settings = this.element<HTMLElement>('#settings-modal');
  private readonly objective = this.element<HTMLElement>('#objective-value');
  private readonly interaction = this.element<HTMLElement>('#interaction-value');
  private readonly interactionPrompt = this.element<HTMLElement>('#interaction-prompt');
  private readonly stateLabel = this.element<HTMLElement>('#mission-state-label');
  private readonly count = this.element<HTMLElement>('#artifact-count');
  private readonly total = this.element<HTMLElement>('#artifact-total');
  private readonly hullFill = this.element<HTMLElement>('#hull-fill');
  private readonly hullValue = this.element<HTMLElement>('#hull-value');
  private readonly scannerValue = this.element<HTMLElement>('#scanner-value');
  private readonly scannerFill = this.element<HTMLElement>('#scanner-fill');
  private readonly stormValue = this.element<HTMLElement>('#storm-value');
  private readonly stormMeter = this.element<HTMLElement>('#storm-meter');
  private readonly timer = this.element<HTMLElement>('#timer-value');
  private readonly seedHud = this.element<HTMLElement>('#hud-seed');
  private readonly seedTitle = this.element<HTMLElement>('#title-seed');
  private readonly bestTitle = this.element<HTMLElement>('#title-best-time');
  private readonly pips = this.element<HTMLElement>('#artifact-pips');
  private readonly toast = this.element<HTMLElement>('#event-toast');
  private readonly damageVignette = this.element<HTMLElement>('#damage-vignette');
  private readonly reducedMotionClassTarget = document.documentElement;
  private toastTimer: number | null = null;

  constructor() {
    this.total.textContent = String(ARTIFACT_TOTAL);
    this.pips.replaceChildren();
    for (let i = 0; i < ARTIFACT_TOTAL; i += 1) {
      const pip = document.createElement('i');
      pip.setAttribute('aria-label', `Artifact ${i + 1} not recovered`);
      this.pips.appendChild(pip);
    }
  }

  showTitle(): void {
    this.hideGameplayPanels();
    this.title.hidden = false;
    this.title.classList.add('screen--visible');
  }

  showBriefing(): void {
    this.hideGameplayPanels();
    this.briefing.hidden = false;
  }

  showHud(): void {
    this.hideGameplayPanels();
    this.hud.hidden = false;
    this.touchControls.hidden = false;
  }

  showPause(objective: string): void {
    this.pause.hidden = false;
    this.element<HTMLElement>('#pause-objective').textContent = objective;
  }

  hidePause(): void {
    this.pause.hidden = true;
  }

  showFailure(copy: string): void {
    this.hud.hidden = true;
    this.touchControls.hidden = true;
    this.failure.hidden = false;
    this.element<HTMLElement>('#failure-copy').textContent = copy;
  }

  showVictory(snapshot: MissionSnapshot, bestTime: number): void {
    this.hud.hidden = true;
    this.touchControls.hidden = true;
    this.victory.hidden = false;
    this.element<HTMLElement>('#result-time').textContent = formatMissionTime(snapshot.missionTime);
    this.element<HTMLElement>('#result-hull').textContent = `${Math.round(snapshot.health)}%`;
    this.element<HTMLElement>('#result-artifacts').textContent = `${String(snapshot.artifactsCollected).padStart(2, '0')} / ${String(snapshot.artifactTotal).padStart(2, '0')}`;
    this.element<HTMLElement>('#result-best-time').textContent = formatMissionTime(bestTime);
    this.element<HTMLElement>('#result-seed').textContent = formatSeed(snapshot.seed);
  }

  hideVictory(): void {
    this.victory.hidden = true;
  }

  openControls(): void {
    this.controls.hidden = false;
  }

  closeControls(): void {
    this.controls.hidden = true;
  }

  openSettings(): void {
    this.settings.hidden = false;
  }

  closeSettings(): void {
    this.settings.hidden = true;
  }

  setSeed(seed: number): void {
    const formatted = formatSeed(seed);
    this.seedHud.textContent = formatted;
    this.seedTitle.textContent = formatted;
  }

  setBestTime(seconds: number | null): void {
    this.bestTitle.textContent = formatMissionTime(seconds);
  }

  setReducedMotion(enabled: boolean): void {
    this.reducedMotionClassTarget.classList.toggle('reduced-motion', enabled);
  }

  update(snapshot: MissionSnapshot, interactionText: string, interactionVisible: boolean): void {
    this.stateLabel.textContent = labelForState(snapshot.state);
    this.objective.textContent = OBJECTIVES[snapshot.state] ?? 'Continue the mission';
    this.interaction.textContent = interactionText;
    this.interactionPrompt.classList.toggle('interaction-prompt--muted', !interactionVisible);
    this.count.textContent = String(snapshot.artifactsCollected);
    this.hullValue.textContent = `${Math.round(snapshot.health)}%`;
    this.hullFill.style.width = `${snapshot.health}%`;
    this.hullFill.classList.toggle('hull-fill--danger', snapshot.health < 35);
    this.timer.textContent = formatMissionTime(snapshot.missionTime);
    this.scannerFill.style.width = `${Math.max(0, 1 - snapshot.scannerCooldown / SCANNER_COOLDOWN) * 100}%`;
    this.scannerValue.innerHTML = snapshot.scannerCooldown > 0.02 ? `${snapshot.scannerCooldown.toFixed(1)}s <kbd>Q</kbd>` : 'READY <kbd>Q</kbd>';
    this.stormMeter.style.setProperty('--storm-danger', `${snapshot.stormDanger * 100}%`);
    this.stormValue.textContent = snapshot.stormLevel <= 0 ? 'CALM' : snapshot.stormDanger > 0.55 ? 'EXPOSURE' : snapshot.stormLevel > 0.6 ? 'SEVERE' : 'INBOUND';
    this.stormMeter.classList.toggle('storm-meter--danger', snapshot.stormDanger > 0.55);
    Array.from(this.pips.children).forEach((pip, index) => {
      pip.classList.toggle('is-found', index < snapshot.artifactsCollected);
      pip.setAttribute('aria-label', `Artifact ${index + 1} ${index < snapshot.artifactsCollected ? 'recovered' : 'not recovered'}`);
    });
  }

  flashPickup(): void {
    this.count.animate([{ transform: 'scale(1.35)', color: '#b8fff1' }, { transform: 'scale(1)', color: '#f4e9cf' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    this.showToast('ARCHIVE SIGNAL CAPTURED', 'success');
  }

  flashDamage(): void {
    this.damageVignette.classList.remove('damage-vignette--active');
    void this.damageVignette.offsetWidth;
    this.damageVignette.classList.add('damage-vignette--active');
  }

  showToast(message: string, tone: 'neutral' | 'success' | 'danger' = 'neutral'): void {
    this.toast.textContent = message;
    this.toast.dataset.tone = tone;
    this.toast.classList.add('event-toast--visible');
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toast.classList.remove('event-toast--visible');
      this.toastTimer = null;
    }, 2400);
  }

  private hideGameplayPanels(): void {
    this.title.hidden = true;
    this.title.classList.remove('screen--visible');
    this.briefing.hidden = true;
    this.pause.hidden = true;
    this.failure.hidden = true;
    this.victory.hidden = true;
    this.hud.hidden = true;
    this.touchControls.hidden = true;
  }

  private element<T extends HTMLElement>(selector: string): T {
    const element = document.querySelector<T>(selector);
    if (!element) throw new Error(`Missing PLANETFALL UI element: ${selector}`);
    return element;
  }
}

function labelForState(state: MissionState): string {
  return state.replace(/([A-Z])/g, ' $1').toUpperCase();
}

export function formatSeed(seed: number): string {
  return `PF-${String(Math.abs(Math.trunc(seed)) % 1_000_000).padStart(6, '0')}`;
}
