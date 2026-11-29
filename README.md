# 高立民 · Leon Gao 个人站

线上：<https://www.leongao.me> ｜ 源码：<https://github.com/leongaooo/next-blog>

前端、3D 与 AI Native 交付的个人站点：作品墙、工程复盘文章与可点开的在线演示。

## 技术栈

- **框架**：Next.js 15（App Router）、React 19、TypeScript
- **样式**：Tailwind CSS 4，支持浅色 / 深色主题
- **内容**：Contentlayer2 + MDX 管理文章，pliny 提供搜索、评论、分析等基础能力
- **交互**：three.js（首页 3D 场景与狮纹标记）、framer-motion 动效

## 目录

| 路径                    | 内容                                                   |
| ----------------------- | ------------------------------------------------------ |
| `data/blog/`            | MDX 文章（标题、日期、标签、摘要在 frontmatter）       |
| `data/projectsData.ts`  | 作品墙卡片数据：封面、技术栈、演示与源码链接、复盘入口 |
| `data/authors/`         | 关于页作者信息与正文                                   |
| `app/`                  | 路由与页面（首页、作品、文章、标签、关于、演示）       |
| `components/`           | 站点与首页组件                                         |
| `public/static/images/` | 封面、头像与静态资源                                   |

## 本地运行

```bash
yarn install
yarn dev      # 本地开发
yarn build    # 生产构建（静态导出）
```

## 部署

线上由 Vercel 托管，推送 `main` 分支后自动构建发布。环境变量（分析、评论等）在 Vercel 侧配置，不写入代码库。

## 内容约定

- 文章按「真问题 → 决策取舍 → 可验证结果 → 边界代价 → 可迁移能力」组织，不写未核实的指标。
- 作品卡片只挂真实可访问的源码与演示链接；口令制演示不在公开页写地址、端口或口令。
