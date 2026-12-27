import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import vm from "node:vm";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const dictionary = JSON.parse(readFileSync(path.join(rootDir, "locales", "zh-CN.json"), "utf8"));
const release = JSON.parse(readFileSync(path.join(rootDir, "release.config.json"), "utf8"));
const pkg = JSON.parse(readFileSync(path.join(rootDir, "package.json"), "utf8"));
const DICTIONARY_ENTRIES = Object.keys(dictionary).length;
assert.ok(DICTIONARY_ENTRIES >= 1731, "完整词典不得丢失既有覆盖范围");
assert.equal(dictionary.schemaVersion, undefined, "the local dictionary must not be an online envelope");

// 本地版版本号 = 词典日期（revision 2026101101 → 26.10.11），与构建脚本保持同一派生规则。
function legacyDateVersion(revision) {
  const text = String(revision);
  return text.slice(2, 4) + "." + text.slice(4, 6) + "." + text.slice(6, 8);
}

const artifacts = [
  { file: "dist/openrouter-chinese.user.js", version: pkg.version, canonical: true },
  { file: "dist/openrouter-chinese-remote.user.js", version: pkg.version },
  { file: "legacy/openrouter-chinese.user.js", version: legacyDateVersion(release.dictionaryRevision), legacy: true },
].map((artifact) => {
  const output = path.join(rootDir, artifact.file);
  assert.equal(existsSync(output), true, `expected ${artifact.file}; run npm run build first`);
  const syntax = spawnSync(process.execPath, ["--check", output], { cwd: rootDir, encoding: "utf8" });
  assert.equal(syntax.status, 0,
    `expected ${artifact.file} syntax check to pass\nstdout:\n${syntax.stdout}\nstderr:\n${syntax.stderr}`);
  const code = readFileSync(output, "utf8");
  assert.match(code, /==UserScript==/);
  assert.match(code, new RegExp(`^//[ \\t]*@version[ \\t]+${artifact.version.replaceAll(".", "\\.")}[ \\t]*\\r?$`, "m"));
  assert.match(code, /@match\s+https:\/\/openrouter\.ai\/\*/);
  if (artifact.legacy) {
    assert.deepEqual([...code.matchAll(/^\/\/\s*@grant[ \t]+([^\r\n]+)/gm)].map((match) => match[1].trim()), ["none"]);
  } else {
    assert.match(code, /^\/\/[ \t]*@name[ \t]+OpenRouter 中文化插件[ \t]*\r?$/m, "online release name must have no suffix");
  }
  const rules = code.match(/^\s*const REGEX_RULES = \[[\s\S]*?^\s*\];/m)?.[0];
  assert.ok(rules, `expected REGEX_RULES in ${artifact.file}`);
  const modelRules = code.match(/^\s*const MODEL_DETAIL_REGEX_RULES = \[[\s\S]*?^\s*\];/m)?.[0];
  assert.ok(modelRules, `expected MODEL_DETAIL_REGEX_RULES in ${artifact.file}`);
  return { ...artifact, code, rules, modelRules };
});
for (const artifact of artifacts) {
  assert.equal(artifact.rules, artifacts[0].rules, `${artifact.file} must use the same regex rules`);
  assert.equal(artifact.modelRules, artifacts[0].modelRules, `${artifact.file} must use the same model-detail regex rules`);
}
for (const artifact of artifacts) {
  for (const prefix of ["/workspaces", "/spawn", "/discover", "/compare"]) {
    assert.ok(artifact.code.includes(`"${prefix}"`), `${artifact.file} must allow path prefix ${prefix}`);
  }
}

const translationCases = [
  ["API Keys", "API 密钥"],
  ["Create and manage your API keys.", "创建并管理你的 API 密钥。"],
  ["Action menu", "操作菜单"],
  ["Create Workspace", "创建工作区"],
  ["Set spending limits, data privacy rules, and model/provider restrictions for", "为以下对象设置支出限额、数据隐私规则，以及模型/提供商限制："],
  ["API keys in this workspace.", "此工作区中的 API 密钥。"],
  ["Use your own provider API keys on OpenRouter", "在 OpenRouter 上使用你自己的提供商 API 密钥"],
  ["Key Priority and Fallback", "密钥优先级与回退"],
  ["Default Provider Sort", "默认提供商排序"],
  ["Default (balanced)", "默认（平衡）"],
  ["Price (cheapest first)", "价格（最便宜优先）"],
  ["Pin model", "固定模型"],
  ["Suggestions", "建议"],
  ["No presets yet", "还没有预设"],
  ["Configure Web Search", "配置网页搜索"],
  ["Auto (native if supported, otherwise Exa)", "自动（支持时使用原生，否则使用 Exa）"],
  ["Include Domains", "包含域名"],
  ["Exclude Domains", "排除域名"],
  ["Comma-separated. Supports wildcards.", "用英文逗号分隔，支持通配符。"],
  ["Configure PDF Inputs", "配置 PDF 输入"],
  ["PDF Parser Engine", "PDF 解析引擎"],
  ["Cloudflare AI (free, basic)", "Cloudflare AI（免费，基础）"],
  ["Configure Response Healing", "配置响应修复"],
  ["Input & Output Logging", "输入与输出日志"],
  ["Add Destination", "添加目标"],
  ["Video Generation", "视频生成"],
  ["Filter by User, Model, Provider, API Key, or Modality", "按用户、模型、提供商、API 密钥或模态筛选"],
  ["No transactions found", "未找到交易"],
  ["No management keys yet", "还没有管理密钥"],
  // 2026-10-11 漏翻补齐：logs 空态、benchmarks、observability、spawn
  ["You don't have any sessions yet", "你还没有任何会话"],
  ["Group related generations into sessions to follow full conversations, debug chains, and track multi-step agents. Pass a", "将相关生成归组为会话，以便跟进完整对话、调试调用链和追踪多步 Agent。在 API 请求中传入"],
  [" in your API request to get started.", "即可开始使用。"],
  ["You don't have any", "你还没有任何"],
  ["yet", "记录"],
  ["Compare how model routers balance quality, cost and speed on each benchmark.", "比较各模型路由器在每个基准测试上的质量、成本与速度表现。"],
  ["Edit a meme as an image or animate it as a clip, graded on whether the brief landed.", "把一张梗图改写成图片，或把它做成短视频，按创意是否到位评分。"],
  ["7 routers", "7 个路由器"],
  ["I/O Logging Settings | Observability | OpenRouter", "I/O 日志设置 | 可观测性 | OpenRouter"],
  ["Pick a Cloud", "选择云平台"],
  ["Under the Hood", "背后原理"],
  ["Opens an SSH session. You are in.", "打开一个 SSH 会话。你已经就绪。"],
  ["Made by agents, for agents", "由 Agent 打造，为 Agent 而生"],
  // 2026-10-11 工具详情页与外链弹窗
  ["External Navigation", "即将跳转到外部网站"],
  ["You are about to leave OpenRouter and visit an external website. Would you like to continue?", "你即将离开 OpenRouter 并访问外部网站，是否继续？"],
  ["Daily global rank", "全球日排名"],
  ["Active since", "上线时间"],
  ["Models used", "使用模型数"],
  ["OpenRouter Usage", "OpenRouter 用量"],
  ["Top models used by Claude Code this month", "Claude Code 本月用量最高的模型"],
  ["Visit", "访问"],
  ["Zero Data Retention", "零数据保留"],
  ["Allowed Providers", "允许的提供商"],
  ["Enable analytics cookies", "启用分析 Cookie"],
  ["Give your guardrail a name, then configure the policies you want to enforce.", "为护栏命名，然后配置要强制执行的策略。"],
  ["Once saved, you can configure policies, assign members, and manage API keys from the guardrail detail page.", "保存后，你可以在护栏详情页配置策略、分配成员并管理 API 密钥。"],
  ["Guardrails | OpenRouter", "护栏 | OpenRouter"],
  ["API Key | Settings | OpenRouter", "API 密钥 | 设置 | OpenRouter"],
  ["LLM Rankings | OpenRouter", "大语言模型排行榜 | OpenRouter"],
  ["Decision Model Rankings | OpenRouter", "决策模型排行榜 | OpenRouter"],
  ["Batch Rankings | OpenRouter", "批量排行榜 | OpenRouter"],
  ["App & Agent Rankings | OpenRouter", "应用与 Agent 排行榜 | OpenRouter"],
  ["Ori - Use Every Model, Right Where You Are | OpenRouter", "Ori - 使用每一个模型，就在你身边 | OpenRouter"],
  ["Open navigation menu", "打开导航菜单"],
  ["Grey", "灰色"],
  ["Purple", "紫色"],
  ["Default Apr 26, 12:15 PM", "默认 Apr 26, 12:15 PM"],
  ["Short 4/26 12:15pm", "短格式 4/26 12:15pm"],
  ["Relative 3 hours ago", "相对时间 3 小时前"],
  ["1 key", "1 个密钥"],
  ["2 guardrails", "2 个护栏"],
  ["4 models", "4 个模型"],
  ["38 models matched", "匹配 38 个模型"],
  ["Remaining credits: 0", "剩余额度：0"],
  ["Reset limit", "重置限额"],
  ["Total", "总计"],
  ["Metadata", "元数据"],
  ["Budgets", "预算"],
  ["No budget limits configured.", "未配置预算限制。"],
  ["Budget Policies", "预算策略"],
  ["Set spending limits and rate caps to control usage costs.", "设置支出限额和速率上限，以控制使用成本。"],
  ["Model & Provider Access", "模型与提供商访问"],
  ["4 allowed", "允许 4 个"],
  ["All allowed", "全部允许"],
  ["Prompt Injection", "提示词注入"],
  ["Detect and respond to prompt injection attempts.", "检测并响应提示词注入尝试。"],
  ["Sensitive Info Detection", "敏感信息检测"],
  ["Identify and handle PII, credentials, and personal data.", "识别并处理 PII、凭据和个人数据。"],
  ["Partial", "部分可用"],
  ["Unavailable", "不可用"],
  ["Account Settings", "账号设置"],
  ["models", "模型"],
  ["Expiration times cannot be modified. You must create a new API key to have a new expiration time.", "过期时间无法修改。你必须创建新的 API 密钥才能使用新的过期时间。"],
  ["Prevent this key from being used. You can re-enable it later.", "阻止此密钥被使用。你稍后可以重新启用它。"],
  ["Delete Key", "删除密钥"],
  ["Permanently delete this key. This action cannot be undone.", "永久删除此密钥。此操作无法撤销。"],
  ["N/A", "不适用"],
  ["Clear all", "清空全部"],
  ["Remove newkey", "移除 newkey"],
  ["View supported models", "查看支持的模型"],
  ["Add and configure your API keys. Drag a key by its handle to reorder it within a section or move it between sections.", "添加并配置你的 API 密钥。拖动密钥旁的手柄可在同一分区内重新排序，或移动到其他分区。"],
  ["Prioritized", "优先"],
  ["Attempted in order, before falling back to OpenRouter endpoints.", "会按顺序优先尝试，然后才会回退到 OpenRouter 端点。"],
  ["Add prioritized key", "添加优先密钥"],
  ["Add a prioritized key", "添加一个优先密钥"],
  ["Tried only after attempting OpenRouter endpoints, in order.", "仅会在尝试 OpenRouter 端点之后按顺序使用。"],
  ["Add fallback key", "添加回退密钥"],
  ["Add a fallback key", "添加一个回退密钥"],
  ["Alibaba BYOK | Settings | OpenRouter", "Alibaba BYOK | 设置 | OpenRouter"],
  ["Firecrawl provides web search and scraping capabilities for your OpenRouter requests. When enabled, models can search the web and extract content from URLs during inference.", "Firecrawl 为你的 OpenRouter 请求提供网页搜索和抓取能力。启用后，模型可以在推理过程中搜索网页并从 URL 提取内容。"],
  ["OpenRouter partners with Firecrawl to offer 10,000 free credits (which expire after 3 months). Accepting the Terms of Service below will create a Firecrawl account linked to your email and provision an API key automatically.", "OpenRouter 与 Firecrawl 合作提供 10,000 免费额度（3 个月后过期）。接受下方服务条款后，将自动创建一个与你邮箱绑定的 Firecrawl 账号并配置 API 密钥。"],
  ["Firecrawl offer: 10,000 free credits (expire after 3 months)", "Firecrawl 优惠：10,000 免费额度（3 个月后过期）"],
  ["I accept the", "我接受"],
  ["Firecrawl Terms of Service", "Firecrawl 服务条款"],
  ["I accept the Firecrawl Terms of Service", "我接受 Firecrawl 服务条款"],
  ["Accepting will create a Firecrawl account linked to your email address and apply the offer automatically.", "接受后将创建一个与你邮箱地址绑定的 Firecrawl 账号，并自动应用该优惠。"],
  ["These settings apply as defaults to all your API requests. Individual requests can override these settings using the", "这些设置会作为你所有 API 请求的默认值。单个请求仍可通过"],
  ["parameter, unless you enable \"Prevent overrides\" in the plugin configuration.", "参数覆盖这些设置，除非你在插件配置中启用“阻止覆盖”。"],
  ["These settings apply as defaults to all your API requests. Individual requests can override these settings using the plugins parameter, unless you enable \"Prevent overrides\" in the plugin configuration.", "这些设置会作为你所有 API 请求的默认值。单个请求仍可通过 plugins 参数覆盖这些设置，除非你在插件配置中启用“阻止覆盖”。"],
  ["View plugin documentation", "查看插件文档"],
  ["Pareto Router", "Pareto 路由器"],
  ["Set default coding quality tier for the Pareto code router", "为 Pareto 代码路由器设置默认编码质量档位"],
  ["Toggle Pareto Router", "切换 Pareto 路由器"],
  ["I/O Logging Settings", "I/O 日志设置"],
  ["Save Preset", "保存预设"],
  ["Top Coding Agents", "热门编码 Agent"],
  ["Top", "热门"],
  ["Coding Agents", "编码 Agent"],
  ["Largest public apps and agents", "最大公开应用和 Agent"],
  ["Categories", "分类"],
  ["Input Modalities", "输入模态"],
  ["The Unified Interface For LLMs", "大语言模型的统一接口"],
  ["Logo OpenRouter", "OpenRouter 徽标"],
  ["Personal Personal", "个人"],
  ["Personal 个人", "个人"],
  ["Better", "更低的"],
  ["Better prices, better uptime, no subscriptions.", "更低价格，更高可用性，无需订阅。"],
  [", better", "，更高的"],
  [", no subscriptions.", "，无需订阅。"],
  ["Get API Key", "获取 API 密钥"],
  ["Monthly Tokens", "月度 Token"],
  ["Global Users", "全球用户"],
  ["Weekly Trend", "周趋势"],
  ["Top models by task", "按任务排名的热门模型"],
  ["Image Model Rankings", "图像模型排行榜"],
  ["Introducing Workspaces!", "工作区功能上线！"],
  ["Classifiers", "分类器"],
  ["Upstream Requests", "上游请求"],
  ["Prompt Injection Allowlist", "提示词注入允许列表"],
  ["by", "由"],
  ["active models on", "个活跃模型，来自"],
  ["providers", "个提供商"],
  ["One API for Any Model", "一个 API 适配任意模型"],
  ["Access all major models through a single, unified interface. OpenAI SDK works out of the box.", "通过单一统一接口访问所有主流模型。开箱即用兼容 OpenAI SDK。"],
  ["Browse all", "浏览全部"],
  ["Higher Availability", "更高可用性"],
  ["Reliable AI models via our distributed infrastructure. Fall back to other providers when one goes down.", "通过我们的分布式基础设施稳定访问 AI 模型。当某个提供商不可用时，会自动回退到其他提供商。"],
  ["Price and Performance", "价格与性能"],
  ["Keep costs in check without sacrificing speed. OpenRouter runs at the edge for minimal latency between your users and their inference.", "在不牺牲速度的前提下控制成本。OpenRouter 在边缘运行，尽可能降低用户与推理之间的延迟。"],
  ["Custom Data Policies", "自定义数据策略"],
  ["Protect your organization with fine grained data policies. Ensure prompts only go to the models and providers you trust.", "通过细粒度数据策略保护你的组织。确保提示词只发送给你信任的模型和提供商。"],
  ["View docs", "查看文档"],
  ["Featured Models", "精选模型"],
  ["View all", "查看全部"],
  ["Featured Agents", "精选 Agent"],
  ["Signup", "注册"],
  ["Sign Up", "注册"],
  ["Create an account to get started. You can set up an org for your team later.", "创建账号即可开始使用。之后也可以再为团队创建组织。"],
  ["Buy credits", "购买额度"],
  ["Credits can be used with any model or provider.", "额度可用于任意模型或提供商。"],
  ["Get your API key", "获取你的 API 密钥"],
  ["Create an API key and start making requests.", "创建一个 API 密钥并开始发起请求。"],
  ["Fully OpenAI compatible", "完全兼容 OpenAI"],
  ["Recent Announcements", "最新公告"],
  ["$1 /M input tokens", "$1 / 百万输入 Token"],
  ["$2 /M output tokens", "$2 / 百万输出 Token"],
  ["$1 /M input Token", "$1 / 百万输入 Token"],
  ["$2 /M output Token", "$2 / 百万输出 Token"],
  ["256K context", "256K 上下文"],
  ["Server Tools", "服务器工具"],
  ["Third-party data", "第三方数据"],
  ["Leaderboard", "排行榜"],
  ["Benchmarks | OpenRouter", "基准测试 | OpenRouter"],
  ["No data in this window", "此时间段内无数据"],
  ["No prior data", "无历史数据"],
  ["Total available", "总可用余额"],
  ["Usage summary", "用量概览"],
  ["Cache hit rate", "缓存命中率"],
  ["I confirm that I am 18 years of age or older.", "我确认我已年满 18 岁。"],
  ["Usage data through Aug 31, 2026", "用量数据截至 Aug 31, 2026"],
  ["Toggle Web Search", "切换 Web Search"],
  ["Web Search docs", "Web Search 文档"],
  ["Hide Cached", "隐藏已缓存"],
  ["List view", "列表视图"],
  ["Total available credits: $0.00", "总可用余额：$0.00"],
  ["12.2T tokens", "12.2T Token"],
  ["Each task’s leading models, ranked by share of", "各任务领先模型，按"],
  ["spend", "支出"],
  ["on OpenRouter", "在 OpenRouter 上的份额排名"],
  // 2026-11-13 首页/设置/聊天漏翻与正则
  ["The future is multi-model", "未来属于多模型"],
  ["Get API key", "获取 API 密钥"],
  ["Use your agent", "使用你的 Agent"],
  ["monthly tokens", "月度 Token"],
  ["Tokens this week", "本周 Token"],
  ["Open menu", "打开菜单"],
  ["Management keys", "管理密钥"],
  ["Customers", "客户"],
  ["Get started for free", "免费开始使用"],
  ["Insufficient credits", "余额不足"],
  ["Add credits to continue using paid models.", "添加余额以继续使用付费模型。"],
  ["Add a payment method", "添加付款方式"],
  ["Add a Billing Address", "添加账单地址"],
  ["Add Model", "添加模型"],
  ["Select expiration", "选择过期时间"],
  ["Select all rows", "选择全部行"],
  ["Search by name or paste a key...", "按名称搜索或粘贴密钥..."],
  ["Ask anything…", "询问任何内容..."],
  ["Confirmation required", "需要确认"],
  ["Upgrade to Business", "升级到商务版"],
  ["API key expiry", "API 密钥有效期"],
  ["Allowed Authors", "允许的作者"],
  ["BYOK-only routing", "仅使用自带密钥路由"],
  ["Input & output logging", "输入与输出日志"],
  ["Delete workspace", "删除工作区"],
  ["Default webhook URL", "默认 Webhook URL"],
  ["Keys | Settings | OpenRouter", "密钥 | 设置 | OpenRouter"],
  ["Keys | 设置 | OpenRouter", "密钥 | 设置 | OpenRouter"],
  ["Privacy settings | OpenRouter", "隐私设置 | OpenRouter"],
  ["Management keys | OpenRouter", "管理密钥 | OpenRouter"],
  ["Tools | 设置 | OpenRouter", "工具 | 设置 | OpenRouter"],
  ["7 months ago", "7 个月前"],
  ["1 month ago", "1 个月前"],
  ["Pages: Profile", "页面：个人资料"],
  ["Pages: Management keys", "页面：管理密钥"],
  ["Open Auto Router details", "打开 Auto Router 详情"],
  ["Seek to 0%", "定位到 0%"],
  ["from $0.018/image", "每张图 $0.018 起"],
  ["from $0.05/second", "每秒 $0.05 起"],
  ["1 of 5 workspace in use. Business raises the cap to 1,000.", "已使用 1 / 5 个工作区。商务版将上限提升至 1,000 个。"],
  ["2 of 5 workspaces in use. Business raises the cap to 1,000.", "已使用 2 / 5 个工作区。商务版将上限提升至 1,000 个。"],
  ["Model availability · 1 models listed", "模型可用性 · 已列出 1 个模型"],
  ["1 models allowed · 0 providers allowed", "允许 1 个模型 · 允许 0 个提供商"],
  ["Updated 09/25/2026", "更新于 09/25/2026"],
  ["Updated Sep 25, 2026", "更新于 2026年9月25日"],
  ["Updated Oct 8, 2026", "更新于 2026年10月8日"],
  ["Set “Budget · no limit” as the default budget guardrail", "将“预算 · 无限制”设为默认预算护栏"],
  ["Set “Model availability · 1 models listed” as the default model availability guardrail", "将“模型可用性 · 已列出 1 个模型”设为默认模型可用性护栏"],
  ["“Budget · no limit” applies to all API keys unless opted out; a key with its own budget uses that instead, and a workspace floor still applies.", "“预算 · 无限制”会应用于所有 API 密钥，除非选择退出；密钥若自有预算则改用那个，工作区下限仍然生效。"],
  ["“Moderation · no active rules” applies to all API keys unless opted out or they have their own guardrail of this type; that replaces only the key layer, so the creator’s member guardrail still applies.", "“审核 · 无有效规则”会应用于所有 API 密钥，除非选择退出或已有同类护栏；那只替换密钥这一层，创建者的成员护栏仍然生效。"],
  ["Top-up platform fee 5.5%.", "充值平台手续费 5.5%。"],
  ["Anthropic: up except for one outage; while it is down, requests go to another provider", "Anthropic：除一次故障外均正常；故障期间请求会转到其他提供商"],
  ["0.0% used of unlimited. Only credits count toward this limit; BYOK does not.", "已使用 0.0%，上限不限。只有余额计入此限额，BYOK 不计入。"],
  ["$0.008/minute", "每分钟 $0.008"],
  ["from $0.09/minute", "每分钟 $0.09 起"],
  ["Gemini Helium — Price history", "Gemini Helium — 价格历史"],
  ["56.8% of requests", "占请求的 56.8%"],
  ["Your account rules allow 0 of 6 endpoints. Shares are estimates for a typical request across all of OpenRouter; your requests skip the greyed-out endpoints.", "你的账号规则允许 6 个端点中的 0 个。这些占比是对 OpenRouter 上典型请求的估计；你的请求会跳过置灰的端点。"],
  ["Add a guardrail name to continue.", "添加护栏名称后才能继续。"],
  ["Select reset frequency", "选择重置周期"],
  ["Workspace guardrails | OpenRouter", "工作区护栏 | OpenRouter"],
  ["To pick up a draggable item, press the space bar.\n    While dragging, use the arrow keys to move the item.\n    Press space again to drop the item in its new position, or press escape to cancel.", "要拿起可拖动项，请按空格键。拖动时用方向键移动。再次按空格放下，或按 Esc 取消。"],
  ["This workspace is restricted to its own provider keys, so OpenRouter capacity is never used for any model.", "此工作区只能使用自己的提供商密钥，因此任何模型都不会使用 OpenRouter 的容量。"],
  ["Your other keys can still serve this key's models unless this is on.", "除非打开此项，否则你的其他密钥仍可处理此密钥覆盖的模型。"],
  ["Your other keys can still serve these models. To block them, select specific models under Models, then turn this on.", "你的其他密钥仍可处理这些模型。要屏蔽它们，请在「模型」里选择指定模型，然后打开此项。"],
  ["Are you sure you want to delete \"sample-key\"? This action cannot be undone.", "确定要删除“sample-key”吗？此操作无法撤销。"],
  ["$250.00 remaining", "剩余 $250.00"],
  ["Tracking began on September 23rd, 2025.", "从 2025年9月23日开始记录。"],
  ["54 minutes ago", "54 分钟前"],
  ["1 minute ago", "1 分钟前"],
  ["Toggle Gemini Helium (BYOK) on the chart", "在图表中切换 Gemini Helium (BYOK)"],
  ["Dec 28, 2026", "2026年12月28日"],
  ["Nov 27", "11月27日"],
  ["Select a category", "选择类别"],
];

const modelTranslationCases = [
  ["Kimi K3.2 Flash - API Pricing & Benchmarks | OpenRouter", "Kimi K3.2 Flash - API 定价与基准测试 | OpenRouter"],
  ["Voxtral Mini Transcribe Realtime 3 - API Pricing & Providers", "Voxtral Mini Transcribe Realtime 3 - API 定价与提供商"],
  ["What is the context length of Gemini Helium?", "Gemini Helium 的上下文长度是多少？"],
  ["What is Gemini Helium?", "Gemini Helium 是什么？"],
  ["How much does Kimi K3.2 Flash cost?", "Kimi K3.2 Flash 要多少钱？"],
  ["What other text models does MoonshotAI have?", "MoonshotAI 还有哪些其他文本模型？"],
  ["More models from Google", "更多来自 Google 的模型"],
  ["This model always redirects to the latest model in the Kimi family.", "此模型始终重定向到 Kimi 系列的最新模型。"],
  ["Favicon for moonshotai", "moonshotai 的图标"],
];


for (const artifact of artifacts) {
  const { translate, context, api, gmCalls } = loadTranslator(artifact.code, artifact);
  if (artifact.legacy) {
    await api.refreshDictionary(true);
    assert.equal(gmCalls.length, 0, "legacy manual refresh must not call GM APIs");
    // 本地版内置完整快照，不联网；在线版词典为空、启动时拉外置 JSON。
    assert.equal(api.getDictionaryStatus().entries, DICTIONARY_ENTRIES);
    for (const [sourceText, expected] of translationCases) {
      assert.equal(translate(sourceText), expected, `${artifact.file}: expected translation for ${sourceText}`);
    }
    for (const [sourceText, expected] of Object.entries(dictionary)) {
      assert.equal(translate(sourceText), expected, `${artifact.file}: built-in entry ${sourceText}`);
    }
  } else {
    // 在线版不内置词典：空词典下敏感文本与正则规则仍生效，词条翻译由外置词典负责。
    assert.equal(api.getDictionaryStatus().entries, 0);
  }
  for (const text of ["sk-or-v1-ce2...fe3", "isdoge@qq.com", "openai/gpt-5", "https://openrouter.ai/models", "abcdefghijklmnop1234"]) {
    assert.equal(translate(text), text, `${artifact.file}: sensitive text must stay untouched`);
  }
  for (const text of ["tokens", "Token", "37.6T tokens", "37.6T Token"]) {
    assert.match(translate(text), /\btokens?\b/i, `${artifact.file}: tokens must remain English`);
    assert.doesNotMatch(translate(text), /令牌/);
  }
  for (const [sourceText] of modelTranslationCases) {
    assert.equal(translate(sourceText), sourceText, `${artifact.file}: model-detail regex must not run on other pages: ${sourceText}`);
  }
  api.run();
  assert.equal(gmCalls.length, 0, "translation must not call forbidden GM APIs");
  assert.equal(context.document.documentElement.lang, "zh-CN");
  const { api: homeApi } = loadTranslator(artifact.code, { ...artifact, pathname: "/", title: "OpenRouter" });
  assert.equal(typeof homeApi.run, "function");
  const modelPage = loadTranslator(artifact.code, {
    ...artifact,
    pathname: "/moonshotai/kimi-k3.2-flash",
    title: "Kimi K3.2 Flash - API Pricing & Benchmarks | OpenRouter",
    modelLandmark: true,
  });
  assert.equal(modelPage.context.document.documentElement.lang, "zh-CN", `${artifact.file}: model detail pages must translate`);
  for (const [sourceText, expected] of modelTranslationCases) {
    assert.equal(modelPage.translate(sourceText), expected, `${artifact.file}: model detail ${sourceText}`);
  }
  const modelPageFromJsonLd = loadTranslator(artifact.code, {
    ...artifact,
    pathname: "/google/gemini-helium",
    modelJsonLd: true,
  });
  assert.equal(modelPageFromJsonLd.context.document.documentElement.lang, "zh-CN", `${artifact.file}: JSON-LD landmark must allow model pages`);
  for (const pathname of ["/partners/acme", "/docs/quickstart"]) {
    const inactive = loadTranslator(artifact.code, { ...artifact, pathname, expectInactive: true });
    assert.equal(inactive.api, undefined, `${artifact.file}: ${pathname} must not start translation`);
  }
}

console.log(`基础回归通过：${artifacts.length} 类产物，本地版 ${DICTIONARY_ENTRIES} 条内置词典，在线版外置词典，同一正则引擎，本地版无 GM 调用。`);

function loadTranslator(code, overrides = {}) {
  const timers = [];
  const gmCalls = [];
  const forbiddenGM = () => { gmCalls.push("forbidden GM call"); throw new Error("GM API must not be called in this test"); };
  const context = {
    console: { info() {}, warn() {} },
    location: {
      hostname: "openrouter.ai",
      pathname: overrides.pathname ?? "/workspaces",
    },
    history: {
      pushState() {},
      replaceState() {},
    },
    window: null,
    document: {
      title: overrides.title ?? "Guardrails | OpenRouter",
      readyState: "complete",
      body: {
        querySelectorAll() {
          return [];
        },
      },
      documentElement: {},
      querySelector(selector) {
        if (overrides.modelLandmark && selector === "[data-model-scrolled-nav]") {
          return { nodeType: 1 };
        }
        return null;
      },
      querySelectorAll(selector) {
        if (overrides.modelJsonLd && selector === 'script[type="application/ld+json"]') {
          return [{ textContent: '{"@type":"SoftwareApplication"}' }];
        }
        return [];
      },
      createTreeWalker() {
        return {
          nextNode() {
            return null;
          },
        };
      },
      addEventListener() {},
    },
    NodeFilter: {
      SHOW_TEXT: 4,
      FILTER_REJECT: 2,
      FILTER_ACCEPT: 1,
    },
    MutationObserver: class {
      constructor() {}
      observe() {}
      disconnect() {}
    },
    requestAnimationFrame(callback) {
      callback();
    },
    GM_getValue: overrides.legacy ? forbiddenGM : (key, defaultValue) => defaultValue,
    GM_setValue: overrides.legacy ? forbiddenGM : () => {},
    GM_registerMenuCommand: overrides.legacy ? forbiddenGM : () => {},
    // 在线版启动时会拉取外置词典（离线夹具直接失败即可）；本地版不得有任何 GM 网络调用。
    GM_xmlhttpRequest: overrides.legacy ? forbiddenGM : (options) => options.onerror?.({}),
    setTimeout(callback) { timers.push(callback); return timers.length; },
    setInterval() {},
    URL,
  };
  context.window = { addEventListener() {} };
  context.globalThis = context;

  vm.runInNewContext(code, context, { filename: overrides.file ?? "openrouter-chinese.user.js", timeout: 3000 });
  // Exercise the actual scheduled startup rather than translating through run() first.
  for (const callback of timers.splice(0)) callback();

  if (overrides.expectInactive) {
    assert.equal(context.window.__openrouterChinese, undefined, `${overrides.file}: disallowed path must not expose the API`);
    assert.equal(context.window.__openrouterChineseRemote, undefined, `${overrides.file}: disallowed path must not expose the remote API`);
    return { context };
  }

  const api = context.window.__openrouterChinese ?? context.window.__openrouterChineseRemote;
  for (const method of ["run", "translate", "refreshDictionary", "getDictionaryStatus"]) {
    assert.equal(typeof api?.[method], "function", `expected public API method ${method}`);
    if (!overrides.legacy) assert.equal(typeof context.window.__openrouterChineseRemote?.[method], "function");
    if (overrides.canonical) assert.equal(typeof context.window.__openrouterChinese?.[method], "function");
  }
  assert.equal(api.version, overrides.version);
  const status = api.getDictionaryStatus();
  assert.equal(status.version, overrides.version);
  assert.equal(status.revision, release.dictionaryRevision);
  assert.equal(typeof status.source, "string");
  assert.equal(typeof status.entries, "number");
  assert.equal(typeof status.autoUpdate, "undefined", "auto update has been removed");
  assert.equal(gmCalls.length, 0, "startup and status must not call forbidden GM APIs");
  return { translate: api.translate, context, api, gmCalls };
}
