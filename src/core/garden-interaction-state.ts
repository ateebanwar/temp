export type HeroFlowerAnimState = 'CLOSED' | 'OPENING' | 'OPEN' | 'RETRACTING';

export interface HeroFlowerSlotRuntime {
  readonly id: string;
  state: HeroFlowerAnimState;
  progress: number;
  retractRateMultiplier: number;
  pendingDelaySec: number;
}

export interface GardenInteractionState {
  readonly slots: Record<string, HeroFlowerSlotRuntime>;
  readonly orderedIds: readonly string[];
  activeFlowerId: string | null;
  tapEpoch: number;
}

export const HERO_OPEN_DURATION_SEC = 0.84;
export const HERO_MANUAL_RETRACT_SEC = 0.64;
export const HERO_SWITCH_RETRACT_MULTIPLIER = 1.78;
export const HERO_SWITCH_STAGGER_LEAD_SEC = 0.068;

export function createGardenInteractionState(flowerIds: readonly string[]): GardenInteractionState {
  const slots: Record<string, HeroFlowerSlotRuntime> = {};
  for (const id of flowerIds) {
    slots[id] = {
      id,
      state: 'CLOSED',
      progress: 0,
      retractRateMultiplier: 1.0,
      pendingDelaySec: 0,
    };
  }
  return {
    slots,
    orderedIds: [...flowerIds],
    activeFlowerId: null,
    tapEpoch: 0,
  };
}

export function resetGardenInteractionState(state: GardenInteractionState): void {
  state.activeFlowerId = null;
  state.tapEpoch += 1;
  for (const id of state.orderedIds) {
    const slot = state.slots[id];
    if (!slot) continue;
    slot.state = 'CLOSED';
    slot.progress = 0;
    slot.retractRateMultiplier = 1.0;
    slot.pendingDelaySec = 0;
  }
}

/**
 * Deterministic hero-flower tap transition:
 * - Re-tapping an OPEN / OPENING flower gently retracts it (normal tempo).
 * - Tapping a DIFFERENT flower B while flower A is active or opening:
 *   1. Immediately switches A (and any other non-closed flower) to brisk RETRACTING (`1.78x`)
 *      so A visibly pulls smoothly back inside its petals along its real reverse trajectory.
 *   2. Launches B into OPENING with a crisp 68ms organic stagger (or immediately reverses B
 *      mid-flight if B was itself retracting, zero teleport jump!).
 */
export function tapGardenFlower(state: GardenInteractionState, flowerId: string): boolean {
  const target = state.slots[flowerId];
  if (!target) return false;

  state.tapEpoch += 1;

  // Toggle close if tapping the already active / opening flower
  if (
    state.activeFlowerId === flowerId &&
    (target.state === 'OPEN' || target.state === 'OPENING')
  ) {
    target.state = 'RETRACTING';
    target.retractRateMultiplier = 1.0;
    target.pendingDelaySec = 0;
    state.activeFlowerId = null;
    return true;
  }

  let anyOtherRetracting = false;
  for (const id of state.orderedIds) {
    if (id === flowerId) continue;
    const other = state.slots[id];
    if (!other || other.state === 'CLOSED') continue;
    other.state = 'RETRACTING';
    other.retractRateMultiplier = HERO_SWITCH_RETRACT_MULTIPLIER;
    other.pendingDelaySec = 0;
    anyOtherRetracting = true;
  }

  target.state = 'OPENING';
  target.retractRateMultiplier = 1.0;
  target.pendingDelaySec =
    anyOtherRetracting && target.progress <= 0.02 ? HERO_SWITCH_STAGGER_LEAD_SEC : 0;
  state.activeFlowerId = flowerId;
  return true;
}

export function retractAllGardenFlowers(state: GardenInteractionState): boolean {
  let changed = false;
  state.activeFlowerId = null;
  state.tapEpoch += 1;
  for (const id of state.orderedIds) {
    const slot = state.slots[id];
    if (!slot || slot.state === 'CLOSED') continue;
    if (slot.state !== 'RETRACTING') {
      slot.state = 'RETRACTING';
      slot.retractRateMultiplier = 1.0;
      slot.pendingDelaySec = 0;
      changed = true;
    }
  }
  return changed;
}

export function stepGardenInteractionState(state: GardenInteractionState, dtSec: number): void {
  const dt = Math.max(0.0005, Math.min(0.05, dtSec));
  for (const id of state.orderedIds) {
    const slot = state.slots[id];
    if (!slot || slot.state === 'CLOSED') continue;

    if (slot.state === 'OPENING') {
      if (slot.pendingDelaySec > 0) {
        slot.pendingDelaySec = Math.max(0, slot.pendingDelaySec - dt);
        continue;
      }
      slot.progress = Math.min(1, slot.progress + dt / HERO_OPEN_DURATION_SEC);
      if (slot.progress >= 1) {
        slot.progress = 1;
        slot.state = 'OPEN';
      }
    } else if (slot.state === 'RETRACTING') {
      const rate = slot.retractRateMultiplier / HERO_MANUAL_RETRACT_SEC;
      slot.progress = Math.max(0, slot.progress - dt * rate);
      if (slot.progress <= 0) {
        slot.progress = 0;
        slot.state = 'CLOSED';
        slot.retractRateMultiplier = 1.0;
        if (state.activeFlowerId === id) {
          state.activeFlowerId = null;
        }
      }
    }
  }
}

export function listNonClosedFlowerSlots(
  state: GardenInteractionState
): readonly HeroFlowerSlotRuntime[] {
  const out: HeroFlowerSlotRuntime[] = [];
  for (const id of state.orderedIds) {
    const slot = state.slots[id];
    if (slot && (slot.state !== 'CLOSED' || slot.progress > 0.004)) {
      out.push(slot);
    }
  }
  return out;
}
