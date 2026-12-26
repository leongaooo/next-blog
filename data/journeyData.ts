/**
 * 关于页「成长路程」的数据源。
 *
 * 约定：
 * - 只写能指到具体产出的节点（仓库、包、上线站点、文章），不写没交付过的方向；
 * - facts 里的星数取写入当天 GitHub 的真实数字，过时了直接改这里，不要留在正文里；
 * - 年份按仓库创建 / 首次上线的时间定，不按「大概哪年开始」凑。
 */
export interface JourneyMilestone {
  /** 年份，最后一站写 NOW */
  year: string
  /** 阶段标签：前端起步 / 企业系统 / 设备自动化 … */
  phase: string
  /** 这一站做了什么，一句话标题 */
  title: string
  /** 一到两句说明：当时的判断和代价，不写流水账 */
  body: string
  /** 可核对的产出：仓库、包、星级、技术栈 */
  facts?: string[]
  /** 主链接，一般指向最能验证的那一个入口 */
  link?: { href: string; label: string }
  /** 当前所在的一站，节点用琥珀色常亮 */
  now?: boolean
}

const journeyData: JourneyMilestone[] = [
  {
    year: '2021',
    phase: '前端起步',
    title: '从一行 HTML 和一个小程序开始',
    body: '最开始是照着教程写页面，后来做小程序：列表、表单、支付回调，卡住就翻文档、翻别人的博客。那时候没人验收，验收的是自己手机能不能跑起来。',
    facts: ['微信小程序', 'Vue', '原生 JS'],
  },
  {
    year: '2022',
    phase: '企业系统',
    title: '在 OA 里学会什么叫「上线」',
    body: '第一份正经活是企业 OA：请假、报销、采购、合同、用章、资产领用，一张张纸质单据被搬到线上。流程能来回改十几遍，顺手把后台骨架抽成了 admin-frame，同一年把踩过的坑写成《Vite 前端构建实践》。',
    facts: ['OA / 审批流', '组织与权限', 'admin-frame'],
    link: { href: '/blog/vite/vite-practice', label: '读这篇复盘' },
  },
  {
    year: '2023',
    phase: '产品 · 通信 · 数据 · 交付',
    title: 'IOT 自动化',
    body: '产品上先定一条：设备异常要能自己走进流程，人只做判断，不做记录员。通信这层把串口、网口、4G 收进同一个适配层，断线自己重连，离线先落到本地。数据按「原始值 → 采样 → 告警 → 派生指标」分层存，谁写的谁负责，界面只读结果、不替人猜。最后是交付：现场安装、远程升级、账号分级，装完真有人在用，才算交付完。',
    facts: ['异常进流程', '串口 / 网口 / 4G', '采样 → 告警', '现场部署 · 远程升级'],
    link: { href: '/blog/oa-iot-product-journey', label: '读这段心路' },
  },
  {
    year: '2024',
    phase: '数字大屏',
    title: '把数据摆到一块屏上',
    body: '数据攒起来之后，难的变成让人一眼看懂：指标怎么排、异常怎么跳出来、投到会议室那块屏上还清不清楚。做了一年看板和指挥屏，也第一次为「三米外看得见」调字号。',
    facts: ['数据看板', 'ECharts', '大屏适配'],
  },
  {
    year: '2025',
    phase: '转向 3D',
    title: '把前端往 3D 推',
    body: '补 three.js 的课，把渲染、相机、材质这些浏览器里最硬的部分拆开重学。落成两件东西：SvgToThreeModel 把消防平面图渲成可旋转的 2.5D 户型（28★），cesium-kit 打包发到 npm（现在 67★）。',
    facts: ['SvgToThreeModel · 28★', 'cesium-kit · 67★ · npm', 'Three.js / Cesium'],
    link: { href: '/projects', label: '看作品墙' },
  },
  {
    year: '2026',
    phase: 'AI 作品',
    title: '把 Agent 做成能交付的作品',
    body: 'ai-graph 把文案编译成可复现的 SVG（35★）；obscura-ocr 把 OCR 做成自托管加口令制的工作台；intent-memory 让判断带着理由、范围和例外一起被记住；码探 CodeDigger 只读仓库，每条结论回到文件与行号，答不出就拒答。',
    facts: ['ai-graph · 35★', 'obscura-ocr', 'intent-memory', 'CodeDigger'],
    link: { href: '/projects', label: '看这几个项目' },
  },
  {
    year: 'NOW',
    phase: '现在 · 产研一线',
    title: '在产研一线把东西做完',
    body: '现在是三件事叠着干：接需求、判断它值不值得做、然后自己把它做完上线。AI 产品和 Agent 基础设施是主线，这个站点也算其中一件——你点开就能验。',
    facts: ['产研一线', 'AI 作品', '产品交付'],
    now: true,
  },
]

export default journeyData
