WITH content(category, openings, finger_lines, closings) AS (
  VALUES
  (
    'wide',
    ARRAY[
      'Your ambitions have spread out like a fitted sheet that lost a fight.',
      'The universe sees your big plans and has opened a second calendar tab.',
      'You are reaching for greatness with the posture of someone avoiding laundry.',
      'A bold opportunity approaches, wearing shoes that are slightly too formal.',
      'Your future is wide open, which is how the kitchen cupboard got this messy.',
      'The cosmos has noticed your range and would like you to pick one errand.',
      'You are entering a season of possibility and suspiciously many browser tabs.',
      'Your horizons are expanding at the exact speed of a slow elevator.',
      'A grand plan is forming, mostly because the small plan missed the bus.',
      'You have the energy of a person who brought two tote bags for one item.'
    ],
    jsonb_build_object(
      'thumb', 'The thumb points toward a charger you already checked twice.',
      'index', 'The index finger has selected a snack with no supporting evidence.',
      'middle', 'The middle finger recommends a sensible pause and a chair.',
      'ring', 'The ring finger suspects your calendar needs a small apology.',
      'pinky', 'The pinky has located one crumb and declared a breakthrough.'
    ),
    ARRAY[
      'Proceed with confidence, but bring the tote bag back inside.',
      'Your next step is obvious once you stop pretending it is a mystery.',
      'The day will improve after one glass of water and fewer tabs.',
      'A tiny victory awaits near the drawer where batteries go to retire.'
    ]
  ),
  (
    'thumb',
    ARRAY[
      'Your thumb has the confidence of a person who knows where the mute button is.',
      'A small detail is about to become the main character of your afternoon.',
      'Your instincts are strong, if occasionally pointed at the wrong group chat.',
      'The universe has handed you a clue and forgotten the instructions.',
      'You are poised for a breakthrough, or at least a less confusing menu.',
      'A practical decision is coming, disguised as a very ordinary notification.',
      'Your inner compass points somewhere useful, after a short loading screen.',
      'Today favors decisive gestures and pens that still have ink.',
      'Your plans are gaining traction, like a sock on a polished floor.',
      'A bright idea is circling the room and looking for a place to sit.'
    ],
    jsonb_build_object(
      'thumb', 'The thumb votes for the button you meant to press the first time.',
      'index', 'The index finger has a note about your almost-empty notebook.',
      'middle', 'The middle finger says the kettle is not a productivity coach.',
      'ring', 'The ring finger keeps one eye on a very dramatic reminder.',
      'pinky', 'The pinky has filed a formal request for a fresh pen.'
    ),
    ARRAY[
      'Take the hint before it gets a tiny hat and introduces itself again.',
      'Your timing is improving, unlike the microwave clock.',
      'The answer is probably in the pocket you already checked.',
      'Accept the small win; it has been waiting politely.'
    ]
  ),
  (
    'fist',
    ARRAY[
      'You are holding your plans close, like the last clean mug.',
      'A stubborn streak has entered the room and is refusing to take a number.',
      'Your determination is impressive; the door marked "easy" remains unused.',
      'The future sees your focus and quietly moves the snack bowl away.',
      'You have committed to the bit, even though the bit was an errand.',
      'A challenge is approaching, carrying three forms and a tiny clipboard.',
      'Your resolve is solid, which is more than can be said for that chair.',
      'You are ready to conquer a task that could have been an email.',
      'The stars admire your persistence and recommend unclenching at lunch.',
      'Your next win is hidden behind a drawer that sticks for no reason.'
    ],
    jsonb_build_object(
      'thumb', 'The thumb reminds you that a lid is easier to open with patience.',
      'index', 'The index finger points to the list you made and then misplaced.',
      'middle', 'The middle finger has drafted a stern memo to the laundry basket.',
      'ring', 'The ring finger recommends lowering the stakes by one whole notch.',
      'pinky', 'The pinky requests a break before it files another complaint.'
    ),
    ARRAY[
      'Release one tiny worry; it was taking up premium shelf space.',
      'You will prevail, after locating the correct screwdriver.',
      'Make room for a softer plan and an unremarkable sandwich.',
      'Keep your grip on the goal, not the nearest paper bag.'
    ]
  ),
  (
    'small',
    ARRAY[
      'Your energy is compact today, like a travel mug with big opinions.',
      'A quiet opportunity has arrived and is waiting by the door mat.',
      'The universe has scaled your challenge down to a manageable pile.',
      'Your next move is small, useful, and unlikely to need a committee.',
      'A modest win is approaching in shoes that do not squeak.',
      'Today is best handled one sock at a time.',
      'Your focus is taking the scenic route through a very small garden.',
      'A little patience will save you from a larger sigh later.',
      'The cosmos suggests an easy start and a deeply average finish.',
      'You are quietly capable, which is inconvenient for your excuses.'
    ],
    jsonb_build_object(
      'thumb', 'The thumb is saving its strength for a jar with a stubborn lid.',
      'index', 'The index finger has found the one checkbox that matters today.',
      'middle', 'The middle finger asks for a calm minute and a decent chair.',
      'ring', 'The ring finger says your tiny plan is allowed to stay tiny.',
      'pinky', 'The pinky has spotted a crumb and is calling it a sign.'
    ),
    ARRAY[
      'Let the little task be little; it has earned the courtesy.',
      'A gentle start is still a start, even if it needs a second coffee.',
      'Your day is allowed to be pleasantly uncinematic.',
      'Finish one thing before adopting three new things.'
    ]
  ),
  (
    'balanced',
    ARRAY[
      'Your hand suggests a rare equilibrium between plans and snacks.',
      'The day is balanced, like a wobbly table with one folded receipt.',
      'Your instincts have reached a polite agreement in the hallway.',
      'A sensible rhythm is forming, with room for one unnecessary detour.',
      'The cosmos approves of your moderate ambitions and moderate socks.',
      'You are finding your pace, somewhere between brisk and looking for keys.',
      'Good judgment is nearby, holding the door while you catch up.',
      'Your choices are lining up like lunch containers in a hopeful fridge.',
      'A calm stretch is ahead, interrupted only by ordinary notifications.',
      'Your future looks steady, with a minor chance of misplaced receipts.'
    ],
    jsonb_build_object(
      'thumb', 'The thumb supports a practical choice and an extra napkin.',
      'index', 'The index finger has marked a sensible spot to begin.',
      'middle', 'The middle finger recommends keeping one hour unscheduled.',
      'ring', 'The ring finger says your priorities are mostly behaving.',
      'pinky', 'The pinky has located a crumb and declined to overreact.'
    ),
    ARRAY[
      'Keep the rhythm; it is doing better than the office clock.',
      'A small adjustment will make the whole day less lopsided.',
      'Trust the plain option; it has a surprisingly good track record.',
      'Proceed at a pace that leaves time to find your keys.'
    ]
  )
)
INSERT INTO fortunes (category, tags, pack, weight, active, opening, finger_lines, closing, mature)
SELECT c.category, ARRAY[c.category, 'everyday'], 'default', 1, true, o.opening, c.finger_lines, cl.closing, false
FROM content c
CROSS JOIN LATERAL unnest(c.openings) AS o(opening)
CROSS JOIN LATERAL unnest(c.closings) AS cl(closing);

INSERT INTO achievements (id, name, description) VALUES
  ('first_reading', 'Palm Pilot', 'Receive your first reading.'),
  ('argue_five', 'Appeals Department', 'Argue with five fortunes.'),
  ('accept_five', 'Fine, I Accept', 'Accept five fortunes.'),
  ('collect_wide', 'Open Spaces', 'Collect a wide-hand fortune.'),
  ('collect_thumb', 'Thumbs Up-ish', 'Collect a thumb fortune.'),
  ('collect_fist', 'Steady Resolve', 'Collect a fist fortune.'),
  ('collect_small', 'Small Wonders', 'Collect a small-hand fortune.'),
  ('collect_balanced', 'Even Keel', 'Collect a balanced-hand fortune.'),
  ('first_daily', 'Daily Omen', 'Claim your first daily reading.'),
  ('streak_seven', 'Calendar Menace', 'Keep a seven-day reading streak.'),
  ('reroll_five', 'Again, But Worse', 'Reroll five readings.')
ON CONFLICT (id) DO NOTHING;
