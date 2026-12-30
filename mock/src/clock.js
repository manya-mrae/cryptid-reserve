/**
 * The simulation clock. In test mode it is frozen and moves only through /__time. Otherwise it runs in
 * real time plus an offset (the mock moves the offset with /__time).
 */
export const TEST_START = new Date('2026-10-10T12:00:00Z')

/** `start` is where a frozen clock stands until it is moved or reset; /__reset puts it at TEST_START. */
export function createClock({ frozen, start = TEST_START }) {
  let frozenAt = start.getTime()
  let offsetMs = 0

  return {
    now: () => new Date(frozen ? frozenAt : Date.now() + offsetMs),
    reset() {
      frozenAt = TEST_START.getTime()
      offsetMs = 0
    },
    advanceMinutes(minutes) {
      if (frozen) {
        frozenAt += minutes * 60_000
      } else {
        offsetMs += minutes * 60_000
      }
    },
    set(date) {
      if (frozen) {
        frozenAt = date.getTime()
      } else {
        offsetMs = date.getTime() - Date.now()
      }
    },
  }
}
