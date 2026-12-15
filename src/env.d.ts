declare module '*.module.css' {
  const classes: Record<string, string>
  export default classes
}

declare module '*.css' {}

/** 公开 API 的地址，见 rspack.config.ts 的 createConfig */
declare const __API_ORIGIN__: string

/** 请求携带的模型名，见 rspack.config.ts 的 createConfig（官方直连与网关渠道模型名不同） */
declare const __CHAT_MODEL__: string

/** 构建时间戳（本地时区字符串），用于设置页展示包版本，防止新旧包混发 */
declare const __BUILD_TIME__: string

/** 演示构建开关（见 rspack.config.ts 的 createConfig）：true 时导入链接白名单额外放行演示直链，仅演示机用，分发版恒为 false */
declare const __DEMO_IMPORT__: boolean

/** Prism 语言包通过副作用注册到全局 Prism */
declare module 'prismjs/components/*' {}

/** KaTeX 化学公式扩展通过副作用注册到 KaTeX */
declare module 'katex/contrib/mhchem' {}
