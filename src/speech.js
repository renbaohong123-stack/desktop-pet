// 说话内容。首次点击固定自我介绍，之后从「性格 + 薛之谦相关短句 + 问候」里随机取。
// 薛之谦相关只取极短的片段做点缀，不整段引用。

export const XUE_LINES = [
  "简单点，说话的方式简单点。",
  "该配合你演出的我，演视而不见。",
  "雪下得那么深，下得那么认真。",
  "丑八怪，能否别把灯打开。",
  "你还要我怎样，要怎样。",
  "我们的爱情，到这刚刚好。",
  "你像天外来物一样，求而不得。",
  "我好像在哪见过你。",
  "越掩饰越深刻。",
  "其实台下的观众就我一个。",
  "不在意的样子，是我最后的表演。",
  "我能送你回家吗，可能外面要下雨了。",
  "我在方圆几里，等一个人。",
  "动物世界，各取所需。",
  "我在脚步急促的城市里，独自狂欢。",
  "听歌的人，最容易上头。",
  "这首歌我写的，唱给你听。",
];

export const GREETINGS = [
  "在忙吗？",
  "我掉下来啦。",
  "今天也见到你了。",
  "你回来了。",
  "要不要摸一下头？",
  "我不吵你，就在这儿待着。",
  "记得喝水。",
  "坐太久了，起来动动。",
  "这个桌面，我熟。",
  "刚才有人路过吗？",
  "窗外的光好看。",
  "我就在这儿，不走。",
];

export function pickLine(def, history = [], custom = []) {
  // 自定义台词优先，填了就一直说自己写的；留空才走默认池
  const pool = custom.length
    ? [...custom]
    : [...def.persona, ...def.persona, ...XUE_LINES, ...GREETINGS];
  let line = pool[Math.floor(Math.random() * pool.length)];
  // 撞上最近说过的话就重抽，抽不到就退而求其次，至少不连着重复
  for (let i = 0; i < 24 && history.includes(line) && pool.length > 1; i++) {
    line = pool[Math.floor(Math.random() * pool.length)];
  }
  return line;
}
