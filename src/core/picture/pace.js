const WINDOW = 40; // frames between two decisions
const STEP = 0.06,
  MARGIN = 0.84; // share of the time budget the graphics chip may use
const HOT = 0.92; // above this share it steps down even if no frame is late
const SLOWEST_SCREEN = 1000 / 24,
  FRAME = 1000 / 60;

/** The scale that suited this computer is kept for the next page. Where storage is closed, every page finds it anew. */
function remembered(key) {
  try {
    return Number(sessionStorage.getItem(key));
  } catch {
    return 0;
  }
}
function remember(key, scale) {
  try {
    sessionStorage.setItem(key, scale.toFixed(2));
  } catch {
    /* storage may be blocked */
  }
}

const middle = (list) => list.slice().sort((a, b) => a - b)[list.length >> 1] ?? 0;

/**
 * Keeps the ride steady by drawing the scene with more or fewer pixels. It looks at the time the graphics chip needs and
 * at missed frames, never at the frame rate alone: a 30 Hz screen is not a slow computer. Screens faster than 60 Hz are
 * drawn at every second or third refresh, because an even 60 looks smoother than an uneven 90.
 */
export function createPace({ renderer, scale: [least, start, most], onScale, memory }) {
  const queue = renderer.backend.device?.queue ?? null;
  const key = `silk-road.scale.${memory}`;
  let scale = Math.min(most, Math.max(least, remembered(key) || start));
  let refresh = FRAME,
    beats = [],
    lastBeat = 0,
    lastDrawn = 0;
  let gaps = [],
    work = [],
    doneBefore = 0;
  let ceiling = most,
    ceilingUntil = 0,
    calm = 0,
    hot = 0,
    resting = 0;

  const forget = () => {
    gaps = [];
    work = [];
  };
  function choose(next) {
    const limited = Math.min(most, ceiling, Math.max(least, Math.round(next / STEP) * STEP));
    if (Math.abs(limited - scale) < STEP / 2 && limited !== most) return false;
    if (limited === scale) return false;
    scale = limited;
    remember(key, scale);
    onScale(scale);
    resting = 6;
    return true;
  }

  /** Called for every refresh of the screen. False: leave this one out. */
  function due(now) {
    const beat = now - lastBeat;
    lastBeat = now;
    if (beat > 2 && beat < SLOWEST_SCREEN * 1.2) beats.push(beat);
    if (beats.length >= 30) {
      refresh = middle(beats);
      beats = [];
    }
    const every = Math.max(1, Math.round(FRAME / refresh));
    if (now - lastDrawn < refresh * (every - 0.5)) return false;
    if (lastDrawn) gaps.push(now - lastDrawn);
    lastDrawn = now;
    return true;
  }

  /** Called when all work of a frame has been handed to the graphics chip. */
  function drawn() {
    if (queue) {
      const begun = performance.now();
      queue.onSubmittedWorkDone().then(
        () => {
          const done = performance.now();
          work.push(done - Math.max(begun, doneBefore));
          doneBefore = done;
        },
        () => {},
      );
    }
    if (resting > 0) {
      resting--;
      forget();
      return;
    }
    if (gaps.length >= WINDOW) decide();
  }

  function decide() {
    const budget = Math.max(FRAME, refresh),
      wait = middle(gaps);
    // without a clock on the graphics chip, only a late frame shows that it is too busy
    const guess = wait > budget * 1.2 ? wait : budget * 0.5;
    const busy = queue ? middle(work) : guess;
    const missed = gaps.filter((gap) => gap > budget * 1.4).length / gaps.length;
    const hidden = gaps.some((gap) => gap > 400);
    forget();
    if (hidden) return;
    const now = performance.now();
    if (now > ceilingUntil) ceiling = most;
    hot = busy > budget * HOT ? hot + 1 : 0;
    if ((missed > 0.12 && busy > budget * 0.7) || busy > budget * 1.02 || hot >= 2) {
      calm = hot = 0;
      ceiling = Math.max(least, scale - STEP);
      ceilingUntil = now + 45000;
      choose(scale * Math.max(0.75, Math.min(0.96, Math.sqrt((budget * MARGIN) / busy))));
    } else if (missed < 0.03 && busy < budget * MARGIN * (scale / (scale + STEP)) ** 2) {
      if (++calm >= 3) {
        calm = 0;
        choose(scale + STEP);
      }
    } else {
      calm = 0;
    }
  }

  document.addEventListener('visibilitychange', forget);
  onScale(scale);
  return {
    due,
    drawn,
    get scale() {
      return scale;
    },
  };
}
