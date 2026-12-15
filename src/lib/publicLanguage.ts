import { PUBLIC_TRADE_ZH } from "./publicTradeTranslations";
import { PUBLIC_TEXT_FR } from "./publicFrenchTranslations";
import { PUBLIC_TEXT_ID as PUBLIC_TEXT_ID_REVIEWED } from "./publicIndonesianTranslations";
import { PUBLIC_TEXT_ID_REMAINING } from "./publicIndonesianRemainingTranslations";

const PUBLIC_TEXT_ID: Record<string, string> = { ...PUBLIC_TEXT_ID_REMAINING, ...PUBLIC_TEXT_ID_REVIEWED };
import { CHINESE_REMAINING_TEXT } from "./chineseRemainingTranslations";
import { CHINESE_TRADE_TEXT } from "./chineseTradeTranslations";
import { CHINESE_ADMIN_TEXT } from "./chineseAdminTranslations";
import { CHINESE_VIEWING_ROOM_TEXT } from "./chineseViewingRoomTranslations";
import { CHINESE_SCREEN_TEXT } from "./chineseScreenTranslations";
import { hasLocalizedRoute, prefixedLanguageOf } from "./publicLocalizedRoutes";

export type PublicLanguage = "en" | "zh-CN" | "fr" | "id";

export const PUBLIC_LANGUAGE_STORAGE_KEY = "ma-public-language-v1";

/** Chinese and Indonesian URLs are explicit; French is a saved display preference on English URLs. */
export function resolvePublicLanguage(route: PublicLanguage | null, stored: string | null): PublicLanguage {
  if (route === "zh-CN" || route === "id") return route;
  if (stored === "fr" || stored === "id") return stored;
  if (route === "en") return "en";
  return stored === "zh-CN" ? "zh-CN" : "en";
}

export function isPublicHomePath(pathname: string): boolean {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return normalized === "/" || normalized === "/zh" || normalized === "/id";
}

export function publicLanguageFromPath(pathname: string): PublicLanguage | null {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const prefixed = prefixedLanguageOf(normalized);
  if (prefixed) return prefixed;
  if (hasLocalizedRoute(normalized)) return "en";
  return null;
}

const ZH_TEXT: Record<string, string> = {
  ...CHINESE_TRADE_TEXT,
  ...CHINESE_ADMIN_TEXT,
  ...CHINESE_VIEWING_ROOM_TEXT,
  ...CHINESE_SCREEN_TEXT,
  ...PUBLIC_TRADE_ZH,
  ...CHINESE_REMAINING_TEXT,
  // Primary navigation and account controls.
  "Designers": "设计师",
  "Designers & Makers": "设计师与工匠",
  "Our Gallery": "画廊",
  "Journal": "期刊",
  "Trade Program": "贸易计划",
  "New In": "新品",
  "By Rooms": "按空间选购",
  "All Categories": "全部分类",
  "Shop By Room": "按空间选购",
  "Full Catalogue": "完整产品目录",
  "View All": "查看全部",
  "Search": "搜索",
  "Cart": "购物车",
  "Account": "账户",
  "Studio": "工作室",
  "Go to Studio": "进入工作室",
  "My Quotes": "我的报价",
  "Sign Out": "退出登录",
  "Sign Up": "注册",
  "Log In": "登录",
  "My Favorites & Folders": "我的收藏与文件夹",
  "My Favorites": "我的收藏",
  "My Selection": "我的选品",
  "Private Collector Access": "私人收藏家专属通道",
  "Trade Dashboard": "贸易工作台",
  "Trade": "贸易专区",
  "Sign-In": "登录",
  "Join": "加入",
  "Request Services": "申请服务",
  "My Account": "我的账户",
  "Wishlist": "收藏夹",
  "Navigation Menu": "导航菜单",
  "Toggle menu": "打开或关闭菜单",
  "Clear All": "清除全部",
  "Are you a designer or architect?": "您是设计师或建筑师吗？",
  "Affluency Trade Program Sign-In": "Affluency 贸易计划登录",
  "Join The Affluency Trade Program": "加入 Affluency 贸易计划",
  "Request Affluency Trade Services": "申请 Affluency 贸易服务",
  "Join Our Trade Program": "加入我们的贸易计划",
  "Product collections": "产品系列",
  "Curated alternatives": "精选替代单品",
  "Discover Curation": "探索精选",
  "Leverage our global designers network and sourcing capabilities to elevate your portfolio of projects": "借助我们的全球设计师网络与采购能力，为您的项目甄选非凡之作",

  // Catalogue taxonomy; the English keys remain the routing/filter identity.
  "Tables": "桌几",
  "Seating": "座椅",
  "Lighting": "灯具",
  "Bedroom": "卧室",
  "Storage": "储物柜",
  "Rugs": "地毯",
  "Décor": "装饰品",
  "Decor": "装饰品",
  "Decorative Object": "装饰摆件",
  "Armchairs": "扶手椅",
  "Bars": "吧台柜",
  "Bedding": "床品",
  "Beds": "床",
  "Bedside Tables": "床头柜",
  "Bookcases": "书柜",
  "Books": "书籍",
  "Boxes": "收纳盒",
  "Buffets, Cabinets And Sideboards": "餐边柜、橱柜与边柜",
  "Cabinets & Sideboards": "橱柜与边柜",
  "Candle Holders": "烛台",
  "Ceiling Lights": "吊灯",
  "Chairs": "椅子",
  "Coffee Tables": "咖啡桌",
  "Consoles": "玄关桌",
  "Cushions & Throws": "靠垫与披毯",
  "Daybeds & Benches": "床榻与长椅",
  "Decorative Objects": "装饰摆件",
  "Desk Accessories": "书桌配饰",
  "Desks": "书桌",
  "Dining Tables": "餐桌",
  "Floor Lights": "落地灯",
  "Folding Screens & Window Décor": "屏风与窗饰",
  "Hand-Knotted Rugs": "手工打结地毯",
  "Hand-Tufted Rugs": "手工簇绒地毯",
  "Hand-Woven Rugs": "手工编织地毯",
  "Magazine Holders": "杂志架",
  "Mirrors": "镜子",
  "Ottomans & Stools": "脚凳与坐凳",
  "Side Tables": "边几",
  "Sofa-Beds": "沙发床",
  "Sofas": "沙发",
  "Table Lights": "台灯",
  "Tableware & Linens": "餐具与布艺",
  "Trays & Change Trays": "托盘与零钱盘",
  "Vases & Vessels": "花瓶与器皿",
  "Wall Décor": "墙面装饰",
  "Wall Lights": "壁灯",
  "Bathroom Lights": "浴室灯",
  "Outdoor Lights": "户外灯",
  "Bar Stools": "吧椅",
  "Office Chairs": "办公椅",
  "All Rugs": "全部地毯",
  "Living Room": "客厅",
  "Living Rooms": "客厅",
  "Dining Room": "餐厅",
  "Dining Rooms": "餐厅",
  "Dining": "餐厅",
  "Bedrooms": "卧室",
  "Office": "书房",
  "living": "客厅",
  "dining": "餐厅",
  "bedroom": "卧室",
  "office": "书房",
  "lighting": "灯具",
  "decor": "装饰品",

  // Catalogue listings, filters and product controls. These translations are
  // display-only: English keys continue to drive routes, filters and variants.
  "Filter": "筛选",
  "Filters": "筛选",
  "Close Filters": "关闭筛选",
  "Expand filters": "展开筛选",
  "Collapse filters": "收起筛选",
  "Clear": "清除",
  "Apply": "应用",
  "Clear Filter": "清除筛选",
  "Clear All Filters": "清除全部筛选",
  "Categories": "类别",
  "Production Lead Time": "生产周期",
  "Materials": "材质",
  "Designers/Artists": "设计师／艺术家",
  "Craft Type": "工艺类型",
  "Handcrafted in": "制作地",
  "Collection filters": "产品系列筛选",
  "No catalogued options": "暂无已收录选项",
  "None in this selection": "此选集中暂无",
  "None in this room": "此空间暂无",
  "No pieces yet": "暂无单品",
  "Loading…": "加载中…",
  "Loading pieces": "正在加载单品",
  "Loading pieces count": "正在加载单品数量",
  "No pieces match this filter.": "没有符合此筛选条件的单品。",
  "No pieces are currently available for this room.": "此空间目前暂无可用单品。",
  "No designers match your search.": "没有符合搜索条件的设计师。",
  "Content coming soon.": "内容即将推出。",
  "Content coming soon — we're curating this collection.": "内容即将推出——我们正在精心策划此系列。",
  "piece": "件单品",
  "pieces": "件单品",
  "pieces found": "件单品",
  "designer": "位设计师",
  "designers": "位设计师",
  "designers found": "位设计师",
  "across": "，来自",
  "Collectible Design": "收藏级设计",
  "all Ateliers": "全部工坊",
  "all Designers": "全部设计师",
  "all collections": "全部系列",
  "Ateliers & Partners": "工坊与合作伙伴",
  "Filter by designer…": "按设计师筛选…",
  "Filter by designer": "按设计师筛选",
  "Clear designer filter": "清除设计师筛选",
  "Home": "首页",
  "Breadcrumb": "面包屑导航",
  "Catalogue pages": "产品目录分页",
  "Previous": "上一页",
  "Next": "下一页",
  "Price upon Request": "价格请咨询",
  "Price Upon Request": "价格请咨询",
  "Trade Only": "仅限行业客户",
  "Reserved for the Trade": "行业客户专享",
  "Brand details available to verified trade members.": "品牌详情仅向已认证行业客户开放。",
  "Manage folders": "管理文件夹",
  "Save to favorites": "保存至收藏",
  "Add to favorites": "添加到收藏",
  "Remove from favorites": "从收藏中移除",
  "Add to comparison": "加入对比",
  "Remove from comparison": "从对比中移除",
  "save pieces to your favorites": "将单品保存至收藏",
  "A curated edit. Further collections through our concierge.": "精心策划的精选系列。更多系列可通过礼宾服务探索。",
  "Discover the visionary designers whose exceptional work currently defines Maison Affluency Singapore. Each brings their unique perspective and masterful craftsmanship to create pieces that transcend ordinary furniture.": "探索以卓越单品定义 Maison Affluency 新加坡的远见设计师。他们以独特视角与精湛工艺，创作超越寻常家具的非凡之作。",
  "Spec Sheet": "产品规格表",
  "Spec Sheets": "产品规格表",
  "Fabric & Finishes": "织物与饰面",
  "Fabric & Finishes Selection": "织物与饰面选择",
  "View": "查看",
  "Discover the Product": "探索这件单品",
  "View Curators Picks": "查看策展精选",
  "Curators' Picks": "策展精选",
  "View The Full Portrait": "查看完整设计师档案",
  "From the Studio": "工作室动态",
  "Go to designer": "前往设计师",
  "Display 3": "显示 3 列",
  "Display 4": "显示 4 列",
  "Curated Alternatives": "精选替代单品",
  "Curated Selection": "精选系列",
  "Available Now": "现货",
  "Exclusive": "独家",
  "REEDITION": "再版",
  "Ecart REEDITION": "Ecart 再版",
  "Living": "客厅",
  "Home Office": "书房",
  "Bath": "浴室",
  "Outdoor": "户外",
  "Modern": "现代",
  "Estates": "宅邸",
  "An Exceptional Estate": "非凡宅邸",
  "An Elegant Dining Room": "优雅餐厅",
  "A Serene Bedroom": "静谧卧室",
  "A Refined Bath": "精致浴室",
  "A Considered Home Office": "考究书房",
  "A Sculptural Lighting Collection": "雕塑感灯具系列",
  "An Inspired Outdoor Collection": "灵感户外系列",
  "A Modern Collector's Interior": "现代收藏家居所",
  "Curated Estates": "精选宅邸",
  "Curated Living Room": "精选客厅",
  "Curated Dining Room": "精选餐厅",
  "Curated Bedroom": "精选卧室",
  "Curated Bath": "精选浴室",
  "Curated Home Office": "精选书房",
  "Curated Lighting": "精选灯具",
  "Curated Outdoor": "精选户外",
  "Curated Modern": "精选现代设计",
  "Stools & Benches": "坐凳与长椅",
  "Cabinets & Storage": "橱柜与储物家具",
  "Rugs & Carpets": "地毯与织毯",
  "Pendants & Chandeliers": "吊灯与枝形吊灯",
  "Art & Wall Pieces": "艺术与墙面单品",
  "Statement Pieces": "焦点单品",
  "Beds & Bedroom": "床与卧室家具",
  "Textiles": "纺织品",
  "Room not found": "未找到空间",
  "Choose a room from the menu to browse the collection.": "请从菜单中选择空间以浏览系列。",
  "No new designers at the moment. Check back soon.": "目前暂无新设计师，请稍后回来查看。",
  "New In at Maison Affluency": "Maison Affluency 新品",
  "Explore piece": "探索这件单品",
  "More from": "更多来自",
  "In Dialogue: Curated Seating": "设计对话：精选座椅",
  "In Dialogue: Alternative Centerpieces": "设计对话：替代焦点单品",
  "In Dialogue: Alternative Curations": "设计对话：替代精选",
  "Image unavailable": "图片不可用",
  "No image": "暂无图片",
  "Dimensions": "尺寸",
  "Dimensions available": "可选尺寸",
  "Various sizes available": "提供多种尺寸",
  "Bespoke Dimensions upon request": "可按要求定制尺寸",
  "Exclusive trade privileges available. Join our Trade Program to unlock pricing mutations.": "行业客户可享专属权益。加入我们的行业客户计划，即可解锁价格信息。",
  "Save your favourites permanently": "永久保存您的收藏",
  "Create a free account so your favourites sync across devices.": "创建免费账户，即可跨设备同步收藏。",
  "Sign up": "注册",
  "Brand margin notice": "品牌折扣说明",
  "Brand Margin Notice": "品牌折扣说明",
  "Curator Notes": "策展笔记",
  "Form": "形态",
  "Function": "功能",
  "Texture": "质感",
  "Close": "关闭",
  "Previous alternatives": "上一组替代单品",
  "Next alternatives": "下一组替代单品",
  "Finishes": "饰面",
  "Place of Origin": "制作地",
  "Metal": "金属",
  "Wood": "木材",
  "Fabric": "织物",
  "Glass": "玻璃",
  "Stone": "石材",
  "Leather": "皮革",
  "Composite": "复合材料",
  "Ceramic": "陶瓷",
  "Other": "其他",
  "≤ 6 Weeks": "≤ 6 周",
  "≤ 10 Weeks": "≤ 10 周",
  "≤ 14 Weeks": "≤ 14 周",
  "≤ 18 Weeks": "≤ 18 周",
  "20+ Weeks": "20 周以上",
  "Blackened Steel": "发黑钢",
  "Brass": "黄铜",
  "Bronze": "青铜",
  "Ceramic, Porcelain & Terracotta": "陶瓷、瓷器与赤陶",
  "Glass & Mirror": "玻璃与镜面",
  "Gold Leaf": "金箔",
  "Lacquer": "漆艺",
  "Leather & Sheepskin": "皮革与羊皮",
  "Marble & Travertine": "大理石与洞石",
  "Mirror": "镜面",
  "Mother Of Pearl": "珍珠母贝",
  "Onyx & Alabaster": "缟玛瑙与雪花石膏",
  "Plaster": "石膏",
  "Rattan": "藤编",
  "Resin": "树脂",
  "Stainless Steel": "不锈钢",
  "Straw Marquetry": "麦秆镶嵌",
  "Upholstery": "软包",
  "Marquetry": "细木镶嵌",
  "Lacquerwork": "漆器工艺",
  "Hand Knotting": "手工打结",
  "Hand Weaving": "手工编织",
  "Glassblowing": "玻璃吹制",
  "Carving": "雕刻",
  "Casting": "铸造",
  "Ceramics": "陶瓷工艺",
  "France": "法国",
  "Italy": "意大利",
  "Portugal": "葡萄牙",
  "Spain": "西班牙",
  "Belgium": "比利时",
  "Netherlands": "荷兰",
  "United Kingdom": "英国",
  "United States": "美国",
  "USA": "美国",
  "Denmark": "丹麦",
  "Sweden": "瑞典",
  "Norway": "挪威",
  "Finland": "芬兰",
  "Germany": "德国",
  "Austria": "奥地利",
  "Switzerland": "瑞士",
  "Czech Republic": "捷克",
  "Czechia": "捷克",
  "Japan": "日本",
  "China": "中国",
  "India": "印度",
  "Singapore": "新加坡",
  "Australia": "澳大利亚",
  "New Zealand": "新西兰",
  "Canada": "加拿大",
  "Mexico": "墨西哥",
  "Brazil": "巴西",
  "South Africa": "南非",
  "Morocco": "摩洛哥",
  "Turkey": "土耳其",
  "Indonesia": "印度尼西亚",
  "Thailand": "泰国",
  "Vietnam": "越南",

  // Product-page controls and specification labels. Finish values, product
  // names and designer names are catalogue content and deliberately untranslated.
  "Select Your Size": "选择尺寸",
  "Select Your Frame Finish": "选择框架饰面",
  "Material Samples": "材质样品",
  "Pictured Finishes": "图中所示饰面",
  "Selected Finishes": "已选饰面",
  "Finish": "饰面",
  "Frame": "框架",
  "Base": "底座",
  "Top": "台面",
  "Size": "尺寸",
  "Colour": "颜色",
  "Color": "颜色",
  "Material": "材质",
  "Lead Time": "生产周期",
  "Origin": "产地",
  "Handcrafted": "手工制作",
  "Description": "产品介绍",
  "Details": "详情",
  "Shipping & Delivery": "配送与交付",
  "Shipping": "配送",
  "Delivery": "交付",
  "Returns": "退换",
  "Download": "下载",
  "Share": "分享",
  "Favorite": "收藏",
  "Pinned": "已加入选品",
  "Pin to Selection": "加入选品",
  "Add to Favorites": "添加到收藏",
  "Remove from Favorites": "从收藏中移除",
  "Add to Cart": "加入购物车",
  "Place Order": "提交订单",
  "Configure & Quote": "配置并询价",
  "Add to Moodboard": "添加到情绪板",
  "Request a Quote": "申请报价",
  "Quantity": "数量",
  "Retail": "零售价",
  "Net Trade Price": "行业净价",
  "From": "起",
  "Spec sheets are trade access": "产品规格表仅限行业客户访问",
  "Previous pieces": "上一组单品",
  "Next pieces": "下一组单品",
  "Curator notes": "策展笔记",
  "Explore the piece": "探索这件单品",
  "Back": "返回",
  "Saved": "已收藏",
  "Save to Studio": "保存至工作室",
  "Saved to Favorites": "已保存至收藏",
  "Save to Favorites": "保存至收藏",
  "Saved to favorites": "已保存至收藏",
  "From the Same Maker": "同一品牌单品",
  "From the Same Designer": "同一设计师单品",
  "Read less": "收起",
  "Read more": "阅读更多",
  "Technical Specs": "技术规格",
  "Specifications": "产品规格",
  "Width": "宽度",
  "Depth": "深度",
  "Height": "高度",
  "Diameter": "直径",
  "Frame Material": "框架材质",
  "Upholstery Options": "软包选项",
  "Clear selection": "清除选择",
  "Finishes auto-detected — please confirm at quote": "饰面已自动识别——请在报价时确认",
  "Quantity:": "数量：",
  "Decrease quantity": "减少数量",
  "Increase quantity": "增加数量",
  "Proceed to Order": "继续下单",
  "Add to Selection": "加入选品",
  "Add to Co-Pilot Workspace": "添加至 Co-Pilot 工作区",
  "Add to Co-Pilot Workspace & Order": "添加至 Co-Pilot 工作区并下单",
  "Request a Bespoke Quote": "申请定制报价",
  "Request a Bespoke Quote / Customisation": "申请定制报价／定制服务",
  "Opening checkout…": "正在打开结账…",
  "Excl. shipping & duties": "不含运费与税费",
  "Production lead time:": "生产周期：",
  "Retail on request": "零售价请咨询",
  "White-Glove Delivery · Secure Checkout by Stripe": "白手套配送 · Stripe 安全支付",
  "View Logistics": "查看物流服务",
  "White-glove delivery & professional installation available worldwide.": "全球提供白手套配送与专业安装服务。",
  "Logistics & White-Glove Installation": "物流与白手套安装",
  "Museum-Grade Crating": "博物馆级包装",
  "Every commission is crated to museum standards and shipped fully insured, door to door, via our dedicated fine-furniture logistics partners.": "每件委托单品均采用博物馆级包装，由专业高端家具物流合作伙伴提供全程保险的门到门运输。",
  "White-Glove Service & Installation": "白手套服务与安装",
  "Includes two-person placement in the room of your choice, professional assembly, full unpacking, inspection, and complete debris removal.": "包括双人送达您指定的房间、专业组装、完整拆包、检查与包装废弃物清理。",
  "Duties & Storage": "税费与仓储",
  "Duties and customs are handled directly for you. Scheduled delivery to your site, secure storage, and staged delivery setups are available at no additional handling fee.": "我们可直接为您处理关税与清关。预约现场配送、安全仓储及分阶段配送均不收取额外操作费。",
  "Notice — ": "注意——",
  "Freight, installation, and duties are quoted separately once the destination is confirmed. Your dedicated design advisor will present a single, all-inclusive landed figure.": "运费、安装费与税费将在目的地确认后单独报价。您的专属设计顾问将提供一项包含所有费用的到手总价。",
  "View Editorial Gallery": "查看编辑精选画廊",
  "Editorial Gallery": "编辑精选画廊",
  "Editorial Gallery and more actions": "编辑精选画廊与更多操作",
  "Presentation": "演示模式",
  "Previous image": "上一张图片",
  "Next image": "下一张图片",
  "Motion Option": "底座运动方式",
  "Swivel Base": "旋转底座",
  "Fixed Static Base": "固定底座",
  "Also contains": "其他材质",
  "No image for this finish": "此饰面暂无图片",
  "Confirm choice": "确认选择",
  "Select fabric & leather": "选择织物与皮革",
  "Select the finish of the cover": "选择外罩饰面",
  "Select the wood finish of the frame": "选择框架木饰面",
  "Select Your Finish": "选择饰面",
  "Select": "选择",
  "Fabric / Leather": "织物／皮革",
  "Frame Finish": "框架饰面",
  "Select Your Fabric / Leather": "选择织物／皮革",
  "Select the Wood Finish": "选择木饰面",
  "Select Your Marble Finish (Top & Base)": "选择大理石饰面（台面与底座）",
  "Select Your Table Finish": "选择桌子饰面",
  "Select Your Table Top Finish": "选择桌面饰面",
  "Select Your Top Finish": "选择顶部饰面",
  "Select the Finish of the Cover": "选择外罩饰面",
  "Rug Finish": "地毯饰面",
  "Cover": "外罩",
  "Drawer": "抽屉",
  "Shelf Finish": "搁板饰面",
  "Place an Order": "提交订单",
  "Trade Program Verification Pending": "贸易计划认证审核中",
  "Sign in to view": "登录后查看",
  "Apply for trade access": "申请行业客户权限",
  "Trade Exclusive Access": "行业客户专属权限",
  "Sign In": "登录",
  "Apply for Trade Account": "申请行业客户账户",
  "Trade member tools": "行业客户工具",
  "View pricing, access projects & client management tools, logistical data, and AI curatorial guide.": "查看价格，使用项目与客户管理工具、物流数据及 AI 策展指南。",
  "The Public retail price is shown above. Unlock Your Trade pricing, access projects & client management tools, logistical data, and your own AI curatorial guide.": "上方显示公开零售价。登录以解锁行业价格、项目与客户管理工具、物流数据及您的专属 AI 策展指南。",
  "Close details": "关闭详情",
  "Made to order · Lead times reflect handwork, not stock": "按单制作 · 生产周期反映手工工艺，而非库存状态",
  "Metalwork is cut, brazed and hand-finished in-house; glass and shades are individually blown or formed, so subtle variation between pieces is inherent to the process rather than a defect.": "金属部件在工坊内切割、钎焊并手工完成；玻璃与灯罩逐一吹制或塑形，因此单品之间的细微差异是工艺的自然特征，而非瑕疵。",
  "Components are hand-polished and plated in small batches, then wired, tested and inspected piece by piece before crating for white-glove delivery.": "组件以小批量手工抛光与电镀，随后逐一布线、测试和检查，再以白手套配送标准包装。",

  // Category introductions.
  "Imagine yourself at home, sinking into your favourite armchair. A traditional wing, a sculptural statement, clean geometric lines or generous puffy curves — visible legs or floating volumes, velvet, bouclé, or leather. Maison Affluency presents a curated selection of armchairs whose timeless silhouettes lend each piece a collectible quality.": "想象在家中，沉入心爱的扶手椅。无论是传统翼背、雕塑感造型、简洁几何线条，还是丰盈柔和的曲线；无论外露椅脚或悬浮体块，天鹅绒、圈圈纱或皮革，Maison Affluency 精选的扶手椅以隽永轮廓赋予每件单品收藏级品质。",
  "The defining gesture of any living room. From low-slung modular landscapes to refined classical seats, our sofas are made by ateliers who treat upholstery as architecture — frames hand-built, cushions hand-filled, fabrics chosen for the long view.": "沙发定义客厅的气质。从低矮的模块化组合到精致的古典座椅，合作工坊将软包视为建筑——框架手工打造，靠垫手工填充，织物为长久使用而甄选。",
  "Dining chairs, side chairs, lounge chairs — small in scale, vast in influence. Each piece in this selection is a study in proportion and posture by designers who understand that a great chair quietly carries the room.": "餐椅、边椅、休闲椅——尺度精巧，却影响深远。此系列中的每件单品都是比例与姿态的研究，设计师深知，一把出色的椅子能悄然撑起整个空间。",
  "Sculptural punctuation — at the bar, at the foot of the bed, against a console. Editions in solid wood, cast bronze, hand-stitched leather, and lacquered finishes from ateliers who treat the stool as a small monument.": "如同雕塑般的点睛之笔——置于吧台、床尾或玄关桌旁。实木、铸铜、手工缝制皮革与漆艺饰面，合作工坊将坐凳视为一座小型纪念碑。",
  "Sculptural punctuation — at the bar, at the foot of the bed, against a console. Editions in solid wood, cast bronze, hand-stitched leather, and lacquered finishes from ateliers who treat the ottoman and stool as small monuments.": "如同雕塑般的点睛之笔——置于吧台、床尾或玄关桌旁。实木、铸铜、手工缝制皮革与漆艺饰面，合作工坊将脚凳与坐凳视为一座座小型纪念碑。",
  "Counter-height seating with the same gravitas as the room itself. Sculpted backs, swivel mechanisms, hand-stitched leathers and rare timbers — bar stools that anchor the kitchen island or the private bar with quiet confidence.": "吧台高座椅拥有与空间相衬的沉稳气度。雕塑感椅背、旋转机构、手工缝制皮革与珍稀木材，让吧椅以从容姿态界定厨房中岛或私人吧台。",
  "Dining, console, coffee, side. The tables we present are anchors of the room — slabs of rare stone, hand-shaped solid wood, patinated metals — built by makers whose joinery and finish belong to a different century.": "餐桌、玄关桌、咖啡桌与边几，都是空间的锚点。珍稀石材、手工塑形实木与古铜色泽金属，由传承传统木工与饰面工艺的匠人精心打造。",
  "Low, sculptural and central — the coffee table sets the tone of the seating arrangement. From monolithic stone slabs to delicate metalwork, each piece in our edit is collectible by intent.": "低矮、富有雕塑感并居于中心——咖啡桌奠定座椅区的基调。从整石般的厚重体量到精巧金属工艺，精选中的每件单品都以收藏级设计为目标。",
  "The room's gathering point. Solid timbers, single-slab marbles, bronze pedestals — dining tables conceived as long-term commitments by ateliers who specialise in pieces meant to be inherited.": "餐桌是空间中的相聚之所。实木、整板大理石与青铜底座，由专注于传世之作的工坊打造，承载着长久陪伴的愿景。",
  "Light shapes a space before any other element. Pendants, sconces, table and floor lamps — each fixture in this selection is conceived as a luminous object first, designed by makers who treat light as material.": "光先于其他元素塑造空间。吊灯、壁灯、台灯与落地灯——此系列中的每件灯具首先都是发光的艺术品，由将光视为材质的设计师与匠人构思。",
  "Intimate, sculptural, and quietly indispensable. Table lamps in alabaster, blown glass, ceramic and patinated bronze — small editions from designers who treat the bedside, the console, the desk as stage.": "亲密、富有雕塑感，且静静不可或缺。雪花石膏、吹制玻璃、陶瓷与古铜色青铜台灯，设计师将床头、玄关桌与书桌视为光影的舞台。",
  "Architectural in stance, generous in glow — floor lamps that define corners and shape circulation. Plaster, brass, hand-blown shades and tactile textiles, by ateliers who design light as furniture.": "姿态富有建筑感，光晕丰盈——落地灯界定角落并引导动线。石膏、黄铜、手工吹制灯罩与富有触感的织物，由将光设计成家具的工坊打造。",
  "Sconces and appliques to wash a wall, frame a doorway, or punctuate a hallway. Editions in plaster, alabaster, bronze and parchment from designers whose work belongs to the long tradition of the décorateur.": "壁灯以光晕染墙面、勾勒门廊，或为走廊增添节奏。石膏、雪花石膏、青铜与羊皮纸单品，延续室内装饰艺术的悠久传统。",
  "Suspended sculpture. From restrained single pendants to ceremonial chandeliers, each piece is conceived as the centrepiece of the volume it inhabits.": "悬浮的雕塑。从克制的单头吊灯到富有仪式感的枝形吊灯，每件单品都旨在成为其所在空间的视觉中心。",
  "Cabinets, sideboards, consoles and chests — pieces of furniture that function as architecture. Marquetry, lacquer, parchment, straw and shagreen, by ateliers whose métier is the long, slow art of cabinetmaking.": "橱柜、餐边柜、玄关桌与箱柜——这些家具如同建筑般组织空间。细木镶嵌、漆艺、羊皮纸、麦秆与鲨鱼皮，由潜心于悠久细木工坊艺术的匠人打造。",
  "Stand-alone, freestanding presence. Cabinets in marquetry, lacquer, parchment and metalwork — pieces that carry a room on their own.": "独立而醒目，自成空间焦点。细木镶嵌、漆艺、羊皮纸与金属工艺橱柜，每一件都足以撑起整个房间。",
  "Long, narrow and full of intent — the console anchors an entry, lines a hallway, or frames a sofa from behind. Sculptural bases and rare tops by makers attentive to the smallest profile.": "修长而纤细，却充满表现力——玄关桌界定入口、沿走廊延展，或从沙发背后勾勒轮廓。雕塑感底座与珍稀台面，体现匠人对每一处细微线条的关注。",
  "Hand-knotted, hand-tufted, naturally dyed — rugs that ground a scheme and dictate its temperature. Editions by weavers and designers who treat the floor as the most important surface in the room.": "手工打结、手工簇绒、天然染色——地毯为空间奠定基调并赋予温度。织工与设计师将地面视为房间中最重要的画布。",
  "Cushions, throws, and editioned fabrics — the soft layer that finishes a room. Hand-woven, embroidered and naturally dyed by ateliers whose textile heritage runs generations deep.": "靠垫、披毯与限量版织物，是为空间画上句点的柔软层次。合作工坊以世代传承的纺织技艺进行手工编织、刺绣与天然染色。",
  "The pieces that finish a room — sculptural vessels, hand-thrown ceramics, cast bronze, blown glass. Small editions by designers and makers who treat the object as the gesture that gives a space its voice.": "为空间完成最后一笔的单品——雕塑感器皿、手工拉坯陶瓷、铸铜与吹制玻璃。设计师与匠人将这些限量单品视为赋予空间个性的表达。",
  "Hand-thrown ceramics, blown glass, cast bronze and turned wood — collectible objects that bring intimacy and authorship to a finished interior.": "手工拉坯陶瓷、吹制玻璃、铸铜与旋制木材——这些收藏级物件为完成的室内空间带来亲密感与创作者印记。",
  "Sculptural frames in patinated metal, plaster, gilded wood and lacquer. Mirrors conceived as wall pieces in their own right — by ateliers who treat reflection as a designed event.": "古铜色泽金属、石膏、鎏金木材与漆艺构成雕塑感镜框。镜子本身即是墙面艺术品，合作工坊将倒影视为精心设计的空间事件。",
  "Editions, tapestries, ceramic reliefs and works on paper from designer-makers whose practice extends into the territory of fine art.": "限量单品、织毯、陶瓷浮雕与纸上单品，来自将创作延伸至美术领域的设计师与匠人。",
  "Singular, room-defining objects — sculptural anchors and conversation-makers from ateliers who treat each piece as a declaration.": "独一无二、定义空间的单品——合作工坊将每件雕塑感焦点单品视为鲜明的设计宣言。",
  "Pieces conceived for terraces, courtyards and gardens — teak, powder-coated aluminium, weather-resistant textiles and stone — by ateliers who refuse to compromise indoor standards when the room has no walls.": "为露台、庭院与花园而构思的单品——柚木、粉末涂层铝材、耐候织物与石材，即使空间没有围墙，合作工坊也绝不降低室内家具的标准。",
  "Upholstered headboards, four-posters, daybeds — the architecture of rest. Pieces made by ateliers who treat the bedroom as the most private and considered room in the house.": "软包床头、四柱床与床榻——构成休憩的建筑。合作工坊将卧室视为家中最私密、最需细致考量的空间。",
  "A focused selection of pieces from the designers and ateliers currently on view at Maison Affluency.": "精选自 Maison Affluency 当前呈现的设计师与工坊单品。",
  "About": "关于",
  "The Full Portrait": "完整设计师档案",
  "View full profile": "查看完整档案",
  "Close full profile": "收起完整档案",
  "Close The Full Portrait": "收起完整设计师档案",
  "View Full Portrait": "查看完整设计师档案",
  "Discover the Collection": "探索完整系列",
  "Close Portrait": "关闭设计师档案",
  "Close portrait": "关闭设计师档案",
  "Photo:": "摄影：",
  "Interested in pieces from this collection?": "对此系列单品感兴趣？",
  "Join Our Trade Program →": "加入行业客户计划 →",
  "Back to Gallery": "返回画廊",
  "The Collection": "精选系列",
  "Full designer profile": "完整设计师档案",
  "Mute": "静音",
  "Unmute": "取消静音",
  "Play": "播放",
  "video": "视频",
  "Directory": "设计师名录",
  "Search directory": "搜索设计师名录",
  "Designer Directory // A–Z": "设计师名录 // A–Z",
  "Loading directory…": "正在加载名录…",
  "Masters": "设计大师",
  "Contemporary Talents": "当代新锐",
  "Profile": "档案",
  "Discover the Curation": "探索策展精选",
  "The Curating Team": "策展团队",
  "The heart and soul of the gallery and designers selection": "画廊与设计师甄选的灵魂核心",
  "The Designers": "精选设计师",
  "Maison Affluency Index": "Maison Affluency 设计师名录",
  "Search a Designer": "搜索设计师",
  "Curated Pairings": "策展搭配",
  "Curated to Accompany Your Selection": "为您的甄选倾心搭配",
  "Choose Finishes & Quantity": "选择饰面与数量",
  "No, thank you": "暂不需要",
  "Curators' picks coming soon": "策展精选即将上线",
  "Retail Price": "建议零售价",
  "Select finishes": "选择饰面",

  // Homepage hero and gallery.
  "Explore the Collection": "探索精选系列",
  "Singapore Gallery Preview": "新加坡画廊预览",
  "Book Private Appointment": "预约私人鉴赏",
  "(trade only)": "（仅限行业客户）",
  "(Trade Only)": "（仅限行业客户）",
  "Hero secondary actions": "首页辅助操作",
  "Luxury living room with Asian-inspired murals and designer furniture": "融合亚洲风格壁画与设计师家具的奢华客厅",
  "Interactive Gallery": "互动画廊",
  "Gallery timeline": "画廊导览栏",
  "Gallery Tour": "画廊导览",
  "Singapore Gallery": "新加坡画廊",
  "Discover our Gallery and Its Curators": "探索画廊与策展团队",
  "The Curators": "策展团队",
  "Maison Affluency · Singapore": "Maison Affluency · 新加坡",
  "A private walkthrough of collectible design, bespoke interiors and artisan craftsmanship": "私人导览，领略收藏级设计、定制室内空间与匠人工坊的精湛工艺",
  "Room scenes": "空间场景",
  "By Appointment": "预约鉴赏",
  "Experience the Apartment in Person": "亲临私宅，亲身体验",
  "Our Singapore Gallery is open for private viewings. Arrange a guided tour with our curators.": "新加坡画廊仅接受私人预约。欢迎与我们的策展团队预约专属导览。",
  "Request a Private Tour": "预约私人导览",
  "A Sociable Environment": "社交雅集",
  "An Intimate Setting": "私密雅境",
  "A Personal Sanctuary": "私享静居",
  "A Calming and Dreamy Environment": "静谧梦境",
  "A Small Room with Massive Personality": "小空间，非凡个性",
  "Home Office with a View": "景观书房",
  "The Details Make the Design": "细节成就设计",
  "Bespoke sofa, hand-knotted artisan rug, sculptural lighting and collectible furniture": "定制沙发、手工打结工艺地毯、雕塑感灯具与收藏级家具",
  "Custom dining furniture, hand-blown glass pendants, sculptural seating and artisan accessories": "定制餐厅家具、手工吹制玻璃吊灯、雕塑感座椅与工艺配饰",
  "Bespoke marquetry desk, hand-blown glass chandelier, artisan suede lamp and bronze painting": "定制细木镶嵌书桌、手工吹制玻璃吊灯、工匠绒面皮革台灯与青铜画作",
  "Curated collectibles, hand-carved furniture and hand-knotted silk rugs": "精选收藏品、手工雕刻家具与手工打结真丝地毯",
  "Bold statement pieces, artisan craftsmanship and curated collectibles": "个性鲜明的焦点单品、匠人工艺与精选收藏品",
  "Sculptural desk, refined lighting and curated accessories for a workspace of distinction": "雕塑感书桌、精致灯具与精选配饰，成就卓尔不凡的工作空间",
  "The details are not the details. They make the design": "细节并非点缀，细节成就设计",
  "An Inviting Lounge Area": "惬意会客区",
  "A Sophisticated Living Room": "雅致客厅",
  "Panoramic Cityscape Views": "全景城市风光",
  "A Sun Lit Reading Corner": "阳光阅读角",
  "A Dreamy Tuscan Landscape": "梦幻托斯卡纳景致",
  "A Highly Customised Dining Room": "高度定制餐厅",
  "A Relaxed Setting": "松弛雅境",
  "A Colourful Nook": "缤纷一隅",
  "A Sophisticated Boudoir": "精致私室",
  "A Jewelry Box Like Setting": "珠宝盒般的空间",
  "A Serene Decor": "宁静陈设",
  "A Design Treasure Trove": "设计珍宝阁",
  "A Masterful Suite": "大师风范套房",
  "Design Tableau": "设计画卷",
  "A Venitian Cocoon": "威尼斯式静谧空间",
  "Unique By Design Vignette": "独具匠心的设计一隅",
  "An Artistic Statement": "艺术宣言",
  "Compact Elegance": "小巧而优雅",
  "Yellow Crystalline": "晶莹暖黄",
  "Golden Hour": "金色时刻",
  "A Workspace of Distinction": "卓然工作空间",
  "Refined Details": "精致细节",
  "Light & Focus": "光影与专注",
  "Design & Fine Art Books Corner": "设计与艺术书籍角",
  "Curated Vignette": "精选陈设一隅",
  "The Details Make The Design": "细节成就设计",
  "Light & Texture": "光影与质感",
  "Craftsmanship At Every Corner": "处处尽显匠心",
  "Boudoir": "私人起居室",
  "Master Suite": "主卧套房",
  "Guest Bedroom": "客房",
  "Accessories": "配饰",

  // Homepage footer and small overlays.
  "Appointment": "预约",
  "Write to Us": "联系我们",

  "About Us": "关于我们",
  "Contact Us": "联系我们",
  "Install App": "安装应用",
  "By using this site you agree to our": "使用本网站即表示您同意我们的",
  "Privacy Policy": "隐私政策",
  "Terms of Service": "服务条款",
  "Cookie Settings": "Cookie 设置",
  "All rights reserved.": "版权所有。",
  "For collectors & design professionals.": "服务收藏家与设计专业人士。",
  "Featured Read": "精选阅读",
  "Dismiss": "关闭",
  "Skip to main content": "跳转至主要内容",
  "Back to Product": "返回产品",
  "Back to Article": "返回文章",
  "Default Sorting": "默认排序",
  "Price: Low to High": "价格：从低到高",
  "Price: High to Low": "价格：从高到低",
  "New Launch": "最新推出",
};

export function translatePublicText(language: PublicLanguage, text: string): string {
  if (language === "id") {
    if (PUBLIC_TEXT_ID[text]) return PUBLIC_TEXT_ID[text];
    const trimmed = text.trim();
    if (PUBLIC_TEXT_ID[trimmed]) return text.replace(trimmed, PUBLIC_TEXT_ID[trimmed]);
    const all = text.match(/^View all (\d+) designers$/i);
    if (all?.[1]) return `Lihat semua ${all[1]} desainer`;
    const search = text.match(/^Search (\d+) designers(…)?$/i);
    if (search?.[1]) return `Cari di antara ${search[1]} desainer${search[2] ?? ""}`;
    const count = text.match(/^(\d+) designers?$/i);
    if (count?.[1]) return `${count[1]} desainer`;
    if (/^(?:limited |numbered and signed )?edition(?: of|$)/i.test(text)) return text
      .replace(/^Limited Edition/i, "Edisi Terbatas").replace(/^Numbered and Signed Edition/i, "Edisi Bernomor dan Ditandatangani")
      .replace(/^Edition/i, "Edisi").replace(/\bof\b/gi, "sebanyak").replace(/\bpieces\b/gi, "unit").replace(/\bplus\b/gi, "ditambah");
    return text;
  }
  if (language === "fr") {
    if (PUBLIC_TEXT_FR[text]) return PUBLIC_TEXT_FR[text];
    const trimmed = text.trim();
    if (PUBLIC_TEXT_FR[trimmed]) return text.replace(trimmed, PUBLIC_TEXT_FR[trimmed]);
    const all = text.match(/^View all (\d+) designers$/i);
    if (all?.[1]) return `Voir les ${all[1]} designers`;
    const search = text.match(/^Search (\d+) designers(…)?$/i);
    if (search?.[1]) return `Rechercher parmi ${search[1]} designers${search[2] ?? ""}`;
    return text;
  }
  if (language === "zh-CN") {
    if (ZH_TEXT[text]) return ZH_TEXT[text];
    const trimmed = text.trim();
    return ZH_TEXT[trimmed] ? text.replace(trimmed, ZH_TEXT[trimmed]) : text;
  }
  return text;
}

/** Translate only the public price prefix/unit, never its amount or currency. */
export function translatePublicPrice(language: PublicLanguage, label: string | null): string | null {
  if (language === "id" && label) return translatePublicText(language, label)
    .replace(/^From\s+/i, "Mulai dari ")
    .replace(/ \/ (?:per piece|each)$/i, " / unit");
  if (language === "fr" && label) return translatePublicText(language, label)
    .replace(/^From\s+/i, "À partir de ")
    .replace(/ \/ (?:per piece|each)$/i, " / pièce");
  if (!label || language !== "zh-CN") return label;
  return label
    .replace(/^From\s+/i, "起 ")
    .replace(/ \/ per piece$/i, "／件")
    .replace(/ \/ each$/i, "／件");
}

const ZH_PRODUCT_DESCRIPTORS: Record<string, string> = {
  "Diasec on Aluminium": "铝材 Diasec 装裱工艺",
};

/** Translate an allowlisted specification subtitle without altering finish or product names. */
export function translatePublicProductDescriptor(language: PublicLanguage, text: string): string {
  if (language === "fr" && text === "Diasec on Aluminium") return "Diasec sur aluminium";
  return language === "zh-CN" ? (ZH_PRODUCT_DESCRIPTORS[text] ?? text) : text;
}

/** Localise dimension prose, axes, units and count qualifiers without changing measurements. */
export function translatePublicDimensionText(language: PublicLanguage, text: string): string {
  if (language === "en") return text;
  if (language === "id") {
    const exact = translatePublicText(language, text);
    if (exact !== text) return exact;
    const count = text.trim().match(/^(\d+)\s+(doors?|drawers?|shelves|shelfs?|lights?|seats?|modules?)$/i);
    if (count?.[1] && count[2]) {
      const nouns: Record<string, string> = { door: "pintu", drawer: "laci", shelf: "rak", light: "lampu", seat: "tempat duduk", module: "modul" };
      const key = count[2].toLowerCase().replace(/s$/, "").replace(/^shelve$/, "shelf");
      return `${count[1]} ${nouns[key] ?? count[2]}`;
    }
    return text;
  }
  const exact = translatePublicText(language, text);
  if (exact !== text) return exact;
  if (language === "fr") {
    const count = text.trim().match(/^(\d+)\s+(doors?|drawers?|shelves|shelfs?|lights?|seats?|modules?)$/i);
    if (count?.[1] && count[2]) {
      const nouns: Record<string, string> = { door: "porte", drawer: "tiroir", shelf: "étagère", light: "lumière", seat: "place", module: "module" };
      const key = count[2].toLowerCase().replace(/s$/, "").replace(/^shelve$/, "shelf");
      return `${count[1]} ${nouns[key] ?? count[2]}${Number(count[1]) > 1 ? "s" : ""}`;
    }
    if (!/\d+(?:[.,]\d+)?\s*(?:[WDLH]\s*)?(?:cm|mm|m|in|inches)\b/i.test(text)) return text;
    const axes: Record<string, string> = { w: "L", d: "P", h: "H", l: "L", sh: "H. d’assise", ah: "H. d’accoudoir", ar: "H. d’accoudoir", dia: "Diam.", diam: "Diam." };
    return text
      .replace(/\bSeat\s+Height\.?\s*(?=\d)/gi, "H. d’assise ")
      .replace(/\bArm\s+Height\.?\s*(?=\d)/gi, "H. d’accoudoir ")
      .replace(/\b(SH|AH|AR|W|D|H|L|Dia|Diam)\.?\s*(?=\d)/gi, (_match, axis: string) => `${axes[axis.toLowerCase()] ?? axis} `)
      .replace(/(\d+(?:[.,]\d+)?)\s*(W|D|H|L)\b/gi, (_match, value: string, axis: string) => `${axes[axis.toLowerCase()] ?? axis} ${value}`)
      .replace(/\s*[xX×]\s*/g, " × ")
      .replace(/(\d+(?:[.,]\d+)?)\s*(in|inches)\b/gi, "$1 pouces")
      .replace(/\bwide\b/gi, "de large").replace(/\bdeep\b/gi, "de profondeur")
      .replace(/\bhigh\b/gi, "de haut").replace(/\blong\b/gi, "de long")
      .replace(/\s+/g, " ").trim();
  }
  const count = text.trim().match(/^(\d+)\s+(doors?|drawers?|shelves|shelfs?|lights?|seats?|modules?)$/i);
  if (count?.[1] && count[2]) {
    const nouns: Record<string, string> = { door: "扇门", drawer: "个抽屉", shelf: "层搁板", light: "盏灯", seat: "个座位", module: "个模块" };
    const key = count[2].toLowerCase().replace(/s$/, "").replace(/^shelve$/, "shelf");
    return `${count[1]} ${nouns[key] ?? count[2]}`;
  }
  // Materials and product names also pass through DimensionText. Only actual
  // recorded measurements may have axes, separators or units rewritten.
  if (!/\d+(?:[.,]\d+)?\s*(?:[WDLH]\s*)?(?:cm|mm|m|in|inches)\b/i.test(text)) return text;
  const axes: Record<string, string> = { w: "宽", d: "深", h: "高", l: "长", sh: "座高", ah: "扶手高", ar: "扶手高", dia: "直径", diam: "直径" };
  return text
    .replace(/\bSeat\s+Height\.?\s*(?=\d)/gi, "座高 ")
    .replace(/\bArm\s+Height\.?\s*(?=\d)/gi, "扶手高 ")
    .replace(/\b(SH|AH|AR|W|D|H|L|Dia|Diam)\.?\s*(?=\d)/gi, (_match, axis: string) => `${axes[axis.toLowerCase()] ?? axis} `)
    .replace(/(\d+(?:[.,]\d+)?)\s*(W|D|H|L)\b/gi, (_match, value: string, axis: string) => `${axes[axis.toLowerCase()] ?? axis} ${value}`)
    .replace(/\s*[xX×]\s*/g, " × ")
    .replace(/(\d+(?:[.,]\d+)?)\s*(cm|mm|m|in|inches)\b/gi, (_match, value: string, unit: string) => {
      const units: Record<string, string> = { cm: "厘米", mm: "毫米", m: "米", in: "英寸", inches: "英寸" };
      return `${value} ${units[unit.toLowerCase()] ?? unit}`;
    })
    .replace(/\bwide\b/gi, "宽")
    .replace(/\bdeep\b/gi, "深")
    .replace(/\bhigh\b/gi, "高")
    .replace(/\blong\b/gi, "长")
    .replace(/\s+/g, " ")
    .trim();
}

/** Translate generated control labels while leaving their underlying values intact. */
export function translatePublicControlText(language: PublicLanguage, text: string): string {
  const exact = translatePublicText(language, text);
  if (exact !== text || language === "en") return exact;
  if (language === "id") {
    const finishName = text.match(/^(.+?) Finish$/i);
    if (finishName?.[1] && !/^Select\s/i.test(text)) return `Finishing ${translatePublicText(language, finishName[1])}`;
    const finish = text.match(/^Select (?:Your|The) (.+?) Finish$/i);
    if (finish?.[1]) return `Pilih Finishing ${translatePublicText(language, finish[1])}`;
    const other = text.match(/^Select (?:Your|The) (.+)$/i);
    if (other?.[1]) return `Pilih ${translatePublicText(language, other[1])}`;
    const origin = text.match(/^Handcrafted in (?:the )?(.+)$/i);
    if (origin?.[1]) return `Dibuat dengan tangan di ${translatePublicText(language, origin[1])}`;
    const lead = text.match(/^Production lead time:\s*(.+)$/i);
    if (lead?.[1]) return `Waktu produksi: ${translatePublicControlText(language, lead[1])}`;
    const weeks = text.match(/^(\d+(?:\s*[-–]\s*\d+)?)\s*weeks?$/i);
    if (weeks?.[1]) return `${weeks[1]} minggu`;
    return text;
  }
  if (language === "fr") {
    const finishName = text.match(/^(.+?) Finish$/i);
    if (finishName?.[1] && !/^Select\s/i.test(text)) return `Finition : ${translatePublicText(language, finishName[1])}`;
    const finish = text.match(/^Select (?:Your|The) (.+?) Finish$/i);
    if (finish?.[1]) return `Choisir la finition : ${translatePublicText(language, finish[1])}`;
    const other = text.match(/^Select (?:Your|The) (.+)$/i);
    if (other?.[1]) return `Choisir : ${translatePublicText(language, other[1])}`;
    const origin = text.match(/^Handcrafted in (?:the )?(.+)$/i);
    if (origin?.[1]) return `Fabriqué à la main — ${translatePublicText(language, origin[1])}`;
    const lead = text.match(/^Production lead time:\s*(.+)$/i);
    if (lead?.[1]) return `Délai de fabrication : ${translatePublicControlText(language, lead[1])}`;
    const weeks = text.match(/^(\d+(?:\s*[-–]\s*\d+)?)\s*weeks?$/i);
    if (weeks?.[1]) return `${weeks[1]} semaine${weeks[1] === "1" ? "" : "s"}`;
    return text;
  }
  const finishName = text.match(/^(.+?) Finish$/i);
  if (finishName?.[1] && !/^Select\s/i.test(text)) return `${translatePublicText(language, finishName[1])}饰面`;
  const finish = text.match(/^Select (?:Your|The) (.+?) Finish$/i);
  if (finish?.[1]) return `选择${translatePublicText(language, finish[1])}饰面`;
  const other = text.match(/^Select (?:Your|The) (.+)$/i);
  if (other?.[1]) return `选择${translatePublicText(language, other[1])}`;
  const origin = text.match(/^Handcrafted in (?:the )?(.+)$/i);
  if (origin?.[1]) return `${translatePublicText(language, origin[1])}手工制作`;
  const lead = text.match(/^Production lead time:\s*(.+)$/i);
  if (lead?.[1]) return `生产周期：${translatePublicControlText(language, lead[1])}`;
  const weeks = text.match(/^(\d+(?:\s*[-–]\s*\d+)?)\s*weeks?$/i);
  if (weeks?.[1]) return `${weeks[1]} 周`;
  return text;
}
