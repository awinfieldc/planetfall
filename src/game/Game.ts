import * as THREE from 'three';
import { InputController } from '../core/InputController';
import { Loop } from '../core/Loop';
import { FrameBudget } from '../core/FrameBudget';
import { createRenderer, resizeRenderer } from '../core/Renderer';
import { Artifact } from '../entities/Artifact';
import { Planet } from '../entities/Planet';
import { Rover } from '../entities/Rover';
import { Ship } from '../entities/Ship';
import { Storm } from '../entities/Storm';
import { ARTIFACT_TOTAL, LANDING_POSITION, MAX_HEALTH, ROVER_BOOST_MULTIPLIER, SAFE_RETURN_RADIUS, SCANNER_COOLDOWN, SHIP_LANDED_POSITION, STORM_DAMAGE, STORM_DAMAGE_INTERVAL, STORM_START_ARTIFACT, seededArtifactPlacements } from './constants';
import { MissionStateMachine } from './mission';
import type { InputIntent, MissionSnapshot, MissionState, PlanetfallDiagnostics, PlanetfallEntitySnapshot, PlanetfallTestHooks, QualityMode } from './types';
import { EffectsSystem } from '../systems/EffectsSystem';
import { AudioSystem } from '../systems/AudioSystem';
import { CameraRig } from '../systems/CameraRig';
import { Hud } from '../systems/Hud';
import { DEFAULT_SETTINGS, loadBestTime, loadSettings, recordBestTime, saveSettings, type PlanetfallSettings } from '../systems/Persistence';
import { COLORS } from '../assets/ProceduralKit';

export class Game {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(48, 1, 0.1, 220);
  private readonly input: InputController;
  private readonly ship = new Ship();
  private readonly rover: Rover;
  private readonly audio = new AudioSystem();
  private readonly effects = new EffectsSystem();
  private readonly hud = new Hud();
  private readonly cameraRig = new CameraRig(this.camera);
  private readonly machine = new MissionStateMachine();
  private readonly ambientLight = new THREE.HemisphereLight('#e9d3aa', '#08151b', 1.35);
  private readonly sun = new THREE.DirectionalLight('#f7d99b', 3.2);
  private readonly landingTarget = new THREE.Vector3(LANDING_POSITION.x, LANDING_POSITION.y, LANDING_POSITION.z);
  private readonly shipLandingTarget = new THREE.Vector3(SHIP_LANDED_POSITION.x, SHIP_LANDED_POSITION.y, SHIP_LANDED_POSITION.z);
  private readonly inputIntent: InputIntent = {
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
  private planet: Planet;
  private storm: Storm;
  private artifacts: Artifact[] = [];
  private settings: PlanetfallSettings = { ...DEFAULT_SETTINGS };
  private quality: QualityMode = 'high';
  private seed = 4219;
  private frame = 0;
  private missionTime = 0;
  private ambientTime = 0;
  private health = MAX_HEALTH;
  private damageTaken = 0;
  private scannerCooldown = 0;
  private stormDamageTimer = 0;
  private surfaceDustTimer = 0;
  private landingElapsed = 0;
  private deploymentElapsed = 0;
  private boardingElapsed = 0;
  private launchElapsed = 0;
  private pageHidden = false;
  private pausedForScreenshot = false;
  private debugUiHidden = true;
  private readonly uiCleanups: Array<() => void> = [];
  private readonly loop: Loop;
  private readonly frameBudget = new FrameBudget();
  private lastRenderMs: number | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.settings = loadSettings();
    this.quality = this.settings.quality;
    this.renderer = createRenderer(canvas);
    this.planet = new Planet(this.seed);
    this.rover = new Rover((x, z) => this.planet.sampleHeight(x, z));
    this.storm = new Storm(this.seed);
    this.input = new InputController(this.requireElement('#touch-stick'), this.requireElement('#touch-knob'), this.requireElement('#dash-button'), this.requireElement('#scan-button'), this.requireElement('#interact-button'));
    this.loop = new Loop((delta) => this.update(delta), () => this.render());

    this.createSceneLighting();
    this.scene.add(this.planet.group, this.ship.group, this.rover.group, this.storm.group, this.effects.group);
    this.cameraRig.snapToTitle();
    this.applySettings(this.settings);
    this.installUiEvents();
    this.installVisibilityHandling();
    this.installTestHooks();
    this.machine.reset('title');
    this.onStateEntered('title');
    this.hud.setSeed(this.seed);
    this.hud.setBestTime(loadBestTime());
    this.publishDiagnostics();
  }

  start(): void {
    this.loop.start();
  }

  dispose(): void {
    this.loop.stop();
    this.input.dispose();
    this.audio.dispose();
    this.effects.dispose();
    this.rover.dispose();
    this.ship.dispose();
    this.clearArtifacts();
    this.planet.dispose();
    this.storm.dispose();
    for (const cleanup of this.uiCleanups) cleanup();
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.__PLANETFALL_TEST_HOOKS__ = undefined;
    window.__THREE_GAME_TEST_HOOKS__ = undefined;
    window.__PLANETFALL_DIAGNOSTICS__ = undefined;
    window.__THREE_GAME_DIAGNOSTICS__ = undefined;
    this.renderer.dispose();
  }

  private update(delta: number): void {
    if (this.pageHidden) return;
    const safeDelta = Math.min(delta, 0.05);
    this.frame += 1;
    this.ambientTime += safeDelta;
    this.inputIntent.move.set(0, 0);
    const intent = this.input.read();
    this.inputIntent.move.copy(intent.move);
    this.inputIntent.look.copy(intent.look);
    this.inputIntent.boostHeld = intent.boostHeld;
    this.inputIntent.spaceHeld = intent.spaceHeld;
    this.inputIntent.interactPressed = intent.interactPressed;
    this.inputIntent.scanPressed = intent.scanPressed;
    this.inputIntent.pausePressed = intent.pausePressed;
    this.inputIntent.mutePressed = intent.mutePressed;
    this.inputIntent.restartPressed = intent.restartPressed;

    if (this.pausedForScreenshot) {
      this.updatePresentation(0);
      return;
    }

    if (this.inputIntent.mutePressed) {
      const muted = this.audio.toggleMuted();
      this.hud.showToast(muted ? 'AUDIO MUTED' : 'AUDIO RESTORED');
    }
    if (this.inputIntent.pausePressed) this.togglePause();
    if (this.machine.state === 'paused') {
      this.updatePresentation(safeDelta);
      return;
    }
    if (this.inputIntent.restartPressed && this.canRestartFromState()) {
      this.startMission();
      return;
    }

    if (!['title', 'briefing', 'victory', 'failure', 'paused', 'boot'].includes(this.machine.state)) {
      this.missionTime += safeDelta;
    }

    this.planet.update(safeDelta, this.ambientTime, this.settings.reducedMotion);
    this.effects.update(safeDelta, this.settings.reducedMotion);

    switch (this.machine.state) {
      case 'title':
      case 'briefing':
        this.updateTitlePresentation(safeDelta);
        break;
      case 'orbitalFlight':
      case 'atmosphericApproach':
        this.updateFlight(safeDelta);
        break;
      case 'landing':
        this.updateLanding(safeDelta);
        break;
      case 'landed':
        this.ship.updateLanded(this.ambientTime);
        if (this.inputIntent.interactPressed) this.enterState('roverDeployment');
        break;
      case 'roverDeployment':
        this.updateDeployment(safeDelta);
        break;
      case 'exploration':
      case 'artifactCollection':
      case 'stormEscalation':
      case 'returnToShip':
      case 'boarding':
        this.updateSurface(safeDelta);
        break;
      case 'launch':
      case 'escape':
        this.updateLaunch(safeDelta);
        break;
      case 'victory':
      case 'failure':
        break;
      default:
        break;
    }
    this.updatePresentation(safeDelta);
  }

  private updateFlight(delta: number): void {
    const distanceToBeacon = this.ship.group.position.distanceTo(this.landingTarget);
    const assist = this.inputIntent.spaceHeld && distanceToBeacon < 5.6;
    this.ship.updateFlight(delta, this.inputIntent, this.settings.sensitivity, assist);
    this.audio.startEngine('ship');
    this.audio.updateEngine(this.ship.velocity.length() / 15);
    if (this.machine.state === 'orbitalFlight' && this.ship.group.position.z < 18) {
      this.enterState('atmosphericApproach');
    }
    const readyToLand = distanceToBeacon < 3.15;
    if (readyToLand && (this.inputIntent.interactPressed || assist || this.ship.velocity.length() < 1.2)) {
      this.enterState('landing');
    }
  }

  private updateLanding(delta: number): void {
    this.landingElapsed += delta;
    this.ship.updateFlight(delta, this.inputIntent, this.settings.sensitivity, true);
    this.ship.group.position.lerp(this.landingTarget, Math.min(1, delta * 2.5));
    this.ship.velocity.multiplyScalar(0.72);
    if (this.landingElapsed > 0.95) {
      this.ship.setLanded();
      this.effects.spawnBurst(this.landingTarget, COLORS.amber, 16, 1.6);
      this.cameraRig.addTrauma(0.2);
      this.audio.landing();
      this.enterState('landed');
    }
  }

  private updateDeployment(delta: number): void {
    this.deploymentElapsed += delta;
    this.ship.updateLanded(this.ambientTime);
    if (this.deploymentElapsed > 0.62) this.rover.deploy();
    if (this.deploymentElapsed > 1.15) {
      this.effects.spawnBurst(this.rover.group.position, COLORS.cyan, 10, 1.3);
      this.audio.objective();
      this.enterState('exploration');
    }
  }

  private updateSurface(delta: number): void {
    const activeRoverState = this.machine.state !== 'boarding';
    if (activeRoverState) {
      this.rover.update(delta, this.inputIntent, ROVER_BOOST_MULTIPLIER);
      for (const artifact of this.artifacts) artifact.update(delta, this.missionTime, this.settings.reducedMotion);
      this.audio.startEngine('rover');
      this.audio.updateEngine(this.rover.velocity.length() / 9);
      this.surfaceDustTimer -= delta;
      if (this.rover.velocity.length() > 1.2 && this.surfaceDustTimer <= 0) {
        this.effects.spawnDust(this.rover.group.position, this.rover.velocity);
        this.surfaceDustTimer = 0.08;
      }
    } else {
      this.audio.stopEngine();
    }

    this.scannerCooldown = Math.max(0, this.scannerCooldown - delta);
    const artifactsCollected = this.getArtifactCount();
    const stormLevel = this.getStormLevel(artifactsCollected);
    if (artifactsCollected >= STORM_START_ARTIFACT) {
      this.storm.setActive(true);
      this.storm.update(delta, this.missionTime, stormLevel, this.settings.reducedMotion);
    }
    const stormDanger = this.storm.dangerAt(this.rover.group.position.x, this.rover.group.position.z);
    if (stormDanger > 0.56 && activeRoverState) {
      this.stormDamageTimer += delta;
      if (this.stormDamageTimer >= STORM_DAMAGE_INTERVAL) {
        this.stormDamageTimer = 0;
        this.applyDamage(STORM_DAMAGE * (0.8 + stormLevel * 0.5));
      }
    } else {
      this.stormDamageTimer = Math.max(0, this.stormDamageTimer - delta * 1.3);
    }

    if (this.inputIntent.scanPressed && this.scannerCooldown <= 0 && activeRoverState) this.scanForArtifact();
    if (activeRoverState) this.checkArtifactInteraction();

    if (this.machine.state === 'exploration' && artifactsCollected > 0 && artifactsCollected < ARTIFACT_TOTAL) this.enterState('artifactCollection');
    if ((this.machine.state === 'artifactCollection' || this.machine.state === 'exploration') && artifactsCollected >= STORM_START_ARTIFACT) this.enterState('stormEscalation');
    if (artifactsCollected >= ARTIFACT_TOTAL && this.machine.state !== 'returnToShip' && this.machine.state !== 'boarding') this.enterState('returnToShip');
    if (this.machine.state === 'returnToShip' && this.rover.distanceTo(this.shipLandingTarget) < SAFE_RETURN_RADIUS && this.inputIntent.interactPressed) this.enterState('boarding');
    if (this.machine.state === 'boarding') {
      this.boardingElapsed += delta;
      if (this.boardingElapsed > 0.15 && this.inputIntent.interactPressed) this.enterState('launch');
    }
  }

  private updateLaunch(delta: number): void {
    this.audio.startEngine('ship');
    this.launchElapsed += delta;
    const progress = this.ship.updateLaunch(delta);
    if (progress > 0.16 && this.machine.state === 'launch') this.enterState('escape');
    if (progress >= 1 && this.launchElapsed > 5.6) this.completeMission();
  }

  private updateTitlePresentation(_delta: number): void {
    this.ship.group.visible = true;
    this.ship.group.position.set(0, 5.2 + Math.sin(this.ambientTime * 0.8) * 0.4, 31 + Math.sin(this.ambientTime * 0.34) * 1.5);
    this.ship.group.rotation.y = Math.sin(this.ambientTime * 0.35) * 0.12;
    this.ship.setThrusterIntensity(0.17 + Math.sin(this.ambientTime * 2.2) * 0.04);
    this.audio.stopEngine();
  }

  private updatePresentation(delta: number): void {
    const state = this.machine.state;
    const target = this.getCameraTarget(state);
    const look = this.inputIntent.look;
    this.cameraRig.update(delta, state, target, look, this.ambientTime, this.settings.reducedMotion);
    this.updateHud();
    this.publishDiagnostics();
  }

  private getCameraTarget(state: MissionState): THREE.Vector3 {
    if (state === 'title' || state === 'briefing' || state === 'victory') return this.planet.center;
    if (state === 'orbitalFlight' || state === 'atmosphericApproach' || state === 'landing' || state === 'launch' || state === 'escape') return this.ship.group.position;
    return this.rover.group.position;
  }

  private updateHud(): void {
    const snapshot = this.getSnapshot();
    const text = this.getInteractionText(snapshot);
    const visible = ['orbitalFlight', 'atmosphericApproach', 'landing', 'landed', 'roverDeployment', 'exploration', 'artifactCollection', 'stormEscalation', 'returnToShip', 'boarding', 'launch', 'escape'].includes(snapshot.state);
    this.hud.update(snapshot, text, visible);
  }

  private getInteractionText(snapshot: MissionSnapshot): string {
    if (snapshot.state === 'orbitalFlight') return 'Pilot toward the amber beacon';
    if (snapshot.state === 'atmosphericApproach') return 'Hold Space near the beacon for landing assist';
    if (snapshot.state === 'landing') return 'Touchdown sequence armed';
    if (snapshot.state === 'landed') return 'Deploy the recovery rover';
    if (snapshot.state === 'roverDeployment') return 'Rover systems synchronizing';
    if (snapshot.state === 'returnToShip') return this.rover.distanceTo(this.shipLandingTarget) < SAFE_RETURN_RADIUS ? 'Board the ship — press E' : 'Return to the landed ship';
    if (snapshot.state === 'boarding') return 'Press E to launch';
    if (snapshot.state === 'launch' || snapshot.state === 'escape') return 'Burn confirmed — hold course';
    if (snapshot.state === 'exploration' || snapshot.state === 'artifactCollection' || snapshot.state === 'stormEscalation') {
      const nearby = this.nearestUncollectedArtifact();
      if (nearby && nearby.distance < 1.7) return `Press E to recover ${nearby.artifact.label}`;
      if (snapshot.stormDanger > 0.56) return 'Exposure detected — steer outside the storm ring';
      return snapshot.artifactsCollected < ARTIFACT_TOTAL ? 'Q scans the nearest uncollected signal' : 'Return to the ship';
    }
    return 'Mission control standing by';
  }

  private checkArtifactInteraction(): void {
    const nearby = this.nearestUncollectedArtifact();
    if (!nearby || nearby.distance > 1.55 || !this.inputIntent.interactPressed) return;
    nearby.artifact.collect();
    this.effects.spawnBurst(nearby.artifact.group.position, COLORS.cyanBright, 18, 1.9);
    this.cameraRig.addTrauma(0.12);
    this.audio.pickup(nearby.artifact.index);
    this.hud.flashPickup();
  }

  private scanForArtifact(): void {
    const nearest = this.nearestUncollectedArtifact();
    this.scannerCooldown = SCANNER_COOLDOWN;
    this.effects.spawnPulse(this.rover.group.position, COLORS.cyan, 7.2, 0.9);
    this.audio.scan();
    if (!nearest) {
      this.hud.showToast('ALL SIGNALS CAPTURED // RETURN TO SHIP', 'success');
      return;
    }
    const dx = nearest.artifact.group.position.x - this.rover.group.position.x;
    const dz = nearest.artifact.group.position.z - this.rover.group.position.z;
    const bearing = (Math.atan2(dx, -dz) * 180) / Math.PI;
    const cardinal = bearing >= -22.5 && bearing < 22.5 ? 'NORTH' : bearing >= 22.5 && bearing < 67.5 ? 'NORTH-EAST' : bearing >= 67.5 && bearing < 112.5 ? 'EAST' : bearing >= 112.5 && bearing < 157.5 ? 'SOUTH-EAST' : bearing >= 157.5 || bearing < -157.5 ? 'SOUTH' : bearing >= -157.5 && bearing < -112.5 ? 'SOUTH-WEST' : bearing >= -112.5 && bearing < -67.5 ? 'WEST' : 'NORTH-WEST';
    this.hud.showToast(`SCANNER BEARING // ${cardinal} // ${nearest.distance.toFixed(1)}M`);
  }

  private applyDamage(amount: number): void {
    const before = this.health;
    this.health = Math.max(0, Math.min(MAX_HEALTH, this.health - Math.max(0, amount)));
    this.damageTaken += before - this.health;
    this.hud.flashDamage();
    this.effects.spawnBurst(this.rover.group.position, COLORS.danger, 7, 0.8);
    this.cameraRig.addTrauma(0.22);
    this.audio.damage();
    if (this.health <= 0) {
      this.machine.reset('failure');
      this.onStateEntered('failure');
    }
  }

  private enterState(next: MissionState): boolean {
    if (!this.machine.transition(next)) return false;
    this.onStateEntered(next);
    return true;
  }

  private onStateEntered(state: MissionState): void {
    switch (state) {
      case 'title':
        this.hud.showTitle();
        this.hud.setBestTime(loadBestTime());
        this.planet.setSurfaceVisible(false);
        this.storm.setActive(false);
        this.ship.group.visible = true;
        this.cameraRig.snapToTitle();
        break;
      case 'briefing':
        this.hud.showBriefing();
        this.audio.click();
        break;
      case 'orbitalFlight':
        this.hud.showHud();
        this.planet.setSurfaceVisible(false);
        this.ship.group.visible = true;
        this.rover.group.visible = false;
        this.storm.setActive(false);
        this.hud.showToast('DESCENT WINDOW OPEN // FOLLOW THE AMBER BEACON');
        break;
      case 'atmosphericApproach':
        this.hud.showToast('ATMOSPHERIC INTERFACE // STABILIZE FOR TOUCHDOWN');
        break;
      case 'landing':
        this.landingElapsed = 0;
        this.hud.showToast('LANDING ASSIST ENGAGED // HOLD STEADY', 'success');
        break;
      case 'landed':
        this.planet.setSurfaceVisible(true);
        this.ship.setLanded();
        this.hud.showToast('TOUCHDOWN CONFIRMED // ROVER READY', 'success');
        break;
      case 'roverDeployment':
        this.deploymentElapsed = 0;
        this.hud.showToast('ROVER DEPLOYMENT // SURFACE MAP ONLINE');
        break;
      case 'exploration':
        this.planet.setSurfaceVisible(true);
        this.rover.group.visible = true;
        for (const artifact of this.artifacts) artifact.setVisible(true);
        this.audio.stopEngine();
        this.hud.showToast('SURFACE MAP ONLINE // SCAN FOR FIVE RELICS');
        break;
      case 'artifactCollection':
        break;
      case 'stormEscalation':
        this.storm.setActive(true);
        this.audio.stormWarning(this.getStormLevel(this.getArtifactCount()));
        this.hud.showToast(this.getArtifactCount() >= ARTIFACT_TOTAL ? 'STORM PEAK // RETURN TO SHIP' : 'STORM LINE INBOUND // KEEP MOVING', 'danger');
        break;
      case 'returnToShip':
        this.storm.setActive(true);
        this.audio.objective();
        this.hud.showToast('ARCHIVE COMPLETE // RETURN TO SHIP', 'success');
        break;
      case 'boarding':
        this.boardingElapsed = 0;
        this.audio.stopEngine();
        this.hud.showToast('ROVER SECURED // LAUNCH READY', 'success');
        break;
      case 'launch':
        this.launchElapsed = 0;
        this.rover.group.visible = false;
        this.ship.group.visible = true;
        this.audio.launch();
        this.effects.spawnBurst(this.ship.group.position, COLORS.amberBright, 22, 2.4);
        this.hud.showToast('LAUNCH BURN // CLEARING SURFACE', 'success');
        break;
      case 'escape':
        this.hud.showToast('ATMOSPHERE CLEAR // ARCHIVE SECURED', 'success');
        break;
      case 'victory': {
        this.audio.stopEngine();
        this.audio.victory();
        const best = recordBestTime(this.missionTime);
        this.hud.showVictory(this.getSnapshot(), best);
        this.hud.setBestTime(best);
        break;
      }
      case 'failure':
        this.audio.stopEngine();
        this.storm.setActive(false);
        this.hud.showFailure('Hull integrity reached zero inside the electrical storm. Read the warning ring, then try a wider return lane.');
        break;
      default:
        break;
    }
  }

  private startMission(): void {
    void this.audio.unlock();
    this.ensureSeededWorld();
    this.clearArtifacts();
    this.planet.setSurfaceVisible(false);
    this.ship.resetFlight();
    this.rover.reset();
    this.storm.reset(this.seed);
    this.effects.clear();
    this.buildArtifacts();
    this.health = MAX_HEALTH;
    this.damageTaken = 0;
    this.missionTime = 0;
    this.scannerCooldown = 0;
    this.stormDamageTimer = 0;
    this.surfaceDustTimer = 0;
    this.landingElapsed = 0;
    this.deploymentElapsed = 0;
    this.boardingElapsed = 0;
    this.launchElapsed = 0;
    this.machine.reset('orbitalFlight');
    this.hud.closeControls();
    this.hud.closeSettings();
    this.onStateEntered('orbitalFlight');
  }

  private goToTitle(): void {
    this.audio.stopEngine();
    this.machine.reset('title');
    this.onStateEntered('title');
  }

  private togglePause(): void {
    if (this.machine.state === 'paused') {
      if (this.machine.resume()) {
        this.hud.hidePause();
        this.hud.showToast('FLIGHT RECORDER RESUMED');
      }
      return;
    }
    if (!['orbitalFlight', 'atmosphericApproach', 'landing', 'landed', 'roverDeployment', 'exploration', 'artifactCollection', 'stormEscalation', 'returnToShip', 'boarding', 'launch', 'escape'].includes(this.machine.state)) return;
    if (this.machine.pause()) {
      this.hud.showPause(this.getInteractionText(this.getSnapshot()));
      this.audio.stopEngine();
    }
  }

  private canRestartFromState(): boolean {
    return ['orbitalFlight', 'atmosphericApproach', 'landing', 'landed', 'roverDeployment', 'exploration', 'artifactCollection', 'stormEscalation', 'returnToShip', 'boarding', 'launch', 'escape', 'failure', 'victory'].includes(this.machine.state);
  }

  private completeMission(): void {
    if (this.machine.state === 'victory') return;
    this.missionTime = Math.max(1, this.missionTime);
    this.machine.reset('victory');
    this.onStateEntered('victory');
  }

  private buildArtifacts(): void {
    const placements = seededArtifactPlacements(this.seed);
    for (let i = 0; i < placements.length; i += 1) {
      const placement = placements[i];
      const artifact = new Artifact(i, placement, this.planet.sampleHeight(placement.x, placement.z));
      artifact.setVisible(false);
      this.artifacts.push(artifact);
      this.planet.surfaceGroup.add(artifact.group);
    }
  }

  private clearArtifacts(): void {
    for (const artifact of this.artifacts) {
      this.planet.surfaceGroup.remove(artifact.group);
      artifact.dispose();
    }
    this.artifacts.length = 0;
  }

  private getArtifactCount(): number {
    return this.artifacts.filter((artifact) => artifact.collected).length;
  }

  private getStormLevel(count: number): number {
    return count < STORM_START_ARTIFACT ? 0 : Math.min(1, 0.28 + (count - STORM_START_ARTIFACT) * 0.24);
  }

  private nearestUncollectedArtifact(): { artifact: Artifact; distance: number } | null {
    let nearest: { artifact: Artifact; distance: number } | null = null;
    for (const artifact of this.artifacts) {
      if (artifact.collected) continue;
      const distance = this.rover.group.position.distanceTo(artifact.group.position);
      if (!nearest || distance < nearest.distance) nearest = { artifact, distance };
    }
    return nearest;
  }

  private getSnapshot(): MissionSnapshot {
    const state = this.machine.state;
    const stormLevel = this.getStormLevel(this.getArtifactCount());
    const stormDanger = this.storm.dangerAt(this.rover.group.position.x, this.rover.group.position.z);
    const player = state === 'orbitalFlight' || state === 'atmosphericApproach' || state === 'landing' || state === 'launch' || state === 'escape' ? this.ship : this.rover;
    return {
      frame: this.frame,
      state,
      seed: this.seed,
      artifactsCollected: this.getArtifactCount(),
      artifactTotal: ARTIFACT_TOTAL,
      health: this.health,
      damageTaken: this.damageTaken,
      missionTime: this.missionTime,
      scannerCooldown: this.scannerCooldown,
      stormLevel,
      stormDanger,
      player: {
        position: { x: player.group.position.x, y: player.group.position.y, z: player.group.position.z },
        velocity: { x: player.velocity.x, y: player.velocity.y, z: player.velocity.z },
      },
      complete: state === 'victory',
      quality: this.quality,
    };
  }

  private getEntitySnapshot(): PlanetfallEntitySnapshot {
    return {
      ship: {
        x: this.ship.group.position.x,
        y: this.ship.group.position.y,
        z: this.ship.group.position.z,
      },
      rover: {
        x: this.rover.group.position.x,
        y: this.rover.group.position.y,
        z: this.rover.group.position.z,
        heading: this.rover.group.rotation.y,
      },
      artifacts: this.artifacts.map((artifact) => ({
        x: artifact.group.position.x,
        y: artifact.group.position.y,
        z: artifact.group.position.z,
        label: artifact.label,
        collected: artifact.collected,
      })),
      storm: {
        x: this.storm.position.x,
        z: this.storm.position.z,
        active: this.storm.group.visible,
      },
    };
  }

  private installTestHooks(): void {
    const hooks: PlanetfallTestHooks = {
      seed: (value) => {
        if (!Number.isFinite(value)) return;
        this.seed = Math.abs(Math.trunc(value)) >>> 0;
        this.hud.setSeed(this.seed);
      },
      startMission: () => this.startMission(),
      setState: (name) => this.applyTestState(name),
      setCheckpoint: (name) => this.applyTestState(name),
      collectAllArtifacts: () => this.applyTestArtifacts(),
      completeMission: () => this.completeMission(),
      failMission: () => this.failMission(),
      getSnapshot: () => this.getSnapshot(),
      getEntities: () => this.getEntitySnapshot(),
      setPausedForScreenshot: (paused) => { this.pausedForScreenshot = paused; },
      setReducedMotion: (enabled) => { this.settings.reducedMotion = enabled; this.hud.setReducedMotion(enabled); saveSettings(this.settings); },
      hideDebugUi: (hidden) => { this.debugUiHidden = hidden; document.documentElement.dataset.debugHidden = String(this.debugUiHidden); },
      setQuality: (mode) => this.setQuality(mode),
    };
    window.__PLANETFALL_TEST_HOOKS__ = hooks;
    window.__THREE_GAME_TEST_HOOKS__ = hooks;
  }

  private applyTestState(name: string): void {
    if (name === 'active-play' || name === 'orbital-flight') {
      this.startMission();
      return;
    }
    if (name === 'surface-exploration' || name === 'exploration') {
      this.startMission();
      this.prepareSurfaceCheckpoint(0, 'exploration');
      return;
    }
    if (name === 'storm' || name === 'storm-encounter') {
      this.startMission();
      this.prepareSurfaceCheckpoint(2, 'stormEscalation');
      return;
    }
    if (name === 'complete' || name === 'victory') {
      this.applyTestArtifacts();
      this.completeMission();
      return;
    }
    if (name === 'failure' || name === 'fail') {
      this.failMission();
      return;
    }
    console.warn(`Unknown PLANETFALL test state: ${name}`);
  }

  private prepareSurfaceCheckpoint(collectedCount: number, state: MissionState): void {
    this.planet.setSurfaceVisible(true);
    this.ship.setLanded();
    this.rover.deploy();
    for (let i = 0; i < collectedCount; i += 1) this.artifacts[i]?.collect();
    this.machine.reset(state);
    this.onStateEntered(state);
    this.planet.surfaceGroup.visible = true;
    for (const artifact of this.artifacts) artifact.setVisible(true);
  }

  private applyTestArtifacts(): void {
    if (this.artifacts.length === 0) this.startMission();
    this.planet.setSurfaceVisible(true);
    this.rover.deploy();
    for (const artifact of this.artifacts) artifact.collect();
    this.rover.group.position.set(SHIP_LANDED_POSITION.x, this.planet.sampleHeight(SHIP_LANDED_POSITION.x, SHIP_LANDED_POSITION.z) + 0.03, SHIP_LANDED_POSITION.z);
    this.machine.reset('returnToShip');
    this.onStateEntered('returnToShip');
  }

  private failMission(): void {
    this.health = 0;
    this.machine.reset('failure');
    this.onStateEntered('failure');
  }

  private ensureSeededWorld(): void {
    if (this.planet.seed === this.seed) return;
    this.clearArtifacts();
    this.scene.remove(this.planet.group);
    this.planet.dispose();
    this.planet = new Planet(this.seed);
    this.scene.add(this.planet.group);
    this.scene.remove(this.storm.group);
    this.storm.dispose();
    this.storm = new Storm(this.seed);
    this.scene.add(this.storm.group);
  }

  private setQuality(mode: QualityMode): void {
    this.frameBudget.reset(true);
    this.lastRenderMs = null;
    this.quality = mode;
    this.settings.quality = mode;
    this.renderer.shadowMap.enabled = mode === 'high';
    this.renderer.shadowMap.autoUpdate = mode === 'high';
    this.renderer.toneMappingExposure = mode === 'high' ? 1.08 : 0.98;
    saveSettings(this.settings);
    resizeRenderer(this.renderer, this.camera, mode === 'high' ? 1.75 : 1.1);
  }

  private applySettings(settings: PlanetfallSettings): void {
    this.audio.setVolume(settings.volume);
    this.hud.setReducedMotion(settings.reducedMotion);
    this.setQuality(settings.quality);
    this.setSettingInputValues(settings);
  }

  private setSettingInputValues(settings: PlanetfallSettings): void {
    const sensitivity = this.requireElement<HTMLInputElement>('#sensitivity-slider');
    const volume = this.requireElement<HTMLInputElement>('#volume-slider');
    const reduced = this.requireElement<HTMLInputElement>('#reduced-motion-toggle');
    const performance = this.requireElement<HTMLInputElement>('#performance-toggle');
    sensitivity.value = String(settings.sensitivity);
    volume.value = String(settings.volume);
    reduced.checked = settings.reducedMotion;
    performance.checked = settings.quality === 'performance';
    this.requireElement<HTMLOutputElement>('#sensitivity-value').value = `${settings.sensitivity.toFixed(1)}×`;
    this.requireElement<HTMLOutputElement>('#volume-value').value = `${Math.round(settings.volume * 100)}%`;
  }

  private installUiEvents(): void {
    this.listen('#begin-mission', 'click', () => { void this.audio.unlock(); this.machine.reset('briefing'); this.onStateEntered('briefing'); });
    this.listen('#briefing-start', 'click', () => this.startMission());
    this.listen('#briefing-back', 'click', () => this.goToTitle());
    this.listen('#open-controls', 'click', () => this.hud.openControls());
    this.listen('#open-settings', 'click', () => this.hud.openSettings());
    this.listen('#close-controls', 'click', () => this.hud.closeControls());
    this.listen('#close-settings', 'click', () => this.hud.closeSettings());
    this.listen('#resume-mission', 'click', () => this.togglePause());
    this.listen('#pause-controls', 'click', () => this.hud.openControls());
    this.listen('#pause-settings', 'click', () => this.hud.openSettings());
    this.listen('#restart-mission', 'click', () => this.startMission());
    this.listen('#return-title', 'click', () => this.goToTitle());
    this.listen('#retry-mission', 'click', () => this.startMission());
    this.listen('#failure-title-button', 'click', () => this.goToTitle());
    this.listen('#play-again', 'click', () => this.startMission());
    this.listen('#victory-title-button', 'click', () => this.goToTitle());

    const sensitivity = this.requireElement<HTMLInputElement>('#sensitivity-slider');
    const volume = this.requireElement<HTMLInputElement>('#volume-slider');
    const reduced = this.requireElement<HTMLInputElement>('#reduced-motion-toggle');
    const performance = this.requireElement<HTMLInputElement>('#performance-toggle');
    const onSensitivity = () => { this.settings.sensitivity = Number(sensitivity.value); this.setSettingInputValues(this.settings); saveSettings(this.settings); };
    const onVolume = () => { this.settings.volume = Number(volume.value); this.audio.setVolume(this.settings.volume); this.setSettingInputValues(this.settings); saveSettings(this.settings); };
    const onReduced = () => { this.settings.reducedMotion = reduced.checked; this.hud.setReducedMotion(this.settings.reducedMotion); saveSettings(this.settings); };
    const onPerformance = () => { this.setQuality(performance.checked ? 'performance' : 'high'); this.setSettingInputValues(this.settings); };
    sensitivity.addEventListener('input', onSensitivity);
    volume.addEventListener('input', onVolume);
    reduced.addEventListener('change', onReduced);
    performance.addEventListener('change', onPerformance);
    this.uiCleanups.push(() => sensitivity.removeEventListener('input', onSensitivity), () => volume.removeEventListener('input', onVolume), () => reduced.removeEventListener('change', onReduced), () => performance.removeEventListener('change', onPerformance));
  }

  private installVisibilityHandling(): void {
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  private readonly onVisibilityChange = () => {
    this.pageHidden = document.hidden;
    this.lastRenderMs = null;
    this.frameBudget.reset();
    if (this.pageHidden && this.machine.state !== 'paused' && this.canRestartFromState()) this.togglePause();
  };

  private listen(selector: string, eventName: string, handler: EventListener): void {
    const element = this.requireElement<HTMLElement>(selector);
    element.addEventListener(eventName, handler);
    this.uiCleanups.push(() => element.removeEventListener(eventName, handler));
  }

  private createSceneLighting(): void {
    this.scene.background = new THREE.Color(COLORS.space);
    this.scene.fog = new THREE.FogExp2(COLORS.space, 0.006);
    this.ambientLight.name = 'PF_AMBIENT_LIGHT';
    this.scene.add(this.ambientLight);
    this.sun.name = 'PF_SUNRISE_LIGHT';
    this.sun.position.set(-12, 18, 11);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 0.5;
    this.sun.shadow.camera.far = 55;
    this.sun.shadow.camera.left = -23;
    this.sun.shadow.camera.right = 23;
    this.sun.shadow.camera.top = 23;
    this.sun.shadow.camera.bottom = -23;
    this.scene.add(this.sun);
    const rim = new THREE.PointLight('#5ebbc2', 1.6, 52, 2);
    rim.position.set(14, 7, -18);
    this.scene.add(rim);
    const warm = new THREE.PointLight('#dc875b', 1.4, 30, 2);
    warm.position.set(-9, 3, 4);
    this.scene.add(warm);
  }

  private publishDiagnostics(): void {
    const snapshot = this.getSnapshot();
    const info = this.renderer.info.render;
    const diagnostics: PlanetfallDiagnostics = {
      ...snapshot,
      renderer: {
        calls: info.calls,
        triangles: info.triangles,
        geometries: this.renderer.info.memory.geometries,
        textures: this.renderer.info.memory.textures,
      },
      activeEntities: this.artifacts.length + 4,
    };
    window.__PLANETFALL_DIAGNOSTICS__ = diagnostics;
    window.__THREE_GAME_DIAGNOSTICS__ = diagnostics;
  }

  private requireElement<T extends HTMLElement>(selector: string): T {
    const element = document.querySelector<T>(selector);
    if (!element) throw new Error(`Missing PLANETFALL element: ${selector}`);
    return element;
  }

  private render(): void {
    if (this.pageHidden) return;
    const now = performance.now();
    if (this.pausedForScreenshot || this.machine.state === 'paused') {
      this.lastRenderMs = null;
      this.frameBudget.reset(this.pausedForScreenshot);
    } else {
      if (this.lastRenderMs !== null) this.frameBudget.sample(now - this.lastRenderMs);
      this.lastRenderMs = now;
    }
    const cap = this.quality === 'high' ? 1.75 : 1.1;
    resizeRenderer(this.renderer, this.camera, Math.min(window.devicePixelRatio || 1, cap) * this.frameBudget.scale);
    this.renderer.render(this.scene, this.camera);
  }
}
