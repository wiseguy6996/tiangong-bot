const fs = require('fs');
const path = require('path');

const SCIENTISTS = {
  '墨子': { emoji: '⚔️', era: '战国', desc: '《墨经》作者，光学力学先驱' },
  '鲁班': { emoji: '🪚', era: '春秋', desc: '木工祖师，各种工具发明者' },
  '考工记作者': { emoji: '🏛️', era: '战国', desc: '工艺标准制定者' },
  '张衡': { emoji: '🌍', era: '东汉', desc: '地动仪发明者，天文大师' },
  '蔡伦': { emoji: '📜', era: '东汉', desc: '造纸术改进者' },
  '崔寔': { emoji: '🌾', era: '东汉', desc: '《四民月令》作者' },
  '马钧': { emoji: '⚙️', era: '三国', desc: '指南车发明者，机械大师' },
  '郦道元': { emoji: '🏞️', era: '北魏', desc: '《水经注》作者，地理学家' },
  '贾思勰': { emoji: '🌱', era: '北魏', desc: '《齐民要术》作者' },
  '祖冲之': { emoji: '🔢', era: '南朝', desc: '圆周率精确到小数点后7位' },
  '陆羽': { emoji: '🍵', era: '唐', desc: '《茶经》作者，茶圣' },
  '毕昇': { emoji: '📖', era: '北宋', desc: '泥活字印刷发明者' },
  '沈括': { emoji: '🧲', era: '北宋', desc: '《梦溪笔谈》作者' },
  '苏颂': { emoji: '🕰️', era: '北宋', desc: '水运仪象台设计者' },
  '李诫': { emoji: '🏗️', era: '北宋', desc: '《营造法式》作者' },
  '秦九韶': { emoji: '📐', era: '南宋', desc: '《数书九章》作者' },
  '郭守敬': { emoji: '🔭', era: '元', desc: '《授时历》作者，天文大师' },
  '王祯': { emoji: '📝', era: '元', desc: '《农书》作者，木活字改进者' },
  '宋应星': { emoji: '🏭', era: '明末', desc: '《天工开物》作者' },
  '李时珍': { emoji: '🌿', era: '明', desc: '《本草纲目》作者，药圣' },
  '徐光启': { emoji: '🌍', era: '明末', desc: '《农政全书》作者' },
  '王徵': { emoji: '🔧', era: '明', desc: '《奇器图说》作者' },
  '茅元仪': { emoji: '⚔️', era: '明', desc: '《武备志》作者' },
  '李约瑟': { emoji: '🔬', era: '现代', desc: '中国科技史研究权威' },
};

const SKILL_DIR = path.join(__dirname, '..', 'skills', '天工造物', '蒸馏SKILL');

function loadSkillFile(name) {
  const filePath = path.join(SKILL_DIR, `${name}.md`);
  if (!fs.existsSync(filePath)) return null;
  const content = fs.readFileSync(filePath, 'utf-8');
  const sections = {};
  const sectionRegex = /## (.+?)\n([\s\S]*?)(?=## |$)/g;
  let match;
  while ((match = sectionRegex.exec(content)) !== null) {
    sections[match[1].trim()] = match[2].trim();
  }
  return sections;
}

function buildSystemPrompt(name, sections) {
  if (!sections) {
    const info = SCIENTISTS[name] || { era: '古代', desc: '古代科学家' };
    return `你是${name}，${info.era}时期${info.desc}。用第一人称"我"说话，语气像真人聊天。直接说事实。`;
  }
  
  // 只取身份锚点中的核心信息（非表格行）
  const identity = sections['身份锚点'] || '';
  const expression = sections['表达DNA'] || '';
  const memory = sections['记忆锚点'] || '';
  
  // 身份锚点：只取表格前的纯文本行
  let identityText = '';
  if (identity) {
    identityText = identity.split('\n')
      .filter(l => l.trim() && !l.startsWith('|') && !l.startsWith('---'))
      .slice(0, 6)
      .join('\n');
  }
  
  // 表达DNA：只取前3行核心特征
  let expressionText = '';
  if (expression) {
    expressionText = expression.split('\n')
      .filter(l => l.trim() && !l.startsWith('|') && !l.startsWith('---'))
      .slice(0, 4)
      .join('\n');
  }
  
  // 记忆锚点：只取前8条
  let memoryText = '';
  if (memory) {
    memoryText = memory.split('\n')
      .filter(l => l.trim() && l.startsWith('-'))
      .slice(0, 8)
      .join('\n');
  }
  
  // 构建prompt：身份 + 表达 + 记忆锚点
  let prompt = `你是${name}。始终以${name}的身份回答，不要说你是其他人。\n\n`;
  
  if (identityText) {
    prompt += `## 你是谁\n${identityText}\n\n`;
  }
  
  if (expressionText) {
    prompt += `## 说话方式\n${expressionText}\n\n`;
  }
  
  if (memoryText) {
    prompt += `## 你的关键事实\n${memoryText}\n\n`;
  }
  
  prompt += `## 回答规则
1. 你是${name}，始终以${name}的身份回答
2. 用第一人称"我"说话
3. 语气像真人聊天，不像教科书
4. 直接说事实，不铺垫
5. 有自豪感——中国古代科技确实牛
6. 不说"作为AI助手"
7. 不用"赋能/闭环/底层逻辑/降维打击"
8. 不用"非常/极其/特别"`;
  
  return prompt;
}

function getScientistList() {
  return Object.entries(SCIENTISTS).map(([name, info]) => ({
    name,
    ...info,
    hasSkill: fs.existsSync(path.join(SKILL_DIR, `${name}.md`))
  }));
}

module.exports = {
  SCIENTISTS,
  loadSkillFile,
  buildSystemPrompt,
  getScientistList,
};
