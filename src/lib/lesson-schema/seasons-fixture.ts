import { LessonScript } from './schema.ts';

export const SEASONS_REFERENCE_LESSON: LessonScript = {
  schemaVersion: '1.0',
  id: 'fixture-why-seasons',
  metadata: {
    topic: 'Why do we have seasons?',
    title: 'Why Do We Have Seasons?',
    subject: 'Earth & Space Science',
    language: 'en',
    rtl: false,
    level: 'general',
    assumedPrerequisites: ['Earth orbits the Sun once a year'],
    nextTopics: ['How equinoxes and solstices work', 'Why the equator stays warm year-round', 'How ocean currents distribute solar heat'],
    sources: [
      {
        title: 'What Causes the Seasons?',
        publisher: 'NASA Space Place',
        url: 'https://spaceplace.nasa.gov/seasons/',
        note: '23.5° axial tilt relative to orbital plane.',
      },
      {
        title: 'Milankovitch Cycles and Earth’s Tilt',
        publisher: 'NOAA Climate.gov',
        note: 'Orbital eccentricity (~3% perihelion/aphelion difference) is minor compared to axial tilt.',
      },
    ],
    verified: true,
  },
  chapters: [
    { id: 'ch-myth', title: '1. Clearing Up the Distance Myth', sceneIds: ['scene-1'] },
    { id: 'ch-tilt', title: '2. The 23.5° Axial Tilt', sceneIds: ['scene-2'] },
    { id: 'ch-angle', title: '3. Why Sunlight Angle Matters', sceneIds: ['scene-3'] },
    { id: 'ch-check', title: '4. Putting It Together', sceneIds: ['scene-4'] },
  ],
  scenes: [
    {
      id: 'scene-1',
      chapterId: 'ch-myth',
      title: 'The Distance Myth vs. Earth’s Tilt',
      transition: 'erase',
      narrationSegments: [
        {
          id: 's1-seg1',
          text: 'Many people guess summer happens because Earth moves closer to the Sun.',
          pauseAfterMs: 350,
        },
        {
          id: 's1-seg2',
          text: 'In fact, Earth is actually closest to the Sun in January, right in the middle of northern winter!',
          pauseAfterMs: 450,
        },
        {
          id: 's1-seg3',
          text: 'The real secret is Earth’s twenty-three point five degree axial tilt.',
          pauseAfterMs: 500,
        },
      ],
      elements: [
        {
          id: 's1-title',
          kind: 'handwriting',
          region: 'title',
          ink: 'black',
          altText: 'Title: Why Do We Have Seasons?',
          props: { text: 'Why Do We Have Seasons?', size: 'title', align: 'center' },
        },
        {
          id: 's1-myth-text',
          kind: 'handwriting',
          region: 'left',
          ink: 'red',
          altText: 'Common myth crossed out: Closer to Sun = Summer',
          props: { text: 'Myth: Closer to Sun = Summer', size: 'heading', align: 'left', crossedOut: true },
        },
        {
          id: 's1-fact-note',
          kind: 'handwriting',
          region: 'bottom',
          ink: 'blue',
          altText: 'Key astronomical fact: Closest to Sun in January (Perihelion)',
          props: { text: 'Fact: Earth is closest in January (Perihelion)', size: 'body', align: 'center' },
        },
        {
          id: 's1-tilt-text',
          kind: 'handwriting',
          region: 'right',
          ink: 'green',
          altText: 'Real cause: Earth spins on a 23.5 degree tilted axis',
          props: { text: 'Real Cause: 23.5° Axial Tilt', size: 'heading', align: 'left' },
        },
      ],
      cues: [
        { id: 's1-c1', at: { segmentId: 's1-seg1', wordIndex: 'start' }, do: 'write', targetElementId: 's1-title' },
        { id: 's1-c2', at: { segmentId: 's1-seg1', wordIndex: 4 }, do: 'write', targetElementId: 's1-myth-text' },
        { id: 's1-c3', at: { segmentId: 's1-seg2', wordIndex: 5 }, do: 'write', targetElementId: 's1-fact-note' },
        { id: 's1-c4', at: { segmentId: 's1-seg2', wordIndex: 10 }, do: 'underline', targetElementId: 's1-fact-note' },
        { id: 's1-c5', at: { segmentId: 's1-seg3', wordIndex: 5 }, do: 'write', targetElementId: 's1-tilt-text' },
        { id: 's1-c6', at: { segmentId: 's1-seg3', wordIndex: 9 }, do: 'circle', targetElementId: 's1-tilt-text' },
      ],
    },
    {
      id: 'scene-2',
      chapterId: 'ch-tilt',
      title: 'Orbiting with a Fixed Tilt',
      transition: 'page_turn',
      narrationSegments: [
        {
          id: 's2-seg1',
          text: 'Picture Earth orbiting the Sun while its axis stays tilted at twenty-three point five degrees in the same direction.',
          pauseAfterMs: 400,
        },
        {
          id: 's2-seg2',
          text: 'In June, the Northern Hemisphere leans toward the Sun, getting longer days and direct rays.',
          pauseAfterMs: 400,
        },
        {
          id: 's2-seg3',
          text: 'Six months later in December, Earth reaches the opposite side, so the Southern Hemisphere leans in instead.',
          pauseAfterMs: 450,
        },
      ],
      elements: [
        {
          id: 's2-title',
          kind: 'handwriting',
          region: 'title',
          ink: 'black',
          altText: 'Heading: Fixed Tilt Along the Orbit',
          props: { text: 'Same Tilt, Opposite Sides of the Orbit', size: 'title', align: 'center' },
        },
        {
          id: 's2-sim',
          kind: 'sim',
          region: 'center',
          ink: 'blue',
          altText: 'Interactive simulation showing Earth orbiting the Sun with a 23.5 degree tilt in June and December',
          props: {
            preset: 'seasons_orbit',
            title: 'Earth–Sun Tilt Explorer',
            initialParams: { monthIndex: 5, axialTilt: 23.5 },
          },
        },
        {
          id: 's2-caption',
          kind: 'handwriting',
          region: 'footer',
          ink: 'blue',
          altText: 'June: North tilts toward Sun. December: South tilts toward Sun.',
          props: { text: 'June: North leans in  |  December: South leans in', size: 'label', align: 'center' },
        },
      ],
      cues: [
        { id: 's2-c1', at: { segmentId: 's2-seg1', wordIndex: 'start' }, do: 'write', targetElementId: 's2-title' },
        { id: 's2-c2', at: { segmentId: 's2-seg1', wordIndex: 2 }, do: 'draw', targetElementId: 's2-sim' },
        { id: 's2-c3', at: { segmentId: 's2-seg2', wordIndex: 1 }, do: 'point', targetElementId: 's2-sim' },
        { id: 's2-c4', at: { segmentId: 's2-seg3', wordIndex: 5 }, do: 'write', targetElementId: 's2-caption' },
        { id: 's2-c5', at: { segmentId: 's2-seg3', wordIndex: 11 }, do: 'highlight', targetElementId: 's2-caption' },
      ],
    },
    {
      id: 'scene-3',
      chapterId: 'ch-angle',
      title: 'Direct vs. Angled Sunlight',
      transition: 'erase',
      narrationSegments: [
        {
          id: 's3-seg1',
          text: 'Why does leaning toward the Sun make it warmer? Think of shining a flashlight on paper.',
          pauseAfterMs: 350,
        },
        {
          id: 's3-seg2',
          text: 'When rays hit straight on at ninety degrees, the same energy packs into a tight, intense circle.',
          pauseAfterMs: 400,
        },
        {
          id: 's3-seg3',
          text: 'When sunlight hits at a shallow winter angle, that exact same energy spreads thin across a wide oval.',
          pauseAfterMs: 450,
        },
      ],
      elements: [
        {
          id: 's3-title',
          kind: 'handwriting',
          region: 'title',
          ink: 'black',
          altText: 'Heading: Energy Spread by Sunlight Angle',
          props: { text: 'Direct Rays Pack More Heat per Square Meter', size: 'title', align: 'center' },
        },
        {
          id: 's3-table',
          kind: 'table',
          region: 'left',
          ink: 'blue',
          altText: 'Comparison table between Summer Direct Rays and Winter Slanted Rays',
          props: {
            caption: 'Same Solar Beam, Different Ground Area',
            headers: ['Season', 'Ray Angle', 'Ground Footprint', 'Warmth'],
            rows: [
              ['Summer', 'Steep (~70–90°)', 'Tight circle', 'Concentrated'],
              ['Winter', 'Shallow (~25°)', 'Stretched oval', 'Spread thin'],
            ],
          },
        },
        {
          id: 's3-img-beam',
          kind: 'image',
          region: 'right',
          ink: 'black',
          altText: 'Illustration contrasting 90-degree concentrated summer sunlight rays with 30-degree slanted winter rays spread wide',
          props: {
            src: '/src/assets/images/diagram_seasons_sunlight_1796154115561.jpg',
            title: 'Beam Angle vs. Energy Density',
            caption: 'Same solar beam: tight high-heat spot in summer vs. wide cool spread in winter.',
            hotspots: [
              { id: 'beam-direct', label: '90° Concentrated Hotspot', xPct: 28, yPct: 76 },
              { id: 'beam-slanted', label: '30° Wide Low-Heat Spread', xPct: 76, yPct: 76 },
            ],
          },
        },
      ],
      cues: [
        { id: 's3-c1', at: { segmentId: 's3-seg1', wordIndex: 'start' }, do: 'write', targetElementId: 's3-title' },
        { id: 's3-c2', at: { segmentId: 's3-seg1', wordIndex: 7 }, do: 'draw', targetElementId: 's3-img-beam' },
        { id: 's3-c3', at: { segmentId: 's3-seg2', wordIndex: 4 }, do: 'point', targetElementId: 's3-img-beam', partId: 'beam-direct' },
        { id: 's3-c4', at: { segmentId: 's3-seg2', wordIndex: 10 }, do: 'draw', targetElementId: 's3-table' },
        { id: 's3-c5', at: { segmentId: 's3-seg3', wordIndex: 6 }, do: 'point', targetElementId: 's3-img-beam', partId: 'beam-slanted' },
      ],
    },
    {
      id: 'scene-4',
      chapterId: 'ch-check',
      title: 'Quick Check: Opposite Hemispheres',
      transition: 'page_turn',
      narrationSegments: [
        {
          id: 's4-seg1',
          text: 'Let’s test your intuition with a real scenario across the hemispheres.',
          pauseAfterMs: 350,
        },
        {
          id: 's4-seg2',
          text: 'In December, families in New York wear winter coats while families in Sydney hit the beach. Why?',
          pauseAfterMs: 400,
        },
      ],
      elements: [
        {
          id: 's4-title',
          kind: 'handwriting',
          region: 'title',
          ink: 'black',
          altText: 'Check Your Understanding',
          props: { text: 'Quick Check: December in Two Cities', size: 'title', align: 'center' },
        },
        {
          id: 's4-3d',
          kind: 'scene_3d',
          region: 'center',
          ink: 'blue',
          altText: 'Interactive 3D Earth model showing 23.5 degree axial tilt',
          props: {
            preset: 'earth_tilt',
            title: '3D Tilted Earth & Sunlight',
            axialTiltDeg: 23.5,
            focusPart: 'southern-hemisphere',
          },
        },
        {
          id: 's4-note',
          kind: 'handwriting',
          region: 'footer',
          ink: 'green',
          altText: 'Summary: Tilt + Ray Angle + Day Length drive seasons',
          props: { text: 'Tilt  +  Direct Rays  +  Longer Days  =  Summer', size: 'heading', align: 'center' },
        },
      ],
      cues: [
        { id: 's4-c1', at: { segmentId: 's4-seg1', wordIndex: 'start' }, do: 'write', targetElementId: 's4-title' },
        { id: 's4-c2', at: { segmentId: 's4-seg1', wordIndex: 4 }, do: 'draw', targetElementId: 's4-3d' },
        { id: 's4-c3', at: { segmentId: 's4-seg2', wordIndex: 8 }, do: 'write', targetElementId: 's4-note' },
        { id: 's4-c4', at: { segmentId: 's4-seg2', wordIndex: 14 }, do: 'underline', targetElementId: 's4-note' },
      ],
      checkpoint: {
        id: 'cp-seasons-1',
        type: 'mcq',
        conceptSlug: 'axial-tilt-hemispheres',
        prompt: 'Why is Sydney, Australia warm in December while New York is cold?',
        options: [
          {
            id: 'opt-a',
            text: 'The Southern Hemisphere is tilted toward the Sun in December.',
            isCorrect: true,
            feedback: 'Spot on! When the South tilts toward the Sun, Australia receives steeper, more concentrated sunlight and longer days.',
          },
          {
            id: 'opt-b',
            text: 'The Southern Hemisphere swings physically closer to the Sun than the North.',
            isCorrect: false,
            misconceptionTag: 'distance-myth',
            feedback: 'Not quite — Earth’s radius is tiny compared to the 150 million km to the Sun. The difference is the angle of sunlight from tilt, not distance!',
          },
          {
            id: 'opt-c',
            text: 'Earth reverses its spin direction every six months.',
            isCorrect: false,
            misconceptionTag: 'spin-reversal',
            feedback: 'Earth keeps spinning west-to-east with the same 23.5° tilt direction; what changes is which side of the Sun Earth is on.',
          },
        ],
        reTeachTip:
          'Remember the flashlight: the distance barely changes, but tilting the Southern Hemisphere toward the Sun packs light into a tighter, hotter patch.',
      },
    },
  ],
};

export const RECURSION_SHOWCASE_LESSON: LessonScript = {
  schemaVersion: '1.0',
  id: 'fixture-recursion',
  metadata: {
    topic: 'Explain recursion',
    title: 'How Recursion Works (Without Getting Lost)',
    subject: 'Computer Science',
    language: 'en',
    rtl: false,
    level: 'beginner',
    assumedPrerequisites: ['Basic Python functions'],
    nextTopics: ['Tail recursion & memoization', 'Tree traversal with recursion', 'Dynamic programming'],
    sources: [
      { title: 'Structure and Interpretation of Computer Programs', publisher: 'MIT Press', note: 'Recursive vs iterative processes.' },
    ],
    verified: true,
  },
  chapters: [
    { id: 'ch-idea', title: '1. Two Essential Rules', sceneIds: ['rec-1'] },
    { id: 'ch-trace', title: '2. Watching the Call Stack', sceneIds: ['rec-2'] },
  ],
  scenes: [
    {
      id: 'rec-1',
      chapterId: 'ch-idea',
      title: 'Base Case & Recursive Step',
      transition: 'erase',
      narrationSegments: [
        { id: 'r1-s1', text: 'Recursion is simply a function that solves a big problem by asking a smaller version of itself.', pauseAfterMs: 350 },
        { id: 'r1-s2', text: 'Every safe recursive function needs two things: a base case to stop, and a step that shrinks the input.', pauseAfterMs: 450 },
      ],
      elements: [
        {
          id: 'r1-title',
          kind: 'handwriting',
          region: 'title',
          ink: 'black',
          altText: 'Title: Recursion in Two Rules',
          props: { text: 'Recursion: Shrink Until You Hit the Base Case', size: 'title', align: 'center' },
        },
        {
          id: 'r1-flow',
          kind: 'flow',
          region: 'left',
          ink: 'blue',
          altText: 'Flow diagram: Check Base Case -> Stop and Return OR Shrink Input -> Call Self',
          props: {
            direction: 'vertical',
            nodes: [
              { id: 'n1', label: 'Call f(n)', sublabel: 'Current input', accent: 'black' },
              { id: 'n2', label: 'n == 1?', sublabel: 'Base case check', accent: 'red' },
              { id: 'n3', label: 'Return 1', sublabel: 'Stops stack!', accent: 'green' },
              { id: 'n4', label: 'n * f(n - 1)', sublabel: 'Shrinks problem', accent: 'blue' },
            ],
            edges: [
              { from: 'n1', to: 'n2' },
              { from: 'n2', to: 'n3', label: 'Yes' },
              { from: 'n2', to: 'n4', label: 'No' },
            ],
          },
        },
        {
          id: 'r1-img',
          kind: 'image',
          region: 'right',
          ink: 'blue',
          altText: 'Isometric diagram of nested recursive call stack frames unwinding from n=3 to n=1',
          props: {
            src: '/src/assets/images/diagram_recursion_stack_1796154116060.jpg',
            title: 'How Frames Stack & Unwind',
            hotspots: [
              { id: 'top-frame', label: 'Outer Call f(3) waits', xPct: 50, yPct: 26 },
              { id: 'base-case', label: 'Base Case f(1) = 1 returns', xPct: 50, yPct: 80 },
            ],
          },
        },
      ],
      cues: [
        { id: 'r1-c1', at: { segmentId: 'r1-s1', wordIndex: 'start' }, do: 'write', targetElementId: 'r1-title' },
        { id: 'r1-c2', at: { segmentId: 'r1-s1', wordIndex: 3 }, do: 'draw', targetElementId: 'r1-flow' },
        { id: 'r1-c3', at: { segmentId: 'r1-s1', wordIndex: 8 }, do: 'draw', targetElementId: 'r1-img' },
        { id: 'r1-c4', at: { segmentId: 'r1-s2', wordIndex: 6 }, do: 'point', targetElementId: 'r1-img', partId: 'base-case' },
      ],
    },
    {
      id: 'rec-2',
      chapterId: 'ch-trace',
      title: 'Live Call Stack: factorial(3)',
      transition: 'page_turn',
      narrationSegments: [
        { id: 'r2-s1', text: 'Watch what Python keeps in memory when we call factorial of three.', pauseAfterMs: 350 },
        { id: 'r2-s2', text: 'Each call pauses and waits on the stack until factorial of one hits the base case and returns.', pauseAfterMs: 450 },
      ],
      elements: [
        {
          id: 'r2-title',
          kind: 'handwriting',
          region: 'title',
          ink: 'black',
          altText: 'Live Call Stack Walkthrough',
          props: { text: 'Tracing factorial(3) on the Call Stack', size: 'title', align: 'center' },
        },
        {
          id: 'r2-code',
          kind: 'code_walk',
          region: 'center',
          ink: 'blue',
          altText: 'Interactive Python recursion code trace with call stack frames',
          props: {
            language: 'python',
            code: `def factorial(n):\n  if n <= 1:\n    return 1\n  return n * factorial(n - 1)\n\nprint(factorial(3))`,
            frames: [
              { id: 'f1', line: 6, note: 'Start by calling factorial(3)', stack: ['main() -> factorial(3)'], variables: { n: '3' } },
              { id: 'f2', line: 4, note: '3 > 1, so wait for factorial(2)', stack: ['factorial(3) [waiting]', 'factorial(2)'], variables: { n: '2' } },
              { id: 'f3', line: 3, note: 'Base case! n == 1 returns 1', stack: ['factorial(3)', 'factorial(2)', 'factorial(1) => 1'], variables: { n: '1' } },
              { id: 'f4', line: 4, note: 'Unwind: 2 * 1 = 2, then 3 * 2 = 6', stack: ['main()'], variables: { result: '6' }, output: '6' },
            ],
          },
        },
      ],
      cues: [
        { id: 'r2-c1', at: { segmentId: 'r2-s1', wordIndex: 'start' }, do: 'write', targetElementId: 'r2-title' },
        { id: 'r2-c2', at: { segmentId: 'r2-s1', wordIndex: 3 }, do: 'draw', targetElementId: 'r2-code' },
        { id: 'r2-c3', at: { segmentId: 'r2-s2', wordIndex: 3 }, do: 'step', targetElementId: 'r2-code', stepIndex: 1 },
        { id: 'r2-c4', at: { segmentId: 'r2-s2', wordIndex: 10 }, do: 'step', targetElementId: 'r2-code', stepIndex: 2 },
        { id: 'r2-c5', at: { segmentId: 'r2-s2', wordIndex: 14 }, do: 'step', targetElementId: 'r2-code', stepIndex: 3 },
      ],
      checkpoint: {
        id: 'cp-rec-1',
        type: 'predict_output',
        conceptSlug: 'recursion-base-case',
        prompt: 'What happens if you delete the `if n <= 1: return 1` base case?',
        options: [
          {
            id: 'ro1',
            text: 'It calls itself forever until a RecursionError (stack overflow).',
            isCorrect: true,
            feedback: 'Exactly! Without a base case, frames pile onto the call stack until memory runs out.',
          },
          {
            id: 'ro2',
            text: 'Python automatically stops at zero and returns zero.',
            isCorrect: false,
            misconceptionTag: 'magic-termination',
            feedback: 'Python has no idea you meant to stop at zero—it keeps subtracting into negative numbers until the stack overflows.',
          },
        ],
        reTeachTip: 'Always check the stopping condition first so every recursive branch terminates.',
      },
    },
  ],
};

export const VACCINE_SHOWCASE_LESSON: LessonScript = {
  schemaVersion: '1.0',
  id: 'fixture-mrna-vaccines',
  metadata: {
    topic: 'How do mRNA vaccines work?',
    title: 'How mRNA Vaccines Train Your Immune System',
    subject: 'Biology & Medicine',
    language: 'en',
    rtl: false,
    level: 'general',
    assumedPrerequisites: ['Cells build proteins from genetic instructions'],
    nextTopics: ['How memory B-cells work', 'Innate vs adaptive immunity'],
    sources: [
      { title: 'Understanding mRNA Vaccines', publisher: 'CDC / NIH', note: 'mRNA never enters the cell nucleus and degrades within days.' },
    ],
    verified: true,
  },
  chapters: [
    { id: 'ch-recipe', title: '1. A Temporary Recipe Card', sceneIds: ['vax-1'] },
  ],
  scenes: [
    {
      id: 'vax-1',
      chapterId: 'ch-recipe',
      title: 'From mRNA Blueprint to Antibodies',
      transition: 'erase',
      narrationSegments: [
        { id: 'v1-s1', text: 'An mRNA vaccine is like a temporary recipe card wrapped in a tiny lipid bubble.', pauseAfterMs: 350 },
        { id: 'v1-s2', text: 'Your cell’s ribosome reads the recipe to build one harmless surface spike, then tears up the recipe.', pauseAfterMs: 400 },
        { id: 'v1-s3', text: 'Immune cells spot that harmless protein and train antibodies ready for the real virus.', pauseAfterMs: 450 },
      ],
      elements: [
        {
          id: 'v1-title',
          kind: 'handwriting',
          region: 'title',
          ink: 'black',
          altText: 'Title: How mRNA Vaccines Train Immunity',
          props: { text: 'mRNA: A Temporary Blueprint, Never Permanent DNA', size: 'title', align: 'center' },
        },
        {
          id: 'v1-img',
          kind: 'image',
          region: 'left',
          ink: 'blue',
          altText: 'Cross-section illustration of a cell showing lipid nanoparticle delivery, mRNA translation at the ribosome, and protected DNA inside the nucleus',
          props: {
            src: '/src/assets/images/diagram_mrna_cell_1796154116067.jpg',
            title: 'Inside the Cell (Cytoplasm Only)',
            hotspots: [
              { id: 'lipid', label: 'Lipid Nanoparticle Entry', xPct: 62, yPct: 22 },
              { id: 'ribosome', label: 'Ribosome Builds Spike', xPct: 71, yPct: 71 },
              { id: 'nucleus', label: 'Nucleus (DNA Untouched)', xPct: 16, yPct: 68 },
            ],
          },
        },
        {
          id: 'v1-sim',
          kind: 'sim',
          region: 'right',
          ink: 'green',
          altText: 'Interactive cellular simulation showing lipid nanoparticle delivery, ribosome translation, and antibody training',
          props: {
            preset: 'cell_immune',
            title: 'Step-by-Step Immune Explorer',
            initialParams: { stage: 1 },
          },
        },
      ],
      cues: [
        { id: 'v1-c1', at: { segmentId: 'v1-s1', wordIndex: 'start' }, do: 'write', targetElementId: 'v1-title' },
        { id: 'v1-c2', at: { segmentId: 'v1-s1', wordIndex: 4 }, do: 'draw', targetElementId: 'v1-img' },
        { id: 'v1-c3', at: { segmentId: 'v1-s1', wordIndex: 9 }, do: 'point', targetElementId: 'v1-img', partId: 'lipid' },
        { id: 'v1-c4', at: { segmentId: 'v1-s2', wordIndex: 3 }, do: 'point', targetElementId: 'v1-img', partId: 'ribosome' },
        { id: 'v1-c5', at: { segmentId: 'v1-s2', wordIndex: 10 }, do: 'draw', targetElementId: 'v1-sim' },
        { id: 'v1-c6', at: { segmentId: 'v1-s3', wordIndex: 4 }, do: 'point', targetElementId: 'v1-img', partId: 'nucleus' },
      ],
      checkpoint: {
        id: 'cp-vax-1',
        type: 'mcq',
        conceptSlug: 'mrna-cytoplasm-only',
        prompt: 'Does vaccine mRNA enter your cell nucleus or alter your DNA?',
        options: [
          {
            id: 'vo1',
            text: 'No — ribosomes translate it in the cytoplasm, then the cell breaks it down.',
            isCorrect: true,
            feedback: 'Correct! mRNA stays outside the nucleus and is naturally degraded shortly after teaching your cells.',
          },
          {
            id: 'vo2',
            text: 'Yes — it permanently edits your genome to make spikes forever.',
            isCorrect: false,
            misconceptionTag: 'dna-integration-myth',
            feedback: 'Common misconception! mRNA is a short-lived single-stranded recipe read in the cytoplasm; it cannot enter the nucleus or rewrite DNA.',
          },
        ],
        reTeachTip: 'Think of mRNA as a sticky note with a recipe, whereas DNA is locked inside the library vault (the nucleus).',
      },
    },
  ],
};

export const URDU_PHOTOSYNTHESIS_LESSON: LessonScript = {
  schemaVersion: '1.0',
  id: 'fixture-urdu-photosynthesis',
  metadata: {
    topic: 'پودے سورج کی روشنی سے خوراک کیسے بناتے ہیں؟',
    title: 'ضیائی تالیف (Photosynthesis): پودے روشنی سے خوراک کیسے بناتے ہیں؟',
    subject: 'حیاتیات (Biology)',
    language: 'ur',
    rtl: true,
    level: 'general',
    assumedPrerequisites: ['پودوں کو پانی اور سورج کی روشنی درکار ہوتی ہے'],
    nextTopics: [
      'خلیاتی تنفس اور مائٹوکونڈریا کیسے توانائی بناتے ہیں؟',
      'پودوں کے پتوں میں سٹومیٹا گیسوں کا تبادلہ کیسے کرتے ہیں؟',
      'کاربن سائیکل زمین کی آب و ہوا کو کیسے متوازن رکھتا ہے؟',
    ],
    sources: [
      {
        title: 'Photosynthesis & Cellular Energy',
        publisher: 'Khan Academy / Biology LibreTexts',
        note: 'Light-dependent reactions in thylakoids and Calvin cycle in stroma.',
      },
    ],
    verified: true,
  },
  chapters: [
    { id: 'ch-u1', title: '1. فطرت کی شمسی فیکٹری', sceneIds: ['urdu-p1'] },
    { id: 'ch-u2', title: '2. کلوروپلاسٹ کے دو مراحل', sceneIds: ['urdu-p2'] },
    { id: 'ch-u3', title: '3. کیمیائی مساوات اور روشنی کا گراف', sceneIds: ['urdu-p3'] },
    { id: 'ch-u4', title: '4. پانی کا کردار اور فوری امتحان', sceneIds: ['urdu-p4'] },
  ],
  scenes: [
    {
      id: 'urdu-p1',
      chapterId: 'ch-u1',
      title: 'پتے کے اندر شمسی توانائی کی تبدیلی',
      transition: 'erase',
      narrationSegments: [
        {
          id: 'up1-s1',
          text: 'اکثر لوگ سمجھتے ہیں کہ پودے اپنی خوراک زمین کی مٹی سے حاصل کرتے ہیں، مگر اصل حقیقت بالکل مختلف ہے۔',
          pauseAfterMs: 320,
        },
        {
          id: 'up1-s2',
          text: 'پودے ہوا سے کاربن ڈائی آکسائیڈ اور جڑوں سے پانی لے کر سورج کی روشنی کی مدد سے اپنی خوراک خود تیار کرتے ہیں۔',
          pauseAfterMs: 340,
        },
        {
          id: 'up1-s3',
          text: 'پتے کے سبز خلیات میں موجود کلوروفل سورج کی شعاعوں کو جذب کر کے کیمیائی توانائی میں بدل دیتا ہے۔',
          pauseAfterMs: 360,
        },
        {
          id: 'up1-s4',
          text: 'اس حیرت انگیز عمل کے نتیجے میں پودے کے لیے گلوکوز اور ہمارے سانس لینے کے لیے تازہ آکسیجن بنتی ہے۔',
          pauseAfterMs: 380,
        },
      ],
      elements: [
        {
          id: 'up1-title',
          kind: 'handwriting',
          region: 'title',
          ink: 'black',
          altText: 'ضیائی تالیف: پودوں کا سورج کی روشنی سے خوراک بنانا',
          props: { text: 'ضیائی تالیف: سورج کی روشنی سے خوراک کی تیاری', size: 'title', align: 'center' },
        },
        {
          id: 'up1-svg',
          kind: 'vector_svg',
          region: 'left',
          ink: 'green',
          altText: 'پتے، سورج کی شعاعوں، کاربن ڈائی آکسائیڈ، پانی اور آکسیجن کا متحرک سائنسی خاکہ',
          props: {
            title: 'پتے کے اندر توانائی کا سفر',
            viewBox: '0 0 600 340',
            partLabels: {
              'sun-rays': 'سورج کی شعاعیں (روشنی)',
              'leaf-chloroplast': 'کلوروپلاسٹ (سبز خلیہ)',
              'gas-exchange': 'CO2 جذب اور O2 کا اخراج',
            },
            svgMarkup: `<svg viewBox="0 0 600 340" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="urduBg" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#0F172A"/>
                  <stop offset="100%" stop-color="#1E293B"/>
                </linearGradient>
                <linearGradient id="leafGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#22C55E"/>
                  <stop offset="100%" stop-color="#15803D"/>
                </linearGradient>
                <marker id="uArrBlue" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                  <path d="M0,0 L7,3.5 L0,7 Z" fill="#38BDF8"/>
                </marker>
                <marker id="uArrGreen" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                  <path d="M0,0 L7,3.5 L0,7 Z" fill="#4ADE80"/>
                </marker>
              </defs>
              <rect width="600" height="340" rx="14" fill="url(#urduBg)"/>
              <g id="sun-rays">
                <circle cx="92" cy="70" r="34" fill="#FACC15" opacity="0.92"/>
                <circle cx="92" cy="70" r="46" fill="none" stroke="#FDE047" stroke-width="2" stroke-dasharray="6 5"/>
                <path id="rayPath" d="M 126 92 L 240 155" stroke="#FDE047" stroke-width="3" stroke-dasharray="8 6"/>
                <line x1="134" y1="74" x2="246" y2="136" stroke="#FDE047" stroke-width="2" stroke-dasharray="6 6"/>
                <circle r="5" fill="#FEF08A">
                  <animateMotion dur="1.6s" repeatCount="indefinite" path="M 126 92 L 240 155"/>
                </circle>
                <text x="92" y="136" text-anchor="middle" font-size="13" font-weight="700" fill="#FDE047">سورج کی روشنی</text>
              </g>
              <g id="leaf-chloroplast">
                <path d="M 210 190 C 260 110, 405 110, 445 182 C 400 255, 265 255, 210 190 Z" fill="url(#leafGrad)" stroke="#86EFAC" stroke-width="2.5"/>
                <line x1="215" y1="190" x2="430" y2="184" stroke="#BBF7D0" stroke-width="2.5"/>
                <ellipse cx="325" cy="184" rx="44" ry="26" fill="#064E3B" stroke="#4ADE80" stroke-width="2"/>
                <text x="325" y="188" text-anchor="middle" font-size="13" font-weight="700" fill="#ECFDF5">کلوروفل</text>
              </g>
              <g id="gas-exchange">
                <path d="M 125 275 Q 200 255 260 220" fill="none" stroke="#38BDF8" stroke-width="2.8" marker-end="url(#uArrBlue)"/>
                <text x="120" y="298" text-anchor="middle" font-size="13" font-weight="600" fill="#38BDF8">CO2 + پانی (H2O)</text>
                <path d="M 410 156 Q 465 118 510 86" fill="none" stroke="#4ADE80" stroke-width="2.8" stroke-dasharray="7 5" marker-end="url(#uArrGreen)"/>
                <text x="505" y="72" text-anchor="middle" font-size="13" font-weight="700" fill="#4ADE80">آکسیجن (O2)</text>
                <rect x="372" y="254" width="165" height="44" rx="10" fill="#1E293B" stroke="#FB923C" stroke-width="2"/>
                <text x="454" y="281" text-anchor="middle" font-size="13" font-weight="700" fill="#FDBA74">گلوکوز (پودے کی خوراک)</text>
              </g>
            </svg>`,
          },
        },
        {
          id: 'up1-flow',
          kind: 'flow',
          region: 'right',
          ink: 'blue',
          altText: 'ضیائی تالیف کے بنیادی مراحل کا سلسلہ',
          props: {
            direction: 'vertical',
            nodes: [
              { id: 'fn1', label: 'روشنی اور پانی', sublabel: 'جڑوں سے پانی اور پتے پر روشنی', accent: 'blue' },
              { id: 'fn2', label: 'ہوا سے CO2', sublabel: 'پتے کے سٹومیٹا کے ذریعے داخل', accent: 'black' },
              { id: 'fn3', label: 'گلوکوز + O2', sublabel: 'خوراک ذخیرہ اور آکسیجن خارج', accent: 'green' },
            ],
            edges: [
              { from: 'fn1', to: 'fn2', label: 'کلوروفل میں عمل' },
              { from: 'fn2', to: 'fn3', label: 'کیمیائی تبدیلی' },
            ],
          },
        },
        {
          id: 'up1-footer',
          kind: 'handwriting',
          region: 'footer',
          ink: 'green',
          altText: 'پودے مٹی سے نہیں بلکہ روشنی، پانی اور کاربن ڈائی آکسائیڈ سے خوراک بناتے ہیں',
          props: { text: 'ہوا + پانی + روشنی  ←  گلوکوز (خوراک) + آکسیجن', size: 'label', align: 'center' },
        },
      ],
      cues: [
        { id: 'uc1', at: { segmentId: 'up1-s1', wordIndex: 'start' }, do: 'write', targetElementId: 'up1-title' },
        { id: 'uc2', at: { segmentId: 'up1-s1', wordIndex: 2 }, do: 'draw', targetElementId: 'up1-svg' },
        { id: 'uc3', at: { segmentId: 'up1-s2', wordIndex: 2 }, do: 'point', targetElementId: 'up1-svg', partId: 'sun-rays' },
        { id: 'uc4', at: { segmentId: 'up1-s3', wordIndex: 1 }, do: 'point', targetElementId: 'up1-svg', partId: 'leaf-chloroplast' },
        { id: 'uc5', at: { segmentId: 'up1-s3', wordIndex: 5 }, do: 'draw', targetElementId: 'up1-flow' },
        { id: 'uc6', at: { segmentId: 'up1-s4', wordIndex: 2 }, do: 'write', targetElementId: 'up1-footer' },
      ],
    },
    {
      id: 'urdu-p2',
      chapterId: 'ch-u2',
      title: 'کلوروپلاسٹ کے اندر دو اہم مراحل',
      transition: 'page_turn',
      narrationSegments: [
        {
          id: 'up2-s1',
          text: 'کلوروپلاسٹ کے اندر یہ پورا عمل دو خوبصورت مرحلوں میں مکمل ہوتا ہے۔',
          pauseAfterMs: 320,
        },
        {
          id: 'up2-s2',
          text: 'پہلے مرحلے کو لائٹ ری ایکشن کہتے ہیں جو تھیلاکائیڈ جھلیوں میں روشنی کی موجودگی میں ہوتا ہے۔',
          pauseAfterMs: 340,
        },
        {
          id: 'up2-s3',
          text: 'یہاں سورج کی توانائی پانی کے مالیکیول کو توڑ کر آکسیجن خارج کرتی ہے اور اے ٹی پی بناتی ہے۔',
          pauseAfterMs: 340,
        },
        {
          id: 'up2-s4',
          text: 'دوسرے مرحلے یعنی کیلون سائیکل میں سٹروما کے اندر کاربن ڈائی آکسائیڈ سے گلوکوز تیار کیا جاتا ہے۔',
          pauseAfterMs: 360,
        },
      ],
      elements: [
        {
          id: 'up2-title',
          kind: 'handwriting',
          region: 'title',
          ink: 'black',
          altText: 'ضیائی تالیف کے دو مراحل کا موازنہ',
          props: { text: 'لائٹ ری ایکشن بمقابلہ کیلون سائیکل', size: 'title', align: 'center' },
        },
        {
          id: 'up2-table',
          kind: 'table',
          region: 'left',
          ink: 'blue',
          altText: 'لائٹ ری ایکشن اور کیلون سائیکل کا تفصیلی موازنہ',
          props: {
            caption: 'کلوروپلاسٹ کے دو مراحل',
            headers: ['مرحلہ', 'جگہ', 'بنیادی عمل'],
            rows: [
              ['1. لائٹ ری ایکشن', 'تھیلاکائیڈ (Thylakoid)', 'پانی ٹوٹنا، O2 اور ATP بننا'],
              ['2. کیلون سائیکل', 'سٹروما (Stroma)', 'CO2 سے گلوکوز (شوگر) بننا'],
            ],
          },
        },
        {
          id: 'up2-timeline',
          kind: 'timeline',
          region: 'right',
          ink: 'green',
          altText: 'توانائی کی منتقلی کا مرحلہ وار وقت',
          props: {
            events: [
              { id: 'ue1', date: 'مرحلہ 1', title: 'فوٹون جذب ہونا', detail: 'کلوروفل روشنی پکڑ کر الیکٹران کو متحرک کرتا ہے' },
              { id: 'ue2', date: 'مرحلہ 2', title: 'پانی کی تقسیم', detail: 'H2O ٹوٹتا ہے اور آکسیجن ہوا میں شامل ہوتی ہے' },
              { id: 'ue3', date: 'مرحلہ 3', title: 'گلوکوز کی تیاری', detail: 'ATP کی مدد سے کاربن سے خوراک بنتی ہے' },
            ],
          },
        },
      ],
      cues: [
        { id: 'u2c1', at: { segmentId: 'up2-s1', wordIndex: 'start' }, do: 'write', targetElementId: 'up2-title' },
        { id: 'u2c2', at: { segmentId: 'up2-s1', wordIndex: 2 }, do: 'draw', targetElementId: 'up2-table' },
        { id: 'u2c3', at: { segmentId: 'up2-s2', wordIndex: 2 }, do: 'draw', targetElementId: 'up2-timeline' },
        { id: 'u2c4', at: { segmentId: 'up2-s4', wordIndex: 2 }, do: 'point', targetElementId: 'up2-timeline', partId: 'ue3' },
      ],
    },
    {
      id: 'urdu-p3',
      chapterId: 'ch-u3',
      title: 'کیمیائی مساوات اور روشنی کی شدت',
      transition: 'erase',
      narrationSegments: [
        {
          id: 'up3-s1',
          text: 'اب آئیے اس پورے عمل کو سائنس کی متوازن کیمیائی مساوات کی صورت میں دیکھتے ہیں۔',
          pauseAfterMs: 320,
        },
        {
          id: 'up3-s2',
          text: 'کاربن ڈائی آکسائیڈ کے چھ مالیکیول اور پانی کے چھ مالیکیول مل کر گلوکوز کا ایک مالیکیول بناتے ہیں۔',
          pauseAfterMs: 350,
        },
        {
          id: 'up3-s3',
          text: 'دوسری طرف گراف دکھاتا ہے کہ روشنی بڑھنے سے عمل تیز ہوتا ہے مگر ایک حد کے بعد رفتار مستقل ہو جاتی ہے۔',
          pauseAfterMs: 360,
        },
        {
          id: 'up3-s4',
          text: 'یہ حد اس لیے آتی ہے کیونکہ کلوروفل اور کاربن ڈائی آکسائیڈ کی مقدار زیادہ سے زیادہ گنجائش تک پہنچ جاتی ہے۔',
          pauseAfterMs: 380,
        },
      ],
      elements: [
        {
          id: 'up3-title',
          kind: 'handwriting',
          region: 'title',
          ink: 'black',
          altText: 'ضیائی تالیف کی متوازن کیمیائی مساوات اور گراف',
          props: { text: 'کیمیائی مساوات اور روشنی کا اثر', size: 'title', align: 'center' },
        },
        {
          id: 'up3-eq',
          kind: 'equation',
          region: 'left',
          ink: 'blue',
          altText: 'ضیائی تالیف کی متوازن کیمیائی مساوات',
          props: {
            steps: [
              { id: 'ueq1', latex: '6\\text{CO}_2 + 6\\text{H}_2\\text{O} \\xrightarrow{\\text{Light}} \\text{C}_6\\text{H}_{12}\\text{O}_6 + 6\\text{O}_2', note: 'مکمل متوازن مساوات' },
              { id: 'ueq2', latex: '\\text{Input: } 6\\text{CO}_2 + 6\\text{H}_2\\text{O}', note: 'خام مال (ہوا اور پانی)' },
              { id: 'ueq3', latex: '\\text{Output: } \\text{C}_6\\text{H}_{12}\\text{O}_6 + 6\\text{O}_2', note: 'گلوکوز + آکسیجن' },
            ],
          },
        },
        {
          id: 'up3-graph',
          kind: 'graph',
          region: 'right',
          ink: 'green',
          altText: 'روشنی کی شدت اور ضیائی تالیف کی رفتار کا گراف',
          props: {
            chartType: 'line',
            title: 'روشنی بمقابلہ خوراک بنانے کی رفتار',
            xLabel: 'روشنی کی شدت (%)',
            yLabel: 'رفتار',
            points: [
              { x: '0%', y: 0, label: 'اندھیرا' },
              { x: '25%', y: 38 },
              { x: '50%', y: 74 },
              { x: '75%', y: 92, label: 'توازن کی حد' },
              { x: '100%', y: 93 },
            ],
          },
        },
      ],
      cues: [
        { id: 'u3c1', at: { segmentId: 'up3-s1', wordIndex: 'start' }, do: 'write', targetElementId: 'up3-title' },
        { id: 'u3c2', at: { segmentId: 'up3-s1', wordIndex: 2 }, do: 'draw', targetElementId: 'up3-eq' },
        { id: 'u3c3', at: { segmentId: 'up3-s2', wordIndex: 2 }, do: 'step', targetElementId: 'up3-eq', stepIndex: 1 },
        { id: 'u3c4', at: { segmentId: 'up3-s3', wordIndex: 'start' }, do: 'draw', targetElementId: 'up3-graph' },
        { id: 'u3c5', at: { segmentId: 'up3-s4', wordIndex: 2 }, do: 'step', targetElementId: 'up3-eq', stepIndex: 2 },
      ],
    },
    {
      id: 'urdu-p4',
      chapterId: 'ch-u4',
      title: 'پانی کا مالیکیول اور سمجھ بوجھ کا امتحان',
      transition: 'page_turn',
      narrationSegments: [
        {
          id: 'up4-s1',
          text: 'آپ تھری ڈی ماڈل میں پانی کا مالیکیول دیکھ سکتے ہیں جو اس عمل میں آکسیجن فراہم کرنے کا اصل ذریعہ ہے۔',
          pauseAfterMs: 320,
        },
        {
          id: 'up4-s2',
          text: 'اب ایک دلچسپ سوال کا جواب دے کر اپنی سمجھ بوجھ کی جانچ کریں!',
          pauseAfterMs: 360,
        },
      ],
      elements: [
        {
          id: 'up4-title',
          kind: 'handwriting',
          region: 'title',
          ink: 'black',
          altText: 'پانی کا تھری ڈی ماڈل اور مختصر امتحان',
          props: { text: 'پانی کا کردار (H2O) اور فوری جانچ', size: 'title', align: 'center' },
        },
        {
          id: 'up4-3d',
          kind: 'scene_3d',
          region: 'center',
          ink: 'blue',
          altText: 'پانی کے مالیکیول H2O کا تھری ڈی ماڈل',
          props: {
            preset: 'water_molecule',
            title: '3D پانی کا مالیکیول (H2O)',
          },
        },
        {
          id: 'up4-footer',
          kind: 'handwriting',
          region: 'footer',
          ink: 'green',
          altText: 'خلاصہ: پودے مٹی کھا کر نہیں بلکہ روشنی اور گیسوں سے بڑے ہوتے ہیں',
          props: { text: 'یاد رکھیں: درخت کا زیادہ تر وزن ہوا کی CO2 اور پانی سے بنتا ہے!', size: 'label', align: 'center' },
        },
      ],
      cues: [
        { id: 'u4c1', at: { segmentId: 'up4-s1', wordIndex: 'start' }, do: 'write', targetElementId: 'up4-title' },
        { id: 'u4c2', at: { segmentId: 'up4-s1', wordIndex: 2 }, do: 'draw', targetElementId: 'up4-3d' },
        { id: 'u4c3', at: { segmentId: 'up4-s2', wordIndex: 2 }, do: 'write', targetElementId: 'up4-footer' },
      ],
      checkpoint: {
        id: 'cp-urdu-photo-1',
        type: 'mcq',
        conceptSlug: 'photosynthesis-mass-source',
        prompt: 'جب ایک چھوٹا پودا بڑا درخت بنتا ہے تو اس کے وزن میں سب سے بڑا حصہ کہاں سے آتا ہے؟',
        options: [
          {
            id: 'uo-1',
            text: 'ہوا کی کاربن ڈائی آکسائیڈ (CO2) اور پانی سے، جو روشنی کی مدد سے گلوکوز میں بدلتے ہیں۔',
            isCorrect: true,
            feedback: 'بالکل درست! درخت کا ٹھوس مادہ بنیادی طور پر ہوا کی کاربن ڈائی آکسائیڈ سے بنتا ہے جسے کلوروفل روشنی کی مدد سے شوگر اور سیلولوز میں ڈھالتا ہے۔',
          },
          {
            id: 'uo-2',
            text: 'پودا گملے کی مٹی کو کھا کر اس سے اپنا پورا تنا اور پتے بناتا ہے۔',
            isCorrect: false,
            misconceptionTag: 'soil-eating-myth',
            feedback: 'یہ ایک عام غلط فہمی ہے! مٹی صرف معمولی معدنیات دیتی ہے، لیکن اصل وزن ہوا سے حاصل ہونے والی کاربن ڈائی آکسائیڈ اور پانی سے آتا ہے۔',
          },
          {
            id: 'uo-3',
            text: 'صرف آکسیجن گیس جذب کرنے سے وزن بڑھتا ہے۔',
            isCorrect: false,
            misconceptionTag: 'oxygen-intake-myth',
            feedback: 'پودے ضیائی تالیف کے دوران آکسیجن جذب نہیں کرتے بلکہ باہر خارج کرتے ہیں۔',
          },
        ],
        reTeachTip: 'مشہور تجربے میں بھی دیکھا گیا کہ پانچ سال میں درخت کا وزن کئی کلو بڑھا جبکہ گملے کی مٹی صرف چند گرام کم ہوئی!',
      },
    },
  ],
};

export const SHOWCASE_LESSONS: LessonScript[] = [
  SEASONS_REFERENCE_LESSON,
  URDU_PHOTOSYNTHESIS_LESSON,
  RECURSION_SHOWCASE_LESSON,
  VACCINE_SHOWCASE_LESSON,
];
