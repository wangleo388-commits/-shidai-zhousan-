# 时代周三 · 班级文学刊物网站（初版改版）

全栈应用：独立注册登录（需邀请码、管理员审核）；浏览账户 / 创作账户（创作账户需联系邮箱）；每个创作账户最多 3 个笔名；用户可申请创建子刊（管理员审核）、投稿文章（选子刊 + 笔名 + 栏目 + Markdown 正文 + 可选封面链接，管理员审核）；公开文章可点赞、评论、计浏览量（会话/IP 去重）；积分制创作榜（总榜/周榜）；活动与活动积分；站点设置（站名、介绍、关于、公告、积分权重）；超级管理员控制台 `/admin`；超级管理员可为普通用户分配有限管理员审核权限（注册审核 / 文章审核 / 子刊申请审核 / 评论审核与删除，可分别勾选与收回），并提供权限总览与审计记录。当前无任何示例内容，数据从空白起步，空列表给体面空状态。业务账号用独立 JWT（`X-App-Auth-Token`），不依赖平台登录。

## 角色与状态
- 角色 `role`：`user`（普通用户）/ `admin`（超级管理员，种子账号 `admin`，初始密码请向站点管理员线下获取，不在仓库中明文记录）。
- 有限管理员：普通用户可被超管授予 `admin_permission` 中的一项或多项权限（`registration_review` / `article_review` / `subjournal_review` / `comment_moderation`）；`user.role` 仍为 `user`，不改超级管理员角色。权限变更即时生效：`AppAuthGuard` 每次请求从数据库读取 `admin_permissions`，收回后旧 token 立即 403；前端 `useAuth().user.adminPermissions` 控制导航后台入口与后台标签页；有限管理员不能访问用户封禁/重置密码/登录记录/邀请码/公告/活动/站点设置/权限分配/审计接口，也不能再授权他人。
- 账户类型 `accountType`：`browse`（浏览账户，不能投稿、无笔名）/ `creator`（创作账户，需联系邮箱）。
- 用户状态 `status`：`pending`（待审核，不能登录）/ `approved` / `rejected`（可凭原密码重新提交注册）/ `banned`（封禁，不能登录，文章不再公开）。
- 内容状态 `status`（文章/子刊）：`pending` / `approved` / `rejected`（带 `rejectReason`）。
- 积分规则默认：文章审核通过 +10/篇；被点赞 +1/个；被评论 +2/条；浏览量 +0.5/次；四舍五入显示；活动积分另加。权重存 `site_setting.point_rules`，管理员可调。

## 目录与架构
- `shared/api.interface.ts`：全部共享类型与常量（ACCOUNT_TYPES、USER_STATUSES、CONTENT_STATUSES、ACTIVITY_STATUSES、LEADERBOARD_RANGES、MAX_PEN_NAMES、DEFAULT_POINT_RULES、DEFAULT_SITE_NAME/INTRO、各接口请求/响应类型）。
- `server/modules/auth/`：注册（邀请码扣减 + 待审核）、重新提交、登录（写 `login_record`，待审/驳回/封禁返回 403 文案）、me、改昵称/联系邮箱/联系方式与公开显示开关（`PATCH /api/auth/profile`，创作账户邮箱必填、浏览账户可空，邮箱格式校验）、改密码、改主题偏好（`PATCH /api/auth/theme`，`app_user.theme` 取值 `default` / `winter`）；`AuthUser` / `AppUserContext` 含 `email/contactInfo/showEmail/showContact/theme/adminPermissions`（超管返回全部四项权限，普通用户从 `admin_permission` 读取）。`AppAuthGuard`（仅 approved 且非 banned）、`OptionalAppAuthGuard`、`AdminGuard`（仅超管）、`AdminPermissionGuard` + `@RequireAdminPermission(permission)`（超管或具备对应权限点的有限管理员）。
- `server/modules/pen-names/`：`/api/pen-names`（公开笔名列表，供主编选择）、`/mine`、创建（创作账户，最多 3 个，全站唯一）、改名（同步文章/子刊主编署名）、删除（有文章需 `migrateToPenNameId` 迁移，否则 409）。
- `server/modules/users/`：`GET /api/users/:id/profile` → `UserProfileResponse`（昵称、按公开开关过滤后的邮箱/联系方式及开关、笔名列表及各自已通过文章、担任主编的子刊）。
- `server/modules/subjournals/`：`/api/subjournals`（公开已通过且启用）、`/mine`（本人主理或任主编）、`/:id`、`POST`（申请，待审核，`editorPenNameIds` 可多选笔名，申请人自动为主编）；service 另有 admin 审核/修改/删除方法供 AdminContentController 调用。
- `server/modules/articles/`：列表（仅 approved 且作者 approved 且子刊 approved+启用，支持 `subjournalId`/`penNameId`/分页）、`/mine`、详情（作者/管理员可看非公开）、创建（创作账户+自有笔名+可投稿子刊，待审核）、编辑（任何修改回到待审核）、删除、`POST /:id/view`（IP+UA 哈希去重）、点赞/取消、评论列表/发布/删除自己评论。`article-interactions.service.ts` 负责点赞评论。
- `server/modules/leaderboard/`：`GET /api/leaderboard?range=all|week`，SQL 实时聚合（文章/点赞/评论/浏览/活动积分），周榜按北京时间周一 00:00 起算；返回 `{range, weekStart, items, rules}`。
- `server/modules/activities/`：`GET /api/activities` 公开活动列表。
- `server/modules/settings/`：`GET /api/settings/public` → `{siteName, siteIntro, aboutContent, pointRules, announcements(active), backgroundImages(active 按 sortOrder)}`；`SettingsService` 供后台读写，并管理 `site_background_image`（列表、新增记录、启停、排序、删除、恢复默认）。后台接口 `/api/admin/background-images`（GET/POST/PATCH/DELETE，`PUT reorder`，`POST reset`，AdminGuard）。图片由后台页用 `dataloom.storage.uploadFile` 真上传到应用存储，记录 `download_url/file_path/bucket_id/file_name/mime_type/size_bytes`；无启用图时首页回退默认三张校园图。
- `server/modules/audit/`：`AuditService`（`record` 写入 `admin_audit_log`，`list` 供审计查询）；`AuditModule` 被 AdminModule / ArticlesModule / SubjournalsModule 引入。
- `server/modules/admin/`：`admin.controller.ts`（AdminGuard：概览/用户列表/封禁解封/重置密码/登录记录/笔名列表）；`admin-review.controller.ts`（AdminPermissionGuard 按路由权限放行：`GET /api/admin/registrations` 与 `PATCH /api/admin/users/:id/review` 需 `registration_review`；`GET /api/admin/articles` 与 `PATCH /api/admin/articles/:id/review` 需 `article_review`；`GET /api/admin/subjournals` 与 `PATCH /api/admin/subjournals/:id/review` 需 `subjournal_review`；`GET /api/admin/comments` 与 `DELETE /api/admin/comments/:id` 需 `comment_moderation`）；`admin-permissions.controller.ts`（AdminGuard：`GET /api/admin/permissions` 权限总览、`PUT /api/admin/permissions/:userId` 分配/调整、`DELETE /api/admin/permissions/:userId` 收回、`GET /api/admin/audit-logs` 审计列表，模块/动作分页筛选）；`admin-content.controller.ts`（AdminGuard：仅子刊编辑/删除）；`admin-site.controller.ts`（AdminGuard：邀请码/公告/活动/站点设置）。`AdminPermissionService` 拒绝修改超级管理员目标，有限管理员无法调用权限接口。
- `server/modules/admin/` 审核留痕：注册审核写 `app_user.reviewed_by/reviewed_by_name/reviewed_at`；文章审核写 `article.reviewed_by/reviewed_by_name/reviewed_at` 并保留 `approved_at`；子刊审核写 `subjournal.reviewed_by/reviewed_by_name/reviewed_at`；文章/子刊/注册/评论审核与权限变更都由 `AuditService` 写入审计日志（actor、module、action、target、reason、时间）。
- `server/database/schema.ts`：`app_user`（含 email/contact_info/show_email/show_contact/account_type/status/reject_reason/reviewed_by/reviewed_by_name/reviewed_at/theme）、`admin_permission`（有限管理员四项布尔权限 + granted_by/granted_by_name/granted_at）、`admin_audit_log`（actor/module/action/target_title/reason）、`pen_name`、`invite_code`、`subjournal`（status/is_active/cover_url/reject_reason/reviewed_by/reviewed_by_name/reviewed_at）、`subjournal_editor`、`article`（pen_name_id/pen_name/category/cover_url/status/reject_reason/view_count/approved_at/reviewed_by/reviewed_by_name/reviewed_at）、`article_like`、`article_comment`、`article_view`、`activity`、`activity_award`、`announcement`、`login_record`、`site_setting`、`site_background_image`（file_name/download_url/file_path/bucket_id/mime_type/size_bytes/sort_order/is_active）。
- `client/src/api/`：`http.ts`（自动带 `X-App-Auth-Token`，403 作为错误抛出）、`auth.ts`、`pen-names.ts`、`users.ts`、`subjournals.ts`、`articles.ts`（含 `recordArticleView`）、`leaderboard.ts`（`getLeaderboard(range)`）、`activities.ts`、`settings.ts`、`admin.ts`（含 `listRegistrations`、`listPermissions`、`updatePermissions`、`revokePermissions`、`listAuditLogs`），`index.ts` 命名空间导出（`authApi`、`penNamesApi`、`usersApi`、`subjournalsApi`、`articlesApi`、`leaderboardApi`、`activitiesApi`、`settingsApi`、`adminApi`）。
- `client/src/lib/auth.tsx`：`useAuth()` → `{ user, loading, login, register, resubmit, logout, updateProfile }`。`user` 含 `id/username/nickname/email/contactInfo/showEmail/showContact/accountType/role/status/theme/adminPermissions`；`hasAdminAccess(user)`（shared）判断是否显示导航「后台」入口（超管或 `adminPermissions.length > 0`）。
- `client/src/lib/site-settings.tsx`：`useSiteSettings()` → `{ settings, loading, refetch }`，`settings` 含 `siteName/siteIntro/aboutContent/pointRules/announcements`；已自动同步 `document.title`。管理员更新设置后需 `queryClient.invalidateQueries({ queryKey: ['site-settings-public'] })`。
- `client/src/lib/theme.tsx`：`useTheme()` → `{ theme, setTheme, toggleTheme }`；主题写入 `document.documentElement.dataset.theme`（`default` / `winter`）并存 `localStorage`（key `shidai_zhousan_theme`）；登录后以账号 `user.theme` 为准并在切换时调用 `authApi.updateTheme` 同步（换设备跟随账号）。
- `client/src/components/ThemeToggle.tsx`（导航栏主题切换按钮）、`SnowLayer.tsx`（冬季飘雪 canvas，`pointer-events-none`、`z-30`，首页/内页/阅读页/后台按路径降密度，`prefers-reduced-motion` 时只画静态一帧）。
- `client/src/lib/api-error.ts`：`getApiErrorMessage(error, fallback)` 统一读取后端 `{error:{message}}`。
- `client/src/lib/format.ts`：`formatArticleDate / formatShortDate / formatDateTime`。
- `client/src/components/`：`SiteHeader`（导航 首页/子刊/榜单/关于/联系 + 开始投稿 CTA + 已登录个人入口 + 移动端菜单）、`ContactPanel`（示例性质联系面板）、`SiteFooter`（中文站名 + 学生文学刊物 + 致谢）、`PageHeader`（kicker/title/description/actions 统一页头，不渲染英文副标题）、`articles/ArticleRow`（支持 `showStatus`）、`articles/ArticleListSkeleton`（含 `ArticleDetailSkeleton`）、`home/HomeStageVideo`。
- 路由（`client/src/app.tsx`）：`/`、`/articles`、`/articles/:id`、`/subjournals`、`/subjournals/:id`、`/leaderboard`、`/activities`、`/about`、`/users/:id`、`/login`、`/register`、`/write`、`/write/:id`、`/mine`、`/pen-names`、`/account`、`/admin`、`*`。除首页外全部懒加载，每个页面目录 `index.ts` 转发 default export。
- 数据用 `@tanstack/react-query`；写操作 `useMutation` 必须 `retry: false`；异步区块 loading 用同构 `Skeleton`；错误用 `getApiErrorMessage` + 重试按钮；空列表给体面空状态。

## 设计规范

### 主题系统（默认主题 / 冬季飘雪主题）
- 默认主题（`data-theme="default"`）保持原样：白底 `#FFFFFF`、黑字、`#6F6F6F` 灰、Instrument Serif + Inter；主题变量定义在 `client/src/tailwind-theme.css` 的 `:root`。
- 冬季飘雪主题（`data-theme="winter"`）在 `client/src/styles/theme.css` 覆盖语义变量：冰白背景 `hsl(210 38% 96%)`、冷调深色前景 `hsl(215 38% 15%)`、深海军蓝主色 `hsl(215 45% 24%)`、冷灰描边 `hsl(214 25% 82%)`；同时用 `[data-theme='winter']` 作用域把页面里既有的 `text-black` / `text-[#6F6F6F]` / `bg-white` / `bg-black` / `border-black/*` 等字面类映射到冷色变量，保证全站页面、弹层、后台一致跟随。字号、间距、字体、圆角、布局不变，不引入花哨配色/图标/贴纸。
- 冬季飘雪由全局 `SnowLayer` 绘制：细雪粒、数量按视口与路径密度计算（首页 1、内页 0.65-0.75、阅读长文/写作/后台 0.4-0.45），固定全屏 `pointer-events-none z-30`；导航 `z-[45]`、页脚、内页主内容 `z-40` 位于雪层之上，弹层 `z-50` 位于雪层之上，不遮挡文字、按钮、输入框与页脚致谢行，不影响任何点击命中。
- 主题持久化：未登录写 `localStorage`；登录后使用账号 `app_user.theme`（登录/刷新时同步，切换时 `PATCH /api/auth/theme`）。`prefers-reduced-motion: reduce` 下不跑飘雪动画，只绘制静态雪花帧（或主题仍生效），焦点样式保持清晰。

### 视觉方向：黑白编辑排版（中英双语）
- 字体：英文标题、刊名、引言用 Instrument Serif（regular + italic，自托管 WOFF2）；英文正文、导航、按钮、表单、数字用 Inter（400/500）。中文标题、刊头使用马善政毛笔楷书（Ma Shan Zheng，SIL OFL 1.1），保留书法体；92 个 unicode-range WOFF2 分片自托管于 `client/src/assets/fonts/ma-shan-zheng/`，由 `client/src/styles/xingkai-font.css` 按需加载，`font-display: swap` 不阻塞首屏。`@font-face` 的 `unicode-range` 必须按对应 WOFF2 的实际 `cmap` 生成，不能声明字体里不存在的字符（例如 `¹²³` 上标）；`--font-serif` 回退链在书法体之前放入 `'Segoe UI', 'Arial', 'Helvetica', 'Noto Sans', 'DejaVu Sans'`，避免标题中的上标/下标落到显示空白的系统字体，之后才是 `'STXingkai', 'Xingkai SC', 'Xingkai', '行楷', 'KaiTi', 'Kaiti SC', 'STKaiti', 'KaiTi_GB2312'`。界面/导航/表单/元信息中的中文使用系统无衬线（`--font-sans`：Noto Sans SC / Source Han Sans SC / PingFang SC / Microsoft YaHei / sans-serif），不再使用书法体；文章正文 `.article-prose` 使用 `--font-body`（'Inter', 'Noto Serif SC', 'Noto Serif CJK SC', 'Source Han Serif SC', 'Source Han Serif CN', '思源宋体', 'Songti SC', 'STSong', 'SimSun', serif 回退链），18px、行高 1.95、移动端行高 1.9、段间距 1.4em。全站最小字号 12px（后台 `.admin-shell` 的 `text-xs` 13px）。所有 `h1–h4` 与 `.font-display` 加 `text-wrap: balance`；移动端 `h1.font-display` 字号 `clamp(1.75rem, 8vw, 2rem)`、`h2.font-display.text-3xl` 26px，`.editorial-page` 两侧留白收紧到 0.75rem，避免标题孤字。
- 双语排版：英文辅助标签只保留在栏目标题上方的 `.eyebrow` 装饰（如 `ARTICLES`，12px、字距 0.12em、灰色）+ 中文标题；导航、按钮、表单、空态、页脚、后台标题与文章/榜单/个人主页元信息全部纯中文，`.en-label` / `.en-label-inline` 全局 `display: none`，不再输出英文小字。仅保留英文主标语与 `ny-hero-quote` 作为主视觉文案；封面顶部标签、刊头英文小字与 About 英文副标题均改为中文。
- 配色：背景 `#FFFFFF`；标题/刊头/按钮/正文 `#000000`（`text-foreground` / `text-black`）；描述与菜单项 `#6F6F6F`（`text-[#6F6F6F]` / `text-muted-foreground`）；按钮文字 `#FFFFFF`；分割线 `border-black/10`。禁止彩色底块、卡片堆砌、重阴影、圆角胶囊彩底标签；子刊主题色只用于 8px 小圆点或细线。
- 页面容器 `mx-auto max-w-5xl px-6 py-12 sm:px-8 sm:py-16`（详情阅读 `max-w-3xl` 内文 `max-w-[720px]`）；列表行 `border-b border-black/10 py-6/7 hover:bg-black/[0.02]` + `font-display text-2xl sm:text-3xl` 标题 + 灰色元信息。
- 主按钮：`rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]`；Hero 主 CTA `px-14 py-5 text-base`。次按钮：文字链接或细边框 `rounded-full border border-black/15`。输入框/弹窗 `rounded-lg`，无阴影。
- 数字日期 `.tnum`；图标 lucide-react 线宽 1.5，纯图标按钮必须有 `aria-label`；弹层用 shadcn Dialog / AlertDialog（自带 Esc 关闭与焦点管理）；全局 `:focus-visible` 黑色 outline。
- 状态文案：待审核 / 已通过 / 已驳回 / 已封禁（`USER_STATUS_LABELS`、`CONTENT_STATUS_LABELS`、`ACCOUNT_TYPE_LABELS`、`ACTIVITY_STATUS_LABELS`、`LEADERBOARD_RANGE_LABELS`）。
- 弹层过渡：shadcn Dialog / AlertDialog 统一使用透明度 + 轻微上移（`slide-in-from-bottom-2`）进出场，关闭时焦点返回触发元素。
- 动效规范：首屏标题词级错峰上浮（斜体词再延迟 95ms），描述 / 按钮保留 0.2s / 0.4s；导航滚动后切换半透明毛玻璃吸顶（`z-[45]`、背景 94% 不透明度 + blur 20px），菜单项 hover 下划线从左展开；文章 / 子刊 / 榜单行通过 `Reveal`（IntersectionObserver，只播一次）错峰淡入上浮；卡片 hover 轻微上浮 `-2px` 并加深边框，不做重阴影；榜单积分与首页榜单积分用 `CountUp` 从 0 滚动计数；点赞爱心有短脉冲，主题切换按钮有缩放与图标轻旋转。`prefers-reduced-motion: reduce` 下禁用轮播推拉、词级入场、滚动进场、计数与脉冲，只保留一张静态校园图。

### 首页（/）
- 首屏背景：`CampusHeroBackdrop` 读取 `settings.backgroundImages`（后台启用的上传图，按 sortOrder），没有启用图时回退三张本地校园图（`client/src/assets/campus/campus-1/2/3.webp`）；每张 8s 切换、1.8s 交叉淡入淡出、首尾循环，Ken Burns 26-28s 位移缩放，默认主题 `saturate(0.48) contrast(0.84) brightness(1.07)`，冬季主题叠加冷调滤镜 `hue-rotate(8deg)`；渐变兜底与失败占位不阻塞首屏。上覆顶部 / 底部渐变遮罩与居中径向柔光。
- 后台「站点设置 → 首屏背景图」`BackgroundImagesPanel`：`dataloom.storage.uploadFile` 真上传 JPG/PNG/WebP（单张 ≤5MB，多选、串行队列 200ms 间隔），逐张写记录；支持缩略图、拖拽/上下按钮排序、启用停用、单张删除与恢复默认（同时清理存储文件），上传中显示进度，格式/大小/存储错误明确提示。
- Hero 容器 `relative flex min-h-screen w-full flex-col overflow-x-clip bg-background`；主内容 `relative z-40` 居中，`min-h-[calc(100svh-84px)]`，矮屏自然撑开不裁切；图片层 `absolute inset-x-0 top-0 h-[100svh] z-0`。
- 导航 `SiteHeader` 吸顶 `sticky top-0 z-[45]`：页首透明（内页为 `--background`），滚动超过 16px 后切半透明毛玻璃并显示细底边；左刊头 `font-display text-3xl tracking-tight`（中文站名来自设置），不再显示 `STUDENT JOURNAL` / `WEEKLY` 英文小字；首页与内页导航、主题切换、移动菜单、开始投稿按钮、联系弹层与页脚均纯中文。
- Hero 居中：主标语上方保留中文眉题「厦门第一中学 · 学生文学刊物」（12px）；主文案 `Let every voice be heard, for free expression is the heart of freedom.`（Instrument Serif italic、normal、行高 1.04、字距 -0.018em；桌面三行 `Let every voice / be heard, for free expression / is the heart of freedom.`，窄屏三行 `Let every voice be heard, / for free expression / is the heart of freedom.`；桌面 `clamp(72px,6.4vw,96px)`，移动 `clamp(32px,8.6vw,44px)`；整句 #000，#6F6F6F 强调 `free expression` 与 `freedom.`）。词级错峰 0.8s ease-out 上浮、行间隔 120ms。句子下方仅保留主按钮「开始投稿」（`mt-14 sm:mt-16 md:mt-20`），不显示 `Start writing` 英文小字。
- Hero 下方白底区块（`max-w-5xl`）：公告（active，置顶优先，无则不显示）、最新文章（5 篇，空态引导投稿）、子刊入口、榜单入口（前 5，积分滚动计数）、活动入口（进行中，链到 `/activities`）；文章 / 子刊 / 榜单 / 活动条目均用 `Reveal` 滚动错峰进场。
- 页脚 `SiteFooter`：`{siteName} · 学生文学刊物 · 致谢 2027 届全体三班同学`，纯中文，`py-5 text-xs text-black/60`，不被固定层遮挡。

### 其余页面视觉
- 列表/表单/详情均沿用黑白灰 + 大号衬线标题 + 宽松留白；阅读页正文 `.article-prose`；个人主页 `/users/:id` 展示昵称、邮箱、全部笔名及各自已通过文章、担任主编的子刊。
- 子刊详情页与关于页顶部用 `CampusAmbient` 叠同组校园图（`opacity 0.24`、去饱和、底部向背景渐变）作为淡氛围底图，正文与标题置于其上不受影响；其余页面不铺底图。
- 文章列表行（`ArticleRow`）、子刊列表卡片、榜单行统一 `Reveal` 错峰进场 + `lift-card` hover 轻微上浮，行内标题 hover 仍保持透明度变化；榜单积分用 `CountUp` 滚动计数。
- 管理员控制台 `/admin`：仅 `user.role === 'admin'` 或持有有限管理员权限的用户；超管标签页（概览/注册审核/文章审核/子刊管理/评论管理/用户管理/权限总览/审计记录/邀请码/公告/活动/站点设置）；有限管理员只看到被授权的审核标签（注册审核/文章审核/子刊审核/评论管理）且默认进入第一个可用标签；非授权显示明确无权限面板。`PermissionsPanel` 展示权限总览并提供授予/调整/收回；`PermissionGrantDialog` 支持从用户列表选人或对指定用户勾选四项权限（管理员账号不可分配）；`UsersPanel` 行内提供授予/调整/收回入口并展示其有限管理员权限；`AuditLogsPanel` 展示审计列表；`RegistrationsPanel` 支持待审核/已通过/已驳回/全部筛选并通过 `GET /api/admin/registrations` 拉取；`SubjournalsPanel` 对有限管理员隐藏编辑/启停/删除按钮；审核结果卡片展示「审核人 + 时间」。

### 配图清单
- 首页首屏轮播：`client/src/assets/campus/campus-1.webp`（清晨红砖教学楼与棕榈）、`campus-2.webp`（黄昏操场跑道）、`campus-3.webp`（红砖拱廊中庭）；用户提供原图压缩，不替换为其他图片。
- 子刊详情 / 关于页淡氛围底图：复用上述素材（子刊详情用 `campus-3.webp`，关于页用 `campus-1.webp`）。
- 文章/子刊封面仍为可选图片链接，无默认配图。
