/**
 * Utility to parse and format workout instructions into structured steps.
 * Handles strings with literal '\n', actual newlines, or numbered steps ('1. ... 2. ...').
 */
export const parseWorkoutSteps = (text) => {
  if (!text) {
    return [
      {
        stepNumber: 1,
        title: 'Setup',
        content: 'Adjust the machine and seat to your height and build.',
      },
      {
        stepNumber: 2,
        title: 'Execution',
        content: 'Keep your back straight, brace your core and move with control.',
      },
      {
        stepNumber: 3,
        title: 'Breathing & finish',
        content: 'Exhale as you push, inhale as you release, and keep a steady tempo.',
      },
    ];
  }

  // 1. Normalize literal '\n' and actual newlines
  const normalized = text
    .replace(/\\n/g, '\n')
    .replace(/\r\n/g, '\n')
    .trim();

  // 2. Split lines
  let lines = normalized
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // 3. Fallback: If still a single long string that has '1. ... 2. ... 3. ...'
  if (lines.length <= 1) {
    const matched = normalized.split(/(?=\d+[\.\:\)]\s*)/g);
    if (matched && matched.length > 1) {
      lines = matched.map((l) => l.trim()).filter(Boolean);
    }
  }

  const stepTitles = [
    'Setup & machine adjustment',
    'Starting position & bracing',
    'Drive & contract',
    'Release & control your breathing',
    'Finish & relax',
  ];

  return lines.map((line, idx) => {
    // Strip leading numbers: "1. ", "1: ", "Bước 1: ", etc.
    const cleanContent = line
      .replace(/^bước\s*\d+[\.\:\)\-]\s*/i, '')
      .replace(/^\d+[\.\:\)\-]\s*/, '')
      .trim();

    return {
      stepNumber: idx + 1,
      title: stepTitles[idx] || `Step ${idx + 1}`,
      content: cleanContent || line,
    };
  });
};

/**
 * Returns a suitable demonstration video URL and metadata for an exercise / equipment.
 */
export const getExerciseVideoInfo = (item) => {
  const name = (item?.name || '').toLowerCase();
  const muscle = (item?.targetMuscle || '').toLowerCase();

  // Provide realistic high-quality workout video demos
  if (name.includes('ép ngực') || name.includes('pec fly') || muscle.includes('ngực') || muscle.includes('chest')) {
    return {
      title: 'Pec Fly Machine technique',
      duration: '01:30',
      difficulty: 'Beginner - intermediate',
      target: 'Inner & lower chest',
      // High quality fitness video demo (royalty free gym exercise footage)
      videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      thumbnailUrl: item?.imageUrl || 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800',
      tempo: '2 - 1 - 2 (2s contract, 1s squeeze, 2s release)',
      breathing: 'Inhale deeply as you open your arms • Exhale hard as you bring the handles together',
      keyTips: [
        'Keep elbows slightly bent (15–20°) throughout; DO NOT lock the elbows.',
        'Keep your back and head against the pad; don’t tilt your neck or lift your lower back.',
        'Focus on squeezing the chest hard when your hands meet in front of you.',
      ],
    };
  }

  if (name.includes('đạp đùi') || name.includes('leg press') || muscle.includes('đùi') || muscle.includes('chân')) {
    return {
      title: '45° Leg Press technique',
      duration: '01:45',
      difficulty: 'All levels',
      target: 'Quads & glutes',
      videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
      thumbnailUrl: item?.imageUrl || 'https://images.unsplash.com/photo-1434682881908-b43d0467b798?w=800',
      tempo: '3 - 1 - 2 (3s controlled lowering, 1s bottom, 2s press)',
      breathing: 'Inhale as you lower the platform • Exhale as you press up',
      keyTips: [
        'NEVER lock your knees at the top of the movement (to avoid knee injury).',
        'Place your feet shoulder-width apart, toes turned out about 15°.',
        'Keep your glutes and lower back against the seat; don’t let your hips lift off the pad.',
      ],
    };
  }

  if (name.includes('kéo xô') || name.includes('lat pulldown') || muscle.includes('lưng') || muscle.includes('xô')) {
    return {
      title: 'Wide-grip Lat Pulldown technique',
      duration: '01:25',
      difficulty: 'Basic',
      target: 'Lats (latissimus dorsi) & mid back',
      videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
      thumbnailUrl: item?.imageUrl || 'https://images.unsplash.com/photo-1540497077202-7c8a3999166f?w=800',
      tempo: '2 - 1 - 3 (2s pull, 1s squeeze, 3s release)',
      breathing: 'Exhale sharply as you pull the bar to your chest • Inhale as you let it up',
      keyTips: [
        'Pull the bar toward your collarbone (upper chest), not behind your neck.',
        'Drop your shoulders and pull your shoulder blades down before bending the elbows.',
        'Lean back about 10–15°, and don’t swing with momentum.',
      ],
    };
  }

  // Default workout video guide
  return {
    title: `Proper technique: ${item?.name || 'Specialized machine'}`,
    duration: '01:30',
    difficulty: 'Standard',
    target: item?.targetMuscle || 'Full body',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyBlazes.mp4',
    thumbnailUrl: item?.imageUrl || 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=800',
    tempo: '2 - 1 - 2 (2s contract, 1s hold, 2s release)',
    breathing: 'Inhale as you lower/open • Exhale hard as you contract/push',
    keyTips: [
      'Warm up your wrists, shoulders or knees thoroughly before your working sets.',
      'Keep the tempo slow and controlled; don’t drop the weight.',
      'Keep your spine neutral and brace your core lightly throughout.',
    ],
  };
};
