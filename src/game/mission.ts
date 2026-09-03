import { MISSION_STATES, type MissionState } from './types';

const TRANSITIONS: Record<MissionState, readonly MissionState[]> = {
  boot: ['title'],
  title: ['briefing'],
  briefing: ['title', 'orbitalFlight'],
  orbitalFlight: ['atmosphericApproach', 'landing', 'failure', 'paused'],
  atmosphericApproach: ['orbitalFlight', 'landing', 'failure', 'paused'],
  landing: ['landed', 'failure', 'paused'],
  landed: ['roverDeployment', 'exploration', 'paused'],
  roverDeployment: ['exploration', 'paused'],
  exploration: ['artifactCollection', 'stormEscalation', 'returnToShip', 'failure', 'paused'],
  artifactCollection: ['exploration', 'stormEscalation', 'returnToShip', 'failure', 'paused'],
  stormEscalation: ['artifactCollection', 'returnToShip', 'failure', 'paused'],
  returnToShip: ['exploration', 'boarding', 'failure', 'paused'],
  boarding: ['returnToShip', 'launch', 'paused'],
  launch: ['escape', 'failure', 'paused'],
  escape: ['victory', 'failure', 'paused'],
  victory: ['briefing', 'title'],
  failure: ['briefing', 'title'],
  paused: MISSION_STATES.filter((state) => state !== 'boot' && state !== 'paused'),
};

export function canTransition(from: MissionState, to: MissionState): boolean {
  return from !== to && TRANSITIONS[from].includes(to);
}

export class MissionStateMachine {
  private current: MissionState = 'boot';
  private beforePause: MissionState | null = null;
  private readonly history: MissionState[] = ['boot'];

  get state(): MissionState {
    return this.current;
  }

  get previousState(): MissionState | null {
    return this.history.length > 1 ? this.history[this.history.length - 2] : null;
  }

  getHistory(): readonly MissionState[] {
    return this.history;
  }

  transition(next: MissionState): boolean {
    if (!canTransition(this.current, next)) return false;
    this.current = next;
    this.history.push(next);
    return true;
  }

  pause(): boolean {
    if (this.current === 'paused' || !canTransition(this.current, 'paused')) return false;
    this.beforePause = this.current;
    return this.transition('paused');
  }

  resume(): boolean {
    if (this.current !== 'paused' || !this.beforePause) return false;
    const resumeState = this.beforePause;
    this.beforePause = null;
    this.current = resumeState;
    this.history.push(resumeState);
    return true;
  }

  reset(next: MissionState = 'title'): void {
    this.current = 'boot';
    this.beforePause = null;
    this.history.length = 0;
    this.history.push('boot');
    if (next !== 'boot') {
      this.current = next;
      this.history.push(next);
    }
  }
}
