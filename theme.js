/* Boss definitions — the single source of truth for colour and hazards.
 *
 * Each boss owns a level band, a palette for the blocks, the chrome and the
 * forest, and a hazard config handed to the rules engine. Nothing else in the
 * codebase should hardcode a colour that varies by boss.
 *
 * Loads as a browser global (TetrisTheme) or a CommonJS module. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TetrisTheme = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var LEVELS_PER_BOSS = 3;

  /* Hazards are described generically so `engine.js` never learns what a boss
   * is: cadences in ms, a gravity divisor, and a fog depth in rows.
   *   garbageEvery - ms between rising garbage rows (0 = never)
   *   garbageWarn  - ms of telegraph before one lands
   *   surgeEvery   - ms between speed surges (0 = never)
   *   surgeFor     - ms a surge lasts
   *   surgeFactor  - gravity divisor while surging
   *   fogRows      - rows of creeping fog over the stack (0 = none) */
  function hazards(over) {
    var base = {
      garbageEvery: 0, garbageWarn: 2500,
      surgeEvery: 0, surgeFor: 0, surgeFactor: 1,
      fogRows: 0
    };
    for (var k in over) if (over.hasOwnProperty(k)) base[k] = over[k];
    return base;
  }

  var BOSSES = [
    {
      id: 'moss',
      name: 'THE MOSS WARDEN',
      sprite: 'moss',
      // The opening stays calm on purpose — no hazard at all.
      hazards: hazards({}),
      blocks: {
        I: '#5fe3c0', J: '#5a7fe0', L: '#e0a33f',
        O: '#e8d75f', S: '#6fd45f', T: '#b16fe0', Z: '#e05f7a'
      },
      ui: {
        page: '#0b1410', panel: '#16241c', panelEdge: '#3c6b4a',
        rune: '#7fe3a8', ink: '#d6f2e0', inkSoft: '#7fa88f',
        accent: '#9de86a', accent2: '#e8d75f', well: '#08110d'
      },
      forest: {
        sky: ['#24492f', '#16301f', '#0a170f'],
        fog: 'rgba(120, 200, 150, 0.13)',
        trees: ['#153322', '#0c2014', '#04100a'],
        motes: '#9de86a', moteStyle: 'drift', density: 1
      }
    },
    {
      id: 'witch',
      name: 'THE HOLLOW WITCH',
      sprite: 'witch',
      hazards: hazards({ garbageEvery: 26000 }),
      blocks: {
        I: '#7fd8ff', J: '#7a6cff', L: '#ff9a5f',
        O: '#ffd36a', S: '#7ae0a0', T: '#e070ff', Z: '#ff5f95'
      },
      ui: {
        page: '#120b1a', panel: '#221630', panelEdge: '#6b3c8c',
        rune: '#d98fff', ink: '#ece0f7', inkSoft: '#a48fbb',
        accent: '#e070ff', accent2: '#ffd36a', well: '#0e0716'
      },
      forest: {
        sky: ['#381c52', '#241134', '#10071b'],
        fog: 'rgba(190, 130, 240, 0.15)',
        trees: ['#22103a', '#160a24', '#08030f'],
        motes: '#d98fff', moteStyle: 'drift', density: 1.1
      }
    },
    {
      id: 'ember',
      name: 'THE EMBER SEER',
      sprite: 'ember',
      hazards: hazards({ surgeEvery: 18000, surgeFor: 5000, surgeFactor: 3 }),
      blocks: {
        I: '#ffb36a', J: '#ff7a5f', L: '#ffa03f',
        O: '#ffd95f', S: '#c8e05f', T: '#ff6fb0', Z: '#ff4f4f'
      },
      ui: {
        page: '#1a0c08', panel: '#2c1610', panelEdge: '#8c4a2c',
        rune: '#ffa15f', ink: '#f7e2d6', inkSoft: '#bb8f7f',
        accent: '#ff7a3f', accent2: '#ffd95f', well: '#150806'
      },
      forest: {
        sky: ['#52210f', '#331409', '#180904'],
        fog: 'rgba(255, 150, 80, 0.16)',
        trees: ['#331408', '#1f0c05', '#0d0402'],
        motes: '#ff9a4f', moteStyle: 'rise', density: 1.4
      }
    },
    {
      id: 'frost',
      name: 'THE FROSTBOUND',
      sprite: 'frost',
      hazards: hazards({ fogRows: 5, garbageEvery: 34000 }),
      blocks: {
        I: '#9fe8ff', J: '#7fa8ff', L: '#d0c0ff',
        O: '#e8f4ff', S: '#7fe0d8', T: '#c08fff', Z: '#ff8fb8'
      },
      ui: {
        page: '#080f18', panel: '#132030', panelEdge: '#3f6b8c',
        rune: '#9fe8ff', ink: '#e0f0ff', inkSoft: '#8fa8bb',
        accent: '#7fd8ff', accent2: '#e8f4ff', well: '#050a12'
      },
      forest: {
        sky: ['#24475f', '#142a3d', '#08131d'],
        fog: 'rgba(160, 220, 255, 0.18)',
        trees: ['#12293a', '#0a1a26', '#040b12'],
        motes: '#cfeeff', moteStyle: 'fall', density: 1.6
      }
    }
  ];

  // Bosses rotate every few levels and loop once the cast runs out.
  function bossIndexForLevel(level) {
    var band = Math.floor((Math.max(1, level) - 1) / LEVELS_PER_BOSS);
    return band % BOSSES.length;
  }

  function bossForLevel(level) {
    return BOSSES[bossIndexForLevel(level)];
  }

  function bossById(id) {
    for (var i = 0; i < BOSSES.length; i++) {
      if (BOSSES[i].id === id) return BOSSES[i];
    }
    return null;
  }

  // The level at which a given boss first appears — used for arrival cards.
  function levelBossChanges(level) {
    return level > 1 && (level - 1) % LEVELS_PER_BOSS === 0;
  }

  return {
    BOSSES: BOSSES,
    LEVELS_PER_BOSS: LEVELS_PER_BOSS,
    bossForLevel: bossForLevel,
    bossIndexForLevel: bossIndexForLevel,
    bossById: bossById,
    levelBossChanges: levelBossChanges,
    hazards: hazards
  };
});
