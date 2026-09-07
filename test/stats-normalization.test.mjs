import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeHistoricalStats,
  parseBungieName,
  summarizeActivity
} from "../src/worker.mjs";

function stat(value) {
  return { basic: { value } };
}

test("Bungie names require a display name and numeric discriminator", () => {
  assert.deepEqual(parseBungieName("Ada-1#0421"), {
    displayName: "Ada-1",
    displayNameCode: 421
  });
  assert.throws(() => parseBungieName("Ada-1"), /Guardian#1234/);
  assert.throws(() => parseBungieName("Ada-1#nope"), /Guardian#1234/);
});

test("account character histories aggregate additive values", () => {
  const history = normalizeHistoricalStats({
    characters: [
      { results: { raid: { allTime: { activitiesCleared: stat(4), kills: stat(100) } } } },
      { results: { raid: { allTime: { activitiesCleared: stat(7), kills: stat(250) } } } }
    ]
  });
  assert.equal(history.raid.allTime.activitiesCleared.basic.value, 11);
  assert.equal(history.raid.allTime.kills.basic.value, 350);
});

test("activity summary maps Bungie modes and derives PvP K/D", () => {
  const activity = summarizeActivity({
    raid: { allTime: { activitiesCleared: stat(18) } },
    dungeon: { allTime: { activitiesCleared: stat(9) } },
    story: { allTime: { activitiesCleared: stat(84) } },
    allPvE: { allTime: { kills: stat(1000), precisionKills: stat(250), weaponKillsBow: stat(80) } },
    allPvP: { allTime: { activitiesEntered: stat(60), kills: stat(300), deaths: stat(200) } }
  });
  assert.equal(activity.raidClears, 18);
  assert.equal(activity.dungeons, 9);
  assert.equal(activity.storyMissions, 84);
  assert.equal(activity.pveKills, 1000);
  assert.equal(activity.pvpKd, 1.5);
  assert.deepEqual(activity.weapons[0], { label: "Bow", value: 80 });
});
