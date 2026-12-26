// 频道分类目录：国家 / 省 / 市 + 类型
// - 中文频道优先按频道名里的地名、台标别名判断
// - 海外频道优先用 tvg-country / tvg-id 的 ISO 后缀，其次用国家名和常见品牌
// - 港澳台单独成区，避免被“明珠”“凤凰”等影视词误伤
import fs from 'node:fs';

const REGIONS = JSON.parse(fs.readFileSync(new URL('./cn-regions.json', import.meta.url), 'utf8'));

// ---------- 简繁 & 全角归一 ----------
const TRAD = {
  臺: '台', 視: '视', 頻: '频', 電: '电', 東: '东', 華: '华', 鳳: '凤', 龍: '龙', 廣: '广',
  門: '门', 無: '无', 綫: '线', 線: '线', 報: '报', 體: '体', 財: '财', 經: '经', 濟: '济',
  藝: '艺', 綜: '综', 戲: '戏', 劇: '剧', 衛: '卫', 際: '际', 聞: '闻', 樂: '乐', 動: '动',
  聽: '听', 聲: '声', 車: '车', 訊: '讯', 號: '号', 灣: '湾', 縣: '县', 區: '区', 鎮: '镇',
  鄉: '乡', 農: '农', 業: '业', 風: '风', 雲: '云', 陽: '阳', 陰: '阴', 陝: '陕', 遼: '辽',
  寧: '宁', 內: '内', 瓊: '琼', 贛: '赣', 閩: '闽', 粵: '粤', 晉: '晋', 魯: '鲁', 蘇: '苏',
  滬: '沪', 國: '国', 產: '产', 醫: '医', 藥: '药', 兒: '儿', 畫: '画', 紀: '纪', 錄: '录',
  實: '实', 時: '时', 間: '间', 頭: '头', 條: '条', 網: '网', 絡: '络', 數: '数', 碼: '码',
  點: '点', 場: '场', 館: '馆', 廳: '厅', 廚: '厨', 飲: '饮', 書: '书', 雜: '杂', 誌: '志',
  證: '证', 銀: '银', 險: '险', 購: '购', 遊: '游', 氣: '气', 語: '语', 說: '说', 愛: '爱',
  戀: '恋', 親: '亲', 長: '长', 妝: '妆', 療: '疗', 養: '养', 運: '运', 賽: '赛', 競: '竞',
  學: '学', 歷: '历', 發: '发', 現: '现', 驚: '惊', 懸: '悬', 偵: '侦', 戰: '战', 軍: '军',
  裝: '装', 脫: '脱', 聯: '联', 歡: '欢', 慶: '庆', 禮: '礼', 頒: '颁', 獎: '奖', 爾: '尔',
  籃: '篮', 舉: '举', 徑: '径', 壺: '壶', 馬: '马', 將: '将', 圍: '围', 橋: '桥', 撲: '扑',
  齡: '龄', 欖: '榄', 壘: '垒', 術: '术', 樣: '样', 單: '单', 與: '与', 為: '为', 這: '这',
  個: '个', 們: '们', 來: '来', 會: '会', 後: '后', 裡: '里', 裏: '里', 麼: '么', 沒: '没',
  給: '给', 讓: '让', 從: '从', 對: '对', 開: '开', 關: '关', 難: '难', 讀: '读', 寫: '写',
  覺: '觉', 習: '习', 貿: '贸', 買: '买', 賣: '卖', 價: '价', 貴: '贵', 費: '费', 賺: '赚',
  營: '营', 銷: '销', 銷: '销', 紙: '纸', 圖: '图', 閱: '阅', 員: '员', 導: '导', 編: '编',
  攝: '摄', 像: '像', 層: '层', 島: '岛', 嶼: '屿', 輪: '轮', 機: '机', 飛: '飞', 軟: '软',
  盤: '盘', 鍵: '键', 錢: '钱', 幣: '币', 婦: '妇', 僑: '侨', 於: '于', 鄉: '乡', 縣: '县',
  區: '区', 臺: '台', 餘: '余', 亞: '亚', 歐: '欧', 撫: '抚', 韓: '韩', 紐: '纽', 蘭: '兰', 羅: '罗', 義: '义', 烏: '乌', 鐵: '铁', 機: '机', 場: '场', 開: '开', 關: '关', 錢: '钱', 濱: '滨', 瀋: '沈', 灣: '湾', 萬: '万', 納: '纳', 緯: '纬', 隨: '随', 當: '当', 豬: '猪', 點: '点', 頻: '频',
};

export function simplify(s = '') {
  let out = '';
  for (const ch of String(s)) out += TRAD[ch] || ch;
  return out.replace(/[\uFF01-\uFF5E]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/\u3000/g, ' ');
}

// ---------- 类型 ----------
export const TYPE_ORDER = [
  'general', 'news', 'finance', 'sports', 'movie', 'variety', 'documentary',
  'education', 'kids', 'music', 'opera', 'law', 'military', 'agriculture',
  'life', 'traffic', 'shopping', 'radio', 'other',
];
export const TYPE_LABELS = {
  general: '综合', news: '新闻', finance: '财经', sports: '体育', movie: '影视剧场',
  variety: '综艺娱乐', documentary: '纪录', education: '科教', kids: '少儿',
  music: '音乐', opera: '戏曲曲艺', law: '法治', military: '军事',
  agriculture: '农业', life: '生活', traffic: '交通', shopping: '购物',
  radio: '广播', other: '其他',
};

// ---------- 国家 / 地区 ----------
export const COUNTRIES = {
  CN: { name: '中国', slug: 'cn' },
  HK: { name: '中国香港', short: '香港', slug: 'hk' },
  MO: { name: '中国澳门', short: '澳门', slug: 'mo' },
  TW: { name: '中国台湾', short: '台湾', slug: 'tw' },
  US: { name: '美国', slug: 'us' }, CA: { name: '加拿大', slug: 'ca' },
  MX: { name: '墨西哥', slug: 'mx' }, BR: { name: '巴西', slug: 'br' },
  AR: { name: '阿根廷', slug: 'ar' }, CL: { name: '智利', slug: 'cl' },
  CO: { name: '哥伦比亚', slug: 'co' }, PE: { name: '秘鲁', slug: 'pe' },
  BO: { name: '玻利维亚', slug: 'bo' }, CR: { name: '哥斯达黎加', slug: 'cr' },
  CU: { name: '古巴', slug: 'cu' }, DO: { name: '多米尼加', slug: 'do' },
  EC: { name: '厄瓜多尔', slug: 'ec' }, PY: { name: '巴拉圭', slug: 'py' },
  UY: { name: '乌拉圭', slug: 'uy' }, VE: { name: '委内瑞拉', slug: 've' },
  PA: { name: '巴拿马', slug: 'pa' }, GT: { name: '危地马拉', slug: 'gt' },
  HN: { name: '洪都拉斯', slug: 'hn' }, SV: { name: '萨尔瓦多', slug: 'sv' },
  NI: { name: '尼加拉瓜', slug: 'ni' }, JM: { name: '牙买加', slug: 'jm' },
  TT: { name: '特立尼达和多巴哥', slug: 'tt' }, HT: { name: '海地', slug: 'ht' },
  PR: { name: '波多黎各', slug: 'pr' },
  GB: { name: '英国', slug: 'gb' }, FR: { name: '法国', slug: 'fr' }, DE: { name: '德国', slug: 'de' },
  IT: { name: '意大利', slug: 'it' }, ES: { name: '西班牙', slug: 'es' }, PT: { name: '葡萄牙', slug: 'pt' },
  NL: { name: '荷兰', slug: 'nl' }, BE: { name: '比利时', slug: 'be' }, CH: { name: '瑞士', slug: 'ch' },
  AT: { name: '奥地利', slug: 'at' }, SE: { name: '瑞典', slug: 'se' }, NO: { name: '挪威', slug: 'no' },
  DK: { name: '丹麦', slug: 'dk' }, FI: { name: '芬兰', slug: 'fi' }, IE: { name: '爱尔兰', slug: 'ie' },
  IS: { name: '冰岛', slug: 'is' }, PL: { name: '波兰', slug: 'pl' }, CZ: { name: '捷克', slug: 'cz' },
  SK: { name: '斯洛伐克', slug: 'sk' }, HU: { name: '匈牙利', slug: 'hu' }, RO: { name: '罗马尼亚', slug: 'ro' },
  BG: { name: '保加利亚', slug: 'bg' }, GR: { name: '希腊', slug: 'gr' }, TR: { name: '土耳其', slug: 'tr' },
  RU: { name: '俄罗斯', slug: 'ru' }, UA: { name: '乌克兰', slug: 'ua' }, BY: { name: '白俄罗斯', slug: 'by' },
  MD: { name: '摩尔多瓦', slug: 'md' }, RS: { name: '塞尔维亚', slug: 'rs' }, HR: { name: '克罗地亚', slug: 'hr' },
  SI: { name: '斯洛文尼亚', slug: 'si' }, BA: { name: '波黑', slug: 'ba' }, ME: { name: '黑山', slug: 'me' },
  MK: { name: '北马其顿', slug: 'mk' }, AL: { name: '阿尔巴尼亚', slug: 'al' }, LT: { name: '立陶宛', slug: 'lt' },
  LV: { name: '拉脱维亚', slug: 'lv' }, EE: { name: '爱沙尼亚', slug: 'ee' }, GE: { name: '格鲁吉亚', slug: 'ge' },
  AM: { name: '亚美尼亚', slug: 'am' }, AZ: { name: '阿塞拜疆', slug: 'az' }, KZ: { name: '哈萨克斯坦', slug: 'kz' },
  UZ: { name: '乌兹别克斯坦', slug: 'uz' }, KG: { name: '吉尔吉斯斯坦', slug: 'kg' },
  TJ: { name: '塔吉克斯坦', slug: 'tj' }, TM: { name: '土库曼斯坦', slug: 'tm' }, MN: { name: '蒙古', slug: 'mn' },
  JP: { name: '日本', slug: 'jp' }, KR: { name: '韩国', slug: 'kr' }, KP: { name: '朝鲜', slug: 'kp' },
  IN: { name: '印度', slug: 'in' }, PK: { name: '巴基斯坦', slug: 'pk' }, BD: { name: '孟加拉国', slug: 'bd' },
  LK: { name: '斯里兰卡', slug: 'lk' }, NP: { name: '尼泊尔', slug: 'np' }, BT: { name: '不丹', slug: 'bt' },
  MV: { name: '马尔代夫', slug: 'mv' }, MM: { name: '缅甸', slug: 'mm' }, LA: { name: '老挝', slug: 'la' },
  KH: { name: '柬埔寨', slug: 'kh' }, TH: { name: '泰国', slug: 'th' }, VN: { name: '越南', slug: 'vn' },
  MY: { name: '马来西亚', slug: 'my' }, SG: { name: '新加坡', slug: 'sg' }, ID: { name: '印度尼西亚', slug: 'id' },
  PH: { name: '菲律宾', slug: 'ph' }, BN: { name: '文莱', slug: 'bn' }, AU: { name: '澳大利亚', slug: 'au' },
  NZ: { name: '新西兰', slug: 'nz' }, FJ: { name: '斐济', slug: 'fj' }, PG: { name: '巴布亚新几内亚', slug: 'pg' },
  AE: { name: '阿联酋', slug: 'ae' }, QA: { name: '卡塔尔', slug: 'qa' }, SA: { name: '沙特阿拉伯', slug: 'sa' },
  KW: { name: '科威特', slug: 'kw' }, BH: { name: '巴林', slug: 'bh' }, OM: { name: '阿曼', slug: 'om' },
  YE: { name: '也门', slug: 'ye' }, JO: { name: '约旦', slug: 'jo' }, LB: { name: '黎巴嫩', slug: 'lb' },
  SY: { name: '叙利亚', slug: 'sy' }, IQ: { name: '伊拉克', slug: 'iq' }, IR: { name: '伊朗', slug: 'ir' },
  IL: { name: '以色列', slug: 'il' }, PS: { name: '巴勒斯坦', slug: 'ps' }, AF: { name: '阿富汗', slug: 'af' },
  CY: { name: '塞浦路斯', slug: 'cy' },
  EG: { name: '埃及', slug: 'eg' }, ZA: { name: '南非', slug: 'za' }, NG: { name: '尼日利亚', slug: 'ng' },
  KE: { name: '肯尼亚', slug: 'ke' }, MA: { name: '摩洛哥', slug: 'ma' }, DZ: { name: '阿尔及利亚', slug: 'dz' },
  TN: { name: '突尼斯', slug: 'tn' }, LY: { name: '利比亚', slug: 'ly' }, SD: { name: '苏丹', slug: 'sd' },
  ET: { name: '埃塞俄比亚', slug: 'et' }, GH: { name: '加纳', slug: 'gh' }, GQ: { name: '赤道几内亚', slug: 'gq' }, RW: { name: '卢旺达', slug: 'rw' }, TZ: { name: '坦桑尼亚', slug: 'tz' },
  UG: { name: '乌干达', slug: 'ug' }, ZW: { name: '津巴布韦', slug: 'zw' }, ZM: { name: '赞比亚', slug: 'zm' },
  AO: { name: '安哥拉', slug: 'ao' }, MZ: { name: '莫桑比克', slug: 'mz' }, SN: { name: '塞内加尔', slug: 'sn' },
  CI: { name: '科特迪瓦', slug: 'ci' }, CM: { name: '喀麦隆', slug: 'cm' },
  EU: { name: '欧洲', slug: 'eu' }, AFR: { name: '非洲', slug: 'afr' }, INT: { name: '国际', slug: 'int' },
};

const CODE_ALIASES = { UK: 'GB', USA: 'US', KOR: 'KR', JPN: 'JP', DEU: 'DE', FRA: 'FR', ITA: 'IT', ESP: 'ES', RUS: 'RU', AUS: 'AU', CAN: 'CA', BRA: 'BR', IND: 'IN', MEX: 'MX', TUR: 'TR', NLD: 'NL', SWE: 'SE', CHE: 'CH', POL: 'PL', UAK: 'UA', UAE: 'AE', KSA: 'SA' };

// ---------- 省 / 市 ----------
const PROVINCE_ORDER = ['北京', '天津', '河北', '山西', '内蒙古', '辽宁', '吉林', '黑龙江', '上海', '江苏', '浙江', '安徽', '福建', '江西', '山东', '河南', '湖北', '湖南', '广东', '广西', '海南', '重庆', '四川', '贵州', '云南', '西藏', '陕西', '甘肃', '青海', '宁夏', '新疆'];
const PROVINCE_BY_NAME = new Map(REGIONS.provinces.map((p) => [p.name, p]));
const CITY_KEYS = Object.keys(REGIONS.cities).sort((a, b) => b.length - a.length);
const COUNTY_KEYS = Object.keys(REGIONS.counties).sort((a, b) => b.length - a.length);
// 避免“吉林市/吉林省”“海南州/海南省”互相覆盖
const CITY_AMBIGUOUS = new Set(['吉林']);

const PROVINCE_ALIASES = [
  ['北京', ['北京']], ['天津', ['天津']], ['上海', ['上海', '沪']], ['重庆', ['重庆', '巴渝']],
  ['河北', ['河北', '雄安']], ['山西', ['山西']], ['内蒙古', ['内蒙古', '内蒙']],
  ['辽宁', ['辽宁']], ['吉林', ['吉林']], ['黑龙江', ['黑龙江', '龙广']], ['江苏', ['江苏']],
  ['浙江', ['浙江', '之江']], ['安徽', ['安徽']], ['福建', ['福建', '闽南']],
  ['江西', ['江西']], ['山东', ['山东']], ['河南', ['河南']], ['湖北', ['湖北']],
  ['湖南', ['湖南']], ['广东', ['广东', '岭南']], ['广西', ['广西']], ['海南', ['海南']],
  ['四川', ['四川', '巴蜀']], ['贵州', ['贵州']], ['云南', ['云南']], ['西藏', ['西藏']],
  ['陕西', ['陕西']], ['甘肃', ['甘肃']], ['青海', ['青海']], ['宁夏', ['宁夏']],
  ['新疆', ['新疆', '兵团']],
].map(([prov, aliases]) => [prov, aliases.sort((a, b) => b.length - a.length)]);

// 先于城市名的特例，防止“明珠”“东方”“凤凰”等被错误归属
const REGION_OVERRIDES = [
  [/^东方卫视|^上海卫视|^东方财经|^东方购物|^五星体育|^第一财经|^新视觉|^七彩戏剧|^上海教育|^上海/, '上海', null],
  [/^东南卫视|^海峡卫视/, '福建', null],
  [/^厦门卫视/, '福建', '厦门'],
  [/^FZTV/, '福建', '福州'],
  [/^康巴/, '四川', null],
  [/^农林卫视/, '陕西', null],
  [/^延边/, '吉林', '延边'],
  [/^深圳卫视/, '广东', '深圳'],
  [/^三沙卫视/, '海南', '三沙'],
  [/^嘉佳卡通|^南方卫视|^南方经视|^南方综艺|^南方影视/, '广东', null],
  [/^金鹰卡通/, '湖南', null],
  [/^卡酷/, '北京', null],
  [/^优漫卡通/, '江苏', null],
  [/^炫动卡通|^哈哈炫动/, '上海', null],
  [/^杭州西湖明珠/, '浙江', '杭州'],
  [/^西湖/, '浙江', '杭州'],
  [/^之江|^钱江|^华数/, '浙江', null],
  [/^普陀/, '浙江', '舟山'],
  [/^江夏/, '湖北', '武汉'],
  [/^滨海(?:新闻|综合|频道|一套|二套)?$/, '天津', null],
  [/^楚天/, '湖北', null],
  [/^潇湘/, '湖南', null],
  [/^金鹰(?!卡通)/, '湖南', null],
  [/^芒果/, '湖南', null],
  [/^中国蓝/, '浙江', null],
  [/^东广/, '上海', null],
  [/^长三角/, '上海', null],
  [/^京津冀/, '北京', null],
  [/^南方(?:生活|之声|经视|卫视|综艺|影视|都市)/, '广东', null],
  [/^羊城|^珠江/, '广东', null],
  [/^南国都市/, '广东', '广州'],
  [/^海南州/, '青海', '海南州'],
  [/^民生休闲$|^教育科技$|^经济生活$/, '浙江', null],
  [/^大象/, '河南', null],
  [/^私家车999/, '河南', null],
  [/^万盛/, '重庆', null],
  [/^(梨园|武术世界|文物宝库)/, '河南', null],
  [/^(快乐垂钓|茶频道|茶友|先锋乒羽|快乐购|嘉丽购)/, '湖南', null],
  [/^(法治天地|金色学堂|乐游|点掌财经|金色|幸福彩|考试在线|英语辅导|留学世界|极速汽车|急速汽车|车迷)/, '上海', null],
  [/^(好易购|数码时代|码时代)/, '浙江', null],
  [/^海看/, '山东', null],
  [/^黄河电视台/, '山西', null],
  [/^陕视/, '陕西', null],
  [/^汽摩/, '重庆', null],
  [/^黑龙卫视/, '黑龙江', null],
  [/^大湾区卫视/, '广东', null],
  [/^清新/, '广东', '清远'],
  [/^长岛/, '山东', '烟台'],
  [/^杨凌/, '陕西', null],
  [/^多彩/, '贵州', null],
  [/^(综合|电视|育科技|闻综合|都市都市)$/, '浙江', null],
  [/^海洋/, '山东', null],
  [/^神东/, '陕西', null],
  [/^东北戏曲/, '辽宁', null],
  [/^滦县/, '河北', '唐山'],
  [/^博州/, '新疆', '博尔塔拉'],
  [/^厦视/, '福建', '厦门'],
  [/^七师/, '新疆', null],
  [/^鄂前旗/, '内蒙古', '鄂尔多斯'],
  [/^渌湘/, '湖南', '株洲'],
  [/^明珠综合/, '浙江', '杭州'],
  [/^蒙语$/, '内蒙古', null],
  [/^鲁旬/, '云南', '昭通'],
  [/^荣城/, '山东', '威海'],
  [/^TVS2/, '广东', null],
  [/^察右前旗/, '内蒙古', '乌兰察布'],
  [/^达茂/, '内蒙古', '包头'],
  [/^淮河能源/, '安徽', '淮南'],
  [/^济铁/, '山东', '济南'],
  [/^克旗/, '内蒙古', '赤峰'],
  [/^屈原/, '湖南', '岳阳'],
  [/^田电视台$/, '福建', '莆田'],
  [/^蛇口/, '广东', '深圳'],
  [/^卡拉玛依/, '新疆', '克拉玛依'],
  [/^宁愿/, '宁夏', null],
  [/^上视/, '上海', null],
  [/^第1财经/, '上海', null],
  [/^贵安/, '贵州', null],
  [/^(江公共新闻|共新闻)$/, '浙江', null],
  [/^兴新闻综/, '浙江', '嘉兴'],
  [/^藏语频道$/, '西藏', null],
  [/^运动文旅/, '甘肃', null],
];

// 全国性台标，先于省市判断，避免“南海之声”被当成佛山南海
const NATIONAL_BROADCASTER_RE = /^(中国之声|经济之声|音乐之声|经典音乐广播|中华之声|神州之声|华夏之声|南海之声|环球资讯|华语环球|CNR|CRI|中央人民广播电台|中国国际广播电台|中国交通广播|中国乡村之声|中国农业广播|中国教育广播|中国国际教育|中国国际电视台|中国教育电视台|中国教育(?:[123]|频道)?$|央视|中央广播电视总台|CETV|CGTN|世界华声|环球电视|中教)/;
// 没有明确省市的全国性内容/网络/点播频道：按类型兜底，不占地区分组
const CN_NO_REGION_RE = /^(环球旅游|全国治安交通|中华特产|咪咕|移动高清电视|移动电视|中国功夫|iHOT|NewTV|精品(?:体育|大剧|记录|剧场)|春晚\d{4}|国视|爱[\u4e00-\u9fff]|电影|电视剧|剧场|少儿|动漫|动画|探索|纪实|纪录|综艺|军事|农业|健康|美食|旅游|游戏|电竞|体育|音乐|戏曲|相声|娱乐|钓鱼|功夫|炫舞|舞迷|天籁之音|天籁古典|心灵音乐馆|民谣|摇滚天空台|格莱美音乐台|经典FM|HITFM|M-Radio|MRadio|好FM|轻松电台|卷卷猫|FlyRadio|飞扬调频)/;

// 全国性付费/数字频道（无法确定具体省市时归为全国）
const CN_EXTRA_NATIONAL_RE = /^(法治天地|金色学堂|乐游|黑莓电竞|睛彩|财富天下|纯享|兵器科技|中国天气|中国气象|国学|优优宝贝|重温经典|环球奇观|老故事|家庭理财|书画|生态环境|求索|高尔夫网球|高尔夫|极速汽车|急速汽车|潮妈辣婆|哒啵电竞|世界地理|法制天地|热播精选|置业|中学生|金色|精品综合|车迷|电视指南|弈坛春秋|聚鲨环球精选|国家地理|Newtv|人物|彩民在线|留学世界|精品萌宠|收藏天下|发现之旅|考试在线|英语辅导|幸福彩|CIBN|中央新影中学生|IPTV相声小品|漫游世界|九宫格导视|导视|CNC|BesTV|中央新影|百视通|百事通|铁路电视|儒释道|股票老左|老年福|搏击|武搏|证券资讯|证券服务|家庭理|聚鲨|IPTV|Newstv|时装台|现代女性|东北热剧|天下收藏|时代出行|摄影|书法世界|快乐宠物|中国供销|3D试验|in乐|明星专访|精彩校园|全国风景总览)/i;

// iptv-org 的 cn.m3u 常用英文台名，补一层英文地名识别
const EN_CN_REGIONS = [
  [/Harbin/i, '黑龙江', '哈尔滨'], [/QTV\b|Qingdao/i, '山东', '青岛'],
  [/Xinjiang/i, '新疆', null], [/Xizang|Tibet/i, '西藏', null],
  [/Nei\s*Monggol|Inner\s*Mongolia/i, '内蒙古', null],
  [/Anhui/i, '安徽', null], [/Guizhou/i, '贵州', null], [/Hebei/i, '河北', null],
  [/Hunan/i, '湖南', null], [/Jiangxi/i, '江西', null], [/Jilin/i, '吉林', null],
  [/Qinghai/i, '青海', null], [/Zhejiang/i, '浙江', null],
  [/Shenzhen/i, '广东', '深圳'], [/Dongguan/i, '广东', '东莞'], [/Chaozhou/i, '广东', '潮州'],
  [/Changsha/i, '湖南', '长沙'], [/Chifeng/i, '内蒙古', '赤峰'], [/Chuxiong/i, '云南', '楚雄'],
  [/Anshun/i, '贵州', '安顺'], [/Jingmen/i, '湖北', '荆门'], [/Yichang|Sanxia/i, '湖北', '宜昌'],
  [/Lanzhou/i, '甘肃', '兰州'], [/Nanchang/i, '江西', '南昌'], [/Siping/i, '吉林', '四平'],
  [/Tonghua/i, '吉林', '通化'], [/Liangshan/i, '四川', '凉山'], [/Xiamen/i, '福建', '厦门'],
  [/Fujian/i, '福建', null], [/BRTV|Beijing/i, '北京', null],
  [/Dragon\s*TV|Toonmax/i, '上海', null], [/Ando\s*TV/i, '青海', null],
];
function detectChinaEnglish(text) {
  for (const [re, prov, city] of EN_CN_REGIONS) if (re.test(text)) return chinaRegion(prov, city);
  return null;
}

function cityMeta(city) {
  if (!city) return null;
  const hit = REGIONS.cities[city];
  if (hit) return hit;
  // 自治州等已生成简称；没有拼音数据时用省+原名兜底
  return null;
}

function findCityOrCounty(text) {
  for (const c of CITY_KEYS) {
    if (!text.includes(c)) continue;
    if (CITY_AMBIGUOUS.has(c) && !text.includes(`${c}市`) && !/市$/.test(c)) {
      // “吉林新闻”按省处理，只有“吉林市”才按吉林市
      continue;
    }
    const meta = REGIONS.cities[c];
    if (meta) return { province: meta.province, city: c, slug: meta.slug };
  }
  for (const c of COUNTY_KEYS) {
    if (!text.includes(c)) continue;
    const meta = REGIONS.counties[c];
    if (meta) return { province: meta.province, city: meta.city, slug: meta.city ? (cityMeta(meta.city)?.slug || '') : null };
  }
  return null;
}

function chinaRegion(province, city = null, extra = {}) {
  const p = PROVINCE_BY_NAME.get(province);
  const slug = p ? p.slug : '';
  const c = city ? cityMeta(city) : null;
  const cityName = city || null;
  const label = cityName && cityName !== province ? `中国·${province}·${cityName}` : `中国·${province}`;
  return {
    countryCode: 'CN', country: '中国', province, city: cityName,
    label, slug: slug ? (cityName && c ? `${slug}/${c.slug}` : slug) : '',
    bucket: 'mainland', national: null, explicit: true, noRegion: false, unknown: false, ...extra,
  };
}

function nationalRegion(kind) {
  if (kind === 'cctv') return { countryCode: 'CN', country: '中国', province: null, city: null, label: '中国·央视', slug: 'cctv', bucket: 'mainland', national: 'cctv', explicit: true, noRegion: false, unknown: false };
  return { countryCode: 'CN', country: '中国', province: null, city: null, label: '中国·全国', slug: 'national', bucket: 'mainland', national: 'national', explicit: true, noRegion: false, unknown: false };
}

// 无明确地区：不按地区分组，改由类型兜底
function noRegionRegion(countryCode = 'CN', unknown = false) {
  if (countryCode === 'INT') {
    return { countryCode: 'INT', country: '国际', province: null, city: null, label: '海外·国际', slug: '', bucket: 'overseas', national: null, explicit: false, noRegion: true, unknown };
  }
  return { countryCode: 'CN', country: '中国', province: null, city: null, label: '无明确地区', slug: '', bucket: 'mainland', national: null, explicit: false, noRegion: true, unknown };
}

function hmtRegion(code) {
  const c = COUNTRIES[code];
  return {
    countryCode: code, country: '中国', province: c.short, city: null,
    label: `中国·${c.short}`, slug: c.slug, bucket: 'hmt', national: null, regionType: code,
    explicit: true, noRegion: false, unknown: false,
  };
}

function hmtUncertain() {
  return {
    countryCode: 'HMT', country: '中国', province: '港澳台', city: null,
    label: '中国·港澳台', slug: 'hmt', bucket: 'hmt', national: null, regionType: 'HMT',
    explicit: true, noRegion: false, unknown: false,
  };
}

function foreignRegion(code) {
  const cc = CODE_ALIASES[code] || code;
  const c = COUNTRIES[cc] || COUNTRIES.INT;
  const isInt = c === COUNTRIES.INT;
  return {
    countryCode: isInt ? 'INT' : cc, country: c.name, province: null, city: null,
    label: `海外·${c.name}`, slug: c.slug, bucket: 'overseas', national: null,
    explicit: !isInt, noRegion: isInt, unknown: false,
  };
}

// ---------- 港澳台 ----------
const MO_RE = /澳门|澳視|澳视|澳亚|澳亞|莲花卫视|蓮花衛視|濠江|^TDM|澳门卫视|澳門衛視/;
const HK_RE = /香港|TVB(?!S)|翡翠台|明珠台|无线新闻|無綫新聞|无线财经|无线娱乐|ViuTV|HOY|港台电视|港台電視|RTHK|有线新闻|有線新聞|有线财经|now\s*新闻|now\s*新聞|now\s*财经|开电视|開電視|凤凰卫视|凤凰中文|凤凰资讯|凤凰香港|凤凰美洲|凤凰欧洲|凤凰电影|凤凰娱乐|^凤凰|星空卫视|阳光卫视|Xing\s*Kong|翡翠|^J2|天映|耀才财经|华娱卫视|华纳\s*TV|乐活港澳/;
const TW_RE = /台湾|臺灣|台视|中视|华视|民视|公视|三立|东森|東森|年代much|八大|龙华|龍華|非凡|TVBS|寰宇|中天|纬来|緯來|靖天|好消息|GOODTV|生命电视|生命電視|唯心|大爱|大愛|人间卫视|原住民|原民|客家|台北|台中|高雄|台南|新竹|桃园|桃園|基隆|嘉义|嘉義|屏东|屏東|宜兰|宜蘭|花莲|花蓮|台东|台東|澎湖|金门|金門|马祖|馬祖|飞碟|飛碟|中广新闻网|中广流行网|中广音乐网|中廣|News98|CityFM|BravoFM|AsiaFM|太阳电台|正声|正聲|警察广播|警广|IC之音|古典音乐台|古典音樂台|国会频道|國會頻道|RTI|博斯|卫视中文|JET|GOOD\s*TV|信吉|靖洋|创世电视|EYETV|tvbs|龙祥时代|高点|壹综合|国兴卫视|华艺影剧|彩昌影剧|EYE\s*TV|ET综合|MOMO亲子|潘朵啦|香蕉台|松视|快乐宠物|Bread\s*TV|面包台|幸福空间|亚洲综合|卫视合家欢|卫视洋片|全美电视|世纪综合/;

const TW_EXACT = new Set(['环球', '经典', '达西文', 'MY101综合']);
function detectHmt(name, raw, group) {
  if (TW_EXACT.has(name)) return hmtRegion('TW');
  const text = `${name} ${raw}`;
  if (MO_RE.test(text)) return hmtRegion('MO');
  if (HK_RE.test(text)) return hmtRegion('HK');
  if (TW_RE.test(text)) return hmtRegion('TW');
  if (/香港/.test(group)) return hmtRegion('HK');
  if (/澳门|澳門/.test(group)) return hmtRegion('MO');
  if (/台湾|臺灣/.test(group)) return hmtRegion('TW');
  if (/港澳台|港澳臺|港台/.test(group)) return hmtUncertain();
  return null;
}

// ---------- 海外 ----------
const FOREIGN_NAME_LIST = [
  ...Object.entries(COUNTRIES)
    .filter(([cc]) => !['CN', 'HK', 'MO', 'TW', 'EU', 'AFR', 'INT'].includes(cc))
    .map(([cc, c]) => [c.name, cc]),
  ['南韩', 'KR'], ['南韓', 'KR'], ['北韩', 'KP'], ['俄国', 'RU'], ['澳洲', 'AU'], ['纽西兰', 'NZ'],
  ['大马', 'MY'], ['新马', 'SG'], ['印尼', 'ID'], ['沙特', 'SA'], ['阿联酋', 'AE'], ['星加坡', 'SG'], ['波斯尼亚', 'BA'], ['马其顿', 'MK'], ['阿拉伯联合酋长国', 'AE'], ['阿拉伯半岛', 'QA'], ['欧洲新闻', 'EU'], ['拉丁美洲', 'INT'],
].sort((a, b) => b[0].length - a[0].length);

const FOREIGN_BRANDS = [
  [/NHK|Tokyo\s*MX|Fuji\s*TV|TV\s*Asahi|TV\s*Tokyo|Nippon\s*TV|WOWOW|BS11|BS\s*Fuji|MBS|Kansai\s*TV|Hokkaido\s*Broadcasting/i, 'JP'],
  [/KBS|MBC|EBS|JTBC|tvN|YTN|Arirang|Channel\s*A|TV\s*Chosun|Mnet/i, 'KR'],
  [/BBC|ITV|Channel\s*4|Channel\s*5|Sky\s*News|Sky\s*Sports|BT\s*Sport|GB\s*News/i, 'GB'],
  [/CNN|NBC|CBS|ABC|FOX|PBS|HBO|Showtime|Starz|Cinemax|ESPN|MSNBC|CNBC|Bloomberg|VOA|Voice\s*of\s*America|Newsmax|OAN|Comedy\s*Central|Nickelodeon|Disney|Cartoon\s*Network|Adult\s*Swim|TBS|TNT|AMC|Syfy|Bravo|MTV|VH1|Discovery|National\s*Geographic|Nat\s*Geo|History\s*Channel|Smithsonian|Lifetime|Hallmark|HGTV|Food\s*Network|Travel\s*Channel|Animal\s*Planet|PBS\s*Kids|C-SPAN|Court\s*TV|BET/i, 'US'],
  [/DW|ZDF|ARD|Das\s*Erste|RTL|SAT\.1|ProSieben|3sat/i, 'DE'],
  [/France\s*24|TF1|France\s*2|France\s*3|France\s*5|M6|Canal\s*Plus|Arte/i, 'FR'],
  [/RAI|Mediaset|La\s*7|Sky\s*TG24/i, 'IT'],
  [/RTVE|Antena\s*3|Telecinco|La\s*Sexta|Cuatro/i, 'ES'],
  [/Globo|Record|Band|SBT|RedeTV/i, 'BR'],
  [/Al\s*Jazeera|beIN|Al\s*Arabiya|Sky\s*News\s*Arabia/i, 'QA'],
  [/RT\s*News|Russia\s*Today|Russia\s*1|Rossiya|NTV|Channel\s*One|RT\b/i, 'RU'],
  [/TRT/i, 'TR'],
  [/CNA|Channel\s*NewsAsia|Mediacorp/i, 'SG'],
  [/Astro|RTM|Media\s*Prima/i, 'MY'],
  [/VTV|HTV|VTC/i, 'VN'],
  [/ABS-CBN|GMA|TV5/i, 'PH'],
  [/NDTV|WION|Aaj\s*Tak|Zee\s*News|India\s*Today|Republic\s*TV|Times\s*Now|DD\s*National|DD\s*News/i, 'IN'],
  [/ABC\s*Australia|SBS\s*Australia|Nine\s*Network|Seven\s*Network|10\s*Bold/i, 'AU'],
  [/CBC|CTV|Global\s*TV|CITYTV|Radio-Canada/i, 'CA'],
  [/Telemundo|Univision|Televisa|TV\s*Azteca/i, 'MX'],
  [/i24|Kan\b/i, 'IL'],
  [/Reuters|天空新闻/i, 'GB'],
  [/TV\s*BRICS|KHL/i, 'RU'],
  [/^DOX/i, 'RU'],
  [/Al\s*Hurra|新唐人|亚美卫视/i, 'US'],
  [/亚洲新闻/i, 'SG'],
  [/Darcizzle/i, 'US'],
  [/半岛(?:新闻|电视台)/i, 'QA'],
  [/Deutsche\s*Welle/i, 'DE'],
  [/Now星影|无线电视|無綫電視/i, 'HK'],
  [/iNews|^台新闻|momo|亚旅|采昌|蕃薯台|千禧经典|华语电视|卫视卡视|居家幸福|龙上|猪哥亮/i, 'TW'],
  [/CDTV/i, 'CN'],
  [/Euronews/i, 'EU'],
  [/Africanews/i, 'AFR'],
];

function detectForeignByName(text) {
  for (const [name, cc] of FOREIGN_NAME_LIST) if (text.includes(name)) return cc;
  return null;
}

function detectForeignBrand(text) {
  for (const [re, cc] of FOREIGN_BRANDS) if (re.test(text)) return cc;
  return null;
}

function idCountry(id = '') {
  // iptv-org: "CCTV1.cn@SD" / Free-TV: "CNN.us"
  const m = String(id).match(/\.([a-zA-Z]{2,3})(?:@|$)/);
  if (!m) return null;
  const cc = m[1].toUpperCase();
  const mapped = CODE_ALIASES[cc] || cc;
  return COUNTRIES[mapped] ? mapped : null;
}

function detectChina(text, group) {
  for (const [re, prov, city] of REGION_OVERRIDES) if (re.test(text)) return chinaRegion(prov, city);
  let prov = null;
  for (const [name, aliases] of PROVINCE_ALIASES) {
    if (aliases.some((a) => text.includes(a))) { prov = name; break; }
  }
  const cityHit = findCityOrCounty(text);
  if (cityHit) {
    if (!prov || cityHit.province === prov) return chinaRegion(cityHit.province, cityHit.city);
    return chinaRegion(prov, null);
  }
  if (prov) return chinaRegion(prov, null);
  if (group) {
    for (const [re, p, city] of REGION_OVERRIDES) if (re.test(group)) return chinaRegion(p, city);
    for (const [name, aliases] of PROVINCE_ALIASES) {
      if (aliases.some((a) => group.includes(a))) return chinaRegion(name, null);
    }
    const gh = findCityOrCounty(group);
    if (gh) return chinaRegion(gh.province, gh.city);
  }
  return null;
}

// ---------- 归一化 ----------
const CCT_ALIAS = [
  [/央视体育赛事|央视体育\+|央视赛事|中央电视台体育赛事|CCTV\s*5\s*演?赛事|CCTV5\+体育赛事/i, 'CCTV5+'],
  [/央视中文国际|央视国际|中央电视台中文国际/, 'CCTV4'],
  [/央视综合|中央电视台综合/, 'CCTV1'], [/央视财经|中央电视台财经/, 'CCTV2'],
  [/央视综艺|中央电视台综艺/, 'CCTV3'], [/央视体育|中央电视台体育/, 'CCTV5'],
  [/央视电影|中央电视台电影/, 'CCTV6'], [/央视国防军事|央视军事|中央电视台军事/, 'CCTV7'],
  [/央视电视剧|中央电视台电视剧/, 'CCTV8'], [/央视纪录|央视记录|中央电视台纪录/, 'CCTV9'],
  [/央视科教|中央电视台科教/, 'CCTV10'], [/央视戏曲|中央电视台戏曲/, 'CCTV11'],
  [/央视社会与法|央视社会|中央电视台社会与法/, 'CCTV12'], [/央视新闻|中央电视台新闻/, 'CCTV13'],
  [/央视少儿|中央电视台少儿/, 'CCTV14'], [/央视音乐|中央电视台音乐/, 'CCTV15'],
  [/央视奥林匹克|央视奥运|中央电视台奥林匹克/, 'CCTV16'], [/央视农业农村|央视农业|中央电视台农业农村/, 'CCTV17'],
  [/^中央戏曲$/, 'CCTV11'], [/^中央新闻$/, 'CCTV13'],
];

const QUALITY_RE = /(超高清|超清|高清|标清|蓝光|原画|测试|备用|线路\s*\d+|直播|4K|8K|UHD|FHD|HD|SD|1080P?|720P?|576P?|\d{3,4}\s*[xX×*]\s*\d{3,4})/gi;

export function normalizeName(raw) {
  let s = simplify(String(raw || '')).trim();
  if (!s) return '';
  s = s.replace(/^沉阳/, '沈阳');
  for (const [re, to] of CCT_ALIAS) if (re.test(s)) { s = to; break; }
  if (/CGTN/i.test(s)) {
    if (/纪录|记录|Documentary/i.test(s)) return 'CGTN纪录';
    const lang = s.match(/(英语|英文|法语|西语|西班牙语|阿语|阿拉伯语|俄语|English|Français|Español|Arabic|Русский)/i);
    if (lang) {
      const l = lang[1].toLowerCase();
      if (/英|english/.test(l)) return 'CGTN英语';
      if (/法|fran/.test(l)) return 'CGTN法语';
      if (/西|espa/.test(l)) return 'CGTN西语';
      if (/阿|arab/.test(l)) return 'CGTN阿语';
      if (/俄|рус/.test(l)) return 'CGTN俄语';
    }
    if (/^CGTN$/i.test(s.trim())) return 'CGTN';
  }
  const uhd = s.match(/CCTV[\s\-_]?([48])\s*K/i);
  if (uhd) return `CCTV${uhd[1]}K`;
  const cctv = s.match(/CCTV[\s\-_]?(\d{1,2})\s*([+＋])?/i);
  if (cctv) return `CCTV${Number(cctv[1])}${cctv[2] ? '+' : ''}`;
  if (/^中国国际电视台/.test(s)) return 'CGTN';
  if (/^中国中央电视台/.test(s)) return 'CCTV';

  // 去掉括号内的画质、状态、分组标记；括号里的国家/地区已由 classify 读原名的逻辑处理
  s = s.replace(/\([^)]*\)|\[[^\]]*\]|【[^】]*】|（[^）]*）/g, ' ');
  s = s.replace(QUALITY_RE, ' ');
  s = s.replace(/Not\s*24\s*[\/\-]\s*7|Geo[-\s]?blocked|Backup|Test|Demo|Sample/gi, ' ');
  // 广播电视台/电视台作为前缀时去掉，保留末尾的电视台（如“德化电视台”）
  s = s.replace(/^(.+?)(?:广播电视|电视台)(?=.+)/, '$1');
  // “菏泽一套新闻综合” -> “菏泽新闻综合”
  s = s.replace(/([\u4e00-\u9fff])[一二三四五六七八九十\d]+套(?=[\u4e00-\u9fff])/g, '$1');
  // 去掉尾部“频道”
  s = s.replace(/(?:频道)$/, '').replace(/(?:頻道)$/, '');
  // 去掉尾部“台”（保留“电视台”、避免“公视/华视”被误伤）
  if (/台$/.test(s) && !/(?:电视台|电台|广播台)$/.test(s) && s.length >= 4) s = s.slice(0, -1);
  s = s.replace(/[~～]/g, '').replace(/([\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])/g, '$1');
  s = s.replace(/\s+/g, ' ').replace(/^[\s\-_·:：|,，/]+|[\s\-_·:：|,，/]+$/g, '').trim();
  return s;
}

// ---------- 卫星台 ----------
export function isSatelliteName(name) {
  return /卫视$/.test(name) || /卫视/.test(name) && /凤凰/.test(name);
}

// ---------- 广播 ----------
const RADIO_HOST_RE = /^https?:\/\/(?:[^/]+\.)?(?:qingting\.fm|xmcdn\.com|lrts\.fm)(?::\d+)?\//i;
function isRadio(name, group, url = '') {
  if (/伴音/.test(group)) return true;
  if (/(广播|电台|radio|^fm|fm\d)/i.test(group) && !/(电视|视频|影视)/.test(group)) return true;
  if (/广播电视台|广播电视总台|广播电视集团/.test(name) && /(频道|综合|新闻|卫视|都市|影视|体育|少儿|公共|生活|科教|交通|经济|文旅)/.test(name)) return false;
  if (/(广播|电台|Radio|Rádio|rádio)/i.test(name)) return true;
  if (/(调频|频率|之声)/.test(name) && !/(电视|频道|卫视)/.test(name)) return true;
  if (/(^|[^A-Za-z])FM\s*\d+/i.test(name)) return true;
  if (/\d+\s*FM\b/i.test(name)) return true;
  if (/(^|[^A-Za-z])FM(\s|$)/i.test(name) && !/(电视|频道|卫视)/.test(name)) return true;
  if (/^(?:深圳飞扬|快乐|先锋|飞扬|私家车|汽车)\d{2,4}$/.test(name)) return true;
  if (/\d{2,4}$/.test(name) && /(交通|音乐|新闻|城市|私家车|经济|文艺|故事|生活|体育|综合|旅游|农村|少儿|教育|戏曲|老年|青春|汽车|调频|广播|电台)/.test(name)) return true;
  if (url && RADIO_HOST_RE.test(url)) return true;
  return false;
}

// ---------- 已知频道类型 ----------
const KNOWN_TYPE = new Map([
  ['CCTV1', 'general'], ['CCTV2', 'finance'], ['CCTV3', 'variety'], ['CCTV4', 'general'],
  ['CCTV5', 'sports'], ['CCTV5+', 'sports'], ['CCTV6', 'movie'], ['CCTV7', 'military'],
  ['CCTV8', 'movie'], ['CCTV9', 'documentary'], ['CCTV10', 'education'], ['CCTV11', 'opera'],
  ['CCTV12', 'law'], ['CCTV13', 'news'], ['CCTV14', 'kids'], ['CCTV15', 'music'],
  ['CCTV16', 'sports'], ['CCTV17', 'agriculture'],
  ['CGTN', 'news'], ['CGTN纪录', 'documentary'], ['CGTN英语', 'news'], ['CGTN法语', 'news'],
  ['CGTN西语', 'news'], ['CGTN阿语', 'news'], ['CGTN俄语', 'news'],
  ['CCTV第一剧场', 'movie'], ['CCTV怀旧剧场', 'movie'], ['CCTV风云足球', 'sports'],
  ['CCTV央视台球', 'sports'], ['CCTV央视高网', 'sports'], ['CCTV世界地理', 'documentary'],
  ['CCTV文化精品', 'education'], ['CCTV女性时尚', 'life'],
  ['中国教育', 'education'], ['中国教育1', 'education'], ['中国教育2', 'education'],
  ['中国教育3', 'education'], ['中国教育电视台', 'education'],
  ['中国国际教育1', 'education'], ['中国国际教育2', 'education'], ['中国国际教育3', 'education'],
  ['中国国际电视台', 'news'],
  ['东方购物', 'shopping'], ['东方购物爆款热播', 'shopping'],
  ['第一财经', 'finance'], ['东方财经浦东', 'finance'], ['五星体育', 'sports'],
  ['广东体育', 'sports'], ['辽宁体育', 'sports'],
  ['爱院线', 'movie'], ['iHOT爱院线', 'movie'], ['NewTV动作电影', 'movie'],
  ['爱玩具', 'kids'], ['iHOT爱玩具', 'kids'], ['爱幼教', 'kids'], ['iHOT爱幼教', 'kids'],
  ['爱体育', 'sports'], ['爱赛车', 'sports'], ['哒波赛事', 'sports'], ['咪咕精彩足球', 'sports'],
  ['咪咕综合体育', 'sports'], ['精品体育', 'sports'], ['NewTV精品体育', 'sports'],
  ['爱谍战', 'movie'], ['爱科幻', 'movie'], ['爱浪漫', 'movie'], ['爱喜剧', 'movie'],
  ['爱历史', 'documentary'], ['爱旅行', 'life'], ['爱科学', 'education'],
  ['安全百科', 'education'], ['贝爷求生', 'documentary'], ['兵器科技', 'military'],
  ['动物星球', 'documentary'], ['国家地理野生', 'documentary'], ['环球旅游', 'life'],
  ['美食星球', 'life'], ['农业致富', 'agriculture'], ['四海钓鱼', 'life'],
  ['中华特产', 'life'], ['舞迷心窍', 'music'], ['炫舞未来', 'music'],
  ['摇滚天空台', 'music'], ['天籁古典', 'music'], ['天籁之音国风', 'music'],
  ['天籁之音经典正流行', 'music'], ['精品记录', 'documentary'], ['国视纪录', 'documentary'],
  ['HISTORY频道', 'documentary'], ['电子竞技', 'sports'], ['CCTV央视台球', 'sports'],
  ['CCTV发现之旅', 'documentary'], ['CCTV中学生', 'education'], ['CCTV老故事', 'documentary'],
  ['CCTV证券资讯', 'finance'], ['TVB星河', 'movie'], ['年代much', 'music'], ['半岛电视台', 'news'],
]);

const TYPE_RULES = [
  ['finance', /财经|经济|证券|金融|股市|Business|Finance|Bloomberg|CNBC|TD\s*Ameritrade|Fox\s*Business|Börse/i],
  ['sports', /体育|足球|篮球|NBA|英超|赛事|赛车|奥运|Sport|Sports|ESPN|Eurosport|Golf|Tennis|WWE|Olympic|Fight|MotoGP|Formula|台球|钓鱼|棋牌|运动|网球|高球|羽球|乒乓|棒球|排球|拳击|格斗|摔跤|冰球/i],
  ['movie', /电影|影院|院线|剧场|电视剧|剧集|影视|Movie|Movies|Cinema|Film|HBO|Starz|Showtime|Cinemax|Paramount|MGM|Drama|Series|港剧|韩剧|美剧|短剧|连续剧|Cine|Kino|谍战|喜剧|科幻|动作片|战争片|惊悚|悬疑|武侠|古装|玄幻|枪战|末日|怪兽|贺岁|罪案|犯罪|刑侦|警匪|动作|爱情|年代|抗战|革命|神话|仙侠|奇幻|恐怖|丧尸|大片|辣妈|亮剑|张桂梅|周星驰|猪哥亮|港片|影综|戏剧|影剧|洋片/i],
  ['variety', /综艺|娱乐|Variety|Entertainment|Comedy|真人秀|脱口秀|春晚|晚会|小品|陈翔六点半|岳云鹏|赵本山/i],
  ['documentary', /纪录|记录|纪实|探索|自然|动物|历史|Documentary|Docu|Discovery|National\s*Geographic|Nat\s*Geo|History|Animal\s*Planet|Smithsonian|Investigation|Science\s*Channel|Crime/i],
  ['kids', /少儿|卡通|动画|儿童|幼教|幼幼|玩具|动漫|Kids|Cartoon|Animation|Disney|Nickelodeon|Nick|PBS\s*Kids|Baby|Boomerang|哆啦A梦|迪士尼|Disney|MOMO亲子|面包台|中华小当家|蜡笔小新|成龙历险记|假面骑士|亲子/i],
  ['education', /科教|教育|科普|文化|课堂|教学|Education|Knowledge|Science|Culture|University|School/i],
  ['music', /音乐|金曲|演唱会|MV|舞曲|DJ|音悦|Music|MTV|VH1|Trace|Stingray|HiFiRadio/i],
  ['opera', /戏曲|越剧|京剧|豫剧|黄梅戏|相声|曲艺|评书|Opera/i],
  ['law', /法治|社会与法|法律|Law|Crime\s*&\s*Justice|Court/i],
  ['military', /军事|国防|Military|Defense/i],
  ['agriculture', /农业|农村|三农|农科|Agriculture|Farming/i],
  ['shopping', /购物|Shopping|QVC|HSN|Shop|电视购物|带货/i],
  ['traffic', /交通|路况|Traffic/i],
  ['life', /生活|美食|旅游|时尚|家居|健康|Lifestyle|Travel|Food|Cooking|Fashion|Health|Home|Garden|DIY|居家/i],
  ['news', /新闻|资讯|News|Newz|24小时|24H|CNN|BBC\s*News|Sky\s*News|Al\s*Jazeera|France\s*24|Euronews|NHK\s*World|VOA|Voice\s*of\s*America|Reuters|CNA|WION|NDTV|ABC\s*News|CBS\s*News|NBC\s*News|Fox\s*News|MSNBC|OAN|Newsmax|Africanews|RT\s*News|Press\s*TV|i24|Aaj\s*Tak|Zee\s*News|India\s*Today|Times\s*Now|Republic|新唐人/i],
  ['general', /综合|General|Channel|频道/i],
];

const GROUP_TYPE_FALLBACK = [
  ['movie', /电影|影视|电视剧|剧场|影院|埋堆堆|斗鱼影视|虎牙影视|怀旧剧场/],
  ['kids', /动漫|动画|少儿|卡通/],
  ['education', /教育|科教/],
  ['sports', /体育|赛事/],
  ['news', /新闻/],
  ['music', /音乐/],
  ['opera', /戏曲/],
  ['variety', /综艺|春晚/],
  ['documentary', /纪录|记录|专题/],
];

function detectType(name, group, region, raw, url) {
  if (isRadio(name, group, url)) return { type: 'radio', tags: [] };
  const known = KNOWN_TYPE.get(name);
  if (known) return { type: known, tags: [] };
  // “新闻综合”是地方综合频道，不直接算新闻
  if (/新闻综合/.test(name)) return { type: 'general', tags: ['news'] };
  for (const [type, re] of TYPE_RULES) {
    if (re.test(name)) {
      // 纪录片/影视类优先于泛“综合”
      return { type, tags: [] };
    }
  }
  for (const [type, re] of GROUP_TYPE_FALLBACK) if (re.test(group)) return { type, tags: [] };
  // 海外拉丁名默认综合；中文地方台默认综合
  return { type: 'general', tags: [] };
}

// ---------- 垃圾条目 ----------
const JUNK_GROUP = /(王者荣耀|英雄联盟|交友|颜值|原神|派对|唱见|聊天|虚拟日常|和平精英|CS:GO|穿越火线|永劫无间|舞蹈|二次元|星秀|游戏|桌游|陪玩)/i;
const JUNK_NAME = /^(支持作者|欢迎订阅|公告|测试|备用|直播|频道|节目|节目待定|广告|undefined|null|test|demo|sample|未知\d+|联通测试\d*|联通\s*\d+|室\d+|在线其它|共同战疫新闻发布会|水长城镜头.*|悬空寺.*|雪乡.*|大研花巷.*|峨眉云海.*|远眺.*|普贤菩萨像.*|南天一柱|日月石|大水库|小布达拉宫|棒槌山|❌.*|印象大红袍|少林寺广场|宠村月沼|[0-9]+)$/i;

export function isJunk(item, normalized) {
  const name = normalized || normalizeName(item.name || item.tvgName || '');
  if (!name || name.length < 2) return true;
  if (JUNK_NAME.test(name)) return true;
  if (JUNK_GROUP.test(item.group || '')) return true;
  if ((item.group || '').toUpperCase() === 'XXX') return true;
  if (/^[\s\-_.·:：|]+$/.test(name)) return true;
  return false;
}

// ---------- 主入口 ----------
export function classifyItem(item) {
  const raw = simplify(String(item.name || item.tvgName || '').trim());
  const name = normalizeName(raw);
  const group = simplify(String(item.group || '').trim());
  const id = item.id || '';
  const countryAttr = (() => {
    const c = String(item.country || '').toUpperCase().trim();
    if (!c) return null;
    const mapped = CODE_ALIASES[c] || c;
    return COUNTRIES[mapped] ? mapped : null;
  })();

  // 1. 央视 / CGTN
  let region = null;
  if (/^(CCTV|CGTN)/.test(name) || /^央视/.test(name) || /^(CCTV|CGTN)/i.test(id)) {
    region = nationalRegion('cctv');
  }
  // 2. 港澳台（先只按频道名，group-title 留到省市/海外判断之后再兜底）
  if (!region) region = detectHmt(name, raw, '');
  // 3. 全国性台标 / 国家级广播电视台
  if (!region && (NATIONAL_BROADCASTER_RE.test(name) || /CGTN/i.test(name))) region = nationalRegion('national');
  // 4. 中国大陆省市（频道名优先，group-title 兜底）
  if (!region) region = detectChina(name, group);
  if (!region) region = detectChinaEnglish(name);
  // 4b. 无明确地区的全国性内容/付费/数字频道：标记为无地区，后续按类型分组
  if (!region && (CN_NO_REGION_RE.test(name) || CN_EXTRA_NATIONAL_RE.test(name))) region = noRegionRegion('CN');
  // 4. 海外：tvg-country / tvg-id 后缀
  if (!region) {
    const cc = countryAttr || idCountry(id);
    if (cc && !['CN', 'HK', 'MO', 'TW'].includes(cc)) region = foreignRegion(cc);
    if (!region && cc === 'HK') region = hmtRegion('HK');
    if (!region && cc === 'MO') region = hmtRegion('MO');
    if (!region && cc === 'TW') region = hmtRegion('TW');
  }
  // 5. 海外：文字/国家名 / 品牌
  if (!region && /[\u3040-\u30ff]/.test(name)) region = foreignRegion('JP');
  if (!region && /[\uac00-\ud7af]/.test(name)) region = foreignRegion('KR');
  if (!region && /CDTV/i.test(name)) region = chinaRegion('四川', '成都');
  if (!region) {
    const byName = detectForeignByName(`${name} ${raw}`);
    if (byName) region = foreignRegion(byName);
  }
  if (!region) {
    const byBrand = detectForeignBrand(name);
    if (byBrand) region = foreignRegion(byBrand);
  }
  // 6. 兜底：频道名判断不出时，再用 group-title 的港澳台标记
  if (!region) region = detectHmt(name, raw, group);
  if (!region) {
    if (countryAttr === 'CN' || idCountry(id) === 'CN') region = noRegionRegion('CN', true);
    else if (/国际|海外|国外/.test(group)) region = foreignRegion('INT');
    else if (!/[\u4e00-\u9fff]/.test(name)) region = foreignRegion('INT');
    else region = noRegionRegion('CN', true);
  }

  let { type, tags } = detectType(name, group, region, raw, item.url || '');
  // 无地名、无台标后缀的条目多为点播剧名/演员合集：归入影视
  const STATION_NAME_RE = /(综合|新闻|频道|电视台|电视|广播|卫视|公共|经济|生活|影视|体育|少儿|音乐|戏曲|都市|科教|民生|法制|法治|文旅|农业|农村|交通|TV|FM|之声|频率)/i;
  if (region.countryCode === 'CN' && region.noRegion && type === 'general' &&
      !STATION_NAME_RE.test(name) && !/^(环球|经典|新-[0-9A-Za-z]|达西文)$/.test(name)) {
    type = 'movie';
  }
  // 已按类型兜底的频道不再算“无法归属”；只有连类型都只能是综合的才记为未知
  if (region.noRegion && type !== 'general') region = { ...region, unknown: false };
  return {
    name,
    region,
    type,
    typeLabel: TYPE_LABELS[type] || TYPE_LABELS.other,
    tags,
    satellite: isSatelliteName(name),
    legacyGroup: legacyGroupOf(region, type, isSatelliteName(name)),
  };
}

function legacyGroupOf(region, type, satellite) {
  // 广播永远单独成组，不混入央视/卫视/港澳台/地方台
  if (type === 'radio') return 'radio';
  if (region.national === 'cctv') return 'cctv';
  if (['HK', 'MO', 'TW', 'HMT'].includes(region.countryCode)) return 'hktw';
  if (satellite) return 'satellite';
  // 兼容旧分组：类型优先，地方台文件只保留地方综合/其他类
  if (type === 'movie') return 'movie';
  if (type === 'sports') return 'sports';
  if (type === 'kids') return 'kids';
  if (type === 'music') return 'music';
  if (type === 'opera') return 'opera';
  if (type === 'news' || type === 'finance') return 'news';
  if (region.explicit && region.countryCode === 'CN' && region.province && region.province !== '其他') return 'local';
  return 'other';
}

export function regionRank(region) {
  if (region.noRegion) return 9000;
  if (region.countryCode === 'CN') {
    if (region.national === 'cctv') return 100;
    if (!region.province) return 110;
    if (region.province === '其他') return 900;
    const i = PROVINCE_ORDER.indexOf(region.province);
    return 200 + (i < 0 ? 99 : i) * 10 + (region.city ? 1 : 0);
  }
  if (region.countryCode === 'HK') return 700;
  if (region.countryCode === 'MO') return 701;
  if (region.countryCode === 'TW') return 702;
  if (region.countryCode === 'HMT') return 703;
  return 800;
}

export function typeRank(type) {
  const i = TYPE_ORDER.indexOf(type);
  return i < 0 ? TYPE_ORDER.length : i;
}

export function countryName(code) {
  return (COUNTRIES[code] || COUNTRIES.INT).name;
}

export const PROVINCE_ORDER_LIST = PROVINCE_ORDER;
