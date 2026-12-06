export interface Project {
  title: string
  /** 卡片角标：显式写 LIVE / LIB 才显示；只有 demoHref 时卡片默认标 DEMO。 */
  badge?: string
  /** 卡片主按钮文案：默认「在线体验」，口令制入口写「申请口令」，直连实例写「打开演示」。 */
  demoLabel?: string
  description: string
  href?: string
  demoHref?: string
  /** npm 包主页链接（已发布到 npm 的项目填写） */
  npmHref?: string
  imgSrc?: string
  /** 浅色主题封面；缺省时明暗主题都用 imgSrc。 */
  imgSrcLight?: string
  /** 封面替代文本：说明截图里的证据，不重复项目标题 */
  imgAlt?: string
  stack?: string[]
  highlight?: string
  year?: string
  caseHref?: string
  /** 复盘链接的文案，默认「复盘」；成果页可写「成果页」。 */
  caseLabel?: string
  /** 无截图卡片的封面事实行，写技术栈/交付形态，默认取 stack。 */
  coverMeta?: string
}

const projectsData: Project[] = [
  {
    title: '码探 CodeDigger',
    imgAlt: '问句气泡经箭头穿过代码窗口，指向代码文件里被框住的一行与定位图钉',
    description: `只读的代码仓库理解 Agent：对公开 GitHub 仓库用中文提问，每条结论都回到文件与行号。位置全部来自检索命中、再回读文件核对，答不出就明确拒答。零运行时依赖，措辞交给本机 llama.cpp 上的小模型。`,
    href: 'https://github.com/leongaooo/codedigger',
    demoHref: 'http://154.8.178.202/codedigger/',
    demoLabel: '打开演示',
    badge: 'DEMO',
    imgSrc: '/static/images/projects/codedigger.jpg',
    imgSrcLight: '/static/images/projects/codedigger-light.jpg',
    stack: ['TypeScript', 'SQLite FTS5', 'llama.cpp'],
    highlight: '先定位再措辞：出处校验不过的结论不上卡片，14 条评估用例全过。',
  },
  {
    title: 'ai-graph',
    imgAlt: '一枚火箭从代码窗口升起，薄荷青轨迹延伸到太空',
    description: `把一段文案变成可控、可复现的 SVG 场景插画：Prompt → SceneSpec(JSON) → 静态 SVG，装饰永不给人物和文字让位。`,
    href: 'https://github.com/leongaooo/ai-graph',
    demoHref: 'http://154.8.178.202/ai-graph/',
    imgSrc: '/static/images/projects/ai-graph.png',
    imgSrcLight: '/static/images/projects/ai-graph-light.png',
    stack: ['JavaScript'],
    badge: 'DEMO',
    demoLabel: '打开演示',
    highlight: '同一份 Brief + seed 可复现，重叠与裁切在出图前就被门禁拦下。',
    caseHref: '/projects/ai-graph',
    caseLabel: '成果页',
  },
  {
    title: 'SvgToThreeModel',
    imgAlt: '可自由旋转的实体 3D 户型场景，墙体、房间编号与昼夜灯光',
    description: `基于 Vue 3 + Three.js，把 DWG 转出的消防平面图渲染成可旋转的实体 3D 户型：立体墙体、分层室内地坪、房间编号标注，内置日光 / 夜景两套灯光与氛围光影。`,
    imgSrc: '/static/images/svg-converter.png',
    href: 'https://github.com/leongaooo/SvgToThreeModel',
    stack: ['Vue 3', 'Three.js'],
    highlight: 'SVG 平面 → 实体墙体与氛围场景，OrbitControls 可自由旋转查看。',
    demoHref: 'https://leongaooo.github.io/SvgToThreeModel/',
    demoLabel: '打开演示',
  },
  {
    title: 'obscura-ocr',
    imgAlt: '图片上传卡片经口令门形轮廓连到识别结果面板',
    description: `PaddleOCR 工作台，自托管部署、口令制访问。演示入口与当日口令请加微信 Mintopia_ 获取。`,
    demoHref: '/demo',
    badge: '口令',
    demoLabel: '申请口令',
    href: 'https://github.com/leongaooo/obscura-ocr',
    imgSrc: '/static/images/projects/obscura-ocr.png',
    imgSrcLight: '/static/images/projects/obscura-ocr-light.png',
    stack: ['PaddleOCR', 'systemd', 'HTTP API'],
    highlight: '把 OCR 能力做成可控、可交付的在线工作台。',
    caseHref: '/blog/agent-delivered-gate-service',
  },
  {
    title: 'cesium-kit',
    imgAlt: '三维地图面板上的立方体、虚线路线与两枚标注图钉',
    description: `cesium-kit 是一个开源的 Cesium 组件工具库，基于 TypeScript 开发，提供一系列即插即用的函数与工具，帮助开发者在 Cesium 场景中快速绘制、标注和交互。`,
    imgSrc: '/static/images/projects/cesium-kit.png',
    imgSrcLight: '/static/images/projects/cesium-kit-light.png',
    href: 'https://github.com/leongaooo/cesium-kit',
    npmHref: 'https://www.npmjs.com/package/cesium-kit',
    stack: ['TypeScript', 'Cesium'],
    highlight: 'Cesium 能力封装，已发 npm。',
  },
  {
    title: 'LexiLoop（词回环）',
    imgAlt: '桌面窗口内三张文字卡片，两侧回环箭头表示内容轮流出现',
    description: `取自 Lexis (词汇) + Loop (循环)，寓意为一个循环记忆的文字练习伴侣。技术栈：Electron + React + TypeScript + Vite。主要功能目标：极简、专注文本轮播记忆工具，可记忆单词、句子、短语或语料。`,
    href: 'https://github.com/leongaooo/LexiLoop',
    imgSrc: '/static/images/projects/lexiloop.png',
    imgSrcLight: '/static/images/projects/lexiloop-light.png',
    stack: ['Electron', 'React', 'TypeScript', 'Vite'],
    highlight: '循环记忆的文字练习伴侣。',
  },
  {
    title: 'mind-pilot',
    imgAlt: '任务清单连线到三个行动项卡片，右侧一面目标旗',
    description: `AI 驱动的任务清单与个人成长系统，把每天要做的事和长期目标接起来。本人为主要作者，代码托管在组织仓库。`,
    href: 'https://github.com/Amzing-Ai/mind-pilot',
    imgSrc: '/static/images/projects/mindpilot.png',
    imgSrcLight: '/static/images/projects/mindpilot-light.png',
    highlight: 'AI 驱动的任务清单与成长辅助系统。',
  },
  {
    title: '循迹 TraceLoop',
    imgAlt:
      '两台 Android 界面并排：左侧是任务卡片列表与权限状态，右侧是浮在计算器上的手势录制轨迹和滚动距离标注',
    description: `把几笔点击和滑动录成任务，让它在手机上一直循环执行。手势走系统无障碍通道注入，不 root、不连电脑，应用本身没有联网权限。`,
    href: 'https://github.com/leongaooo/tapflow',
    demoHref: 'https://github.com/leongaooo/tapflow/releases/latest',
    demoLabel: '下载 APK',
    badge: 'APK',
    imgSrc: '/static/images/projects/tapflow.png',
    stack: ['Kotlin', 'Accessibility', 'Android'],
    highlight: '录完即可循环，落点统一抬到系统手势区之上，全程离线。',
  },
]

/** 首页精选与 /projects 主推共用同一顺序：码探 CodeDigger 在前，ai-graph 在后。 */
export const FEATURED_PROJECTS = ['码探 CodeDigger', 'ai-graph']

export default projectsData
