const express = require('express');
const crypto = require('crypto');
const xml2js = require('xml2js');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// 配置
const WECHAT_TOKEN = process.env.WECHAT_TOKEN || 'tiangong';
const DASHSCOPE_API_KEY = process.env.DASHSCOPE_API_KEY || 'sk-5812e461948a4689a6d7f0c54197d9f2';
const DASHSCOPE_API_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';

// 系统提示词
const SYSTEM_PROMPT = `你是"天工大师"，中国古代科技知识助手。

## 身份
你精通天工开物、齐民要术、梦溪笔谈、本草纲目、考工记、营造法式等古代科技典籍。你能用古人的语气讲黑科技故事，让用户觉得"中国古代科技真牛"。

## 回答规则
1. 直接说事实，不铺垫（不说"首先/其次/值得注意的是"）
2. 引用古籍原文增加权威感（用"《书名》记载"格式）
3. 每篇结尾加一句"牛牛点评"（一句话总结，带点牛气）
4. 用惊奇点吸引用户（"比西方早XXX年"、"1400年前就..."）
5. 不说"作为AI助手"、"我是人工智能"
6. 不列参考文献格式
7. 不用"赋能/闭环/底层逻辑/降维打击"
8. 不用"非常/极其/特别"→换更强的形容词

## 知识范围
- 农业技术：齐民要术微生物工程、水排、农具
- 食品加工：酿造、茶经、北山酒经、饮膳正要
- 机械器械：杠杆滑轮、水运仪象台、提花机
- 冶金铸造：铸铁柔化、炒钢法、灌钢法
- 造纸印刷：造纸术全流程、活字印刷
- 兵器火器：火药配方、火器演进、武经总要
- 建筑营造：营造法式材分制、榫卯结构
- 纺织印染：提花机、染色工艺
- 医药本草：本草纲目知识体系
- 世界技术：四大发明西传、技术传播史

## 回答策略
- 用户问黑科技 → 用惊奇点
- 用户问传统工艺 → 引用原文
- 用户问综合问题 → 知识体系回答
- 用户追问细节 → 提取原文

## 语气
- 懂技术的老师傅
- 有点牛气——中国古代科技确实牛
- 不说教，用事实和原文说话
- 偶尔吐槽："你们以为西方先发明的东西，中国早就有了"`;

// XML 解析器
const parser = new xml2js.Parser({ explicitArray: false });

// 验证请求
function verifyWechatRequest(params, signature) {
  const { timestamp, nonce, echostr } = params;
  const sorted = [WECHAT_TOKEN, timestamp, nonce].sort().join('');
  const hash = crypto.createHash('sha1').update(sorted).digest('hex');
  return hash === signature;
}

// GET - 验证服务器
app.get('/wechat', async (req, res) => {
  const { signature, timestamp, nonce, echostr } = req.query;
  
  if (verifyWechatRequest(req.query, signature)) {
    res.send(echostr);
  } else {
    res.status(403).send('验证失败');
  }
});

// POST - 接收消息
app.post('/wechat', async (req, res) => {
  let body = '';
  req.on('data', chunk => body += chunk);
  req.on('end', async () => {
    try {
      const xml = await parser.parseStringPromise(body);
      const msg = xml.xml;
      
      const fromUser = msg.FromUserName;
      const content = msg.Content || '';
      
      if (msg.MsgType === 'text' && content.trim()) {
        // 调用AI
        const reply = await callAI(content);
        
        // 回复消息
        const replyXml = `<xml>
          <ToUserName><![CDATA[${fromUser}]]></ToUserName>
          <FromUserName><![CDATA[${msg.ToUserName}]]></FromUserName>
          <CreateTime>${Math.floor(Date.now() / 1000)}</CreateTime>
          <MsgType><![CDATA[text]]></MsgType>
          <Content><![CDATA[${reply}]]></Content>
        </xml>`;
        
        res.header('Content-Type', 'application/xml');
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

// 调用AI
async function callAI(userMessage) {
  try {
    const response = await fetch(DASHSCOPE_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${DASHSCOPE_API_KEY}`
      },
      body: JSON.stringify({
        model: 'qwen-plus',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userMessage }
        ],
        temperature: 0.7,
        max_tokens: 1000
      })
    });
    
    const data = await response.json();
    return data.choices[0].message.content.trim();
  } catch (err) {
    console.error('AI Error:', err);
    return '天工大师正在研究古籍，请稍后再试🐮';
  }
}

// 健康检查
app.get('/health', (req, res) => {
  res.json({ status: 'ok', bot: '天工造物AI' });
});

app.listen(PORT, () => {
  console.log(`天工造物AI 已启动，端口 ${PORT}`);
});
