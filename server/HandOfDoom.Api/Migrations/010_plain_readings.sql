-- Keep the original fortune rows and their IDs so saved cards still work.
-- Only replace the reading text seeded by migrations 002 and 003.
UPDATE fortunes
SET opening = CASE category
  WHEN 'wide' THEN (ARRAY[
    'You have a lot going on. Pick one thing to finish first.',
    'You’ll get more done if you keep today’s plan simple.',
    'A busy day is coming. Leave some room to breathe.',
    'You’re ready to take on more. Start with what matters most.',
    'A good idea is coming. Write it down before you forget.',
    'You may have to choose between plans. Pick the one you want.',
    'Your schedule is full. It’s okay to move something to tomorrow.',
    'You’ll find a better way to do something you do every day.',
    'A small change could make your day easier.',
    'You have a lot of options. Start with the easiest one.'
  ])[((id % 10) + 1)::int]
  WHEN 'thumb' THEN (ARRAY[
    'You’re close to figuring something out. Give it one more try.',
    'A quick decision will save you time today.',
    'You’ll notice a small detail others missed.',
    'An idea you had earlier is worth trying.',
    'You’re ready to speak up about what you want.',
    'A message or reminder may need your attention.',
    'You can solve this with one clear first step.',
    'Your timing is good. Go ahead and start.',
    'Ask one clear question and you’ll get a useful answer.',
    'Today is a good day to handle that small task.'
  ])[((id % 10) + 1)::int]
  WHEN 'fist' THEN (ARRAY[
    'You’re holding on tight. It’s okay to ask for help.',
    'This may take patience. Don’t rush it.',
    'Do this one step at a time and it’ll feel easier.',
    'You may be making this harder than it needs to be.',
    'Take a break before you make the next decision.',
    'Stick with your plan, but be open to changing it.',
    'You’re putting in a lot of effort. You don’t have to do it all alone.',
    'A tough task gets easier once you start.',
    'You don’t need to solve everything today.',
    'Let one small worry go and focus on what you can do.'
  ])[((id % 10) + 1)::int]
  WHEN 'small' THEN (ARRAY[
    'Keep it simple today. One small win is enough.',
    'You don’t need a big plan to get started.',
    'Take your time. There’s no need to do everything today.',
    'A short break will help you focus.',
    'Start with the easiest task on your list.',
    'A quiet moment will help you decide what to do.',
    'Keep your plans small and leave time to rest.',
    'You’re doing fine. Go at your own pace.',
    'One quick task can make the day feel easier.',
    'It’s okay to do less today.'
  ])[((id % 10) + 1)::int]
  ELSE (ARRAY[
    'Things feel steady. Keep doing what’s working.',
    'You’ve found a good balance. Stick with it.',
    'You can make progress without rushing.',
    'A simple plan will help you stay on track.',
    'Make time for your plans and a break.',
    'You’re handling things well. Keep it up.',
    'A small change could make your routine easier.',
    'There’s no need to overthink your next step.',
    'You have time to do what matters most.',
    'A calm day is still a good day.'
  ])[((id % 10) + 1)::int]
END,
updated_at = now(),
finger_lines = CASE category
  WHEN 'wide' THEN jsonb_build_object(
    'thumb', 'Start with the easiest task.',
    'index', 'Check your list before adding more to it.',
    'middle', 'Take a break before you move on.',
    'ring', 'Make time for people you care about.',
    'pinky', 'A small win still counts.'
  )
  WHEN 'thumb' THEN jsonb_build_object(
    'thumb', 'Trust your first choice.',
    'index', 'Say what you need clearly.',
    'middle', 'Take a moment before you reply.',
    'ring', 'Make a plan with someone you like.',
    'pinky', 'Put your phone down for a bit.'
  )
  WHEN 'fist' THEN jsonb_build_object(
    'thumb', 'Loosen your grip and take a breath.',
    'index', 'Ask someone to help with one thing.',
    'middle', 'Take a short break.',
    'ring', 'You can say no if you need to.',
    'pinky', 'Don’t be hard on yourself.'
  )
  WHEN 'small' THEN jsonb_build_object(
    'thumb', 'Start with one small task.',
    'index', 'Make a note for later.',
    'middle', 'Take a quiet minute.',
    'ring', 'It’s okay to change your plan.',
    'pinky', 'A little progress is good progress.'
  )
  ELSE jsonb_build_object(
    'thumb', 'Stick with the plan that works for you.',
    'index', 'Check what matters today.',
    'middle', 'Take a break before you need one.',
    'ring', 'Make time for someone you like.',
    'pinky', 'Notice the little things going well.'
  )
END,
closing = CASE category
  WHEN 'wide' THEN (ARRAY[
    'Do one thing, then take a break.',
    'Keep it simple and go at your own pace.',
    'Start small. You can do more later.',
    'You don’t have to do everything today.'
  ])[((id % 4) + 1)::int]
  WHEN 'thumb' THEN (ARRAY[
    'You don’t need to have it all figured out.',
    'Go with the choice that feels right for you.',
    'A simple, honest answer is enough.',
    'You’ve got this. Just get started.'
  ])[((id % 4) + 1)::int]
  WHEN 'fist' THEN (ARRAY[
    'You don’t have to do everything alone.',
    'Rest first. Decide when you feel ready.',
    'One step at a time is still progress.',
    'Take it easy on yourself today.'
  ])[((id % 4) + 1)::int]
  WHEN 'small' THEN (ARRAY[
    'You can take the day at your own pace.',
    'That is enough for today.',
    'Keep it easy. You can do more tomorrow.',
    'A little progress still counts.'
  ])[((id % 4) + 1)::int]
  ELSE (ARRAY[
    'No need to rush a good thing.',
    'A steady pace works just fine.',
    'You’re on the right track. Keep going.',
    'Keep doing what works for you.'
  ])[((id % 4) + 1)::int]
END
WHERE pack = 'default'
  AND NOT mature
  AND opening = ANY (ARRAY[
    'Your ambitions have spread out like a fitted sheet that lost a fight.',
    'The universe sees your big plans and has opened a second calendar tab.',
    'You are reaching for greatness with the posture of someone avoiding laundry.',
    'A bold opportunity approaches, wearing shoes that are slightly too formal.',
    'Your future is wide open, which is how the kitchen cupboard got this messy.',
    'The cosmos has noticed your range and would like you to pick one errand.',
    'You are entering a season of possibility and suspiciously many browser tabs.',
    'Your horizons are expanding at the exact speed of a slow elevator.',
    'A grand plan is forming, mostly because the small plan missed the bus.',
    'You have the energy of a person who brought two tote bags for one item.',
    'Your thumb has the confidence of a person who knows where the mute button is.',
    'A small detail is about to become the main character of your afternoon.',
    'Your instincts are strong, if occasionally pointed at the wrong group chat.',
    'The universe has handed you a clue and forgotten the instructions.',
    'You are poised for a breakthrough, or at least a less confusing menu.',
    'A practical decision is coming, disguised as a very ordinary notification.',
    'Your inner compass points somewhere useful, after a short loading screen.',
    'Today favors decisive gestures and pens that still have ink.',
    'Your plans are gaining traction, like a sock on a polished floor.',
    'A bright idea is circling the room and looking for a place to sit.',
    'You are holding your plans close, like the last clean mug.',
    'A stubborn streak has entered the room and is refusing to take a number.',
    'Your determination is impressive; the door marked "easy" remains unused.',
    'The future sees your focus and quietly moves the snack bowl away.',
    'You have committed to the bit, even though the bit was an errand.',
    'A challenge is approaching, carrying three forms and a tiny clipboard.',
    'Your resolve is solid, which is more than can be said for that chair.',
    'You are ready to conquer a task that could have been an email.',
    'The stars admire your persistence and recommend unclenching at lunch.',
    'Your next win is hidden behind a drawer that sticks for no reason.',
    'Your energy is compact today, like a travel mug with big opinions.',
    'A quiet opportunity has arrived and is waiting by the door mat.',
    'The universe has scaled your challenge down to a manageable pile.',
    'Your next move is small, useful, and unlikely to need a committee.',
    'A modest win is approaching in shoes that do not squeak.',
    'Today is best handled one sock at a time.',
    'Your focus is taking the scenic route through a very small garden.',
    'A little patience will save you from a larger sigh later.',
    'The cosmos suggests an easy start and a deeply average finish.',
    'You are quietly capable, which is inconvenient for your excuses.',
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
  ]);

UPDATE fortunes
SET opening = CASE category
  WHEN 'wide' THEN (ARRAY[
    'Your dating life has options. Pick someone who makes an actual plan.',
    'You might meet someone new. Keep it fun and see how it goes.',
    'You deserve someone who makes time for you.',
    'A good night out starts with knowing how you’ll get home.',
    'Your next date could be fun. Don’t overthink it.',
    'If they like you, they can text you back.',
    'You’re ready to meet someone who matches your effort.',
    'Have fun tonight, but keep your own plans too.',
    'A good conversation beats a perfect profile.',
    'Choose the person who makes you feel comfortable.'
  ])[((id % 10) + 1)::int]
  WHEN 'thumb' THEN (ARRAY[
    'You might meet someone fun. Be yourself and see what happens.',
    'If you want to see them again, just ask.',
    'Your love life could use one clear message.',
    'A good chat is nice. Consistent effort is better.',
    'Put your phone down and enjoy the conversation.',
    'You don’t need a perfect line. Say hello.',
    'If you’re curious, ask them a real question.',
    'A date is more fun when you stop guessing what they think.',
    'You can show interest without doing all the work.',
    'A little confidence will help. Keep it kind.'
  ])[((id % 10) + 1)::int]
  WHEN 'fist' THEN (ARRAY[
    'You’re holding on to someone who isn’t giving much back.',
    'Last night may have been messy. Drink some water and be kind to yourself.',
    'You can miss your ex and still leave them in the past.',
    'If they keep letting you down, it’s okay to move on.',
    'Don’t send that late-night text. Get some sleep first.',
    'You don’t owe anyone another chance.',
    'A clear no is better than being left guessing.',
    'Take a break from dating if you need one.',
    'You can make a better choice next time. Start with today.',
    'Go home with a friend and leave the drama here.'
  ])[((id % 10) + 1)::int]
  WHEN 'small' THEN (ARRAY[
    'A small crush is fun. You don’t need to plan your whole future.',
    'You can leave the party whenever you want.',
    'If they’re interested, they can help make the plans.',
    'You don’t have to reply right away.',
    'A good night in counts as a good plan.',
    'Keep your weekend easy and see how you feel.',
    'It’s okay if the date is just okay.',
    'You can say you’re not interested. Keep it simple.',
    'Don’t read too much into one short message.',
    'Have fun, keep your friends close, and get home safe.'
  ])[((id % 10) + 1)::int]
  ELSE (ARRAY[
    'You’re open to love and still know what works for you.',
    'A promising date is possible. So is a great night on your own.',
    'You can care about someone and still have your own boundaries.',
    'Go out, have fun, and keep an easy way home.',
    'You deserve both chemistry and basic respect.',
    'Take your time getting to know them.',
    'A good match will make plans with you, not just flirt.',
    'Keep your standards and your sense of humor.',
    'You can be excited and still take it one date at a time.',
    'Pick the person who makes you feel like yourself.'
  ])[((id % 10) + 1)::int]
END,
updated_at = now(),
finger_lines = CASE category
  WHEN 'wide' THEN jsonb_build_object(
    'thumb', 'Don’t send a message you’ll regret in the morning.',
    'index', 'Look for someone who makes real plans.',
    'middle', 'Drink some water and take a breather.',
    'ring', 'Mute the chat if you need a break.',
    'pinky', 'If you feel uncomfortable, head home.'
  )
  WHEN 'thumb' THEN jsonb_build_object(
    'thumb', 'Keep the message simple.',
    'index', 'Ask one question and listen to the answer.',
    'middle', 'You don’t have to impress everyone.',
    'ring', 'Look for kindness and follow-through.',
    'pinky', 'Keep your friends in the loop.'
  )
  WHEN 'fist' THEN jsonb_build_object(
    'thumb', 'Put your phone down for tonight.',
    'index', 'Notice how they treat you.',
    'middle', 'Eat something and get some rest.',
    'ring', 'You can set a boundary and stick to it.',
    'pinky', 'It’s okay to call it a night.'
  )
  WHEN 'small' THEN jsonb_build_object(
    'thumb', 'Take your time replying.',
    'index', 'Say what you mean in a few words.',
    'middle', 'It’s fine to leave early.',
    'ring', 'Make plans that feel comfortable to you.',
    'pinky', 'Keep your friends close.'
  )
  ELSE jsonb_build_object(
    'thumb', 'Be clear about what you want.',
    'index', 'Make a plan with a time and place.',
    'middle', 'Keep your expectations realistic.',
    'ring', 'Choose someone who respects your time.',
    'pinky', 'Remember, you can change your mind.'
  )
END,
closing = CASE category
  WHEN 'wide' THEN (ARRAY[
    'Have fun, and make sure you have a safe way home.',
    'If they’re interested, they’ll make time for you.',
    'You don’t need to chase someone who won’t meet you halfway.',
    'A quiet ride home beats a morning full of regrets.'
  ])[((id % 4) + 1)::int]
  WHEN 'thumb' THEN (ARRAY[
    'Be yourself. The right person will get it.',
    'A good sign is when their actions match their words.',
    'If you want to see them again, ask them.',
    'Keep it fun and take it one date at a time.'
  ])[((id % 4) + 1)::int]
  WHEN 'fist' THEN (ARRAY[
    'You can forgive yourself and still move on.',
    'Sleep on it before you send that message.',
    'You deserve better than being left guessing.',
    'Take care of yourself first. The rest can wait.'
  ])[((id % 4) + 1)::int]
  WHEN 'small' THEN (ARRAY[
    'Keep your plans easy and your boundaries clear.',
    'You can leave whenever you want.',
    'You don’t have to turn a crush into a big deal.',
    'Get home safe and have a good night.'
  ])[((id % 4) + 1)::int]
  ELSE (ARRAY[
    'Have fun and keep being yourself.',
    'Look for kindness, effort, and a little bit of fun.',
    'You can be interested without rushing into anything.',
    'Good relationships feel good outside of date night, too.'
  ])[((id % 4) + 1)::int]
END
WHERE pack = 'after_dark'
  AND mature
  AND opening = ANY (ARRAY[
    'Your dating app profile is doing a lot of heavy lifting for three photos and a blurry dog.',
    'A situationship is approaching with the structural integrity of a group-chat poll.',
    'Your ex may text at 1:13 a.m., because apparently clocks enjoy bad decisions too.',
    'The night out was memorable enough to leave a receipt longer than your attention span.',
    'Your flirting is like a cheap phone charger: it only works at a weird angle, and everyone says it is fine.',
    'A charming stranger has appeared, and your brain has already written the awkward recap. Damn, it works fast.',
    'Your love life is buffering between “we should hang out” and actual calendar availability.',
    'An ex is about to send “thinking of you,” which is vague enough to be a weather report.',
    'The bar conversation is sparkling, though the lighting is doing half the work.',
    'You are one swipe away from matching with someone whose bio says “fluent in sarcasm.”',
    'Last night made several decisions on your behalf, and none had a project manager.',
    'Your hangover is presenting its findings with the confidence of a courtroom drama. Damn, it brought exhibits.',
    'You are gripping onto a situationship that replies like it is using a fax machine.',
    'A bad decision is circling back, wearing the same outfit and a fake mustache.',
    'The night out ended with you ordering snacks like the kitchen was closing forever.',
    'Your flirtation is subtle, mostly because you replied “haha” and then went silent.',
    'A tiny crush has entered the chat and brought absolutely no useful information.',
    'Your situationship is one long reply away from becoming a calendar event.',
    'The ex-text temptation is small today, but annoyingly well dressed.',
    'Your weekend plans are modest: one drink, two stories, and a search for your jacket.',
    'Your romantic instincts are balanced between optimism and checking the group chat first.',
    'A promising date is possible, though so is a very good solo dinner.',
    'The ex has been demoted from “destiny” to “person with your old hoodie.”',
    'Your night out has a sensible exit plan and one wildly unnecessary outfit change.',
    'You are ready for adult communication, which is awkwardly rare and very attractive.'
  ]);
