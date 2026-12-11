/** Everything the demo bots say or show, per language. Picked once when a demo starts. */
export type DemoLang = "he" | "en";

const he = {
  you: "אני",
  gameName: "מלחמת המים של י״ב",
  botNames: [
    "נועה כץ", "אלי רוזן", "תמר סעד", "יונתן דהן", "מאיה לוי", "עומר טל",
    "ליאור בן עמי", "שירה אוחיון", "איתי ברק", "רוני גבאי", "דניאל מזרחי", "זהר חדד",
    "יובל שמש", "מיכל פרץ", "אורי כהן",
  ],
  teamNames: ["הכרישים", "צבע טרי", "חוליית הטפטוף", "שפל", "אחי הצינור", "זרם חוזר", "כנופיית השלולית", "סערה"],
  chat: [
    "למישהו יש את לו״ז הטיהורים?", "המטרה שלי אף פעם לא בבית אחי", "חוק המצופים זה פשע",
    "מישהו ישב בשיח מחוץ לבית שלי", "האימון נגמר ב-7, אני מוגן עד אז", "מי הרטיב את אלי חחחח",
    "מי שיש פרס על הראש שלו שיתחבא", "לא מפחד מאף אחד חוץ ממי שצד אותי", "מחר אני מביא דלי",
  ],
  disputes: ["החזקתי את הברווז, תבדקו בסרטון", "זה היה בזמן אימון, שעות מוגנות", "בקושי נגע לי בנעל", "היו עליי משקפת שחייה"],
  captions: ["תפסתי אותו בתחנה", "מאחורי האוטו, לא ראה כלום", "דרייב-ביי", "מארב ליד תיבת הדואר", "האור במרפסת בגד בו"],
  safeHours: [{ label: "שעות בית ספר", days: [0, 1, 2, 3, 4], start: 8, end: 15 }, { label: "אימון", days: [1, 3], start: 17, end: 19 }],
  safeItems: ["מצופים על שתי הידיים", "משקפת שחייה על הפנים", "מחזיקים ברווז גומי"],
  rules: "המשחק התחיל. מוגנים: שעות בית ספר, אימון, מצופים, משקפת, ברווז גומי. 24 שעות בלי הרטבה = פרס על הראש.",
  started: "המשחק התחיל. לחצו על הכרטיס כדי לחשוף את המטרה.",
  disputed: (n: string) => `${"‏"}${n} ערער על הרטבה. בדקו בלשונית ניהול.`,
  rejected: "מנהל דחה את הדיווח שלך.",
  out: "נרטבת. יצאת מהמשחק, אבל אפשר עדיין לצפות בפיד.",
  splash: (n: string) => `אושר: הרטבת את ${n}.`,
  newTarget: "יש לך מטרה חדשה. לחצו על הכרטיס כדי לחשוף אותה.",
  won: (n: string) => `${"‏"}${n} ניצחו במשחק.`,
  purgeBroadcast: (m: number) => `טיהור ל-${m} דקות. אין שעות מוגנות, אין חפצים מגינים. כולם מטרה.`,
  purgeNote: (m: number) => `הטיהור התחיל ל-${m} דקות.`,
  bountyOn: "יש פרס על הראש שלך. כולם יכולים להרטיב אותך עכשיו.",
  purgeOver: "הטיהור נגמר. ההגנות חזרו.",
  bountyAuto: (h: number) => `${"\u200F"}${h} שעות בלי הרטבה. יש פרס על הראש שלך: כולם יכולים להרטיב אותך.`,
  claim: (n: string) => `${"‏"}${n} טוען שהרטיב אותך. תאשרו או תערערו.`,
};

const en: typeof he = {
  you: "You",
  gameName: "Class of '27 Splash-Off",
  botNames: [
    "Noa Katz", "Eli Rosen", "Tamar Saad", "Diego Marín", "Priya Nair", "Owen Tate",
    "Lior Ben-Ami", "Amara Osei", "Kai Watanabe", "Sofia Greco", "Theo Laurent", "Zara Haddad",
    "Yoni Dahan", "Mila Petrova", "Ravi Kapoor",
  ],
  teamNames: ["Pool Sharks", "Wet Paint", "Drip Squad", "Low Tide", "Hose Bros", "Rip Current", "Puddle Gang", "Squall"],
  chat: [
    "who has the purge schedule", "my target is never home bro", "the floaties rule is a crime",
    "someone was in a bush outside my house", "practice ends at 7, im safe till then", "who soaked Eli lmao",
    "bounty kids better hide", "i fear no one except whoever has me", "bringing a bucket tomorrow",
  ],
  disputes: ["I was holding my duck, check the clip", "That was during practice, safe hours", "Barely touched my shoe", "I had goggles on"],
  captions: ["got em at the bus stop", "behind the car, never saw it", "drive-by", "mailbox ambush", "porch light betrayal"],
  safeHours: [{ label: "School hours", days: [1, 2, 3, 4, 5], start: 8, end: 15 }, { label: "Sports practice", days: [2, 4], start: 17, end: 19 }],
  safeItems: ["Floaties on both arms", "Swim goggles on your face", "Holding a rubber duck"],
  rules: "Game on. Safe: school hours, practice, floaties, goggles, rubber duck. 24h without a splash = bounty.",
  started: "The game is on. Tap your card to reveal your target.",
  disputed: (n) => `${n} disputed a splash. Review it in Mod.`,
  rejected: "A moderator rejected your splash claim.",
  out: "You got soaked. You're out, but you can still watch the feed.",
  splash: (n) => `Splash confirmed on ${n}.`,
  newTarget: "You have a new target. Tap your card to reveal it.",
  won: (n) => `${n} won the game.`,
  purgeBroadcast: (m) => `PURGE for ${m} min. No safe hours, no safe items. Everyone is fair game.`,
  purgeNote: (m) => `Purge is live for ${m} minutes.`,
  bountyOn: "A bounty is on your head. Anyone can soak you now.",
  purgeOver: "The purge is over. Safe rules are back.",
  bountyAuto: (h) => `No splash in ${h}h. You have a bounty: anyone can soak you.`,
  claim: (n) => `${n} says they soaked you. Confirm or dispute it.`,
};

export const DEMO_TEXT: Record<DemoLang, typeof he> = { he, en };
