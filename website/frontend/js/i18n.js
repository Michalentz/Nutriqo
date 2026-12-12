/* Nutriqo v5.0 — interface text in English and Simplified Chinese. */
(function (root) {
  "use strict";
  const T = {
    // navigation & chrome
    "nav.overview": ["Overview", "概览"],

    "nav.library": ["Food Library", "食品目录"],
    "nav.lab": ["Optimization Lab", "优化实验室"],
    "nav.menu": ["Menu", "菜单"],
    "nav.close": ["Close", "关闭"],
    "lang.label": ["Language", "语言"],
    "solver.checking": ["Checking solver…", "正在检测求解器…"],
    "solver.backend": ["Python backend · {s}", "Python 后端 · {s}"],
    "solver.browser": ["Built-in solver", "内置求解器"],
    "skip": ["Skip to content", "跳到正文"],

    // overview
    "ov.eyebrow": ["CUHK-Shenzhen · Campus store basket optimizer", "港中大（深圳）· 校园商店购物篮优化"],
    "ov.h1a": ["Eat smarter.", "吃得更聪明，"],
    "ov.h1b": ["Spend better.", "花得更明白。"],

    "ov.how": ["How it works", "了解原理"],
    "ov.scroll": ["Scroll", "向下滚动"],
    "ov.ringCenter": ["listings", "条商品"],
    "ov.ringNote": ["Share of catalogue by source", "各来源商品占比"],
    "ov.stat.listings": ["Priced food listings", "有效定价商品"],
    "ov.stat.sources": ["Campus food sources", "校园餐饮来源"],
    "ov.stat.halls": ["Stores & branches", "门店与分店"],
    "ov.stat.opt": ["Ready for optimization", "可参与优化"],
    "ov.q.label": ["The question", "核心问题"],

    "ov.q.sub": ["Nutriqo turns that everyday question into a mixed-integer linear program and solves it, instead of asking you to compare hundreds of menus by hand.", "Nutriqo 把这个日常问题转化为混合整数线性规划并求解，而不是让你手动比较数百份菜单。"],
    "ov.src.label": ["Three stores, one catalogue", "三家商店，一个目录"],
    "ov.src.title": ["Every listing on campus, in one place.", "校园里的每一款餐食，汇于一处。"],
    "ov.src.listings": ["listings", "条商品"],
    "ov.src.ready": ["optimizer-ready", "可优化"],
    "ov.src.T": ["Tmall Campus supermarket and its tea counter: snacks, drinks, fresh fruit and quick meals.", "天猫校园超市及其茶饮档口：零食、饮料、鲜果和速食。"],
    "ov.src.L": ["The Lawson convenience store at CUHK-Shenzhen: rice balls, sandwiches, oden, noodles and drinks.", "港中大（深圳）罗森便利店：饭团、三明治、关东煮、面食和饮品。"],
    "ov.src.M": ["FamilyMart catalogue recorded from the 中粮祥云一店 Mini Program store. Campus stock is not verified.", "全家目录取自小程序「中粮祥云一店」，校内实际库存未经核实。"],
    "ov.how.label": ["How it works", "运作方式"],
    "ov.how.title": ["From preferences to a proven answer.", "从偏好，到可验证的答案。"],
    "ov.how.1t": ["Filter", "筛选"],

    "ov.how.2t": ["Model", "建模"],

    "ov.how.3t": ["Solve", "求解"],

    "ov.how.4t": ["Verify", "验证"],

    "ov.ben.label": ["Why Nutriqo", "为什么选择 Nutriqo"],
    "ov.ben.title": ["Built for everyday students, rigorous enough for a seminar.", "为日常学生而做，也经得起课堂推敲。"],

    "ov.ben.3t": ["Nutritional awareness", "营养意识"],
    "ov.ben.4t": ["Three campus stores", "三家校园商店"], "ov.ben.4d": ["Tmall Campus, Lawson and FamilyMart in one searchable library.", "天猫校园、罗森和全家，一个目录全部可搜。"],
    "ov.ben.5t": ["Transparent maths", "透明的数学"],
    "ov.ben.6t": ["Bilingual", "双语界面"], "ov.ben.6d": ["Switch between English and 简体中文 at any time.", "随时在英文与简体中文之间切换。"],
    "ov.data.label": ["Data honesty", "数据诚信"],
    "ov.data.title": ["We show you how sure we are.", "我们会告诉你数据有多可靠。"],
    "ov.data.sub": ["Most nutrition values are estimates from product photos, names and typical labels. Each one carries a badge so you can judge it yourself.", "大多数营养数据是根据商品照片、名称和常见标签估算的。每条数据都带有标签，方便你自行判断。"],
    "ov.data.removed": ["Removed before import", "导入前已剔除"],
    "ov.data.ex.non-food": ["Non-food items", "非食品"],
    "ov.data.ex.alcoholic / alcohol-flavoured / alcohol-containing": ["Alcoholic or alcohol-flavoured", "含酒精或酒味食品"],
    "ov.data.ex.missing / zero / invalid price": ["Missing or invalid price", "价格缺失或无效"],
    "ov.data.ex.duplicate within the same store/stall": ["Duplicates in the same store", "同店重复商品"],


    "footer.data": ["Data: supplied Tmall Campus, Lawson and FamilyMart workbooks.", "数据：提供的天猫校园、罗森和全家表格。"],

    // builder



    "b.refine": ["Refine", "细分"], "b.selectAll": ["All", "全选"], "b.selectNone": ["None", "全不选"],









    "b.conf.low": ["Any", "不限"], "b.conf.medium": ["Medium or high", "中及以上"], "b.conf.high": ["High only", "仅高"],

    "b.products": ["Products", "商品"],
    "b.productsD": ["Search in English or Chinese. Mark foods as Must, Prefer or Exclude.", "支持中英文搜索。可将食物标为必选、偏好或排除。"],
    "b.search": ["Search products, stores, categories…", "搜索商品、门店、分类…"],
    "b.sort": ["Sort", "排序"], "sort.relevance": ["Relevance", "相关度"], "sort.price": ["Lowest price", "价格最低"], "sort.priceDesc": ["Highest price", "价格最高"],
    "sort.protein": ["Highest protein", "蛋白质最高"], "sort.kcal": ["Lowest calories", "热量最低"], "sort.kcalDesc": ["Highest calories", "热量最高"], "sort.value": ["Protein per ¥", "每元蛋白质"],
    "b.must": ["Must", "必选"], "b.prefer": ["Prefer", "偏好"], "b.exclude": ["Exclude", "排除"],
    "b.pinned": ["Your picks", "你的选择"], "b.clearPins": ["Clear all", "全部清除"],
    "b.showMore": ["Show more", "显示更多"],
    "b.matching": ["{n} matching products", "{n} 件匹配商品"],
    "b.eligible": ["{n} candidates", "{n} 个候选"],

    "b.fixErrors": ["Fix the highlighted settings first", "请先修正标出的设置"],
    "b.notOpt": ["Not in optimizer", "不参与优化"],

    // results


    "r.qty": ["× {n}", "× {n}"],

    "r.fee": ["Takeaway fee", "打包费"], "r.feeD": ["{n} canteen stall order(s) × ¥1", "{n} 个食堂档口订单 × ¥1"],
    "r.total": ["Total cost", "总价"],
    "r.nutrition": ["Nutrition summary", "营养汇总"],
    "r.kcal": ["Energy", "能量"], "r.protein": ["Protein", "蛋白质"], "r.fat": ["Fat", "脂肪"], "r.carb": ["Carbohydrates", "碳水化合物"],
    "r.sodium": ["Sodium", "钠"], "r.fiber": ["Fibre", "膳食纤维"], "r.sugar": ["Sugar", "糖"],
    "r.partial": ["partial: {n} item(s) without data", "不完整：{n} 件缺少数据"],
    "r.checks": ["Constraint verification", "约束验证"],
    "r.ok": ["Satisfied", "满足"], "r.fail": ["Violated", "未满足"],

"chk.must": ["Must-include items", "必选商品"], "chk.exclude": ["Excluded items", "排除商品"],
    "r.why": ["Why this combination?", "为什么是这个组合？"],
    "r.solver": ["Solver", "求解器"],
    "r.toLab": ["See the maths in the Lab", "在实验室查看数学过程"],
    "r.again": ["Adjust and run again", "调整后重新运行"],
    "r.disclaimer": ["Estimates are approximate. This is a planning aid, not clinical or medical dietary advice.", "数据为估算值。本工具仅用于规划，不构成临床或医疗营养建议。"],

    "r.relax.budget": ["Raise the budget", "提高预算"],
"r.relax.must": ["Remove must-include items", "取消必选商品"],
    "r.relaxYes": ["would make it feasible", "即可找到可行方案"], "r.relaxNo": ["alone would not help", "单独调整无效"],
    "r.verifyFail": ["The solver's answer failed verification, so it is not shown.", "求解结果未通过验证，因此不予展示。"],

    "r.why.save": ["Under Save Money, cost carries the most weight, so this is the cheapest basket the solver found that still meets every hard limit.", "在“省钱”偏好下，费用权重最高，这是满足全部硬约束的最低价组合。"],



    "r.why.conf": ["{n} of the chosen items use estimated nutrition data.", "所选商品中有 {n} 件使用估算营养数据。"],

    // solver status
    "st.optimal": ["Optimal (proven)", "最优（已证明）"],
    "st.optimal_short": ["Best basket found", "已找到最佳购物篮"],
    "st.feasible": ["Best basket found", "已找到最佳购物篮"],
    "st.infeasible": ["Infeasible (proven)", "无可行解（已证明）"],
    "st.time_limit": ["Stopped at time limit", "达到时间上限"],
    "st.error": ["Solver error", "求解器错误"],
    "si.solver": ["Solver", "求解器"], "si.status": ["Status", "状态"], "si.time": ["Computation time", "计算时间"], "si.obj": ["Objective value", "目标函数值"],
    "si.bound": ["Best bound", "最优下界"], "si.gap": ["Optimality gap", "最优间隙"], "si.nodes": ["Branch-and-bound nodes", "分支节点数"],
    "si.cands": ["Candidate products", "候选商品数"], "si.size": ["Model size", "模型规模"], "si.sizeV": ["{v} variables · {c} constraints", "{v} 个变量 · {c} 条约束"],
    "si.na": ["not reported", "未报告"],

    "si.coptShort": ["COPT without a licence file solves models up to about 2,000 variables, so this run used a shortlist of {n} candidates. Optimality refers to that shortlist.", "COPT 在无许可证时仅支持约 2,000 个变量，因此本次使用了 {n} 个候选的清单，最优性仅针对该清单。"],
    "si.highsNote": ["COPT is not installed on the server, so HiGHS was used. This is not a COPT result.", "服务器未安装 COPT，因此使用 HiGHS 求解，并非 COPT 结果。"],
    "si.coptFull": ["Solved by COPT over all {n} eligible candidates.", "COPT 已在全部 {n} 个合格候选上求解。"],

    // errors
    "err.budget_range": ["Budget must be between ¥1 and ¥2,000.", "预算须在 ¥1 至 ¥2,000 之间。"],



    "err.must_and_exclude": ["A product cannot be both Must and Exclude.", "同一商品不能既必选又排除。"],

    "err.no_sources": ["Select at least one food source.", "请至少选择一个餐饮来源。"],
    "err.must_unavailable": ["A must-include product is outside your current shops, filters or budget: {names}.", "以下必选商品不在当前店铺、筛选或预算范围内：{names}。"],
    "err.verification_failed": ["The solver's answer failed verification, so it is not shown.", "求解结果未通过验证，因此不予展示。"],
    "err.no_solver": ["No solver is available on the server.", "服务器上没有可用的求解器。"],
    "err.generic": ["Something went wrong. Please try again.", "出现错误，请重试。"],
    "err.backend": ["The Python backend did not respond, so the browser solver was used instead.", "Python 后端无响应，已改用浏览器求解器。"],

    // library
    "l.eyebrow": ["Food Library", "食品目录"],
    "l.title": ["Everything on the menu.", "菜单上的一切。"],
    "l.sub": ["Browse every priced listing without running the optimizer. Tap a card to see where its numbers come from.", "无需运行优化即可浏览全部定价商品。点击卡片查看数据来源。"],
    "l.all": ["All sources", "全部来源"],
    "l.optOnly": ["Optimizer-ready only", "仅显示可优化"],
    "l.count": ["{n} of {t} products", "{n} / {t} 件商品"],
    "l.empty": ["No products match. Try a different search or fewer filters.", "没有匹配的商品，请换个搜索词或减少筛选。"],
    "l.type": ["Food type", "食物类型"], "l.conf": ["Confidence", "可信度"],

    // product
    "pr.kcal": ["kcal", "千卡"], "pr.p": ["P", "蛋"], "pr.f": ["F", "脂"], "pr.c": ["C", "碳"],
    "pr.protein": ["Protein", "蛋白质"], "pr.fat": ["Fat", "脂肪"], "pr.carb": ["Carbs", "碳水"],
    "pr.per100": ["per 100 g/ml", "每 100 克/毫升"],
    "pr.serving": ["Serving", "份量"], "pr.source": ["Source", "来源"], "pr.branch": ["Branch / hall", "门店 / 餐厅"], "pr.stall": ["Stall / store", "档口 / 店"],
    "pr.section": ["Category", "分类"], "pr.sub": ["Subcategory", "子分类"], "pr.price": ["Price", "价格"], "pr.priceExt": ["External reference price (not a FamilyMart shelf price)", "外部参考价（非全家货架价）"],
    "pr.basis": ["Basis of nutrition data", "营养数据依据"], "pr.note": ["Source note (original language)", "来源备注（原文）"],
    "pr.translation": ["English name", "英文名称"],
    "pr.ts.mt": ["Translated for v4.0, not yet human-reviewed", "v4.0 翻译，尚未人工审核"],
    "pr.ts.src": ["Working translation from the source workbook", "来源表格中的工作译名"],
    "pr.ts.review": ["Source name is garbled; translation is a best guess and needs review", "原名识别有误，译名为推测，需人工审核"],
    "pr.optYes": ["Used by the optimizer", "参与优化"],
    "pr.optNo": ["Excluded from optimization: {r}", "不参与优化：{r}"],
    "pr.ox.missing nutrition values": ["missing nutrition values", "缺少营养数据"],
    "pr.ox.values are per 100 g/ml and the pack size is unknown": ["values are per 100 g/ml and the pack size is unknown", "数据为每 100 克/毫升，且包装规格未知"],
    "pr.ox.cooking ingredient or multi-unit case, not a ready-to-eat serving": ["cooking ingredient or multi-unit case, not a ready-to-eat serving", "烹饪原料或整箱商品，不是即食份量"],
    "pr.check": ["Macros don't add up to the listed energy (>20% apart), so confidence was lowered one level.", "宏量营养素与标注能量相差超过 20%，可信度已下调一级。"],
    "pr.canteen": ["Campus canteen meal", "校园食堂餐"], "pr.addon": ["Add-on: needs a main item from the same stall", "加料：需与同档口主食一起购买"],
    "pr.close": ["Close", "关闭"],
    "badge.verified": ["Verified", "已核实"], "badge.estimated": ["Estimated", "估算值"],
    "conf.high": ["High confidence", "高可信度"], "conf.medium": ["Medium confidence", "中可信度"], "conf.low": ["Low confidence", "低可信度"],
    "conf.short.high": ["High", "高"], "conf.short.medium": ["Medium", "中"], "conf.short.low": ["Low", "低"],
    "ft.meal": ["Meal set", "套餐"], "ft.staple": ["Rice & noodles", "米饭面食"], "ft.dish": ["Dish", "菜品"], "ft.bakery": ["Bread & sandwich", "面包三明治"],
    "ft.snack": ["Snack", "零食小吃"], "ft.dessert": ["Dessert", "甜品"], "ft.dairy": ["Dairy & yogurt", "乳品酸奶"], "ft.coffee_tea": ["Coffee & tea", "咖啡茶饮"],
    "ft.drink": ["Drink", "饮料"], "ft.fruit": ["Fruit", "水果"], "ft.pantry": ["Pantry item", "烹饪原料"],

    // lab
    "lab.eyebrow": ["Optimization Lab", "优化实验室"],
    "lab.title": ["Inside the optimizer.", "走进优化器。"],

    "lab.s1": ["Data filtering", "数据筛选"], "lab.s2": ["Model construction", "模型构建"], "lab.s3": ["Constraints", "约束条件"], "lab.s4": ["Optimization", "优化求解"], "lab.s5": ["Verification", "结果验证"],
    "lab.s1d": ["Products are removed in stages. These counts come from your current settings.", "商品按阶段筛除，以下数字来自你当前的设置。"],
    "lab.f.total": ["All priced listings", "全部定价商品"], "lab.f.optimizable": ["With usable nutrition data", "营养数据可用"], "lab.f.shops": ["In your selected shops", "在所选店铺内"],
    "lab.f.preferences": ["After categories, diet & exclusions", "按品类、饮食与排除项筛选后"], "lab.f.budget": ["Single item within budget", "单品不超预算"], "lab.f.candidates": ["Sent to the solver", "送入求解器"],
    "lab.s2d": ["Mixed-integer linear programming (MILP). Primary solver: COPT (Cardinal Optimizer) through coptpy, using branch-and-cut.", "混合整数线性规划（MILP）。主求解器：COPT（杉数求解器），通过 coptpy 调用，采用分支切割算法。"],
    "lab.vars": ["Decision variables", "决策变量"],






    "lab.c.qty": ["Quantities", "数量"],"lab.c.fee": ["Takeaway fee", "打包费"],
"lab.c.addon": ["Add-ons", "加料"],


    "lab.c.addonD": ["add-on units ≤ 3 × dish units (sets, rice & noodles, dishes) at the same stall", "加料份数 ≤ 同档口主食份数 × 3"],

    "lab.illus": ["Conceptual illustration, not solver output", "概念示意图，并非求解器输出"],
    "lab.st1": ["Relax", "松弛"], "lab.st1d": ["Drop integrality and solve the LP: a lower bound.", "去掉整数要求，解线性规划，得到下界。"],
    "lab.st2": ["Cut", "切割"], "lab.st2d": ["Add valid inequalities that remove fractional points.", "加入有效不等式，剔除分数解。"],
    "lab.st3": ["Branch", "分支"], "lab.st3d": ["Split on a fractional xᵢ: xᵢ ≤ ⌊v⌋ or xᵢ ≥ ⌈v⌉.", "对分数变量分支：xᵢ ≤ ⌊v⌋ 或 xᵢ ≥ ⌈v⌉。"],
    "lab.st4": ["Bound & prune", "定界剪枝"], "lab.st4d": ["Stop exploring branches that cannot beat the incumbent.", "无法超过当前最优解的分支不再探索。"],
    "lab.lastRun": ["Last solver run", "最近一次求解"],

    "lab.s5d": ["Totals are recomputed from the chosen items and checked against every hard constraint.", "根据所选商品重新计算总量，并逐条检查硬约束。"],
    "lab.wi": ["What-if analysis", "情景分析"],
    "lab.wiD": ["Re-solve with one setting changed and compare. Each column is a genuine solver run.", "改变一个设置后重新求解并比较，每一列都是真实的求解结果。"],
    "lab.wiParam": ["Vary", "改变"], "lab.wiValues": ["Values", "取值"], "lab.wiRun": ["Run scenarios", "运行情景"], "lab.wiRunning": ["Solving scenarios…", "正在求解情景…"],
"lab.wi.budget": ["Budget (¥)", "预算（¥）"], "lab.wi.priority": ["Priority", "优化偏好"],
    "lab.wi.scenario": ["Scenario", "情景"], "lab.wi.cost": ["Cost", "花费"], "lab.wi.foods": ["Selected foods", "所选食物"], "lab.wi.infeasible": ["Infeasible", "无可行解"],
    "lab.notes": ["Model notes & assumptions", "模型说明与假设"],




    "pr.hs": ["Health tag", "健康标签"], "pr.hs.1": ["Whole food", "天然食物"], "pr.hs.0": ["Neutral", "中性"], "pr.hs.-1": ["Treat", "零食类"],

    "lab.live": ["Live", "实时"],

    // meals & simplified builder






    "b.foods": ["Choose specific foods", "指定食物"],
    "b.foodsNone": ["Nothing pinned. The optimizer chooses freely.", "未指定，优化器自由选择。"],
    "b.foodsSome": ["{m} must · {p} prefer · {e} excluded", "必选 {m} · 偏好 {p} · 排除 {e}"],
    "b.optional": ["Optional", "可选"],




    "qa.price_doubtful": ["The source note says the listed price is not the real price", "来源备注指出标价并非实际价格"],
    "pr.ox.the source note says the listed price is not the real price": ["the source note says the listed price is not the real price", "来源备注指出标价并非实际价格"],
    "qa.bowl_only": ["Build-your-own bowl ingredient: the stall needs 7 or more portions per order, and the broth and chilli oil are not in the data", "自选锅底食材：该档口单点须满 7 份起送，且汤底和红油不在数据中"],
    "pr.ox.build-your-own bowl ingredient: the stall needs 7 or more portions per order, and the broth and chilli oil are not in the data": ["build-your-own bowl ingredient: the stall needs 7 or more portions per order, and the broth and chilli oil are not in the data", "自选锅底食材：该档口单点须满 7 份起送，且汤底和红油不在数据中"],
    "qa.raw_ingredient": ["Raw ingredient portion for a build-your-own bowl; nutrition excludes cooking oil and broth", "自选锅底的生食材份量，营养不含烹调油和汤底"],
    "pr.ox.raw ingredient portion; nutrition excludes cooking oil and broth": ["raw ingredient portion; nutrition excludes cooking oil and broth", "生食材份量，营养不含烹调油和汤底"],




    "pr.qa": ["Data checks", "数据检查"],

    "qa.external_price": ["Price is an external reference, not a shelf price", "价格为外部参考价，非货架价"],
    "qa.multi_serving": ["Multi-serving pack or meal for several people", "多人份或整箱包装"],
    "qa.energy_mismatch": ["Energy does not match protein, fat and carbohydrate", "能量与蛋白质、脂肪、碳水不符"],
    "qa.implausible_density": ["Energy is impossible for the stated weight", "能量与标注重量不符"],
    "qa.energy_mismatch_mild": ["Energy and macronutrients differ by 15–25%", "能量与宏量营养素相差 15–25%"],
    "qa.zero_energy_with_macros": ["Zero energy but non-zero macronutrients (e.g. sugar alcohols)", "能量为零但含宏量营养素（如糖醇）"],
    "qa.missing_serving": ["Serving size not stated", "未标注份量"],
    "qa.high_price": ["Unusually high price", "价格异常偏高"],
    "qa.name_needs_review": ["Chinese name is garbled in the source", "来源中的中文名有误"],
    "pr.ox.price is an external reference, not a shelf price": ["price is an external reference, not a shelf price", "价格为外部参考价，非货架价"],
    "pr.ox.multi-serving pack or meal for several people": ["multi-serving pack or meal for several people", "多人份或整箱包装"],
    "pr.ox.energy does not match the macronutrients": ["energy does not match the macronutrients", "能量与宏量营养素不符"],
    "pr.ox.energy is impossible for the stated weight": ["energy is impossible for the stated weight", "能量与标注重量不符"],

    "unit.g": ["g", "克"], "unit.kcal": ["kcal", "千卡"], "unit.mg": ["mg", "毫克"], "unit.s": ["s", "秒"], "unit.ms": ["ms", "毫秒"],
    "misc.of": ["of", "/"],
    "misc.min": ["min", "最低"], "misc.max": ["max", "最高"], "misc.target": ["target", "目标"],
    "misc.loading": ["Loading catalogue…", "正在加载目录…"],

    // ------------------------------------------------------------ shopping basket
    "nav.builder": ["Basket Builder", "智能购物篮"],
    "ov.lead": ["Tell Nutriqo your budget and what you like. It fills a basket from Tmall Campus, Lawson and FamilyMart that uses almost every yuan, picked by mathematical optimization.", "告诉 Nutriqo 你的预算和喜好，它会用数学优化从天猫校园、罗森和全家挑选商品，组出一个几乎用满预算的购物篮。"],
    "ov.cta": ["Build My Basket", "开始组篮"],
    "ov.q.text": ["I have this much to spend. Which foods, from which shop, give me the most for my money?", "我有这么多预算，去哪家店、买哪些食物，才最划算？"],
    "ov.how.1d": ["Your budget, categories, diet, shops and exclusions narrow thousands of listings to the eligible candidates.", "你的预算、品类、饮食偏好、店铺和排除项，把数千条商品缩小为合格候选。"],
    "ov.how.2d": ["Each product becomes an integer variable. Spending at least 98% of the budget, variety and quantity limits become linear constraints.", "每件商品对应一个整数变量；至少花掉 98% 的预算、品类搭配和数量上限都写成线性约束。"],
    "ov.how.3d": ["COPT's branch-and-cut searches the combinations and proves which basket scores best for your priority, then finds genuinely different alternatives.", "COPT 的分支切割算法搜索所有组合，证明哪个购物篮最符合你的偏好，再找出真正不同的备选方案。"],
    "ov.how.4d": ["Totals are recomputed from the chosen items and every rule is checked before anything is shown to you.", "根据所选商品重新计算总量，逐条检查所有规则后才展示结果。"],
    "ov.ben.1t": ["Your basket, your rules", "你的购物篮，你说了算"], "ov.ben.1d": ["Pick categories, a diet, shops, must-haves and foods you never want.", "选择品类、饮食偏好、店铺、必选与排除。"],
    "ov.ben.2t": ["Every yuan counts", "每一元都不浪费"], "ov.ben.2d": ["The basket spends at least 98% of your budget and never a cent more.", "购物篮至少花掉 98% 的预算，且绝不超支。"],
    "ov.ben.3d": ["Energy, protein, fat, carbohydrates and a health mix for every basket, with confidence labels.", "每个购物篮都显示能量、蛋白质、脂肪、碳水和健康构成，并附可信度标签。"],
    "ov.ben.5d": ["See the variables, objective and constraints that produced your basket.", "查看生成购物篮的变量、目标函数和约束。"],
    "ov.cta.title": ["Ready to fill your basket?", "准备好装满你的购物篮了吗？"],
    "ov.cta.sub": ["Set a budget, choose what you like and let the solver do the comparing.", "设定预算，选好喜欢的品类，让求解器替你比较。"],
    "footer.note": ["Nutriqo is a decision aid for food shopping. It does not place orders or process payments, and it is not medical or clinical dietary advice.", "Nutriqo 是一款食品选购决策辅助工具，不下单、不支付，也不构成医疗或临床营养建议。"],

    "b.eyebrow": ["Basket Builder", "智能购物篮"],
    "b.title": ["Fill your basket.", "装满你的购物篮。"],
    "b.sub": ["Set a budget and choose what you like. Nutriqo finds the basket that gets the most out of every yuan, plus a few genuinely different alternatives.", "设定预算并选择喜好，Nutriqo 会找出最物有所值的购物篮，并给出几个真正不同的备选方案。"],
    "b.budget": ["Your Budget", "您的预算"],
    "b.budgetD": ["The basket will use nearly all of it and never go over. ¥1 – ¥2,000.", "购物篮会几乎用满预算，且绝不超支。¥1 – ¥2,000。"],
    "b.band": ["Nutriqo will spend between {lo} and {hi}.", "Nutriqo 将花费 {lo} 至 {hi}。"],
    "b.what": ["What would you like?", "想买些什么？"],
    "b.whatD": ["Pick any number of categories, or none for everything.", "可多选；不选表示全部品类。"],
    "b.diet": ["Diet", "饮食偏好"],
    "b.dietD": ["Worked out from product names, so check the label if it matters. Items that often contain meat are left out of Vegetarian and Plant-based.", "根据商品名称推断，如有严格要求请查看标签。常含肉类的食品不计入素食与纯植物。"],
    "b.coverH": ["Variety", "品类搭配"],
    "b.cover": ["At least one of each chosen category", "每个所选品类至少一件"],
    "b.coverD": ["The basket must include something from every category you picked.", "购物篮须包含你所选每个品类的商品。"],
    "b.coverOne": ["Only one category is chosen, so every item comes from it.", "只选了一个品类，所有商品都来自该品类。"],
    "b.coverAll": ["Choose two or more categories to use this.", "选择两个或以上品类时可用。"],
    "b.s1": ["Where?", "去哪里买？"], "b.s1d": ["Choose the food sources Nutriqo may use.", "选择 Nutriqo 可以使用的餐饮来源。"],
    "b.store1": ["One Store", "只去一家"], "b.store1D": ["One shopping trip: the whole basket comes from a single shop.", "一次购物：整个购物篮来自同一家店。"],
    "b.store0": ["Anywhere", "不限店铺"], "b.store0D": ["Mix shops freely. More choice, more walking.", "可自由组合多家店铺，选择更多，但要多走几处。"],
    "b.s5": ["What matters most?", "你最看重什么？"], "b.s5d": ["Among the baskets that use your budget, this decides which one wins.", "在用满预算的购物篮中，由此决定哪个最好。"],
    "p.balanced": ["Balanced", "均衡"], "p.balancedD": ["Plenty of items, tilted towards healthier choices.", "件数多，同时偏向更健康的选择。"],
    "p.items": ["Most Items", "件数最多"], "p.itemsD": ["As many products as the budget allows.", "在预算内买到尽可能多的商品。"],
    "p.healthy": ["Healthier", "更健康"], "p.healthyD": ["Fruit, vegetables and whole foods count double; treats count a quarter.", "水果、蔬菜和天然食物计两倍，零食类只计四分之一。"],
    "p.protein": ["High Protein", "高蛋白"], "p.proteinD": ["The most grams of protein for your money.", "同样的钱，买到最多的蛋白质。"],
    "p.filling": ["Most Filling", "最管饱"], "p.fillingD": ["The most food energy (kcal) for your money.", "同样的钱，买到最多的热量（千卡）。"],
    "b.fine": ["Fine-tune", "精细调整"],
    "b.fineSum": ["≤ {q} of each product · {a} alternatives · {c}", "每件最多 {q} 份 · {a} 个备选 · {c}"],
    "b.maxQty": ["Most of any one product", "单件商品最多份数"],
    "b.maxQtyD": ["Default 2. Raise it to stock up on favourites, lower it for more variety.", "默认 2 份。调高可多囤喜欢的商品，调低则更多样。"],
    "b.alts": ["Alternatives", "备选方案"],
    "b.altsD": ["Each alternative shares at most half of its items with the baskets before it.", "每个备选方案与之前的购物篮最多有一半商品相同。"],
    "b.minConf": ["Minimum nutrition confidence", "最低营养可信度"],
    "b.minConfD": ["Leave out products whose nutrition estimate is less certain.", "排除营养估算不够可靠的商品。"],
    "b.optimize": ["Build My Basket", "生成购物篮"],
    "b.optimizing": ["Building your basket…", "正在生成购物篮…"],
    "b.nodeCount": ["{n} items", "{n} 件"],

    "cat.meals": ["Ready Meals", "饭菜套餐"], "cat.mealsD": ["Boxed meals, bento and ready-to-heat dishes.", "盒饭、便当和即热菜品。"],
    "cat.meat": ["Meat & Seafood", "肉类海鲜"], "cat.meatD": ["Anything with meat, poultry or fish.", "含肉、禽或鱼的食品。"],
    "cat.dairy": ["Dairy", "乳制品"], "cat.dairyD": ["Milk, yogurt and cheese.", "牛奶、酸奶和奶酪。"],
    "cat.snacks": ["Snacks", "零食"], "cat.snacksD": ["Crisps, nuts, jerky and sweets.", "薯片、坚果、肉干和糖果。"],
    "cat.drinks": ["Drinks", "饮品"], "cat.drinksD": ["Water, tea, coffee and soft drinks.", "水、茶、咖啡和饮料。"],
    "cat.fruit": ["Fruit", "水果"], "cat.fruitD": ["Fresh and cut fruit.", "新鲜水果和果切。"],
    "cat.staples": ["Staples", "主食"], "cat.staplesD": ["Rice, noodles, buns and congee.", "米饭、面条、包子和粥。"],
    "cat.bakery": ["Bakery & Desserts", "烘焙甜点"], "cat.bakeryD": ["Bread, sandwiches, cakes and desserts.", "面包、三明治、蛋糕和甜品。"],
    "diet.any": ["All Foods", "不限"], "diet.vegetarian": ["Vegetarian", "素食"], "diet.plant": ["Plant-Based", "纯植物"],
    "diet.tag.0": ["Contains meat or seafood", "含肉类或海鲜"], "diet.tag.-1": ["Unsure: the recipe often contains meat", "不确定：此类做法常含肉"],
    "diet.tag.1": ["Vegetarian (may contain egg or dairy)", "素食（可能含蛋或奶）"], "diet.tag.2": ["Plant-based", "纯植物"],
    "pr.cats": ["Categories", "品类"], "pr.diet": ["Diet (from name)", "饮食（按名称推断）"],

    "err.qty_range": ["The most of any one product must be a whole number from 1 to 10.", "单件最多份数须为 1 至 10 的整数。"],
    "err.diet_unknown": ["Please choose a diet.", "请选择饮食偏好。"],
    "err.category_unknown": ["Unknown category.", "未知品类。"],
    "err.stores_unknown": ["Please choose One Store or Anywhere.", "请选择“只去一家”或“不限店铺”。"],
    "err.alternatives_range": ["Alternatives must be between 0 and 5.", "备选方案数须在 0 到 5 之间。"],
    "err.no_candidates": ["No products match your shops, categories and diet. Choose more shops or categories.", "没有商品符合你的店铺、品类与饮食条件，请多选一些店铺或品类。"],

    "r.eyebrow": ["Your basket", "你的购物篮"],
    "r.title": ["Here's your basket.", "这是你的购物篮。"],
    "r.altTitle": ["Alternative {n}.", "备选方案 {n}。"],
    "r.best": ["Best Basket", "最佳购物篮"], "r.alt": ["Alternative {n}", "备选 {n}"],
    "r.unitsShort": ["{n} items", "{n} 件"], "r.nStores": ["{n} stores", "{n} 家店"],
    "r.spent": ["Spent", "花费"], "r.ofBudget": ["of {b} · {p}% of your budget", "预算 {b} · 用掉 {p}%"],
    "r.units": ["Items", "件数"], "r.products": ["{n} different products", "{n} 种不同商品"], "r.productsH": ["Different products", "商品种类"],
    "r.floor": ["at least {f}", "至少 {f}"],
    "r.capNote": ["Your choices can only add up to {cap}, so the basket could not reach your {b} budget. It spends as much as is possible instead.", "在当前选择下最多只能买到 {cap}，达不到 {b} 的预算，因此购物篮已尽量花到最多。"],
    "r.items": ["What to buy", "购买清单"],
    "r.healthMix": ["Health mix", "健康构成"],
    "r.days": ["≈ {d} days at 2,000 kcal", "约够 {d} 天（按每天 2,000 千卡）"],
    "r.perYuan": ["Per ¥1", "每 ¥1"],
    "r.compare": ["Compare baskets", "对比购物篮"],
    "r.compareD": ["Click a basket to see its full list.", "点击任一购物篮查看完整清单。"],
    "r.where": ["Where", "地点"], "r.score": ["Score", "得分"],
    "r.infTitle": ["No basket fits all your choices.", "没有购物篮能满足全部条件。"],
    "r.infSub": ["The solver proved that no combination of the eligible products follows every rule. Here is what would change that:", "求解器已证明，在合格商品中不存在满足全部规则的组合。以下调整可以让问题变得可行："],
    "r.relax.cover": ["Don't require every category", "不要求每个品类都有"], "r.relax.stores": ["Allow more than one store", "允许去多家店"],
    "r.relax.diet": ["Allow all foods", "不限饮食"], "r.relax.categories": ["Allow all categories", "不限品类"],
    "r.why.base": ["This basket spends {cost} of your {budget} budget ({p}%) on {units} items, {n} different products, from {where}.", "该购物篮在 {where} 购买 {units} 件（{n} 种）商品，花费 {cost}，占预算 {budget} 的 {p}%。"],
    "r.why.balanced": ["Under Balanced, every item counts, whole foods a little more and treats a little less, and no other basket that uses your budget scored higher.", "在“均衡”偏好下，每件商品都计分，天然食物略高、零食类略低；在用满预算的购物篮中，没有其他组合得分更高。"],
    "r.why.items": ["Under Most Items, the solver maximised the number of products (water and other zero-calorie drinks count as a quarter).", "在“件数最多”偏好下，求解器使商品件数最多（水和零热量饮品计四分之一件）。"],
    "r.why.healthy": ["Under Healthier, fruit, vegetables and whole foods counted double and treats a quarter, so the basket leans towards whole foods.", "在“更健康”偏好下，水果、蔬菜和天然食物计两倍，零食类计四分之一，因此购物篮偏向天然食物。"],
    "r.why.protein": ["Under High Protein, each item scored by its grams of protein, so this is the most protein your budget can buy under your other choices.", "在“高蛋白”偏好下，商品按蛋白质克数计分，这是在其他条件下预算能买到的最多蛋白质。"],
    "r.why.filling": ["Under Most Filling, each item scored by its energy, so this is the most food energy your budget can buy under your other choices.", "在“最管饱”偏好下，商品按热量计分，这是在其他条件下预算能买到的最多热量。"],
    "r.why.alts": ["{n} alternative(s) follow. Each shares at most half of its items with the baskets before it, so they are genuinely different options.", "下方还有 {n} 个备选方案，每个与之前的购物篮最多有一半商品相同，是真正不同的选择。"],
    "r.why.alt": ["This is alternative {n}: the best basket that shares at most half of its items with each earlier basket.", "这是备选方案 {n}：与之前每个购物篮最多有一半商品相同的最佳组合。"],
    "r.why.cover": ["Every category you picked is represented.", "你选择的每个品类都已包含。"],
    "r.why.fee": ["It includes {f} of takeaway fees (¥1 per canteen stall).", "其中含 {f} 打包费（每个食堂档口 ¥1）。"],
    "r.why.shortlist": ["Optimality refers to a shortlist of {n} candidates, not the full catalogue.", "最优性仅针对 {n} 个候选的清单，而非全部目录。"],
    "chk.budget": ["Within budget", "不超预算"], "chk.spend": ["Budget used", "预算用量"], "chk.qty": ["Most of one product", "单件最多份数"],
    "chk.stores": ["One store", "只去一家"], "chk.cover": ["Categories covered", "覆盖品类"], "chk.diet": ["Items outside your diet", "不符合饮食偏好的件数"],
    "chk.addon": ["Add-ons with a main item", "加料搭配主食"], "chk.overlap": ["Items shared with {b}", "与{b}重复件数"],
    "si.browserNote": ["Browser preview: solved store by store over all {n} candidates by Nutriqo's own branch-and-bound. This is not a COPT result; run the Python backend for COPT.", "浏览器预览：由 Nutriqo 自带的分支定界算法逐店求解，覆盖全部 {n} 个候选，并非 COPT 结果。运行 Python 后端即可使用 COPT。"],
    "si.browserShort": ["Browser preview: Nutriqo's own branch-and-bound over a shortlist of {n} candidates. This is not a COPT result; run the Python backend for COPT.", "浏览器预览：由 Nutriqo 自带的分支定界算法在 {n} 个候选的清单上求解，并非 COPT 结果。运行 Python 后端即可使用 COPT。"],
    "si.gapNote": ["The search stopped at its time limit, so this basket is proven to be within {g}% of the best possible on that list.", "搜索在时间上限处停止，已证明该购物篮与该清单上的最优解相差不超过 {g}%。"],
    "si.altTime": ["Alternatives", "备选方案"], "si.alts": ["Alternatives found", "备选方案数"],

    "lab.sub": ["What happens, step by step, when you press Build My Basket. Every number below updates with your Basket Builder settings.", "点击“生成购物篮”后会发生什么？下面的每个数字都会随你的设置实时更新。"],
    "lab.v.x": ["units of product i bought, for each of the {n} candidates", "第 i 件商品的购买份数（共 {n} 个候选）"],
    "lab.v.z": ["1 if you order from canteen stall k, which adds a ¥1 takeaway fee ({n} stalls)", "若在食堂档口 k 下单则为 1，并加收 ¥1 打包费（共 {n} 个档口）"],
    "lab.v.o": ["1 if anything is bought at store k ({n} stores)", "若在店铺 k 购买任何商品则为 1（共 {n} 家）"],
    "lab.obj": ["Objective (maximise the basket score)", "目标函数（最大化购物篮得分）"],
    "lab.objNote": ["vᵢ is the score of one unit under your priority (table below). Preferred items earn a bonus. The last term is a small tie-break that favours spending a little more within the allowed band.", "vᵢ 是在你的偏好下每份商品的得分（见下表）。偏好商品获得额外奖励。最后一项是很小的平局规则，在允许范围内略微偏向多花一点。"],
    "lab.valuesTable": ["Score of one unit by priority", "各偏好下每份商品的得分"],
    "lab.valHealthy": ["2 (whole food) · 1 (neutral) · 0.25 (treat)", "2（天然食物）· 1（中性）· 0.25（零食类）"],
    "lab.valNote": ["hᵢ is the health tag: +1 whole food, 0 neutral, −1 treat. Products under 5 kcal (water, zero-sugar tea) score a quarter in Balanced, Most Items and Healthier.", "hᵢ 为健康标签：天然食物 +1、中性 0、零食类 −1。低于 5 千卡的商品（水、无糖茶）在均衡、件数最多和更健康偏好下只计四分之一。"],
    "lab.objSign": ["Solvers minimise, so the objective, bound and gap above refer to −score.", "求解器做最小化，因此上面的目标值、界和间隙均针对 −得分。"],
    "lab.s3d": ["The rules of the model, written with your current numbers. They are part of the model, not checks added afterwards.", "以下规则使用你当前的数值，是模型本身的一部分，而非事后检查。"],
    "lab.c.spend": ["Spend", "花费"], "lab.c.mustN": ["for {n} must-include product(s)", "（{n} 件必选商品）"],
    "lab.c.cover": ["Variety", "品类搭配"], "lab.c.coverD": ["Σ_{i∈c} xᵢ ≥ 1 for each of: {list}", "以下每个品类 Σ_{i∈c} xᵢ ≥ 1：{list}"], "lab.c.coverOff": ["not required", "不要求"],
    "lab.c.diet": ["Diet", "饮食"], "lab.c.dietD": ["{d}: applied as a filter before the model is built", "{d}：在建模前作为筛选条件"],
    "lab.c.feeD": ["xᵢ ≤ {q}·zₖ for every item i at canteen stall k, and zₖ ≤ Σ_{i∈k} xᵢ (no fee without an order)", "食堂档口 k 的每件商品：xᵢ ≤ {q}·zₖ，且 zₖ ≤ Σ_{i∈k} xᵢ（不下单不收费）"],
    "lab.c.stores": ["One store", "只去一家"], "lab.c.storesD": ["Σ_{i∈k} xᵢ ≤ {q}·nₖ·oₖ for every store k, and Σ oₖ ≤ 1", "每家店 k：Σ_{i∈k} xᵢ ≤ {q}·nₖ·oₖ，且 Σ oₖ ≤ 1"],
    "lab.c.alts": ["Alternatives", "备选方案"], "lab.c.altsD": ["{n} re-solve(s); each adds Σ_{i∈S_j} xᵢ ≤ ⌊½·units_j⌋ for every earlier basket j", "重新求解 {n} 次；每次对之前的每个购物篮 j 加入 Σ_{i∈S_j} xᵢ ≤ ⌊½·件数_j⌋"],
    "lab.s4d": ["COPT solves the MILP with branch-and-cut: it solves the linear relaxation, adds cutting planes to tighten it, then branches on fractional variables, pruning any branch whose bound cannot beat the best basket found so far.", "COPT 用分支切割法求解：先解线性松弛，加入割平面收紧松弛，再对非整数变量分支，凡是界无法超过当前最佳购物篮的分支都被剪除。"],
    "lab.noRun": ["Run the optimizer in the Basket Builder to see genuine solver results here.", "在智能购物篮中运行优化后，这里将显示真实的求解结果。"],
    "lab.wi.maxQty": ["Most of one product", "单件最多份数"], "lab.wi.stores": ["Stores (1 = one, 0 = anywhere)", "店铺（1 = 一家，0 = 不限）"],
    "lab.wi.more": ["{n} more", "另有 {n} 件"],
    "lab.n1": ["Takeaway: ¥1 per canteen stall ordered from (one order per stall). Convenience-store items never pay it. Fees count towards the budget.", "外带：每个下单的食堂档口收 ¥1（每档口一单），便利店商品不收。打包费计入预算。"],
    "lab.n2": ["Canteen halls: {halls}. Chains, cafés, the bookstore café and Qingshui Dukou are not treated as canteens.", "食堂：{halls}。连锁店、咖啡店、书店咖啡和清水渡口不视为食堂。"],
    "lab.n3": ["Automatic data checks keep a product out of the optimizer if its price is only an external reference, it is a multi-serving pack, or its energy cannot match its protein, fat and carbohydrate. Such products stay in the Food Library with the reason shown.", "自动数据检查会把以下商品排除在优化之外：价格仅为外部参考价、多人份或整箱包装，或能量与蛋白质/脂肪/碳水明显不符。这些商品仍保留在食品目录中，并注明原因。"],
    "lab.n4": ["Health tags (+1 whole food, 0 neutral, −1 treat) come from food type, carbohydrate (sugary drinks) and the Chinese name. They are a simple rule, not a nutrient profile, because sugar, fibre and saturated fat are missing for most products.", "健康标签（+1 天然食物、0 中性、−1 零食类）由食物类型、碳水（含糖饮料）和中文名称决定。由于大多数商品缺少糖、纤维和饱和脂肪数据，这只是简化规则，并非营养评分。"],
    "lab.n5": ["Categories and diet tags are inferred from product names. Dumplings, set meals, fried and instant noodles and similar foods are marked 'unsure' and kept out of Vegetarian and Plant-based.", "品类与饮食标签根据商品名称推断。饺子、套餐、炒面和方便面等常含肉的食品标为“不确定”，不计入素食与纯植物。"],
    "lab.n6": ["Optimality is with respect to the estimated nutrition data and the candidate set the solver received.", "最优性仅针对估算营养数据及求解器收到的候选集合。"],
    "lab.n7": ["Ready meals, sandwiches and fresh fruit are best eaten soon after buying. For a basket meant to last several days, choose categories such as Snacks, Drinks or Dairy.", "盒饭、三明治和新鲜水果最好买后尽快食用。若购物篮要吃好几天，可选择零食、饮品或乳制品等品类。"],
    "lab.n8": ["Products whose nutrition is only per 100 g with an unknown pack size, and pantry items, stay in the Food Library but never enter the model.", "营养数据仅为每 100 克且包装未知的商品，以及烹饪原料，保留在食品目录中，但不进入模型。"],
    "lab.toBuilder": ["Open the Basket Builder", "打开智能购物篮"],
    "pr.useInBuilder": ["Use in Basket Builder", "在购物篮中使用"],
    "pr.inOpt": ["Optimizer", "优化"],
    "r.hotNote": ["This basket includes hot canteen food, which is best eaten the same day. For food that keeps, choose Snacks, Drinks, Dairy or Fruit, or a convenience store.", "该购物篮含食堂热食，最好当天吃完。若想囤货，可选零食、饮品、乳制品或水果，或去便利店购买。"],
    "pr.bo": ["Canteen breakfast item: usually sold only in the morning", "食堂早餐供应：通常只在早上出售"],
    "st.cutoff": ["No better basket than the starting one", "没有比初始方案更好的购物篮"],
    "err.priority_unknown": ["Please choose what matters most.", "请选择你最看重的方面。"],
  };

  let lang = "en";
  try { const s = localStorage.getItem("nutriqo.lang"); if (s === "zh" || s === "en") lang = s; } catch (e) { /* storage unavailable */ }

  function t(key, vars) {
    const e = T[key];
    let s = e ? e[lang === "zh" ? 1 : 0] : key;
    if (vars) for (const k in vars) s = s.split("{" + k + "}").join(vars[k]);
    return s;
  }
  function has(key) { return Object.prototype.hasOwnProperty.call(T, key); }
  function setLang(l) { lang = l; try { localStorage.setItem("nutriqo.lang", l); } catch (e) { /* ignore */ } }
  function getLang() { return lang; }

  root.NutriqoI18n = { t, has, setLang, getLang };
})(window);
