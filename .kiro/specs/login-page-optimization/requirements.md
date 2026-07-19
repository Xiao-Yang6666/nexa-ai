# Requirements Document

## Introduction

本需求文档定义了 Nexa AI 登录页面的优化方案。Nexa AI 是一个 AI 网关 SaaS 平台，提供"一个 base_url 直连全球大模型"的服务。当前登录页面已实现基础功能（邮箱/用户名登录、密码显隐、记住我、第三方登录），本次优化旨在提升用户体验、安全性和转化率。

优化范围包括：表单验证增强、错误提示改进、加载状态优化、可访问性提升、性能优化和安全加固。

## Glossary

- **Login_Page**: 位于 `/login` 路由的登录页面，使用 AuthSplitLayout 布局和 LoginForm 组件
- **LoginForm**: 登录表单组件，位于 `frontend/src/features/account/components/LoginForm.tsx`
- **User**: 使用 Nexa AI 平台的用户，包括普通用户和管理员
- **Validation_Engine**: 表单验证引擎，负责校验用户输入的格式和有效性
- **Error_Message**: 向用户展示的错误提示信息
- **Loading_State**: 登录请求处理期间的界面状态
- **Accessibility**: 页面对辅助技术（屏幕阅读器等）的支持
- **Session**: 用户登录后的会话状态
- **Rate_Limiter**: 防止暴力破解的请求频率限制机制

## Requirements

### Requirement 1: 增强表单验证

**User Story:** 作为用户，我希望在提交前就能发现输入错误，这样可以更快修正问题完成登录。

#### Acceptance Criteria

1. WHEN 用户输入邮箱格式的账号, THE Validation_Engine SHALL 验证邮箱格式的合法性（符合 RFC 5322）
2. WHEN 用户输入的账号长度小于 3 个字符, THE Validation_Engine SHALL 标记该字段为无效
3. WHEN 用户输入的密码长度小于 8 个字符, THE Validation_Engine SHALL 标记该字段为无效
4. WHEN 用户失焦（blur）账号或密码字段, THE Validation_Engine SHALL 立即执行该字段的验证
5. WHEN 验证失败, THE LoginForm SHALL 在字段下方显示具体的错误原因（而非仅显示红色边框）
6. THE Validation_Engine SHALL 在用户开始输入后清除该字段的错误状态

### Requirement 2: 改进错误提示体验

**User Story:** 作为用户，我希望看到清晰的错误提示信息，这样可以快速理解问题并采取正确的操作。

#### Acceptance Criteria

1. WHEN 登录失败且原因为"用户不存在", THE LoginForm SHALL 显示"邮箱或用户名不存在，请检查后重试或注册新账号"
2. WHEN 登录失败且原因为"密码错误", THE LoginForm SHALL 显示"密码错误，请重试或点击忘记密码"
3. WHEN 登录失败且原因为"账号被锁定", THE LoginForm SHALL 显示"账号已被锁定，请联系客服或 30 分钟后重试"
4. WHEN 网络请求超时, THE LoginForm SHALL 显示"网络连接超时，请检查网络后重试"
5. WHEN 服务器返回 500 错误, THE LoginForm SHALL 显示"服务暂时不可用，请稍后重试"
6. THE Error_Message SHALL 在错误消息框中包含 aria-live="polite" 属性以支持屏幕阅读器

### Requirement 3: 优化加载状态

**User Story:** 作为用户，我希望在登录过程中看到明确的进度反馈，这样可以知道系统正在处理我的请求。

#### Acceptance Criteria

1. WHEN 用户点击登录按钮, THE LoginForm SHALL 禁用表单所有输入字段
2. WHEN 登录请求进行中, THE LoginForm SHALL 在登录按钮上显示加载动画（旋转图标）
3. WHEN 登录请求进行中, THE LoginForm SHALL 将按钮文本更改为"登录中…"
4. WHEN 登录请求完成（成功或失败）, THE LoginForm SHALL 在 100ms 内恢复表单可编辑状态
5. WHEN 登录成功开始跳转, THE LoginForm SHALL 显示"登录成功，正在跳转…"消息持续至页面跳转完成
6. IF 登录请求超过 10 秒未响应, THEN THE LoginForm SHALL 自动取消请求并显示超时错误

### Requirement 4: 提升可访问性

**User Story:** 作为使用辅助技术的用户，我希望能够完全通过键盘和屏幕阅读器完成登录，这样可以无障碍地使用平台。

#### Acceptance Criteria

1. THE LoginForm SHALL 为所有表单字段提供明确的 label 元素关联
2. THE LoginForm SHALL 为密码显隐按钮添加 aria-label="显示密码" 或 "隐藏密码"
3. WHEN 验证错误发生, THE LoginForm SHALL 使用 aria-describedby 将错误消息关联到对应字段
4. THE LoginForm SHALL 确保所有交互元素的焦点指示器清晰可见（至少 2px 边框）
5. THE LoginForm SHALL 支持 Tab 键在表单字段间导航，Enter 键提交表单
6. THE LoginForm SHALL 为"记住我"复选框添加 aria-label="记住我的登录状态"
7. WHEN 页面加载完成, THE LoginForm SHALL 自动聚焦到账号输入字段

### Requirement 5: 实现客户端性能优化

**User Story:** 作为用户，我希望登录页面能够快速加载和响应，这样可以节省时间提高效率。

#### Acceptance Criteria

1. THE Login_Page SHALL 确保首次内容绘制（FCP）在 1.5 秒内完成
2. THE Login_Page SHALL 确保最大内容绘制（LCP）在 2.5 秒内完成
3. THE LoginForm SHALL 使用防抖（debounce）处理实时验证，延迟 300ms
4. THE Login_Page SHALL 预加载关键字体和图标资源
5. THE LoginForm SHALL 懒加载第三方登录组件（OAuthRow）
6. THE Login_Page SHALL 在构建时优化图像资源（WebP 格式，响应式尺寸）

### Requirement 6: 增强安全性

**User Story:** 作为用户，我希望我的登录过程是安全的，这样可以保护我的账号不被他人恶意访问。

#### Acceptance Criteria

1. THE LoginForm SHALL 在密码字段上禁用自动完成功能（autocomplete="current-password" 仅限密码管理器）
2. THE LoginForm SHALL 在检测到连续 5 次登录失败后显示验证码（需后端支持）
3. THE LoginForm SHALL 阻止密码字段的复制粘贴操作（可选，需用户反馈确认）
4. WHEN 用户成功登录, THE Login_Page SHALL 清除表单中的密码值
5. THE LoginForm SHALL 确保所有登录请求通过 HTTPS 协议发送
6. WHERE 浏览器支持 Credential Management API, THE LoginForm SHALL 支持保存和自动填充凭据

### Requirement 7: 实现"记住我"功能

**User Story:** 作为频繁使用平台的用户，我希望勾选"记住我"后在一段时间内无需重复登录，这样可以提高使用便利性。

#### Acceptance Criteria

1. WHEN 用户勾选"记住我"并登录成功, THE Session SHALL 设置过期时间为 30 天
2. WHEN 用户未勾选"记住我"并登录成功, THE Session SHALL 设置过期时间为 24 小时
3. THE LoginForm SHALL 在本地存储（localStorage）中记录"记住我"的勾选状态
4. WHEN 用户返回登录页面, THE LoginForm SHALL 根据上次的选择预填"记住我"复选框
5. THE Session SHALL 使用 HttpOnly 和 Secure 标记的 Cookie 存储会话令牌

### Requirement 8: 实现"忘记密码"流程

**User Story:** 作为忘记密码的用户，我希望能够通过邮箱重置密码，这样可以重新获得账号访问权限。

#### Acceptance Criteria

1. WHEN 用户点击"忘记密码"链接, THE Login_Page SHALL 跳转到 `/forgot-password` 页面
2. THE Forgot_Password_Page SHALL 显示邮箱输入字段和提交按钮
3. WHEN 用户提交有效邮箱, THE System SHALL 发送密码重置邮件到该邮箱
4. THE System SHALL 在 5 分钟内限制同一邮箱只能请求 1 次密码重置
5. THE Forgot_Password_Page SHALL 显示"重置邮件已发送，请检查你的邮箱"确认消息
6. THE Reset_Email SHALL 包含有效期为 1 小时的重置链接

### Requirement 9: 优化移动端体验

**User Story:** 作为移动设备用户，我希望登录页面在手机上也能流畅使用，这样可以在任何场景下访问平台。

#### Acceptance Criteria

1. THE Login_Page SHALL 在视口宽度小于 768px 时使用单列布局（隐藏品牌侧边栏）
2. THE LoginForm SHALL 确保所有可点击元素的最小尺寸为 44x44 像素
3. THE LoginForm SHALL 为账号字段设置 `inputmode="email"` 以触发移动端邮箱键盘
4. THE LoginForm SHALL 为密码字段禁用自动大写（autocapitalize="off"）
5. THE Login_Page SHALL 禁用双击缩放（user-scalable=no）但允许捏合缩放
6. THE LoginForm SHALL 确保表单在虚拟键盘弹出时仍可见（调整视口）

### Requirement 10: 实现登录分析和监控

**User Story:** 作为产品经理，我希望能够追踪登录页面的用户行为和转化率，这样可以持续优化用户体验。

#### Acceptance Criteria

1. WHEN 用户访问登录页面, THE Login_Page SHALL 记录页面访问事件（包含来源 URL）
2. WHEN 用户点击登录按钮, THE LoginForm SHALL 记录登录尝试事件
3. WHEN 登录成功, THE LoginForm SHALL 记录登录成功事件（包含用户角色）
4. WHEN 登录失败, THE LoginForm SHALL 记录登录失败事件（包含失败原因类型，不含敏感信息）
5. WHEN 用户点击第三方登录按钮, THE OAuthRow SHALL 记录第三方登录尝试事件（包含提供商名称）
6. THE Login_Page SHALL 记录首次内容绘制（FCP）和最大内容绘制（LCP）性能指标

## Notes

- 当前登录页面已实现基础功能，本次优化重点在用户体验和安全性提升
- 部分需求（如验证码、速率限制）需要后端 API 支持，需协调后端开发
- 性能指标需要使用 Next.js 内置的 Web Vitals 监控
- 所有分析事件应遵守隐私政策，不收集敏感个人信息
- 移动端优化需要在真实设备上进行测试验证
