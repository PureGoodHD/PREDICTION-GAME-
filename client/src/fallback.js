import { classifyFeatures } from "./features.js";
import { hashString } from "./rarity.js";

const fallbackFortunes = [
  { category: "wide", opening: "Your plans have spread out like a fitted sheet with a personal grudge.", lines: ["The thumb found the charger you checked twice.", "The index finger picked a snack with no evidence.", "The middle finger recommends a chair and one calm minute.", "The ring finger says your calendar owes you an apology.", "The pinky found a crumb and called it progress."], closing: "Proceed with confidence and return the tote bag to the closet." },
  { category: "wide", opening: "The universe sees your big plans and has opened another calendar tab.", lines: ["The thumb points toward a practical button.", "The index finger marked a list you misplaced.", "The middle finger has scheduled a kettle break.", "The ring finger is watching a dramatic reminder.", "The pinky politely declines another spreadsheet."], closing: "Your next step is obvious after the third look." },
  { category: "wide", opening: "Your horizons are expanding at the speed of a slow elevator.", lines: ["The thumb supports the sensible option.", "The index finger has found a snack crumb.", "The middle finger is holding the day together.", "The ring finger has a question about your socks.", "The pinky is acting as a tiny bookmark."], closing: "A small victory is waiting near the battery drawer." },
  { category: "thumb", opening: "A small detail is about to become the main character of your afternoon.", lines: ["The thumb votes for the button you meant to press.", "The index finger found a nearly empty notebook.", "The middle finger says the kettle is not a coach.", "The ring finger is keeping one eye on lunch.", "The pinky has requested a fresh pen."], closing: "Take the hint before it needs a tiny hat." },
  { category: "thumb", opening: "Today favors decisive gestures and pens that still have ink.", lines: ["The thumb found a lid that will open eventually.", "The index finger points to a useful first step.", "The middle finger recommends less tab switching.", "The ring finger remembers your appointment.", "The pinky has spotted a crumb and stayed professional."], closing: "Your timing is improving, unlike the microwave clock." },
  { category: "thumb", opening: "A bright idea is circling the room and looking for a chair.", lines: ["The thumb supports a practical decision.", "The index finger is holding a note for later.", "The middle finger has found the mute button.", "The ring finger is keeping the plan tidy.", "The pinky asked for a short break."], closing: "The answer is probably in the pocket you checked already." },
  { category: "fist", opening: "You are holding your plans close, like the last clean mug.", lines: ["The thumb says a lid is easier with patience.", "The index finger points to the list you misplaced.", "The middle finger sent a memo to the laundry basket.", "The ring finger recommends lowering the stakes.", "The pinky requests a break before another complaint."], closing: "Release one tiny worry; it was using premium shelf space." },
  { category: "fist", opening: "Your determination is impressive; the easy door remains unused.", lines: ["The thumb suggests loosening the jar lid.", "The index finger found an errand with a short queue.", "The middle finger has negotiated a snack pause.", "The ring finger says the plan can be simpler.", "The pinky has clocked out for a minute."], closing: "You will prevail after locating the correct screwdriver." },
  { category: "fist", opening: "You are ready to conquer a task that could have been an email.", lines: ["The thumb has a note about the kettle.", "The index finger points toward a clean page.", "The middle finger is rooting for the laundry basket.", "The ring finger says take one thing at a time.", "The pinky has found a very small victory."], closing: "Keep your grip on the goal, not the nearest paper bag." },
  { category: "small", opening: "Your energy is compact today, like a travel mug with big opinions.", lines: ["The thumb is saving strength for a stubborn lid.", "The index finger found one checkbox that matters.", "The middle finger asks for a calm minute.", "The ring finger says the plan can stay small.", "The pinky has spotted a crumb and declared a sign."], closing: "Let the little task be little; it has earned the courtesy." },
  { category: "small", opening: "A quiet opportunity has arrived and is waiting by the door mat.", lines: ["The thumb recommends the easy-to-open jar.", "The index finger marked a sensible first step.", "The middle finger has located a decent chair.", "The ring finger says your priorities can wait patiently.", "The pinky is guarding the last cracker."], closing: "A gentle start still counts, even with a second coffee." },
  { category: "small", opening: "Today is best handled one sock at a time.", lines: ["The thumb is holding space for a tiny win.", "The index finger found the right drawer.", "The middle finger recommends a short pause.", "The ring finger says no committee is needed.", "The pinky has made peace with the crumbs."], closing: "Your day is allowed to be pleasantly uncinematic." },
  { category: "balanced", opening: "Your hand suggests a rare equilibrium between plans and snacks.", lines: ["The thumb supports a practical choice.", "The index finger marked a useful place to begin.", "The middle finger recommends one unscheduled hour.", "The ring finger says your priorities are behaving.", "The pinky declined to overreact to a crumb."], closing: "Keep the rhythm; it is doing better than the office clock." },
  { category: "balanced", opening: "The day is balanced, like a wobbly table with one folded receipt.", lines: ["The thumb found an extra napkin.", "The index finger is pointing to the plain option.", "The middle finger has kept the afternoon open.", "The ring finger says the socks are mostly paired.", "The pinky is watching the crumb situation."], closing: "A small adjustment will make things less lopsided." },
  { category: "balanced", opening: "Your choices are lining up like lunch containers in a hopeful fridge.", lines: ["The thumb approves of the easy choice.", "The index finger found a quiet starting point.", "The middle finger recommends leaving room for a break.", "The ring finger has checked the calendar.", "The pinky found the missing crumb."], closing: "Proceed at a pace that leaves time to find your keys." }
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
