import { classifyFeatures } from "./features.js";
import { hashString } from "./rarity.js";

const fallbackFortunes = [
  { category: "wide", opening: "You have a lot going on. Pick one thing to finish first.", lines: ["Start with the easiest task.", "Check your list before adding more to it.", "Take a break before you move on.", "Make time for the people you care about.", "A small win still counts."], closing: "Do one thing, then take a break." },
  { category: "wide", opening: "Today may be busy, but you can keep your plan simple.", lines: ["Choose one thing to start now.", "Write down the idea before you forget it.", "You don't have to do it all today.", "Check your plans and leave some room.", "Drink some water while you're at it."], closing: "Keep it simple and go at your own pace." },
  { category: "wide", opening: "A small change could make your day easier.", lines: ["Try the easy way first.", "Ask a question if you need an answer.", "Stand up and stretch for a minute.", "Send that quick message you've been putting off.", "Give yourself credit for showing up."], closing: "Start small. You can do more later." },
  { category: "thumb", opening: "You probably know what to do. Start with the first step.", lines: ["Trust your first choice.", "Say what you need clearly.", "Take a moment before you reply.", "Make a plan with someone you like.", "Put your phone down for a bit."], closing: "You don't need to have it all figured out." },
  { category: "thumb", opening: "A quick decision could save you time today.", lines: ["Pick one and get started.", "Look at the details once, then decide.", "Stretch your hand and take a breath.", "Check in with a friend.", "Keep your next step easy."], closing: "Go with the choice that feels right for you." },
  { category: "thumb", opening: "Speak up and ask for what you need.", lines: ["Be clear about what you want.", "Write down the important part.", "Don't rush your answer.", "Make room for a good conversation.", "A little rest can help."], closing: "A simple, honest answer is enough." },
  { category: "fist", opening: "You're handling a lot. It's okay to ask for help.", lines: ["Loosen your grip and take a breath.", "Ask someone to help with one thing.", "Take a short break.", "You can say no if you need to.", "Don't be hard on yourself."], closing: "You don't have to do everything alone." },
  { category: "fist", opening: "Take a break before you make your next decision.", lines: ["Pause before you reply.", "Focus on the next small step.", "Get up and move around.", "Talk it through with someone you trust.", "Give yourself a little time."], closing: "Rest first. Decide when you feel ready." },
  { category: "fist", opening: "You can get this done, but not all at once.", lines: ["Start with one task.", "Cross off what can wait.", "Take a breath and keep going.", "Ask for a hand if you need one.", "Notice what you've already done."], closing: "One step at a time is still progress." },
  { category: "small", opening: "Keep your plans small today. That's enough.", lines: ["Start with the easiest thing.", "Do one thing before you add another.", "Take a quiet minute.", "It's okay to change your plan.", "Get some water and keep it easy."], closing: "You can take the day at your own pace." },
  { category: "small", opening: "You don't need to rush. Do one thing at a time.", lines: ["Pick one small task.", "Make a note for later.", "Take a short rest.", "Let someone know how you're doing.", "A little progress is good progress."], closing: "That is enough for today." },
  { category: "small", opening: "Start with the easiest task and see how you feel.", lines: ["Make the first step simple.", "Clear one small thing from your list.", "Sit down and get comfortable.", "Leave time to rest.", "You don't need to prove anything."], closing: "Keep it easy. You can do more tomorrow." },
  { category: "balanced", opening: "Things feel steady. Keep doing what's working.", lines: ["Stick with the plan that works for you.", "Check what's important today.", "Take a break before you need one.", "Make time for someone you like.", "You're doing fine."], closing: "No need to rush a good thing." },
  { category: "balanced", opening: "Make time for your plans and a proper break.", lines: ["Pick a task and give it your attention.", "Keep your list short.", "Step away from your screen for a minute.", "Check in with someone you care about.", "Take care of yourself, too."], closing: "A steady pace works just fine." },
  { category: "balanced", opening: "You can make progress without rushing.", lines: ["Do the important thing first.", "Keep the next step clear.", "Leave time to rest.", "Be honest about what you can do.", "Notice the little things going well."], closing: "You're on the right track. Keep going." }
];

const fingerNames = ["thumb", "index", "middle", "ring", "pinky"];

export function pickFallback(features = null) {
  const category = features ? classifyFeatures(features) : null;
  const choices = fallbackFortunes.filter(fortune => !category || fortune.category === category);
  const fortune = choices[Math.floor(Math.random() * choices.length)];
  return {
    readingId: null,
    fortune: {
      id: `offline-${hashString(fortune.opening)}`,
      category: fortune.category,
      opening: fortune.opening,
      fingerLines: Object.fromEntries(fingerNames.map((name, index) => [name, fortune.lines[index]])),
      closing: fortune.closing,
      mature: false
    }
  };
}

export const fallbackFortuneCount = fallbackFortunes.length;
