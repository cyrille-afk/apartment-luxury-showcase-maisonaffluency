import DataRightsRequest from "@/components/privacy/DataRightsRequest";

const ChinesePrivacyContent = () => (
  <div className="space-y-10 font-body text-sm leading-relaxed text-muted-foreground">
    <section>
      <h2 className="font-display text-lg text-foreground mb-3">1. 概述与数据架构</h2>
      <p className="mb-3">Maison Affluency 致力于以完全透明的方式处理您的个人及企业数据。本政策说明我们如何在公共网站、高级 PWA 独立应用及专用 <code className="px-1.5 py-0.5 bg-muted rounded text-xs">/trade/*</code> 企业工作区中收集、处理和保护您的信息。</p>
      <p>作为一家总部位于新加坡、服务全球客户的公司，我们实行严格的<strong className="text-foreground">“预先同意”</strong>模式。除下述不使用 Cookie 的基础访问统计外，在您通过偏好管理中心明确、主动地同意之前，任何非必要的跟踪像素、分析工具或第三方行为脚本都不会在您的浏览器或设备上运行。</p>
    </section>
    <section>
      <h2 className="font-display text-lg text-foreground mb-3">2. 精细化 Cookie 与跟踪机制</h2>
      <p className="mb-4">我们将自动数据收集工具分为四个不同类别。您可以随时打开主页面页脚的<strong className="text-foreground">Cookie Settings</strong>，修改或撤回您的偏好。</p>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/50"><tr>
            <th className="px-4 py-3 font-display text-foreground font-medium">Cookie 类别</th>
            <th className="px-4 py-3 font-display text-foreground font-medium">功能与说明</th>
            <th className="px-4 py-3 font-display text-foreground font-medium">默认状态</th>
            <th className="px-4 py-3 font-display text-foreground font-medium">相关数据处理方</th>
          </tr></thead>
          <tbody className="divide-y divide-border">
            <tr><td className="px-4 py-3 align-top font-medium text-foreground">严格必要</td><td className="px-4 py-3 align-top">对平台核心安全、用户安全身份验证及购物车保存必不可少。</td><td className="px-4 py-3 align-top font-medium text-foreground">始终启用</td><td className="px-4 py-3 align-top">Supabase Auth、Stripe（高级反欺诈遥测）</td></tr>
            <tr><td className="px-4 py-3 align-top font-medium text-foreground">功能性</td><td className="px-4 py-3 align-top">记住本地显示货币、语言选择及基本界面系统偏好。</td><td className="px-4 py-3 align-top italic">同意前停用</td><td className="px-4 py-3 align-top">浏览器本地存储框架</td></tr>
            <tr><td className="px-4 py-3 align-top font-medium text-foreground">分析</td><td className="px-4 py-3 align-top">衡量流量、客户浏览路径及页面速度，以改善用户体验。</td><td className="px-4 py-3 align-top italic">同意前停用</td><td className="px-4 py-3 align-top">Google Analytics 4、Hotjar</td></tr>
            <tr><td className="px-4 py-3 align-top font-medium text-foreground">营销与定向</td><td className="px-4 py-3 align-top">衡量营销活动成效，并控制精选产品更新及相关信息的推送。</td><td className="px-4 py-3 align-top italic">同意前停用</td><td className="px-4 py-3 align-top">Resend Tracking、Twilio、Meta Pixel</td></tr>
          </tbody>
        </table>
      </div>
      <p className="mt-4 italic">注：为遵守欧盟 GDPR 第 7(1) 条，您对跟踪偏好的每次修改都会安全记录在不可篡改的服务器端日志中，其中包含加密的设备指纹、时间戳及政策版本代码，作为具有法律约束力的审计记录。</p>
      <div className="mt-6 space-y-3">
        <h3 className="font-display text-base text-foreground">Lovable 分析</h3>
        <p>Lovable 的分析工具不使用 Cookie，不在您的设备上存储任何内容，不保留 IP 地址，也不会识别您的身份。Lovable 代表我们收集这些数据。<a href="https://lovable.dev/privacy" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Lovable 的隐私政策</a>说明了其数据处理方式。</p>
        <p>该工具记录所访问的页面、访客来源、所在国家、浏览器、操作系统和设备类型，以及停留时间、页面加载速度、错误、点击和我们网站发送的事件。详细数据保留 90 天，每日汇总保留一年。</p>
        <p>在需要事先征得同意的地区，我们仅在您接受后记录点击及其他操作；在其他地区，我们会记录这些操作，直至您选择退出。如您的浏览器发送 Global Privacy Control 信号，我们绝不会记录这些操作。您的选择会在浏览器中保存 180 天。</p>
        <p>无论您在 Cookie 横幅中作何选择，我们都会为每位访客统计基础访问数据，包括所访问页面、页面停留时间、加载速度及错误。这不使用 Cookie，也不会识别您的身份。</p>
      </div>
      <div className="mt-6 space-y-3">
        <h3 className="font-display text-base text-foreground">托管 Cookie</h3>
        <p>我们的托管服务提供商会设置一个严格必要的 Cookie，确保您加载的每个页面均来自同一网站版本。该 Cookie 不包含任何有关您的信息，并会在 7 天内过期。</p>
      </div>
      <div className="mt-6 space-y-3">
        <h3 className="font-display text-base text-foreground">其他服务提供商</h3>
        <p>仅在您同意分析后，Google Analytics 4 才会接收页面及互动数据。当您选择使用 Google 登录时，Google 身份验证服务会接收所需的账户信息。Stripe 在结账时处理付款、账单及反欺诈数据。Cloudinary 托管并传输媒体文件，同时处理检索这些文件所需的技术请求。Cloudflare Turnstile 处理技术请求数据，以保护表单免受自动化滥用。</p>
      </div>
    </section>
    <section>
      <h2 className="font-display text-lg text-foreground mb-3">3. 贸易注册与反欺诈审核</h2>
      <p className="mb-3">当企业通过我们的<strong className="text-foreground">贸易注册表</strong>申请批发访问权限时，我们会执行严格的服务器端验证程序，以保护平台的完整性：</p>
      <ul className="list-disc pl-6 space-y-3">
        <li><strong className="text-foreground">收集的数据：</strong>注册企业名称、法定经营地址、英国／欧盟增值税号、当地税务登记信息（例如新加坡 UEN），以及身份验证文件（例如护照和营业执照）。</li>
        <li><strong className="text-foreground">自动筛查与人工验证：</strong>上传文件会经过二进制签名验证及 SHA-256 加密指纹检查，以识别重复或被修改的记录。AI 子程序会检查元数据中是否存在篡改迹象；但是，<strong className="text-foreground">我们不会作出任何自动化决定</strong>。所有账户都会安全保存在 <code className="px-1.5 py-0.5 bg-muted rounded text-xs">Pending_Human_Review</code> 队列中，直至管理员批准。</li>
        <li><strong className="text-foreground">严格的删除期限：</strong>如果贸易申请被合规团队拒绝，所有上传的验证文件（护照及执照）都会在<strong className="text-foreground">整整 14 天后从我们的云存储中永久自动删除</strong>。仅保留匿名化的历史决定记录。</li>
      </ul>
    </section>
    <section>
      <h2 className="font-display text-lg text-foreground mb-3">4. 国际跨境传输与税务</h2>
      <p className="mb-3">Maison Affluency 通过新加坡枢纽并采用<strong className="text-foreground">完税后交货（DDP）清关模式</strong>管理物流，因此您的交易及地址数据会按照以下特定操作保障措施处理：</p>
      <ul className="list-disc pl-6 space-y-3">
        <li><strong className="text-foreground">第三方处理：</strong>为在结账时精确计算当地税费，您输入的增值税号或企业税号会通过安全聚合服务实时验证，这些服务接入<strong className="text-foreground">欧盟 VIES</strong>及<strong className="text-foreground">英国 HMRC API</strong>网络。</li>
        <li><strong className="text-foreground">到岸成本数据：</strong>商品明细及匹配的 <strong className="text-foreground">HS6 海关编码</strong>会安全传输给我们的合作承运商（包括 DHL Express、FedEx 和 UPS），由其代表您办理跨境清关及法定海关舱单。</li>
        <li><strong className="text-foreground">数据托管：</strong>我们的数据库架构采用安全的全球节点。将欧洲公民数据传输至欧盟以外的云环境时，会通过服务合同中的标准合同条款（SCC）提供保护。</li>
      </ul>
    </section>
    <section>
      <h2 className="font-display text-lg text-foreground mb-3">5. 数据保留与您的合法权利</h2>
      <ul className="list-disc pl-6 space-y-3">
        <li><strong className="text-foreground">保留期限：</strong>营销漏斗令牌及放弃购物车跟踪记录最多保留 <strong className="text-foreground">180 天</strong>，随后自动过期。已确认交易的账单数据须依法保留 <strong className="text-foreground">7 年</strong>，以遵守新加坡企业会计及税务法规。</li>
        <li><strong className="text-foreground">您的权利：</strong>无论您身处何地，Maison Affluency 均向所有用户提供基本隐私权利。您有权要求<strong className="text-foreground">完整导出个人数据档案</strong>、要求<strong className="text-foreground">更正不准确的信息</strong>，或对非税务记录行使<strong className="text-foreground">删除权（“被遗忘权”）</strong>。</li>
      </ul>
      <p className="mt-3">您可以通过下方表单提交正式请求，或写信至 <a href="mailto:privacy@maisonaffluency.com" className="text-primary hover:underline">privacy@maisonaffluency.com</a>。每项请求均会记录法定的 30 天回复期限，并由我们的合规团队处理。</p>
      <DataRightsRequest />
    </section>
  </div>
);

export default ChinesePrivacyContent;
