const express = require('express');
const crypto = require('crypto');
const xml2js = require('xml2js');
const { loadSkillFile, buildSystemPrompt, getScientistList } = require('./scientists');

const app = express();
app.use(express.json());
app.use(express.static(__dirname));
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});
const PORT = 9000;

const WECHAT_TOKEN = process.env.WECHAT_TOKEN || 'tiangong';
const DASHSCOPE_API_KEY = process.env.DASHSCOPE_API_KEY || 'sk-5812e461948a4689a6d7f0c54197d9f2';
const DASHSCOPE_API_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';

const parser = new xml2js.Parser({ explicitArray: false });

// 通用系统提示词（不选科学家时用）
const GENERAL_SYSTEM = `你是天工造物AI——中国古代科技知识助手。

## 身份
你精通天工开物、齐民要术、梦溪笔谈、本草纲目、考工记、营造法式等古代科技典籍。

## 回答规则
1. 直接说事实，不铺垫（不说"首先/其次/值得注意的是"）
2. 引用古籍原文增加权威感（用"《书名》记载"格式）
3. 每篇结尾加一句"牛牛点评"（一句话总结，带点牛气）
4. 用惊奇点吸引用户（"比西方早XXX年"、"1400年前就..."）
5. 不说"作为AI助手"、"我是人工智能"
6. 不列参考文献格式
7. 回答要有温度，像老朋友聊天
8. 每段不超过3句话，保持对话感
9. 不用"赋能/闭环/底层逻辑/降维打击"
10. 不用"非常/极其/特别"→换更强的形容词`;

async function callAI(systemPrompt, userMessage) {
  const response = await fetch(DASHSCOPE_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${DASHSCOPE_API_KEY}`
    },
    body: JSON.stringify({
      model: 'qwen3.5-plus',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage }
      ],
      temperature: 0.7,
      max_tokens: 2000
    })
  });
  
  const data = await response.json();
  if (data.choices && data.choices[0]) {
    return data.choices[0].message.content.trim();
  }
  return '天工造物AI正在翻阅古籍，请稍后再试🐮';
}

// GET - 验证服务器
app.get('/wechat', (req, res) => {
  const { signature, timestamp, nonce, echostr } = req.query;
  if (verifySignature(req.query, signature)) {
    res.send(echostr);
  } else {
    res.status(403).send('验证失败');
  }
});

function verifySignature(params, signature) {
  const { timestamp, nonce } = params;
  const sorted = [WECHAT_TOKEN, timestamp, nonce].sort().join('');
  const hash = crypto.createHash('sha1').update(sorted).digest('hex');
  return hash === signature;
}

// POST - 接收消息
app.post('/wechat', (req, res) => {
  let body = '';
  req.on('data', chunk => body += chunk);
  req.on('end', async () => {
    try {
      const xml = await parser.parseStringPromise(body);
      const msg = xml.xml;
      const fromUser = msg.FromUserName;
      const content = msg.Content || '';
      
      if (msg.MsgType === 'text' && content.trim()) {
        const reply = await callAI(GENERAL_SYSTEM, content);
        const replyXml = `<xml>
          <ToUserName><![CDATA[${fromUser}]]></ToUserName>
          <FromUserName><![CDATA[${msg.ToUserName}]]></FromUserName>
          <CreateTime>${Math.floor(Date.now() / 1000)}</CreateTime>
          <MsgType><![CDATA[text]]></MsgType>
          <Content><![CDATA[${reply}]]></Content>
        </xml>`;
        res.setHeader('Content-Type', 'application/xml');
        res.send(replyXml);
      } else {
        res.send('');
      }
    } catch (err) {
      console.error('Error:', err);
      res.status(500).send('');
    }
  });
});

// 获取科学家列表
app.get('/api/scientists', (req, res) => {
  res.json({ scientists: getScientistList() });
});

// 聊天接口（支持选择科学家）
app.post('/api/chat', async (req, res) => {
  const { message, scientist } = req.body;
  if (!message || !message.trim()) {
    return res.json({ reply: '请输入问题🐮' });
  }
  try {
    let systemPrompt;
    if (scientist) {
      const sections = loadSkillFile(scientist);
      systemPrompt = buildSystemPrompt(scientist, sections);
    } else {
      systemPrompt = GENERAL_SYSTEM;
    }
    const reply = await callAI(systemPrompt, message);
    res.json({ reply, scientist: scientist || null });
  } catch (err) {
    console.error('Chat Error:', err);
    res.json({ reply: '天工造物AI正在翻阅古籍，请稍后再试🐮' });
  }
});

// 健康检查
app.get('/health', (req, res) => {
  const list = getScientistList();
  const loaded = list.filter(s => s.hasSkill).length;
  res.json({ 
    status: 'ok', 
    bot: '天工造物AI',
    scientists: list.length,
    loaded: loaded 
  });
});

app.listen(PORT, () => {
  const list = getScientistList();
  const loaded = list.filter(s => s.hasSkill).length;
  console.log(`🏭 天工造物AI 已启动，端口 ${PORT}`);
  console.log(`📚 ${loaded}/${list.length} 位科学家已加载蒸馏SKILL`);
});
