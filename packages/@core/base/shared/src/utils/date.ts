import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone.js';
import utc from 'dayjs/plugin/utc.js';

import { getErrorMessage } from './error';

dayjs.extend(utc);
dayjs.extend(timezone);

type FormatDate = Date | dayjs.Dayjs | number | string;

type Format =
  | 'HH'
  | 'HH:mm'
  | 'HH:mm:ss'
  | 'YYYY'
  | 'YYYY-MM'
  | 'YYYY-MM-DD'
  | 'YYYY-MM-DD HH'
  | 'YYYY-MM-DD HH:mm'
  | 'YYYY-MM-DD HH:mm:ss'
  | (string & {});

export function formatDate(time?: FormatDate, format: Format = 'YYYY-MM-DD') {
  if (time === undefined || time === null || time === '') {
    return '';
  }
  try {
    // 后端约定所有时间都按 UTC 传输（带 Z）。历史/极少数裸串（'2026-12-12 10:00:00'）
    // 若直接 dayjs(time) 会被当浏览器本地时间 —— 这里兜底补 Z 按 UTC 解析，
    // 保证「绝对时刻」语义不被浏览器本地时区篡改。
    let input: FormatDate = time;
    if (typeof time === 'string' && isTimezoneLessString(time)) {
      input = `${time.replace(' ', 'T')}Z`;
    }
    const date = dayjs.isDayjs(input) ? input : dayjs(input);
    if (!date.isValid()) {
      throw new Error('Invalid date');
    }
    return date.tz().format(format);
  } catch (error) {
    console.error(`Error formatting date: ${getErrorMessage(error)}`);
    return String(time ?? '');
  }
}

/**
 * 判断一个时间串是否「不带时区信息」。
 * 带 Z / 带 +08:00 / 带 +0800 的视为已有时区，原样解析。
 */
function isTimezoneLessString(value: string): boolean {
  if (/[Zz]$/.test(value)) return false;
  if (/[+-]\d{2}:?\d{2}$/.test(value)) return false;
  // 只处理「日期 + 可选时间」形态，其它（纯时间、非法串）交给 dayjs 自己判断
  return /^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?)?$/.test(value);
}

export function formatDateTime(time?: FormatDate) {
  return formatDate(time, 'YYYY-MM-DD HH:mm:ss');
}

export function isDate(value: any): value is Date {
  return value instanceof Date;
}

export function isDayjsObject(value: any): value is dayjs.Dayjs {
  return dayjs.isDayjs(value);
}

/**
 * 获取当前时区
 * @returns 当前时区
 */
export const getSystemTimezone = () => {
  return dayjs.tz.guess();
};

/**
 * 自定义设置的时区
 */
let currentTimezone = getSystemTimezone();

/**
 * 设置默认时区
 * @param timezone
 */
export const setCurrentTimezone = (timezone?: string) => {
  currentTimezone = timezone || getSystemTimezone();
  dayjs.tz.setDefault(currentTimezone);
};

/**
 * 获取设置的时区
 * @returns 设置的时区
 */
export const getCurrentTimezone = () => {
  return currentTimezone;
};
