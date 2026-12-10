---
title: "读 Anthropic：Agent 记忆的四层结构与 Dreaming"
published: 2026-12-09
tags: ["Agent", "Memory", "Claude", "阅读笔记"]
description: "沿着 Anthropic 的四层记忆架构，看 Claude 如何记录经验、验证猜想，以及在会话之间纠错、建设 Wiki 和准备启动上下文。"
draft: false
---

一个会话结束后，Claude 怎样把刚学到的东西留给下一次会话？以数据库问答为例，答错一次可以留下一条猜想，但下次会话得找到它、验证它，才有机会把这次失败变成一条有依据的规则。[Anthropic 原文 · The components of agent memory](https://www.anthropic.com/research/components-of-agent-memory)

## 一、Agent 记忆的四层结构

Anthropic 在这篇文章里把 **Agent 记忆（agent memory）** 定义为 Claude 从任务和用户交互中获得、保存下来、可在后续会话中读取的知识。这里的范围是跨会话保留的外部信息。模型权重更新、单次对话里的上下文学习，以及为了继续同一段工作而用摘要替换旧消息的会话压缩（compaction），各有自己的机制。

![Anthropic 的 Agent 记忆架构，从下到上是会话记录、记忆笔记、记忆表示和注入上下文](./anthropic-memory-overview.webp)

*原文图 1 · 从左侧的当前会话（Session）读到右侧的下一次会话（Next session）。中间四层是跨会话保留的信息，Dreaming 区域里的箭头表示后台整理时信息可以怎样流动。下文的图 2、6、9、13 沿用这张底图，分别高亮写笔记、校对笔记、组织知识和注入上下文的路径。[Anthropic](https://www.anthropic.com/research/components-of-agent-memory)*

| 层级 | 保存什么 | 什么时候用 |
| --- | --- | --- |
| 会话记录（transcripts） | 对话、操作和工具返回等原始经过 | 需要重查当时的细节或核对笔记时 |
| 记忆笔记（memory notes） | Agent 挑出来的观察、猜想或已核实的规则 | 相似任务需要借用之前的经验时 |
| 记忆表示（memory representations） | 有组织的知识，例如按主题汇总、通过链接串起来的 Wiki | 需要沿一个主题找到分散的笔记或来源时 |
| 注入上下文（injected context） | 运行框架在会话启动时直接载入的少量内容，例如索引 | 新会话一开始，无需 Agent 主动搜索 |

比如，工具返回的查询结果留在会话记录里。从一个错题里推断出的查询规则可以写成笔记。几道题积累的笔记可以汇入同一主题的 Wiki 页。如果某个索引每次开工都用得上，运行框架可以在启动时载入它。图里的箭头表示可能的整理路径，一条信息可以直接从记录里找到，也可以经整理进入更上层。

**Dreaming** 是会话之间的后台整理过程。它可以回查原始记录、修订旧笔记、构建 Wiki，也可以决定什么值得在下一次会话开始时自动加载。下面先看笔记怎么在做任务时产生，再沿图 1 看后台整理做了什么。

## 二、会话中写笔记：一次失败怎样变成一条规则

![当前会话直接写入四层架构中的记忆笔记层](./anthropic-session-notes.webp)

*原文图 2 · 看左侧从 Session 指向 Memory notes 的箭头。Claude 在任务进行中选出值得留存的观察，直接写成笔记。[Anthropic](https://www.anthropic.com/research/components-of-agent-memory)*

写下一条规则，有时是在预测这个模式还会出现。难点在于，Claude 写的时候还不知道下次会遇到什么，也未必知道自己现在的解释是否正确。

Anthropic 用 CL-Bench 1.0 的数据库问答观察这个过程。每道题都开一个新会话。Claude 查库作答，随后拿到正确答案，并有机会写笔记。会话之间保留的是同一个可读取的记忆目录。第 N 题留下一条关于错因的猜想，第 N+1 题就有机会读到它，在查询数据时验证，再把证据和适用条件写回去。原文报告了这些笔记行为，对每条猜想具体在哪一题得到验证没有逐一交代。这套实验的闭环由答题反馈和跨会话读写支撑。

![CL-Bench 数据库问答中各模型的无记忆和有记忆成绩，以及 30 道题的累计平均成绩](./cl-bench-memory.webp)

*原文图 3 · 左侧柱图适合对比同一个模型有无记忆时的平均得分，右侧曲线显示做完前若干道题时的累计平均得分。[Anthropic](https://www.anthropic.com/research/components-of-agent-memory)*

图 3 里，Sonnet 4.6 的平均得分从 0.330 到 0.364，Opus 5 从 0.564 到 0.828。翻看笔记，Anthropic 发现 Sonnet 4.6 留下了不少尚未检验的猜想，Opus 4.7 开始标出哪些事实已核实，Opus 5 则在多数条目里留下规则及其依据，还记录先前答案和踩过的坑。**有个地方能写笔记，只是提供了跨会话学习的条件。** 模型还要读回来、验证并更新，才能让经验继续发挥作用。

### 1. 哪些信息值得写

在《宝可梦 红》的两次运行里，Sonnet 3.7 大量保存战斗、物品和遇到的人。接近第 10,000 步时，它开了第四个汇总目录，随后花了 17 步新建 6 个文件、删除 9 个文件，游戏一步也没推进。游戏里的钱有多少、角色现在在哪，每一步都能从画面查到，另写一份还容易过时。Fable 5 把笔记主要留给路线、打法和自己的计划，用顶层 `global.md` 记录目标和推进安排。

![Sonnet 3.7 和 Fable 5 的宝可梦记忆目录树图](./pokemon-memory-treemap.png)

*原文图 4 · 两张树图使用相同尺度，面积代表字符数。Sonnet 3.7 有 413 个文件、约 98 万字符，Fable 5 有 10 个文件、约 4.3 万字符。[Anthropic](https://www.anthropic.com/research/components-of-agent-memory)*

两次运行用了不同模型，最终分别拿到 1 个和 4 个徽章。这组对比展示了两种记录策略，文件数量对游戏成绩的独立影响并未测量。

### 2. 提示词能补上什么

Sonnet 4.6 经常跳过已有笔记，也没去验证自己留下的猜想。Anthropic 提醒它答题前先读记忆、明确检验猜想，平均得分从 0.364 升到 0.641。与此同时，把记录范围限制为「只记失败」，会削弱 Opus 5 和 Opus 4.7 原本从记忆获得的收益。

![图左是 Sonnet 4.6 的得分，图右是限定只记失败后记忆增益的变化](./steering-sonnet46.png)

*原文图 5 · 左图比较 Sonnet 4.6 的三种条件：无记忆、有记忆、有记忆并提供引导。右图的负值表示加上「只记失败」后，记忆带来的得分增益缩小。[Anthropic](https://www.anthropic.com/research/components-of-agent-memory)*

这两项测试改的是不同的东西。前者提醒模型执行常被跳过的读写步骤，后者限制模型可以保存的内容。是否需要更具体的指令，要看模型在任务里究竟漏掉了什么。

## 三、会话之间做 Dreaming：把整理工作移到后台

当场写笔记，能趁细节还清楚时留下观察，后续会话也能很快用上。代价是它会分走主任务的注意力。Sonnet 3.7 那 17 步展示了这种开销如何挤占实际行动。把校对、合并和索引留到后台，主任务可以先往下走，但整理产物可能赶不上下一轮会话。回到图 1，后台整理主要有以下几种用途。

### 1. 从会话记录回查笔记

![Dreaming 从底层会话记录回查并修正记忆笔记](./anthropic-dreaming-correction.webp)

*原文图 6 · 看 Dreaming 区域内从 Transcripts 向上指到 Memory notes 的箭头。整理时可以回到原始会话，核对笔记里已经写下的判断。[Anthropic](https://www.anthropic.com/research/components-of-agent-memory)*

Claude 在《宝可梦 红》里把宝可梦中心错记在月见山东边，以为自己已经穿过山洞。它实际上还在西边入口附近。错误的笔记影响了后续导航，它走下单向台阶，掉回了来时的路线。Dreaming 对照原始会话记录发现了方位错误，并重写了那条笔记。

![月见山地图：使用原始笔记时走向台阶，使用修正笔记时回到山洞入口](./pokemon-dreaming-fix.png)

*原文图 7 · 左侧是错误笔记引导的路线，右侧是修正笔记引导的路线。[Anthropic](https://www.anthropic.com/research/components-of-agent-memory)*

![三种记忆条件下走向华蓝市的进度](./pokemon-cerulean-progress.png)

*原文图 8 · 横轴是累计行动次数。修正笔记的运行在第 1,935 次行动到达华蓝市，原始笔记和无记忆的运行都没到达。[Anthropic](https://www.anthropic.com/research/components-of-agent-memory)*

### 2. 用 Wiki 组织跨文档知识

原文所说的 Wiki 是 Claude 自己写和维护的一组主题页。每页汇集关于某个主题的信息，并链接到相关笔记或来源。这样，后续会话可以先找到相关主题，再沿链接定位原始材料。

![会话记录和记忆笔记在 Dreaming 中汇入记忆表示层](./anthropic-memory-representations.webp)

*原文图 9 · 两条高亮箭头分别从会话记录和记忆笔记指向记忆表示层。整理时可以把原始记录与已有笔记一起纳入 Wiki 等表示。[Anthropic](https://www.anthropic.com/research/components-of-agent-memory)*

在 Stainless 的内部文档实验里，Opus 5 在多个会话中逐步建设 Wiki，实验用 25 道题检查覆盖情况。随着 Wiki 从 2 个整理会话发展到 128 个，仅使用 Wiki 的得分从 13% 升到 48%。Wiki 与搜索结合时从 54% 升到 61%，只用搜索是 53%。

![Stainless 实验中 Wiki 链接网络和三种检索条件的得分](./stainless-wiki-results.webp)

*原文图 10 · 中间三条曲线比较仅用 Wiki、仅用搜索和两者结合，纵轴是满足的评分标准比例。左右的网络图展示整理 2 次与 128 次后的 Wiki，每个点是一页，连线代表页面之间的链接。[Anthropic](https://www.anthropic.com/research/components-of-agent-memory)*

另一项并购实验进一步解释了收益从哪里来。在需要跨文档找信息、做判断或计算的题目上，查阅 Wiki 的得分为 87%，只用搜索为 73%。另一项法律简报任务的多数评分点可在单份文件里查到，Wiki 的收益不明显。

![两个任务的评分点与来源文件之间的连线](./wiki-benefit-criteria.png)

*原文图 11 · 每个面板左列是评分点，右列是来源文件。看同一个评分点连到几份文件，就能区分跨文档综合与单文档查找。[Anthropic](https://www.anthropic.com/research/components-of-agent-memory)*

组织知识本身也有成本。在另一项 LAB 任务中，Claude 把 10 份文档扩成了 68 页 Wiki，整理后的文本反而比来源多了约四分之三。对这种产物，还需要看它为后续查找和综合省下了多少工作。

![10 份原始文档共 115 KB，构建的 Wiki 有 68 页、255 条链接，共 203 KB](./anthropic-wiki-size.webp)

*原文图 12 · 左侧是 115 KB 的原始材料，右侧是 203 KB 的 Wiki，约为原文档体积的 1.77 倍。[Anthropic](https://www.anthropic.com/research/components-of-agent-memory)*

### 3. 把少量信息放到启动上下文

有些信息一开工就需要，运行框架可以把它们直接载入会话。每次自动载入都会占用上下文，错误也会随之反复出现，因此 Anthropic 建议顶层保持简短，把细节留在下层并提供链接。

![记忆架构顶层的注入上下文直接进入下一次会话](./anthropic-injected-context.webp)

*原文图 13 · 顺着顶层右侧的箭头看，注入上下文会直接进入下一次会话。底下的记录、笔记和 Wiki 仍可按需查阅。[Anthropic](https://www.anthropic.com/research/components-of-agent-memory)*

### 4. 整理时要知道任务依赖什么

在 Harvey LAB 的一项收购模拟中，法律简报要准确描述合同条款。最初多个 Agent 同时修改同一张表，一些条款被概括得不准确，还有一些在保存时被覆盖。Anthropic 根据失败调整指令，让每个 Agent 负责一份合同、各写一页，并逐字保留有关条款。用新版 Wiki 生成简报后，满足的评分点从 41/57 升到 57/57。

![合同 Wiki 初版共写一页，调整后每个 Agent 负责一份合同](./lab-shared-page-vs-owner.png)

*原文图 14 · 左侧是共写一张表，右侧是每份合同独立成页并保留原文。图中数字是两次跑出来的事实保留情况。[Anthropic](https://www.anthropic.com/research/components-of-agent-memory)*

我的读法是，这次结果说明新指令修复了这批合同上观察到的问题。调整指令和重新评分都用了同一批材料，且同时改了写入方式和摘录方式。换一批合同能否复现、两项改动各贡献多少，还要单独验证。

### 5. 补上单次会话留下的缺口

不同会话生成的页面合到一起时，有些链接会指向没建成的页面。一轮后续 Dreaming 可以扫描整套 Wiki，检查链接指向和页面之间的关系。

![第二轮 Dreaming 前后，九条指向缺失页面的链接被重定向到现有页面](./anthropic-wiki-link-repair.webp)

*原文图 15 · 左侧有 9 条链接指向缺失的托管协议页面。右侧把它们改指向描述同一份协议的现有页面，并新增了包括索引在内的 3 页。[Anthropic](https://www.anthropic.com/research/components-of-agent-memory)*

## 四、哪些记忆值得反复检查

当场记录与后台整理的取舍，取决于信息多快要用到，以及中断主任务的代价。留下笔记之后，还有另一个问题：它会不会过时，多久值得查一次？Anthropic 提出，可以优先审查容易变化或经常被读取的内容。原始记录提供了回查入口，但检查笔记、维护 Wiki 都需要算力。原文留下的设计问题是，哪些记录能在未来省下足够多的工作，值得现在写下来、以后继续维护。[Anthropic](https://www.anthropic.com/research/components-of-agent-memory)
