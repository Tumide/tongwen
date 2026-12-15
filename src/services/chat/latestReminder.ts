import { getRegionName, provinces, type UserLocation } from '../location.js'
import type { Locale } from '../settings.js'
import { formatDate } from '../../utils/format.js'
import { translate } from '../../i18n/index.js'

const locationName = (location: UserLocation | null, locale: Locale): string => {
  if (!location) {
    return ''
  }
  if (location.region === 'CN' && locale === 'zh-CN') {
    const province = provinces.find((item) => item.code === location.province)
    const city = province?.cities.find((item) => item.code === location.city)
    return city?.name ?? province?.name ?? getRegionName('CN', locale)
  }
  return getRegionName(location.region, locale)
}

/**
 * 官方约定的五段运行时信息：日期、星期（按提醒语言）、位置（可空）、平台、语言。
 * 官方对 latest_reminder 内容做强格式校验（恰好 5 段，多一段即解析错位报「unknown platform」），
 * 不得携带卡名等自定义内容；人设卡信号由 system 尾部承载（store.ts）。
 * 日期与星期使用浏览器本地时区，避免 UTC 日期跨日。
 */
export const createLatestReminder = (
  { locale, location }: { locale: Locale; location: UserLocation | null },
  now = new Date()
): string => {
  const lines = [
    formatDate(now),
    new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(now),
    locationName(location, locale),
    'Web',
    translate('latestReminderLanguage'),
  ]
  return lines.join(',')
}
