// PROTOTYPE - NOT FOR PRODUCTION
// Question: Lire l'élément de la prochaine vague et y répondre, est-ce amusant pendant 30 vagues ?
// Date: 2026-12-25
// Global tuning values, each with value, min, max and step, read live. The per-unit tables
// (enemies, towers, maps, waves) are in js/data.js.
window.CONFIG = {
  seed: 1, // every gameplay random call reads the seeded generator (or ?seed= in the address)
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },
  strongMult: { value: 2.6, min: 1, max: 4, step: 0.1 },       // damage against the countered element
  weakMult: { value: 0.1, min: 0, max: 1, step: 0.05 },      // damage against the three others
  skyMin: { value: 700, min: 0, max: 1200, step: 50 },         // a gate closer to the crystal than this sends its rays to the farthest gate
  armor: { value: 0.5, min: 0, max: 0.9, step: 0.05 },         // share of a rapid shot's damage lost on armoured giants
  startMoney: { value: 260, min: 100, max: 1000, step: 10 }, // coins
  startLives: { value: 60, min: 1, max: 200, step: 1 },      // lives
  hpMult: { value: 1.17, min: 0.3, max: 3, step: 0.05 },        // all enemy health
  hpLate: { value: 0.4, min: 0, max: 2, step: 0.05 },        // extra enemy health at wave 30, rising from wave 16, to answer mastered towers
  hpGrowth: { value: 1.118, min: 1, max: 1.2, step: 0.005 }, // health multiplier per wave
  rewardMult: { value: 1.3, min: 0.2, max: 3, step: 0.05 },    // coins per kill
  waveBonus: { value: 70, min: 0, max: 300, step: 5 },       // coins at the end of wave 1
  waveBonusStep: { value: 3, min: 0, max: 40, step: 1 },     // extra bonus per wave
  earlyBonus: { value: 0.6, min: 0, max: 3, step: 0.05 },   // extra share of the wave bonus for calling the next wave early
  waveBreath: { value: 4, min: 0, max: 20, step: 0.5 },     // seconds before the next wave when waves are automatic
  upDmg: { value: 1.6, min: 1, max: 3, step: 0.05 },         // damage multiplier per level
  upRate: { value: 1.08, min: 1, max: 2, step: 0.01 },       // fire rate multiplier per level
  upRange: { value: 1.06, min: 1, max: 1.5, step: 0.01 },    // range multiplier per level
  upCost2: { value: 0.7, min: 0.1, max: 3, step: 0.05 },     // price of level 2, share of the tower's price
  upCost3: { value: 1.2, min: 0.1, max: 4, step: 0.05 },     // price of level 3
  upCostSpec: { value: 2.4, min: 0.5, max: 8, step: 0.1 },   // price of a specialisation
  upCostTop: { value: 3.5, min: 0.5, max: 12, step: 0.1 },     // price of mastery, the step after a specialisation
  topDmg: { value: 2, min: 1, max: 4, step: 0.05 },        // damage multiplier of a mastered tower
  topRange: { value: 1.1, min: 1, max: 1.5, step: 0.01 },    // range multiplier of a mastered tower
  dayHp: { value: 2, min: 0.5, max: 4, step: 0.05 },     // enemy health in the daily challenge
  reactDmg: { value: 0.6, min: 0, max: 4, step: 0.1 },         // strength of the reactions between two tower families
  reactWeak: { value: 0.15, min: 0, max: 1, step: 0.05 },   // share of a reaction kept when the second tower does not counter the enemy
  reactCd: { value: 2.5, min: 0.2, max: 10, step: 0.1 },     // seconds before the same enemy can react again
  heroGrow: { value: 1.25, min: 1, max: 2, step: 0.01 },      // a guardian's damage multiplier per level
  heroWaveXp: { value: 10, min: 0, max: 50, step: 1 },       // experience for a wave held
  heroNeed: { value: 8, min: 1, max: 100, step: 1 },         // experience for the next level: this, plus heroNeedStep per level
  heroNeedStep: { value: 4, min: 0, max: 40, step: 1 },
  heroMax: { value: 10, min: 1, max: 30, step: 1 },          // last level of a guardian
  // Rogue Evolution (js/rogue.js)
  evoMoney: { value: 230, min: 100, max: 800, step: 10 },     // coins at the start of a run
  evoLives: { value: 30, min: 5, max: 100, step: 1 },         // lives at the start of a run
  evoHp: { value: 1.4, min: 0.3, max: 3, step: 0.05 },          // all enemy health in this mode
  evoGrowth: { value: 1.27, min: 1, max: 1.5, step: 0.005 },  // health multiplier per round, up to the third tier
  evoLate: { value: 1.18, min: 1, max: 1.5, step: 0.005 },    // the same after it: a run has no end, only tiers
  evoSlots: { value: 4, min: 1, max: 20, step: 1 },           // towers that may stand at once, one more at each tier
  evoSlotMost: { value: 10, min: 1, max: 40, step: 1 },       // and never more than this
  evoPower: { value: 1.6, min: 0.5, max: 5, step: 0.05 },     // damage of every tower in this mode: fewer of them, each stronger
  evoTopStep: { value: 2.2, min: 1, max: 5, step: 0.1 },      // price of each new mastery against the one before
  evoHaste: { value: 0.04, min: 0, max: 0.3, step: 0.01 },    // more enemy speed at each tier: the circuit gets long
  evoWave: { value: 120, min: 20, max: 600, step: 10 },       // health of the first round, before it is shared between enemies
  evoWaveStep: { value: 62, min: 0, max: 300, step: 2 },      // more of it each round
  evoSpeed: { value: 0.72, min: 0.3, max: 1.5, step: 0.02 },  // enemy speed: the first circuit is very short
  evoStrong: { value: 2.3, min: 1, max: 4, step: 0.1 },       // damage against the countered element
  evoWeak: { value: 0.5, min: 0, max: 1, step: 0.05 },        // damage against the others: a run starts with two towers only
  evoReward: { value: 1, min: 0.2, max: 3, step: 0.05 },    // coins per kill, on top of rewardMult
  evoBonus: { value: 60, min: 0, max: 300, step: 5 },         // coins at the end of round 1
  evoBonusStep: { value: 4, min: 0, max: 40, step: 1 },       // more each round
  sellBack: { value: 0.75, min: 0, max: 1, step: 0.05 },     // share of the price returned
};
