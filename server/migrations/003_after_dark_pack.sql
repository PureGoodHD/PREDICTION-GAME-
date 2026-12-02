WITH content(category, openings, finger_lines, closings) AS (
  VALUES
  (
    'wide',
    ARRAY[
      'Your dating app profile is doing a lot of heavy lifting for three photos and a blurry dog.',
      'A situationship is approaching with the structural integrity of a group-chat poll.',
      'Your ex may text at 1:13 a.m., because apparently clocks enjoy bad decisions too.',
      'The night out was memorable enough to leave a receipt longer than your attention span.',
      'Your flirting is like a cheap phone charger: it only works at a weird angle, and everyone says it is fine.'
    ],
    jsonb_build_object(
      'thumb', 'The thumb is hovering over “send” like it is negotiating a peace treaty.',
      'index', 'The index finger points toward the draft that should remain a draft.',
      'middle', 'The middle finger recommends water and a less dramatic playlist.',
      'ring', 'The ring finger has muted a chat, then checked it six times. Impressive work.',
      'pinky', 'The pinky found a mystery receipt and has declined to identify the evening.'
    ),
    ARRAY[
      'Leave the message unsent until tomorrow-you has regained editorial control.',
      'Your standards are allowed to exceed “owns a phone and replies sometimes.”',
      'Go home with your dignity; it is the only thing here without a cover charge.',
      'The best match tonight is a quiet cab ride and a glass of water.'
    ]
  ),
  (
    'thumb',
    ARRAY[
      'A charming stranger has appeared, and your brain has already written the awkward recap. Damn, it works fast.',
      'Your love life is buffering between “we should hang out” and actual calendar availability.',
      'An ex is about to send “thinking of you,” which is vague enough to be a weather report.',
      'The bar conversation is sparkling, though the lighting is doing half the work.',
      'You are one swipe away from matching with someone whose bio says “fluent in sarcasm.”'
    ],
    jsonb_build_object(
      'thumb', 'The thumb votes against sending a heart emoji to a photo of their sandwich.',
      'index', 'The index finger has opened the profile and discovered three fish photos.',
      'middle', 'The middle finger wants the playlist changed before anyone gets ideas.',
      'ring', 'The ring finger suggests asking one direct question. Damn it, revolutionary apparently.',
      'pinky', 'The pinky is guarding your last ounce of small talk.'
    ),
    ARRAY[
      'Keep the banter kind and the exit strategy pointed toward home.',
      'A good sign is consistency; a typing bubble is just three bouncing dots.',
      'Trust your gut, especially if it is asking for fries.',
      'You deserve a conversation with fewer plot twists than your group chat.'
    ]
  ),
  (
    'fist',
    ARRAY[
      'Last night made several decisions on your behalf, and none had a project manager.',
      'Your hangover is presenting its findings with the confidence of a courtroom drama. Damn, it brought exhibits.',
      'You are gripping onto a situationship that replies like it is using a fax machine.',
      'A bad decision is circling back, wearing the same outfit and a fake mustache.',
      'The night out ended with you ordering snacks like the kitchen was closing forever.'
    ],
    jsonb_build_object(
      'thumb', 'The thumb remembers the rideshare rating and wishes to decline comment.',
      'index', 'The index finger has located the water glass and will not be taking questions.',
      'middle', 'The middle finger says “never again” is a phrase with a poor record.',
      'ring', 'The ring finger suggests you stop calling a three-word reply “potential.”',
      'pinky', 'The pinky has found a crumpled receipt and one missing earring-shaped mystery.'
    ),
    ARRAY[
      'Eat something ordinary, cancel one unnecessary plan, and call that growth.',
      'The lesson is clear: your future self would like a veto button.',
      'Take the soft landing; your pride can walk the rest of the way.',
      'You can forgive yourself and still block the number for an afternoon.'
    ]
  ),
  (
    'small',
    ARRAY[
      'Your flirtation is subtle, mostly because you replied “haha” and then went silent.',
      'A tiny crush has entered the chat and brought absolutely no useful information.',
      'Your situationship is one long reply away from becoming a calendar event.',
      'The ex-text temptation is small today, but annoyingly well dressed.',
      'Your weekend plans are modest: one drink, two stories, and a search for your jacket.'
    ],
    jsonb_build_object(
      'thumb', 'The thumb is holding the phone face down for the first time all week.',
      'index', 'The index finger has drafted “u up?” and been gently reassigned.',
      'middle', 'The middle finger says your couch has better communication skills.',
      'ring', 'The ring finger requests one date with an actual time and place.',
      'pinky', 'The pinky has found a mint and declared the evening adequately prepared.'
    ),
    ARRAY[
      'Small plans can still have excellent boundaries and decent snacks.',
      'Let the crush be a crush before promoting it to a full-time hobby.',
      'You can leave early; the party will continue being loud without you.',
      'Put your phone down before it starts writing fan fiction about one “hey.” Damn it, you have standards.'
    ]
  ),
  (
    'balanced',
    ARRAY[
      'Your romantic instincts are balanced between optimism and checking the group chat first.',
      'A promising date is possible, though so is a very good solo dinner.',
      'The ex has been demoted from “destiny” to “person with your old hoodie.”',
      'Your night out has a sensible exit plan and one wildly unnecessary outfit change.',
      'You are ready for adult communication, which is awkwardly rare and very attractive.'
    ],
    jsonb_build_object(
      'thumb', 'The thumb approves of a clear text and a charged phone.',
      'index', 'The index finger has written down the address this time. Look at you.',
      'middle', 'The middle finger recommends pacing yourself and your expectations.',
      'ring', 'The ring finger supports chemistry with a side of basic reliability.',
      'pinky', 'The pinky packed a mint, a hair tie, and suspiciously good judgment.'
    ),
    ARRAY[
      'Pick the person who makes plans, not just atmospheric eye contact.',
      'A calm night can still be a story; it just has fewer missing chapters.',
      'Your standards and your sense of humor can occupy the same room.',
      'Leave space for fun, but perhaps not for a 2 a.m. paragraph to your ex.'
    ]
  )
)
INSERT INTO fortunes (category, tags, pack, weight, active, opening, finger_lines, closing, mature)
SELECT c.category, ARRAY[c.category, 'adult_humor'], 'after_dark', 1, true, o.opening, c.finger_lines, cl.closing, true
FROM content c
CROSS JOIN LATERAL unnest(c.openings) AS o(opening)
CROSS JOIN LATERAL unnest(c.closings) AS cl(closing);
