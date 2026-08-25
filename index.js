const crypto = require('crypto');
const xml2js = require('xml2js');

const parser = new xml2js.Parser({ explicitArray: false });

const WECHAT_TOKEN = proces…OKEN || 'tiangong';
const DASHSCOPE_API_KEY = proces…KEY;
const DASHSCOPE_API_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';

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

function verifySignature(params, signature) {
  const { timestamp, nonce } = params;
  const sorted = [WECHAT_TOKEN, timestamp, nonce].sort().join('');
  const hash = crypto.createHash('sha1').update(sorted).digest('hex');
  return hash === signature;
}

async function callAI(userMessage) {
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
  if (data.choices && data.choices[0]) {
    return data.choices[0].message.content.trim();
  }
  return '天工大师正在研究古籍，请稍后再试🐮';
}

module.exports.handler = async (request, response, context) => {
  const query = request.queries || {};
  
  // GET - 验证服务器
  if (request.method === 'GET') {
    const { signature, timestamp, nonce, echostr } = query;
    
    if (verifySignature(query, signature)) {
      response.setBody(echostr);
      response.setHeader('Content-Type', 'text/plain');
    } else {
      response.setBody('验证失败');
      response.setStatus(403);
    }
    return;
  }
  
  // POST - 接收消息
  if (request.method === 'POST') {
    try {
      const bodyStr = request.body.toString();
      const xml = await parser.parseStringPromise(bodyStr);
      const msg = xml.xml;
      
      const fromUser = msg.FromUserName;
      const content = msg.Content || '';
      
      if (msg.MsgType === 'text' && content.trim()) {
        const reply = await callAI(content);
        
        const replyXml = `<xml>
          <ToUserName><![CDATA[${fromUser}]]></ToUserName>
          <FromUserName><![CDATA[${msg.ToUserName}]]></FromUserName>
          <CreateTime>${Math.floor(Date.now() / 1000)}</CreateTime>
          <MsgType><![CDATA[text]]></MsgType>
          <Content><![CDATA[${reply}]]></Content>
        </xml>`;
        
        response.setBody(replyXml);
        response.setHeader('Content-Type', 'application/xml');
      } else {
        response.setBody('');
      }
    } catch (err) {
      console.error('Error:', err);
      response.setBody('');
    }
    return;
  }
  
  response.setBody('Method Not Allowed');
  response.setStatus(405);
};
