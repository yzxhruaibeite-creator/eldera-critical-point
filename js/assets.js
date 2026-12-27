// 位图素材加载
export const IMG = {};

// 主角重绘后换一个版本号，避免浏览器/预览缓存继续显示旧图（仅 http(s) 下加查询串，file:// 保持原路径）
const ASSET_VER = "20261227portraitsEx4";
function load(src) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => { console.warn("asset failed:", src); res(im); };
    im.src = /^https?:/.test(location.protocol) ? src + "?v=" + ASSET_VER : src;
  });
}

export async function loadAssets() {
  const names = [
    ["white", "white.png"], ["bg", "bg_rooftop.png"], ["hero", "hero.png"], ["paper", "paper.png"],
    ["office", "bg_office.png"], ["officeFront", "bg_office_front.png"], ["tower", "bg_tower.png"], ["npc", "npc.png"],
    // v0.3 战斗与钟下室
    ["vault", "bg_vault.png"], ["city", "bg_city.png"], ["alley", "bg_alley.png"],
    ["heroBattle", "hero_battle.png"], ["ailaBattle", "aila_battle.png"], ["aerBattle", "aer_battle.png"],
    ["enemySpore", "enemy_spore.png"], ["enemyShroomwalker", "enemy_shroomwalker.png"], ["enemyNether", "enemy_nether.png"],
    ["enemyLantern", "enemy_lantern.png"], ["enemySentinel", "enemy_sentinel.png"], ["enemyRift", "enemy_rift.png"],
    ["bossTendril", "boss_tendril.png"], ["bossLabyrinth", "boss_labyrinth.png"], ["bossGate", "boss_gate.png"],
    ["affIcons", "aff_icons.png"], ["vfx", "vfx.png"],
    ["uiCommands", "ui_commands.png"], ["uiIntent", "ui_intent.png"], ["uiStatus", "ui_status.png"], ["items", "items.png"],
    // v0.6 预备场景（供新序章的共振插画与后续章节复用）
    ["bgArchive", "bg_archive.png"], ["bgMarket", "bg_market.png"], ["bgMist", "bg_mist.png"],
    ["bgShroom", "bg_shroom.png"], ["bgLabyrinth", "bg_labyrinth.png"], ["bgGate", "bg_gate.png"],
    // v0.8 新序章「异界之魂」：三处场景 + 芙蕾雅 + 魔化头狼
    ["bgWild", "bg_wild.png"], ["bgWildBattle", "bg_wild_battle.png"], ["bgHollow", "bg_hollow.png"], ["bgGuild", "bg_guild.png"],
    ["npcFreya", "npc_freya.png"], ["freyaBattle", "freya_battle.png"], ["bossWolf", "boss_wolf.png"],
    ["enemyBeast", "enemy_beast.png"], ["enemySpore0", "enemy_spore0.png"],
    // v0.9 第一章「第一份委托 · 灰泉镇」：灰泉镇 / 井底 + 5 位镇民
    ["bgTown", "bg_town.png"], ["bgWell", "bg_well.png"],
    ["npcOtto", "npc_otto.png"], ["npcMata", "npc_mata.png"], ["npcMarg", "npc_marg.png"],
    ["npcHagen", "npc_hagen.png"], ["npcTim", "npc_tim.png"],
    // v0.10 第一章第二节「带纹的钉」：奥托战斗精灵 / 禁魔钉怪 / 夜镇战场
    ["ottoBattle", "otto_battle.png"], ["bossNail", "boss_nail.png"], ["bgTownNight", "bg_town_night.png"],
    // v0.11 封面：弗雷吉亚王都「千塔之城」
    ["bgCover", "bg_cover_city.png"],
    // v0.12 封面轮换：森之精灵王国「世界树都城」+ 第三节「迷途之雾」四处场景与两位精灵
    ["bgCoverElf", "bg_cover_elf.png"],
    // v0.18 封面轮换第三张：魔导都市 · 拉比林斯（浮空岛 · 三层城 · 天空石核心）
    ["bgCoverLapins", "bg_cover_lapins.png"],
    ["bgElfMist", "bg_elf_mist.png"], ["bgElfGrove", "bg_elf_grove.png"], ["bgElfInner", "bg_elf_inner.png"],
    ["npcElder", "npc_elder.png"], ["npcSeraphin", "npc_seraphin.png"],
    // v0.13 第四节「树海之缚」：三张精灵长地图 + 验誓台 + 归途马车 + 5 位精灵
    ["bgElfCourt", "bg_elf_court.png"], ["bgElfBridge", "bg_elf_bridge.png"], ["bgElfDead", "bg_elf_dead.png"],
    ["bgElfOath", "bg_elf_oath.png"], ["bgElfCarriage", "bg_elf_carriage.png"],
    ["npcIsen", "npc_isen.png"], ["npcAlfu", "npc_alfu.png"], ["npcWoen", "npc_woen.png"],
    ["npcTia", "npc_tia.png"], ["npcGuard", "npc_guard.png"],
    // v0.14 第一章终幕「根下的星」：收容所 / 学院后墙长图 / 学院庭院 / 地下封印区 + 星 / 巡卫 / 三档卫兵 / 封印体 / 星同行
    ["bgShelter", "bg_shelter.png"], ["bgAcadWall", "bg_acad_wall.png"],
    ["bgAcadYard", "bg_acad_yard.png"], ["bgAcadVault", "bg_acad_vault.png"],
    ["npcStar", "npc_star.png"], ["npcWarden", "npc_warden.png"],
    ["enemyGuardS", "enemy_guard_s.png"], ["enemyGuardB", "enemy_guard_b.png"], ["enemyGuardXL", "enemy_guard_xl.png"],
    ["bossSeal", "boss_seal.png"], ["starBattle", "star_battle.png"],
    // v0.16 对白半身像：乌然 / 芙蕾雅 —— 初始表情 + 8 表情差分横排图集（68×78/帧，由 art/portraits 透明底 128 版 1:1 裁切）
    ["portraitHero", "portrait_hero.png"], ["portraitFreya", "portrait_freya.png"],
    ["portraitHeroEx", "portrait_hero_ex.png"], ["portraitFreyaEx", "portrait_freya_ex.png"],
  ];
  const imgs = await Promise.all(names.map(([, f]) => load("assets/" + f)));
  names.forEach(([k], i) => { IMG[k] = imgs[i]; });
}

// NPC 小像：拼接在 npc.png 一列（每格 16x28），基线为脚底。
// idx: 0 接待员 / 1 艾拉 / 2 艾尔 / 3 值夜执事 / 4 持灯审判者 / 5 汤婆 / 6 更夫
//      7 阿雀（后巷卖纸花） / 8 半页先生（后巷说书人） / 9 岑九（后巷斗笠旅人）
export function drawNpc(ctx, idx, x, baselineY, clipBottom = null) {
  if (!IMG.npc || !IMG.npc.width) return;
  const sx = idx * 16;
  let sh = 28;
  if (clipBottom != null) sh = Math.max(0, Math.min(28, clipBottom - (baselineY - 27)));
  if (sh <= 0) return;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(IMG.npc, sx, 0, 16, sh, Math.round(x - 8), Math.round(baselineY - 27), 16, sh);
}

// 战斗精灵单帧：按帧名取图集下标（帧名表见 game/assets/art_meta.json）
const FRAME_CACHE = new WeakMap();
export function spriteFrame(im, fw, name) {
  let map = FRAME_CACHE.get(im);
  if (!map) { map = {}; FRAME_CACHE.set(im, map); }
  if (map[name] !== undefined) return map[name];
  const known = {
    heroBattle: ["idleA", "idleB", "castA", "castB", "slash", "hurt", "guard", "down"],
    ailaBattle: ["idleA", "idleB", "cast", "hurt"],
    aerBattle: ["idleA", "idleB", "cast", "hurt"],
    freyaBattle: ["idleA", "idleB", "cast", "hurt"],
  };
  let list = null;
  for (const k in known) if (im === IMG[k]) list = known[k];
  if (!list) {
    // 敌人 3 帧（idleA idleB hurt）、首领 4 帧（+cast）
    list = (im.width / fw >= 4) ? ["idleA", "idleB", "hurt", "cast"] : ["idleA", "idleB", "hurt"];
  }
  list.forEach((n, i) => { map[n] = i; });
  return map[name] ?? 0;
}
