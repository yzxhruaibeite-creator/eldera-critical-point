// 千塔之城 · 夜街布局数据（v0.5，数据驱动）
// 场景（city.js / alley.js）与路线检查脚本（scripts/check_city.mjs）共用这一份坐标：
//   主街 y147..170：咨询所门 → 汤摊 → 石井/猫 → 告示墙 → 巷口 → 灯柱 → 钟楼门
//   后巷 y147..170：巷口 → 纸花摊 → 书箱 → 纸风车/刻痕 → 旅人 → 巷尾石阶 → 钟楼后门
// 路线设计（“看得见、要绕到”）：青石街一路向西才到钟楼；钻进街中巷口可抄后巷近路，
// 但后巷的收获（见闻/支线/彩蛋）和主街互不重叠——快有快的走法，慢有慢的收成。
export const CITY_MAP = {
  street: {
    name: "青石街",
    bounds: { x0: 16, x1: 306, y0: 147, y1: 170 },
    spawn: { x: 30, y: 158 },
    blockers: [
      { x0: 271, y0: 147, x1: 280, y1: 153, name: "灯柱基座" },
    ],
    points: {
      door:  { ax: 24,  ay: 153, r: 20, mx: 24,  my: 100 },
      bench: { ax: 54,  ay: 154, r: 20, mx: 54,  my: 124 },
      aunt:  { ax: 100, ay: 154, r: 20, mx: 100, my: 112 },
      cat:   { ax: 122, ay: 162, r: 15, mx: 122, my: 150 },
      well:  { ax: 150, ay: 154, r: 20, mx: 150, my: 110 },
      board: { ax: 192, ay: 152, r: 18, mx: 192, my: 108 },
      alley: { ax: 246, ay: 150, r: 20, mx: 246, my: 118 },
      coin:  { ax: 277, ay: 156, r: 16, mx: 276, my: 146 },
      gate:  { ax: 304, ay: 155, r: 22, mx: 303, my: 118 },
    },
    // 更夫的位置随时辰变：一更檐下打盹；二、三更巡街；四、五更回檐下歇脚
    watchPos: { 1: [246, 152], 2: [264, 152], 3: [264, 152], 4: [236, 152], 5: [236, 152] },
  },
  alley: {
    name: "后巷",
    bounds: { x0: 16, x1: 306, y0: 147, y1: 170 },
    spawn: { x: 42, y: 154 },
    blockers: [],
    points: {
      mouth:       { ax: 22,  ay: 152, r: 20, mx: 22,  my: 116 },
      aque:        { ax: 80,  ay: 152, r: 20, mx: 80,  my: 122 },
      storyteller: { ax: 150, ay: 151, r: 20, mx: 150, my: 114 },
      pinwheel:    { ax: 176, ay: 150, r: 22, mx: 176, my: 108 },
      wallmarks:   { ax: 196, ay: 152, r: 20, mx: 198, my: 126 },
      traveller:   { ax: 238, ay: 152, r: 22, mx: 238, my: 114 },
      stairs:      { ax: 300, ay: 154, r: 24, mx: 300, my: 96 },
    },
  },
};

// 场景间通道（检查脚本用来做整张夜街的连通性验证）
export const CITY_PORTALS = [
  { from: "street", at: "alley", to: "alley", arrive: "mouth" },
  { from: "alley", at: "mouth", to: "street", arrive: "alley" },
  { from: "alley", at: "stairs", to: "tower", arrive: null },
  { from: "street", at: "gate", to: "tower", arrive: null },
];
